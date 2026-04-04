import cors from "cors";
import express from "express";

import { getDatabaseStatus } from "./config/db.js";
import { env, isProduction } from "./config/env.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import authRoutes from "./routes/authRoutes.js";
import lockRoutes from "./routes/lockRoutes.js";
import AppError from "./utils/AppError.js";
import { loadSecurityMiddleware } from "./utils/securityHeaders.js";

const app = express();
const securityMiddleware = await loadSecurityMiddleware();
const allowedOrigins =
  env.CLIENT_ORIGINS.length > 0
    ? env.CLIENT_ORIGINS
    : isProduction
      ? []
      : ["http://localhost:5173"];

app.disable("x-powered-by");
app.set("trust proxy", 1);

const corsOptions = {
  origin(origin, callback) {
    if (!origin) {
      callback(null, true);
      return;
    }

    if (allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(new AppError("Request origin is not allowed by CORS policy.", 403, "CORS_BLOCKED"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};
const corsMiddleware = cors(corsOptions);

app.use(securityMiddleware);
app.use(corsMiddleware);
app.options("*", corsMiddleware);
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: false }));

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Door Lock auth backend is running.",
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Auth service is healthy.",
    data: {
      environment: env.NODE_ENV,
      uptime: Math.round(process.uptime()),
      database: getDatabaseStatus(),
    },
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/lock", lockRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
