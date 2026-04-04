import AppError from "./AppError.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTROL_CHARACTERS_REGEX = /[\u0000-\u001F\u007F]/g;

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_BYTES = 72;
export const MIN_NAME_LENGTH = 2;
export const MAX_NAME_LENGTH = 50;
export const OTP_CODE_LENGTH = 6;

const sanitizeString = (value) =>
  value.replace(/</g, "").replace(/>/g, "").replace(CONTROL_CHARACTERS_REGEX, "").trim();

const requireString = (value, label) => {
  if (typeof value !== "string") {
    throw new AppError(`${label} must be a string.`, 400, "INVALID_INPUT");
  }

  return value;
};

export const normalizeEmail = (email) =>
  sanitizeString(requireString(email, "Email")).toLowerCase();

export const normalizeName = (name) =>
  sanitizeString(requireString(name, "Name")).replace(/\s+/g, " ");

export const normalizeCode = (code) =>
  sanitizeString(requireString(code, "Code"));

export const ensureValidEmail = (email) => {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    throw new AppError("Email is required.", 400, "INVALID_INPUT");
  }

  if (!EMAIL_REGEX.test(normalizedEmail)) {
    throw new AppError("Please provide a valid email address.", 400, "INVALID_EMAIL");
  }

  return normalizedEmail;
};

export const ensureValidPassword = (password, label = "Password") => {
  const normalizedPassword = requireString(password, label);

  if (!normalizedPassword) {
    throw new AppError(`${label} is required.`, 400, "INVALID_INPUT");
  }

  if (normalizedPassword.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(
      `${label} must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
      400,
      "WEAK_PASSWORD",
    );
  }

  // ✅ STRONG PASSWORD VALIDATION (ADDED)
  const strongPasswordRegex =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()\-_=+{};:,<.>]).+$/;

  if (!/(?=.*[a-z])/.test(normalizedPassword)) {
    throw new AppError(
      `${label} must include a lowercase letter.`,
      400,
      "WEAK_PASSWORD"
    );
  }
  if (!/(?=.*[A-Z])/.test(normalizedPassword)) {
    throw new AppError(
      `${label} must include an uppercase letter.`,
      400,
      "WEAK_PASSWORD"
    );
  }
  if (!/(?=.*\d)/.test(normalizedPassword)) {
    throw new AppError(
      `${label} must include a number.`,
      400,
      "WEAK_PASSWORD"
    );
  }
  if (!/(?=.*[@$!%*?&#^()\-_=+{};:,<.>])/.test(normalizedPassword)) {
    throw new AppError(
      `${label} must include a special character.`,
      400,
      "WEAK_PASSWORD"
    );
  }

  if (Buffer.byteLength(normalizedPassword, "utf8") > MAX_PASSWORD_BYTES) {
    throw new AppError(
      `${label} must not exceed ${MAX_PASSWORD_BYTES} bytes.`,
      400,
      "INVALID_INPUT",
    );
  }

  return normalizedPassword;
};

export const ensureValidName = (name) => {
  const normalizedName = normalizeName(name);

  if (!normalizedName) {
    throw new AppError("Name is required.", 400, "INVALID_INPUT");
  }

  if (
    normalizedName.length < MIN_NAME_LENGTH ||
    normalizedName.length > MAX_NAME_LENGTH
  ) {
    throw new AppError(
      `Name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`,
      400,
      "INVALID_INPUT",
    );
  }

  return normalizedName;
};

export const ensureValidOtpCode = (code, label = "Code") => {
  const normalizedCode = normalizeCode(code);

  if (!normalizedCode) {
    throw new AppError(`${label} is required.`, 400, "INVALID_INPUT");
  }

  if (!new RegExp(`^\\d{${OTP_CODE_LENGTH}}$`).test(normalizedCode)) {
    throw new AppError(
      `${label} must be a ${OTP_CODE_LENGTH}-digit number.`,
      400,
      "INVALID_INPUT",
    );
  }

  return normalizedCode;
};

export const ensureValidToken = (token, label = "Token") => {
  const normalizedToken = sanitizeString(requireString(token, label));

  if (!normalizedToken) {
    throw new AppError(`${label} is required.`, 400, "INVALID_INPUT");
  }

  return normalizedToken;
};

export const validateSignupPayload = (body = {}) => ({
  name: ensureValidName(body.name),
  email: ensureValidEmail(body.email),
  password: ensureValidPassword(body.password),
});

export const validateLoginPayload = (body = {}) => ({
  email: ensureValidEmail(body.email),
  password: ensureValidPassword(body.password),
});

export const validateEmailCodePayload = (body = {}, label = "Code") => ({
  email: ensureValidEmail(body.email),
  code: ensureValidOtpCode(body.code, label),
});

export const validateEmailPayload = (body = {}) => ({
  email: ensureValidEmail(body.email),
});

export const validateResetPasswordPayload = (body = {}) => ({
  email: ensureValidEmail(body.email),
  newPassword: ensureValidPassword(body.newPassword, "New password"),
  resetSessionToken: ensureValidToken(
    body.resetSessionToken,
    "Reset session token"
  ),
});

export const validateRefreshTokenPayload = (body = {}) => ({
  refreshToken: ensureValidToken(body.refreshToken, "Refresh token"),
});

export const validateLockTogglePayload = (body = {}) => {
  if (
    body.status === undefined ||
    body.status === null ||
    body.status === ""
  ) {
    return {};
  }

  const normalizedStatus = sanitizeString(
    requireString(body.status, "Status")
  ).toLowerCase();

  if (!["locked", "unlocked"].includes(normalizedStatus)) {
    throw new AppError(
      "Status must be either locked or unlocked.",
      400,
      "INVALID_LOCK_STATUS"
    );
  }

  return {
    status: normalizedStatus,
  };
};