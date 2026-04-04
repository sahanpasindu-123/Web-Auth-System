import LockState from "../models/LockState.js";

const FRONT_DOOR_KEY = "front-door";

const serializeLockState = (lockState) => ({
  status: lockState.status,
  updatedAt: lockState.updatedAt,
  updatedBy: lockState.updatedBy ? lockState.updatedBy.toString() : null,
});

const getOrCreateLockState = async () => {
  const existingLockState = await LockState.findOne({ key: FRONT_DOOR_KEY });

  if (existingLockState) {
    return existingLockState;
  }

  return LockState.create({
    key: FRONT_DOOR_KEY,
    status: "locked",
  });
};

export const getLockStatus = async () => {
  const lockState = await getOrCreateLockState();

  return {
    statusCode: 200,
    message: "Lock status retrieved successfully.",
    data: {
      lock: serializeLockState(lockState),
    },
  };
};

export const toggleLockStatus = async ({ status, userId }) => {
  const lockState = await getOrCreateLockState();

  lockState.status = status || (lockState.status === "locked" ? "unlocked" : "locked");
  lockState.updatedBy = userId;
  await lockState.save();

  return {
    statusCode: 200,
    message: `Door ${lockState.status === "locked" ? "locked" : "unlocked"} successfully.`,
    data: {
      lock: serializeLockState(lockState),
    },
  };
};