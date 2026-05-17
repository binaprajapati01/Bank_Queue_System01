import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { env } from "../config/env.js";
import { extractCookieToken } from "../utils/auth.js";


function extractToken(req) {
  return extractCookieToken(req.headers.cookie || "");
}

export async function authenticate(req, res, next) {
  try {
    const token = extractToken(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication token missing",
      });
    }

    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.sub).populate("counterId").populate("branchId");

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: "User is not authorized",
      });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
}

export async function optionalAuthenticate(req, _res, next) {
  try {
    const token = extractToken(req);

    if (!token) {
      return next();
    }

    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.sub).populate("counterId").populate("branchId");

    if (user?.isActive) {
      req.user = user;
    }
  } catch {
    // Optional auth should not block public flows.
  }

  next();
}
