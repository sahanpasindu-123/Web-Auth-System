import crypto from "crypto";
import jwt from "jsonwebtoken";

import { env } from "../config/env.js";
import AppError from "./AppError.js";

const signToken = (payload, expiresIn) =>
  jwt.sign(payload, env.JWT_SECRET, {
    expiresIn,
  });

export const hashValue = (value) => crypto.createHash("sha256").update(value).digest("hex");

export const generateAccessToken = (userId) =>
  signToken({ userId, type: "access" }, env.ACCESS_TOKEN_EXPIRES_IN);

export const generateRefreshToken = (userId) =>
  signToken({ userId, type: "refresh" }, env.REFRESH_TOKEN_EXPIRES_IN);

export const getTokenExpiryDate = (token) => {
  const decodedToken = jwt.decode(token);

  if (!decodedToken?.exp) {
    return null;
  }

  return new Date(decodedToken.exp * 1000);
};

const verifyToken = (token, expectedType, options = {}) => {
  try {
    const decodedToken = jwt.verify(token, env.JWT_SECRET, {
      ignoreExpiration: options.ignoreExpiration ?? false,
    });

    if (!decodedToken?.userId || decodedToken?.type !== expectedType) {
      throw new AppError("Invalid or expired token.", 401, "INVALID_TOKEN");
    }

    return decodedToken;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      throw new AppError("Invalid or expired token.", 401, "INVALID_TOKEN");
    }

    throw error;
  }
};

export const verifyAccessToken = (token, options) => verifyToken(token, "access", options);

export const verifyRefreshToken = (token, options) => verifyToken(token, "refresh", options);

export const issueAuthTokens = (userId) => {
  const accessToken = generateAccessToken(userId);
  const refreshToken = generateRefreshToken(userId);

  return {
    accessToken,
    refreshToken,
    refreshTokenExpire: getTokenExpiryDate(refreshToken),
  };
};