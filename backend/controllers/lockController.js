import { createSuccessResponse } from "../utils/apiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import { getLockStatus, toggleLockStatus } from "../services/lockService.js";

const sendSuccess = (res, result) =>
  res.status(result.statusCode).json(createSuccessResponse(result.message, result.data));

export const getLock = asyncHandler(async (req, res) => {
  sendSuccess(res, await getLockStatus());
});

export const toggleLock = asyncHandler(async (req, res) => {
  sendSuccess(
    res,
    await toggleLockStatus({
      status: req.validated.body.status,
      userId: req.user._id,
    }),
  );
});