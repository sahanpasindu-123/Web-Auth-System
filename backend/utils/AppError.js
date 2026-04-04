const defaultErrorCode = (statusCode) => {
  if (statusCode === 400) {
    return "BAD_REQUEST";
  }

  if (statusCode === 401) {
    return "UNAUTHORIZED";
  }

  if (statusCode === 403) {
    return "FORBIDDEN";
  }

  if (statusCode === 404) {
    return "NOT_FOUND";
  }

  if (statusCode === 409) {
    return "CONFLICT";
  }

  if (statusCode === 429) {
    return "RATE_LIMITED";
  }

  return "INTERNAL_SERVER_ERROR";
};

class AppError extends Error {
  constructor(message, statusCode = 500, errorCode = defaultErrorCode(statusCode), options = {}) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.isOperational = true;
    this.expose = options.expose ?? statusCode < 500;
  }
}

export default AppError;
