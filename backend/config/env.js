import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({
  path: path.resolve(currentDirectory, "../.env"),
});

const FALLBACK_LOCAL_MONGO_URI = "mongodb://127.0.0.1:27017/door-lock-auth";
const KNOWN_INSECURE_JWT_SECRETS = new Set([
  "replace-with-a-secure-secret",
  "replace-with-a-long-random-secret-at-least-32-characters",
]);
const MIN_JWT_SECRET_LENGTH = 32;

const parsePositiveNumber = (value, fallback, key) => {
  const parsedValue = Number(value ?? fallback);

  if (!Number.isFinite(parsedValue) || parsedValue <= 0) {
    throw new Error(`${key} must be a positive number.`);
  }

  return parsedValue;
};

const parseBoolean = (value, fallback = false) => {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }

  return String(value).trim().toLowerCase() === "true";
};

const getRequiredEnv = (key) => {
  const value = process.env[key]?.trim();

  if (!value) {
    throw new Error(`${key} is not defined in environment variables.`);
  }

  return value;
};

const getOptionalEnv = (key, fallback = "") => process.env[key]?.trim() || fallback;

const parseOrigins = (value) =>
  String(value || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

const isProductionMode = process.env.NODE_ENV?.trim() === "production";

const resolveMongoUri = () => {
  const configuredMongoUri = process.env.MONGO_URI?.trim();

  if (configuredMongoUri) {
    if (!configuredMongoUri.startsWith("mongodb://") && !configuredMongoUri.startsWith("mongodb+srv://")) {
      throw new Error('MONGO_URI must start with "mongodb://" or "mongodb+srv://".');
    }

    return configuredMongoUri;
  }

  if (!isProductionMode) {
    return FALLBACK_LOCAL_MONGO_URI;
  }

  throw new Error("MONGO_URI is not defined in environment variables.");
};

const resolveJwtSecret = () => {
  const jwtSecret = process.env.JWT_SECRET?.trim();

  if (!jwtSecret) {
    throw new Error("JWT_SECRET is not defined in environment variables.");
  }

  if (jwtSecret.length < MIN_JWT_SECRET_LENGTH || KNOWN_INSECURE_JWT_SECRETS.has(jwtSecret)) {
    throw new Error(`JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long and not use a placeholder value.`);
  }

  return jwtSecret;
};

const resolveSameSite = (value) => {
  const normalizedValue = String(value || "lax").trim().toLowerCase();

  if (!["lax", "strict", "none"].includes(normalizedValue)) {
    throw new Error('REFRESH_COOKIE_SAME_SITE must be one of "lax", "strict", or "none".');
  }

  return normalizedValue;
};

const emailLogOnly = parseBoolean(process.env.EMAIL_LOG_ONLY, !isProductionMode);

export const env = Object.freeze({
  NODE_ENV: process.env.NODE_ENV?.trim() || "development",
  PORT: parsePositiveNumber(process.env.PORT, 5000, "PORT"),
  MONGO_URI: resolveMongoUri(),
  JWT_SECRET: resolveJwtSecret(),
  EMAIL_LOG_ONLY: emailLogOnly,
  EMAIL_USER: emailLogOnly ? getOptionalEnv("EMAIL_USER") : getRequiredEnv("EMAIL_USER"),
  EMAIL_PASS: emailLogOnly ? getOptionalEnv("EMAIL_PASS") : getRequiredEnv("EMAIL_PASS"),
  EMAIL_FROM: process.env.EMAIL_FROM?.trim() || process.env.EMAIL_USER?.trim() || "no-reply@example.com",
  SMTP_HOST: getOptionalEnv("SMTP_HOST"),
  SMTP_PORT: parsePositiveNumber(process.env.SMTP_PORT, 587, "SMTP_PORT"),
  SMTP_SECURE: String(process.env.SMTP_SECURE || "false").toLowerCase() === "true",
  CLIENT_ORIGINS: parseOrigins([process.env.CLIENT_ORIGIN, process.env.CLIENT_ORIGINS].filter(Boolean).join(",")),
  ACCESS_TOKEN_EXPIRES_IN: process.env.ACCESS_TOKEN_EXPIRES_IN?.trim() || "15m",
  REFRESH_TOKEN_EXPIRES_IN: process.env.REFRESH_TOKEN_EXPIRES_IN?.trim() || "7d",
  OTP_EXPIRES_MINUTES: parsePositiveNumber(process.env.OTP_EXPIRES_MINUTES, 5, "OTP_EXPIRES_MINUTES"),
  RESET_SESSION_EXPIRES_MINUTES: parsePositiveNumber(
    process.env.RESET_SESSION_EXPIRES_MINUTES,
    10,
    "RESET_SESSION_EXPIRES_MINUTES",
  ),
  BCRYPT_SALT_ROUNDS: parsePositiveNumber(
    process.env.BCRYPT_SALT_ROUNDS,
    12,
    "BCRYPT_SALT_ROUNDS",
  ),
  REFRESH_COOKIE_NAME: getOptionalEnv("REFRESH_COOKIE_NAME", "doorLockRefreshToken"),
  REFRESH_COOKIE_DOMAIN: getOptionalEnv("REFRESH_COOKIE_DOMAIN"),
  REFRESH_COOKIE_SECURE: parseBoolean(process.env.REFRESH_COOKIE_SECURE, isProductionMode),
  REFRESH_COOKIE_SAME_SITE: resolveSameSite(process.env.REFRESH_COOKIE_SAME_SITE),
  DB_RETRY_DELAY_MS: parsePositiveNumber(process.env.DB_RETRY_DELAY_MS, 5000, "DB_RETRY_DELAY_MS"),
  RATE_LIMIT_STORE: getOptionalEnv("RATE_LIMIT_STORE", "memory").toLowerCase(),
  RATE_LIMIT_MEMORY_MAX_KEYS: parsePositiveNumber(
    process.env.RATE_LIMIT_MEMORY_MAX_KEYS,
    5000,
    "RATE_LIMIT_MEMORY_MAX_KEYS",
  ),
});

export const isProduction = env.NODE_ENV === "production";
