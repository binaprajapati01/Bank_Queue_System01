import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export function signAuthToken(user) {
  const branchId = user.branchId?._id || user.branchId || null;

  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      name: user.name,
      email: user.email,
      counterId: user.counterId || null,
      branchId,
      serviceType: user.serviceType || "",
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn },
  );
}

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    secure: env.authCookieSecure,
    sameSite: env.authCookieSameSite,
    path: "/",
  };
}

export function setAuthCookie(res, token) {
  res.cookie(env.authCookieName, token, {
    ...getAuthCookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(env.authCookieName, getAuthCookieOptions());
}

export function extractCookieToken(cookieHeader = "") {
  if (!cookieHeader) {
    return null;
  }

  return cookieHeader
    .split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${env.authCookieName}=`))
    ?.split("=")
    .slice(1)
    .join("=") || null;
}

export function buildSafeUser(user) {
  const branch = user.branchId
    ? {
        id: user.branchId?._id || user.branchId,
        bankName: user.branchId?.bankName || "",
        name: user.branchId?.name || "",
        city: user.branchId?.city || "",
        ifsc: user.branchId?.ifsc || "",
      }
    : null;

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    counterId: user.counterId?._id || user.counterId || null,
    counterName: user.counterId?.counterName || "",
    branchId: branch,
    serviceType: user.serviceType || "",
    isActive: user.isActive,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt || null,
  };
}
