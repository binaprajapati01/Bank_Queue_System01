import { createServer } from "node:http";
import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { login, logout, register } from "./controllers/authController.js";
import { createToken, deleteToken, getQueueList } from "./controllers/queueController.js";
import { authenticate, optionalAuthenticate } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import adminRoutes from "./routes/adminRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import queueRoutes from "./routes/queueRoutes.js";
import reportRoutes from "./routes/Report.js";
import { createSocketServer, registerSocketHandlers } from "./socket/index.js";

export function createApp() {
  const app = express();
  const httpServer = createServer(app);
  const io = createSocketServer(httpServer);

  registerSocketHandlers(io);
  app.set("io", io);

  app.use(cors({
    origin: env.clientOrigin,
    credentials: true,
  }));
  app.use(express.json());

  app.use("/api/auth", authRoutes);
  app.use("/api/queue", queueRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/reports", reportRoutes);

  app.use("/auth", authRoutes);
  app.use("/queue", queueRoutes);
  app.use("/admin", adminRoutes);
  app.use("/report", reportRoutes);

  app.post("/login", login);
  app.post("/register", register);
  app.post("/logout", authenticate, logout);
  app.post("/staff/login", (req, res, next) => {
    req.body.role = "staff";
    return login(req, res, next);
  });
  app.post("/admin/login", (req, res, next) => {
    req.body.role = "admin";
    return login(req, res, next);
  });
  app.post("/token", optionalAuthenticate, createToken);
  app.delete("/token/:tokenNumber", optionalAuthenticate, deleteToken);
  app.get("/queue", getQueueList);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, httpServer, io };
}
