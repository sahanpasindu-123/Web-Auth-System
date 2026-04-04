import express from "express";

import {
  forgotPassword,
  getMe,
  login,
  logout,
  refreshToken,
  resendVerification,
  resetPassword,
  signup,
  verifyCode,
  verifyEmail,
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimitMiddleware.js";
import validateBody from "../middleware/validateRequest.js";
import {
  validateEmailCodePayload,
  validateEmailPayload,
  validateLoginPayload,
  validateResetPasswordPayload,
  validateSignupPayload,
} from "../utils/validation.js";

const router = express.Router();

const signupLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyFields: ["email"],
  message: "Too many signup attempts. Please try again in a few minutes.",
});

const loginLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 5,
  keyFields: ["email"],
  message: "Too many login attempts. Please try again shortly.",
});

const verificationLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 10,
  keyFields: ["email"],
  message: "Too many verification attempts. Please wait a moment and try again.",
});

const recoveryLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 6,
  keyFields: ["email"],
  message: "Too many recovery attempts. Please try again later.",
});

const refreshLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 20,
  message: "Too many session refresh attempts. Please log in again.",
});

router.post("/signup", signupLimiter, validateBody(validateSignupPayload), signup);
router.post(
  "/resend-verification",
  verificationLimiter,
  validateBody(validateEmailPayload),
  resendVerification,
);
router.post(
  "/verify-email",
  verificationLimiter,
  validateBody((body) => validateEmailCodePayload(body, "Verification code")),
  verifyEmail,
);
router.post("/login", loginLimiter, validateBody(validateLoginPayload), login);
router.post("/refresh-token", refreshLimiter, refreshToken);
router.post("/logout", logout);
router.get("/me", protect, getMe);
router.post("/forgot-password", recoveryLimiter, validateBody(validateEmailPayload), forgotPassword);
router.post(
  "/verify-code",
  verificationLimiter,
  validateBody((body) => validateEmailCodePayload(body, "Reset code")),
  verifyCode,
);
router.post(
  "/reset-password",
  recoveryLimiter,
  validateBody(validateResetPasswordPayload),
  resetPassword,
);

export default router;