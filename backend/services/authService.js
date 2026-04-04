import bcrypt from "bcrypt";
import crypto from "crypto";

import { env } from "../config/env.js";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import { serializeProfileUser, serializeSessionUser } from "../utils/authSerializers.js";
import { hashValue, issueAuthTokens, verifyRefreshToken } from "../utils/token.js";
import { OTP_CODE_LENGTH, normalizeCode, normalizeEmail, normalizeName } from "../utils/validation.js";
import { sendPasswordResetEmail, sendVerificationEmail } from "../utils/sendEmail.js";

const GENERIC_RECOVERY_MESSAGE = "If an account exists, an email has been sent.";
const GENERIC_RESEND_MESSAGE =
  "If the account exists and still needs verification, a new code has been sent.";

const createOtpCode = () =>
  crypto.randomInt(10 ** (OTP_CODE_LENGTH - 1), 10 ** OTP_CODE_LENGTH).toString();

const createOtpExpiry = () => new Date(Date.now() + env.OTP_EXPIRES_MINUTES * 60 * 1000);
const createResetSessionExpiry = () =>
  new Date(Date.now() + env.RESET_SESSION_EXPIRES_MINUTES * 60 * 1000);
const createResetSessionToken = () => crypto.randomBytes(48).toString("hex");

const clearVerificationState = (user) => {
  user.verificationCode = null;
  user.verificationCodeExpire = null;
};

const clearPasswordResetState = (user) => {
  user.resetCode = null;
  user.resetCodeExpire = null;
  user.resetCodeVerifiedAt = null;
  user.resetSessionTokenHash = null;
  user.resetSessionExpire = null;
};

const clearRefreshState = (user) => {
  user.refreshTokenHash = null;
  user.refreshTokenExpire = null;
};

const matchesHashedValue = (storedHash, submittedValue) => {
  if (!storedHash || !submittedValue) {
    return false;
  }

  const submittedHash = hashValue(submittedValue);

  if (storedHash.length !== submittedHash.length) {
    return false;
  }

  return crypto.timingSafeEqual(Buffer.from(storedHash), Buffer.from(submittedHash));
};

const storeRefreshSession = async (user) => {
  const tokens = issueAuthTokens(user._id.toString());

  user.refreshTokenHash = hashValue(tokens.refreshToken);
  user.refreshTokenExpire = tokens.refreshTokenExpire;
  await user.save();

  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    refreshTokenExpire: tokens.refreshTokenExpire,
  };
};

const buildSessionResponse = (user, tokens) => ({
  accessToken: tokens.accessToken,
  refreshToken: tokens.refreshToken,
  refreshTokenExpire: tokens.refreshTokenExpire,
  refreshStrategy: "httpOnly-cookie",
  user: serializeSessionUser(user),
});

const sendFreshVerificationCode = async (user) => {
  const verificationCode = createOtpCode();
  const previousState = {
    verificationCode: user.verificationCode,
    verificationCodeExpire: user.verificationCodeExpire,
  };

  user.verificationCode = hashValue(verificationCode);
  user.verificationCodeExpire = createOtpExpiry();
  await user.save();

  try {
    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      code: verificationCode,
      expiresInMinutes: env.OTP_EXPIRES_MINUTES,
    });
  } catch (error) {
    user.verificationCode = previousState.verificationCode;
    user.verificationCodeExpire = previousState.verificationCodeExpire;
    await user.save();
    throw error;
  }

  return user.verificationCodeExpire;
};

export const registerUser = async ({ name, email, password }) => {
  const normalizedEmail = normalizeEmail(email);
  const normalizedName = normalizeName(name);
  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser?.isVerified) {
    throw new AppError("An account with this email already exists.", 409, "ACCOUNT_EXISTS");
  }

  if (existingUser && !existingUser.isVerified) {
    await sendFreshVerificationCode(existingUser);
    clearPasswordResetState(existingUser);
    clearRefreshState(existingUser);
    await existingUser.save();

    return {
      statusCode: 200,
      message: "Verification email sent. Please check your inbox.",
      data: {
        email: existingUser.email,
        requiresVerification: true,
      },
    };
  }

  const verificationCode = createOtpCode();
  const user = await User.create({
    name: normalizedName,
    email: normalizedEmail,
    password: await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS),
    isVerified: false,
    verificationCode: hashValue(verificationCode),
    verificationCodeExpire: createOtpExpiry(),
  });

  try {
    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      code: verificationCode,
      expiresInMinutes: env.OTP_EXPIRES_MINUTES,
    });
  } catch (error) {
    await User.deleteOne({ _id: user._id });
    throw error;
  }

  return {
    statusCode: 201,
    message: "Verification email sent. Please check your inbox.",
    data: {
      email: user.email,
      expiresAt: user.verificationCodeExpire,
      requiresVerification: true,
    },
  };
};

export const resendVerificationCode = async ({ email }) => {
  const normalizedEmail = normalizeEmail(email);
  const user = await User.findOne({ email: normalizedEmail });

  if (user && !user.isVerified) {
    await sendFreshVerificationCode(user);
    clearPasswordResetState(user);
    clearRefreshState(user);
    await user.save();
  }

  return {
    statusCode: 200,
    message: GENERIC_RESEND_MESSAGE,
    data: {
      email: normalizedEmail,
    },
  };
};

export const confirmEmailVerification = async ({ email, code }) => {
  const normalizedEmail = normalizeEmail(email);
  const submittedCode = normalizeCode(code);
  const user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    throw new AppError("Invalid or expired verification code.", 400, "INVALID_VERIFICATION_CODE");
  }

  if (user.isVerified) {
    throw new AppError("Email is already verified. Please log in.", 409, "EMAIL_ALREADY_VERIFIED");
  }

  if (!user.verificationCode || !user.verificationCodeExpire) {
    throw new AppError(
      "No active verification request was found. Request a new code and try again.",
      400,
      "VERIFICATION_NOT_STARTED",
    );
  }

  if (user.verificationCodeExpire.getTime() < Date.now()) {
    clearVerificationState(user);
    await user.save();
    throw new AppError(
      "Verification code has expired. Request a new code and try again.",
      400,
      "VERIFICATION_CODE_EXPIRED",
    );
  }

  if (!matchesHashedValue(user.verificationCode, submittedCode)) {
    throw new AppError("Invalid verification code.", 400, "INVALID_VERIFICATION_CODE");
  }

  user.isVerified = true;
  clearVerificationState(user);
  clearPasswordResetState(user);
  clearRefreshState(user);
  await user.save();

  return {
    statusCode: 200,
    message: "Email verified successfully. You can now log in.",
    data: {
      user: serializeProfileUser(user),
    },
  };
};

export const loginUser = async ({ email, password }) => {
  const normalizedEmail = normalizeEmail(email);
  const user = await User.findOne({ email: normalizedEmail }).select("+password");

  if (!user) {
    throw new AppError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    throw new AppError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
  }

  if (!user.isVerified) {
    throw new AppError("Please verify your email first.", 403, "EMAIL_NOT_VERIFIED");
  }

  const tokens = await storeRefreshSession(user);

  return {
    statusCode: 200,
    message: "Login successful.",
    data: buildSessionResponse(user, tokens),
  };
};

export const getAuthenticatedUser = async (userId) => {
  const user = await User.findById(userId);

  if (!user) {
    throw new AppError("Invalid or expired token.", 401, "INVALID_TOKEN");
  }

  return {
    statusCode: 200,
    message: "Authenticated user retrieved successfully.",
    data: {
      user: serializeProfileUser(user),
    },
  };
};

export const sendForgotPasswordCode = async ({ email }) => {
  const normalizedEmail = normalizeEmail(email);
  const user = await User.findOne({ email: normalizedEmail });

  if (!user || !user.isVerified) {
    return {
      statusCode: 200,
      message: GENERIC_RECOVERY_MESSAGE,
      data: {
        email: normalizedEmail,
      },
    };
  }

  const resetCode = createOtpCode();
  user.resetCode = hashValue(resetCode);
  user.resetCodeExpire = createOtpExpiry();
  user.resetCodeVerifiedAt = null;
  user.resetSessionTokenHash = null;
  user.resetSessionExpire = null;
  await user.save();

  try {
    await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      code: resetCode,
      expiresInMinutes: env.OTP_EXPIRES_MINUTES,
    });
  } catch (error) {
    clearPasswordResetState(user);
    await user.save();
    throw error;
  }

  return {
    statusCode: 200,
    message: GENERIC_RECOVERY_MESSAGE,
    data: {
      email: user.email,
      expiresAt: user.resetCodeExpire,
    },
  };
};

export const confirmPasswordResetCode = async ({ email, code }) => {
  const normalizedEmail = normalizeEmail(email);
  const submittedCode = normalizeCode(code);
  const user = await User.findOne({ email: normalizedEmail }).select(
    "+resetSessionTokenHash +resetSessionExpire",
  );

  if (!user || !user.resetCode || !user.resetCodeExpire) {
    throw new AppError("Invalid or expired reset code.", 400, "INVALID_RESET_CODE");
  }

  if (user.resetCodeExpire.getTime() < Date.now()) {
    clearPasswordResetState(user);
    await user.save();
    throw new AppError("Reset code has expired.", 400, "RESET_CODE_EXPIRED");
  }

  if (!matchesHashedValue(user.resetCode, submittedCode)) {
    throw new AppError("Invalid reset code.", 400, "INVALID_RESET_CODE");
  }

  const resetSessionToken = createResetSessionToken();
  user.resetCode = null;
  user.resetCodeExpire = null;
  user.resetCodeVerifiedAt = new Date();
  user.resetSessionTokenHash = hashValue(resetSessionToken);
  user.resetSessionExpire = createResetSessionExpiry();
  await user.save();

  return {
    statusCode: 200,
    message: "Reset code verified successfully.",
    data: {
      email: user.email,
      resetSessionToken,
      resetSessionExpire: user.resetSessionExpire,
    },
  };
};

export const updatePassword = async ({ email, newPassword, resetSessionToken }) => {
  const normalizedEmail = normalizeEmail(email);
  const user = await User.findOne({ email: normalizedEmail }).select(
    "+password +resetSessionTokenHash +resetSessionExpire",
  );

  if (!user || !user.resetSessionTokenHash || !user.resetSessionExpire) {
    throw new AppError("Reset session is invalid or expired.", 400, "RESET_SESSION_EXPIRED");
  }

  if (user.resetSessionExpire.getTime() < Date.now()) {
    clearPasswordResetState(user);
    await user.save();
    throw new AppError("Reset session has expired.", 400, "RESET_SESSION_EXPIRED");
  }

  if (!matchesHashedValue(user.resetSessionTokenHash, resetSessionToken)) {
    throw new AppError("Reset session is invalid or expired.", 400, "RESET_SESSION_EXPIRED");
  }

  user.password = await bcrypt.hash(newPassword, env.BCRYPT_SALT_ROUNDS);
  clearPasswordResetState(user);
  clearRefreshState(user);
  await user.save();

  return {
    statusCode: 200,
    message: "Password reset successfully.",
    data: null,
  };
};

export const refreshUserSession = async ({ refreshToken }) => {
  if (!refreshToken) {
    throw new AppError("Session expired. Please log in again.", 401, "SESSION_EXPIRED");
  }

  const decodedToken = verifyRefreshToken(refreshToken);
  const user = await User.findById(decodedToken.userId).select("+refreshTokenHash +refreshTokenExpire");

  if (!user || !user.refreshTokenHash || !user.refreshTokenExpire) {
    throw new AppError("Session expired. Please log in again.", 401, "SESSION_EXPIRED");
  }

  if (!user.isVerified) {
    clearRefreshState(user);
    await user.save();
    throw new AppError("Please verify your email first.", 403, "EMAIL_NOT_VERIFIED");
  }

  if (user.refreshTokenExpire.getTime() < Date.now()) {
    clearRefreshState(user);
    await user.save();
    throw new AppError("Session expired. Please log in again.", 401, "SESSION_EXPIRED");
  }

  if (!matchesHashedValue(user.refreshTokenHash, refreshToken)) {
    clearRefreshState(user);
    await user.save();
    throw new AppError("Session expired. Please log in again.", 401, "SESSION_EXPIRED");
  }

  const tokens = await storeRefreshSession(user);

  return {
    statusCode: 200,
    message: "Session refreshed successfully.",
    data: buildSessionResponse(user, tokens),
  };
};

export const revokeUserSession = async ({ refreshToken }) => {
  if (!refreshToken) {
    return {
      statusCode: 200,
      message: "Session closed successfully.",
      data: null,
    };
  }

  let decodedToken;

  try {
    decodedToken = verifyRefreshToken(refreshToken, { ignoreExpiration: true });
  } catch {
    return {
      statusCode: 200,
      message: "Session closed successfully.",
      data: null,
    };
  }

  const user = await User.findById(decodedToken.userId).select("+refreshTokenHash +refreshTokenExpire");

  if (!user) {
    return {
      statusCode: 200,
      message: "Session closed successfully.",
      data: null,
    };
  }

  if (user.refreshTokenHash && matchesHashedValue(user.refreshTokenHash, refreshToken)) {
    clearRefreshState(user);
    await user.save();
  }

  return {
    statusCode: 200,
    message: "Session closed successfully.",
    data: null,
  };
};