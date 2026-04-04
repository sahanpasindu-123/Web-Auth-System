import mongoose from "mongoose";

const lockStateSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ["locked", "unlocked"],
      default: "locked",
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

const LockState = mongoose.model("LockState", lockStateSchema);

export default LockState;