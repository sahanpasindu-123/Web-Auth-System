import { createSuccessResponse } from "../utils/apiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  clearRefreshTokenCookie,
  getRefreshTokenFromRequest,
  setRefreshTokenCookie,
} from "../utils/cookies.js";
import {
  confirmEmailVerification,
  confirmPasswordResetCode,
  getAuthenticatedUser,
  loginUser,
  refreshUserSession,
  registerUser,
  resendVerificationCode,
  revokeUserSession,
  sendForgotPasswordCode,
  updatePassword,
} from "../services/authService.js";

const sendSuccess = (res, result) =>
  res.status(result.statusCode).json(
    createSuccessResponse(result.message, result.data)
  );

const sendSessionSuccess = (res, result) => {
  const responseData = result.data ? { ...result.data } : null;
  const refreshToken = responseData?.refreshToken;
  const refreshTokenExpire = responseData?.refreshTokenExpire;

  if (refreshToken) {
    setRefreshTokenCookie(res, refreshToken, refreshTokenExpire);
    delete responseData.refreshToken;
    delete responseData.refreshTokenExpire;
  }

  res
    .status(result.statusCode)
    .json(createSuccessResponse(result.message, responseData));
};

export const signup = asyncHandler(async (req, res) => {
  console.log("🆕 Signup request:", req.validated.body.email);
  sendSuccess(res, await registerUser(req.validated.body));
});

export const resendVerification = asyncHandler(async (req, res) => {
  console.log("🔁 Resend verification:", req.validated.body.email);
  sendSuccess(res, await resendVerificationCode(req.validated.body));
});

export const verifyEmail = asyncHandler(async (req, res) => {
  console.log("✅ Verify email:", req.validated.body.email);
  sendSuccess(res, await confirmEmailVerification(req.validated.body));
});

export const login = asyncHandler(async (req, res) => {
  console.log("🔐 Login:", req.validated.body.email);
  sendSessionSuccess(res, await loginUser(req.validated.body));
});

export const refreshToken = asyncHandler(async (req, res) => {
  try {
    console.log("🔄 Refresh token request");

    sendSessionSuccess(
      res,
      await refreshUserSession({
        refreshToken: getRefreshTokenFromRequest(req),
      })
    );
  } catch (error) {
    console.error("❌ Refresh token failed:", error.message);
    clearRefreshTokenCookie(res);
    throw error;
  }
});

export const logout = asyncHandler(async (req, res) => {
  console.log("🚪 Logout");

  const result = await revokeUserSession({
    refreshToken: getRefreshTokenFromRequest(req),
  });

  clearRefreshTokenCookie(res);
  sendSuccess(res, result);
});

export const getMe = asyncHandler(async (req, res) => {
  console.log("👤 Get user profile:", req.user._id);
  sendSuccess(res, await getAuthenticatedUser(req.user._id));
});

export const forgotPassword = asyncHandler(async (req, res) => {
  console.log("📧 Forgot password:", req.validated.body.email);
  sendSuccess(res, await sendForgotPasswordCode(req.validated.body));
});

export const verifyCode = asyncHandler(async (req, res) => {
  console.log("🔢 Verify reset code:", req.validated.body.email);
  sendSuccess(res, await confirmPasswordResetCode(req.validated.body));
});

export const resetPassword = asyncHandler(async (req, res) => {
  console.log("🔑 Reset password:", req.validated.body.email);

  const result = await updatePassword(req.validated.body);

  console.log("✅ Password updated successfully for:", req.validated.body.email);

  sendSuccess(res, result);
});