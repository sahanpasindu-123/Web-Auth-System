import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { verifyAccessToken } from "../utils/token.js";

const extractBearerToken = (authorizationHeader = "") => {
  if (!authorizationHeader.startsWith("Bearer ")) {
    return null;
  }

  return authorizationHeader.slice(7).trim();
};

export const protect = asyncHandler(async (req, res, next) => {
  const token = extractBearerToken(req.headers.authorization);

  if (!token) {
    throw new AppError(
      "Authorization token is missing or invalid.",
      401,
      "AUTHORIZATION_REQUIRED",
    );
  }

  const decoded = verifyAccessToken(token);
  const user = await User.findById(decoded.userId);

  if (!user) {
    throw new AppError("Invalid or expired token.", 401, "INVALID_TOKEN");
  }

  if (!user.isVerified) {
    throw new AppError("Please verify your email before continuing.", 403, "EMAIL_NOT_VERIFIED");
  }

  req.user = user;
  next();
});
