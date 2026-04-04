import mongoose from "mongoose";

import app from "./app.js";
import connectDB from "./config/db.js";
import { env } from "./config/env.js";

let server;

const shutdown = (signal, exitCode = 0) => {
  console.log(`Received ${signal}. Shutting down gracefully.`);

  if (!server) {
    process.exit(exitCode);
    return;
  }

  server.close(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(exitCode);
  });
};

const startServer = async () => {
  try {
    const databaseConnected = await connectDB();

    if (!databaseConnected) {
      console.warn("Starting server without an active MongoDB connection.");
    }

    server = app.listen(env.PORT, () => {
      console.log(`Server running on port ${env.PORT}`);
    });

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("unhandledRejection", (error) => {
      console.error("Unhandled rejection:", error);
      shutdown("unhandledRejection", 1);
    });
    process.on("uncaughtException", (error) => {
      console.error("Uncaught exception:", error);
      shutdown("uncaughtException", 1);
    });
  } catch (err) {
    console.error("Error starting server:", err);
    process.exit(1);
  }
};

startServer();
