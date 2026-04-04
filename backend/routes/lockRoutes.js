import express from "express";

import { getLock, toggleLock } from "../controllers/lockController.js";
import { protect } from "../middleware/authMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimitMiddleware.js";
import validateBody from "../middleware/validateRequest.js";
import { validateLockTogglePayload } from "../utils/validation.js";

const router = express.Router();

const toggleLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: "Too many lock state changes. Please wait a moment and try again.",
});

router.use(protect);
router.get("/status", getLock);
router.post("/toggle", toggleLimiter, validateBody(validateLockTogglePayload), toggleLock);

export default router;