import mongoose from "mongoose";

import { env } from "./env.js";

mongoose.set("strictQuery", true);

const READY_STATE_MAP = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

let connectionPromise = null;
let reconnectTimer = null;
let listenersAttached = false;

export const getDatabaseStatus = () => READY_STATE_MAP[mongoose.connection.readyState] || "unknown";

const scheduleReconnect = () => {
  if (reconnectTimer) {
    return;
  }

  console.warn(`MongoDB unavailable. Retrying in ${env.DB_RETRY_DELAY_MS}ms.`);

  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    void connectDB();
  }, env.DB_RETRY_DELAY_MS);
};

const attachConnectionListeners = () => {
  if (listenersAttached) {
    return;
  }

  listenersAttached = true;

  mongoose.connection.on("connected", () => {
    console.log("MongoDB connected successfully.");
  });

  mongoose.connection.on("error", (error) => {
    console.error("MongoDB connection error:", error.message);
  });

  mongoose.connection.on("disconnected", () => {
    console.warn("MongoDB disconnected.");
    scheduleReconnect();
  });
};

const connectDB = async () => {
  attachConnectionListeners();

  if (mongoose.connection.readyState === 1) {
    return true;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = mongoose
    .connect(env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
    })
    .then(() => true)
    .catch((error) => {
      console.error("Failed to connect to MongoDB:", error.message);
      scheduleReconnect();
      return false;
    })
    .finally(() => {
      connectionPromise = null;
    });

  return connectionPromise;
};

export default connectDB;