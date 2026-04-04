import AppError from "./AppError.js";

const fallbackSecurityHeaders = (req, res, next) => {
  res.setHeader("X-DNS-Prefetch-Control", "off");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  next();
};

export const loadSecurityMiddleware = async () => {
  try {
    const module = await import("helmet");
    const helmet = module.default;

    return helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    });
  } catch (error) {
    if (error.code !== "ERR_MODULE_NOT_FOUND") {
      throw new AppError("Failed to initialize security middleware.", 500, "SECURITY_INIT_FAILED");
    }

    console.warn("helmet is not installed yet. Using fallback security headers.");
    return fallbackSecurityHeaders;
  }
};
