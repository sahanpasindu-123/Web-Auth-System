import { isProduction } from "../config/env.js";
import { createErrorResponse } from "../utils/apiResponse.js";
import AppError from "../utils/AppError.js";

const toOperationalError = (error) => {
  if (error instanceof AppError) {
    return error;
  }

  if (error.name === "ValidationError") {
    return new AppError(
      Object.values(error.errors)
        .map(({ message }) => message)
        .join(", "),
      400,
      "INVALID_INPUT",
    );
  }

  if (error.code === 11000) {
    return new AppError("An account with this email already exists.", 409, "ACCOUNT_EXISTS");
  }

  if (error.type === "entity.parse.failed" || (error instanceof SyntaxError && error.status === 400)) {
    return new AppError("Malformed JSON request body.", 400, "INVALID_JSON");
  }

  if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
    return new AppError("Invalid or expired token.", 401, "INVALID_TOKEN");
  }

  return new AppError("Internal server error.", 500, "INTERNAL_SERVER_ERROR", {
    expose: false,
  });
};

export const notFound = (req, res, next) => {
  next(new AppError(`Route not found: ${req.originalUrl}`, 404, "NOT_FOUND"));
};

export const errorHandler = (error, req, res, next) => {
  const normalizedError = toOperationalError(error);
  const statusCode = normalizedError.statusCode || 500;
  const message =
    isProduction && statusCode >= 500
      ? "Internal server error."
      : normalizedError.message || "Internal server error.";

  if (!normalizedError.isOperational || statusCode >= 500) {
    console.error(error);
  }

  res.status(statusCode).json(createErrorResponse(message, normalizedError.errorCode));
};
