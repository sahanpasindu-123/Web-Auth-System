import { env } from "../config/env.js";
import { createErrorResponse } from "../utils/apiResponse.js";

const normalizeBodyValue = (value) => {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().toLowerCase();
};

const getClientIp = (req) => {
  const forwardedFor = req.headers["x-forwarded-for"];

  if (typeof forwardedFor === "string" && forwardedFor.trim()) {
    return forwardedFor.split(",")[0].trim();
  }

  return req.ip || req.socket?.remoteAddress || "unknown";
};

const buildKey = (req, keyFields = []) => {
  const parts = [req.method, req.baseUrl, req.path, getClientIp(req)];

  keyFields.forEach((field) => {
    parts.push(`${field}:${normalizeBodyValue(req.body?.[field])}`);
  });

  return parts.join("|");
};

class MemoryRateLimitStore {
  constructor({ maxKeys = env.RATE_LIMIT_MEMORY_MAX_KEYS } = {}) {
    this.maxKeys = maxKeys;
    this.buckets = new Map();
  }

  cleanupExpiredBuckets(now) {
    for (const [key, bucket] of this.buckets.entries()) {
      if (bucket.expiresAt <= now) {
        this.buckets.delete(key);
      }
    }
  }

  async increment(key, windowMs) {
    const now = Date.now();

    if (this.buckets.size >= this.maxKeys) {
      this.cleanupExpiredBuckets(now);
    }

    const bucket = this.buckets.get(key);

    if (!bucket || bucket.expiresAt <= now) {
      const nextBucket = {
        count: 1,
        expiresAt: now + windowMs,
      };

      this.buckets.set(key, nextBucket);

      return {
        count: nextBucket.count,
        expiresAt: nextBucket.expiresAt,
      };
    }

    bucket.count += 1;

    return {
      count: bucket.count,
      expiresAt: bucket.expiresAt,
    };
  }
}

let hasWarnedAboutStore = false;

const createDefaultStore = () => {
  if (env.RATE_LIMIT_STORE !== "memory" && !hasWarnedAboutStore) {
    console.warn(
      `Unsupported RATE_LIMIT_STORE "${env.RATE_LIMIT_STORE}". Falling back to the in-memory rate limiter.`,
    );
    hasWarnedAboutStore = true;
  }

  if (env.RATE_LIMIT_STORE === "memory" && !hasWarnedAboutStore) {
    console.warn(
      "Rate limiting is using the in-memory store. Replace it with a shared store in production deployments.",
    );
    hasWarnedAboutStore = true;
  }

  return new MemoryRateLimitStore();
};

const defaultStore = createDefaultStore();

export const createRateLimiter = ({ windowMs, max, message, keyFields = [], store = defaultStore }) => {
  if (!windowMs || !max) {
    throw new Error("windowMs and max are required to configure the rate limiter.");
  }

  if (!store || typeof store.increment !== "function") {
    throw new Error("A rate limit store with an increment(key, windowMs) method is required.");
  }

  return async (req, res, next) => {
    try {
      const key = buildKey(req, keyFields);
      const bucket = await store.increment(key, windowMs);

      if (bucket.count > max) {
        const retryAfterSeconds = Math.ceil((bucket.expiresAt - Date.now()) / 1000);
        res.setHeader("Retry-After", String(Math.max(retryAfterSeconds, 1)));
        return res
          .status(429)
          .json(
            createErrorResponse(
              message || "Too many requests. Please try again later.",
              "RATE_LIMITED",
            ),
          );
      }

      return next();
    } catch (error) {
      return next(error);
    }
  };
};