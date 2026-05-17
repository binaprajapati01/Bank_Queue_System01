import bcrypt from "bcrypt";
import Counter from "../models/Counter.js";
import User, { USER_ROLES } from "../models/User.js";
import { resolveBranchByIfsc } from "../services/branchService.js";
import {
  assignStaffToCounter,
  detachStaffFromCounter,
} from "../services/counterAssignmentService.js";
import { getQueueSnapshot, resetQueue } from "../services/queueService.js";
import { buildSafeUser } from "../utils/auth.js";

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function resolveIo(req) {
  return req.app.get("io");
}

function normalizeBranchId(value) {
  return value?._id || value || null;
}

function normalizeCounterId(value) {
  if (typeof value === "string" && !value.trim()) {
    return null;
  }
  return value || null;
}

async function ensureUniqueUserIdentity({ email, mobile, excludeUserId = null }) {
  const filters = [];
  if (email) filters.push({ email: email.trim().toLowerCase() });
  if (mobile) filters.push({ mobile: mobile.trim() });
  if (!filters.length) return;

  const existing = await User.findOne({
    ...(excludeUserId ? { _id: { $ne: excludeUserId } } : {}),
    $or: filters,
  });

  if (!existing) return;

  if (email && existing.email === email.trim().toLowerCase()) {
    throw createError("A user with this email already exists", 409);
  }
  if (mobile && existing.mobile === mobile.trim()) {
    throw createError("A user with this mobile number already exists", 409);
  }
}

async function resolveManagedUserBranch({
  role, ifsc, counterId, fallbackBranchId = null, allowBranchless = false,
}) {
  let branchId = normalizeBranchId(fallbackBranchId);
  let counter = null;

  if (typeof ifsc === "string" && ifsc.trim()) {
    const branch = await resolveBranchByIfsc(ifsc);
    branchId = normalizeBranchId(branch);
  }

  if (counterId) {
    counter = await Counter.findById(counterId);
    if (!counter) throw createError("Selected counter was not found", 404);
    if (counter.branchId) branchId = normalizeBranchId(counter.branchId);
  }

  if (!allowBranchless && (role === USER_ROLES.STAFF || role === USER_ROLES.ADMIN) && !branchId) {
    throw createError("Staff and admin users must be assigned to a branch");
  }

  return { branchId, counter };
}

async function syncCounterAssignment(user, nextCounterId, nextServiceType) {
  if (user.role !== USER_ROLES.STAFF) {
    user.counterId = null;
    user.serviceType = "";
    await detachStaffFromCounter(user._id);
    return;
  }
  await assignStaffToCounter(user, { counterId: nextCounterId, serviceType: nextServiceType });
}

export async function getAdminDashboard(req, res, next) {
  try {
    const branchId = req.user?.branchId?._id || req.user?.branchId || null;
    const [queue, users, counters] = await Promise.all([
      getQueueSnapshot({ branchId }),
      User.find(branchId ? { branchId } : {}).populate("counterId").populate("branchId").sort({ createdAt: -1 }),
      Counter.find(branchId ? { branchId } : {}).sort({ counterName: 1 }),
    ]);

    const stats = {
      totalUsers: users.filter((u) => u.role === USER_ROLES.CUSTOMER).length,
      totalStaff: users.filter((u) => u.role === USER_ROLES.STAFF).length,
      totalAdmins: users.filter((u) => u.role === USER_ROLES.ADMIN).length,
      activeQueues: queue.counters.filter((c) => c.totalWaiting > 0 || c.currentServing).length,
      customersToday: queue.servedHistory.length + queue.totalWaiting + queue.currentServingList.length,
    };

    res.json({
      success: true,
      stats,
      queue,
      users: users.map(buildSafeUser),
      counters,
      activity: queue.activityLog,
    });
  } catch (error) {
    next(error);
  }
}

export async function getUsers(req, res, next) {
  try {
    const branchId = req.user?.branchId?._id || req.user?.branchId || null;
    const users = await User.find(branchId ? { branchId } : {})
      .populate("counterId").populate("branchId").sort({ createdAt: -1 });
    res.json({ success: true, users: users.map(buildSafeUser) });
  } catch (error) {
    next(error);
  }
}

export async function getCounters(req, res, next) {
  try {
    const branchId = req.user?.branchId?._id || req.user?.branchId || null;
    const counters = await Counter.find(branchId ? { branchId } : {}).sort({ counterName: 1 });
    res.json({ success: true, counters });
  } catch (error) {
    next(error);
  }
}

export async function createManagedUser(req, res, next) {
  try {
    const { name, email, mobile, password, role, counterId, serviceType, ifsc } = req.body;
    const normalizedRole = String(role || "").trim().toLowerCase();

    if (!name || !email || !mobile || !password || !normalizedRole) {
      throw createError("Name, email, mobile, password and role are required");
    }
    if (!Object.values(USER_ROLES).includes(normalizedRole)) {
      throw createError("Invalid role");
    }

    await ensureUniqueUserIdentity({ email, mobile });

    const normalizedCounterId = normalizeCounterId(counterId);
    const { branchId, counter } = await resolveManagedUserBranch({
      role: normalizedRole, ifsc, counterId: normalizedCounterId,
      fallbackBranchId: req.user?.branchId,
    });

    const user = new User({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      mobile: mobile.trim(),
      password: await bcrypt.hash(password, 10),
      role: normalizedRole,
      branchId,
      isActive: true,
    });

    await user.save();

    try {
      await syncCounterAssignment(user, normalizedCounterId, serviceType || counter?.serviceType || "");
      await user.save();
    } catch (error) {
      await User.deleteOne({ _id: user._id });
      throw error;
    }

    const populated = await User.findById(user._id).populate("counterId").populate("branchId");
    res.status(201).json({ success: true, message: "User created successfully", user: buildSafeUser(populated) });
  } catch (error) {
    next(error);
  }
}

export async function updateManagedUser(req, res, next) {
  try {
    const user = await User.findById(req.params.id).populate("counterId").populate("branchId");
    if (!user) throw createError("User not found", 404);

    const originalRole = user.role;
    const nextRole = typeof req.body.role === "string"
      ? String(req.body.role).trim().toLowerCase()
      : user.role;

    if (!Object.values(USER_ROLES).includes(nextRole)) throw createError("Invalid role");

    if (typeof req.body.name === "string") user.name = req.body.name.trim();
    if (typeof req.body.email === "string") user.email = req.body.email.trim().toLowerCase();
    if (typeof req.body.mobile === "string") user.mobile = req.body.mobile.trim();

    await ensureUniqueUserIdentity({ email: user.email, mobile: user.mobile, excludeUserId: user._id });

    if (typeof req.body.isActive !== "undefined") user.isActive = Boolean(req.body.isActive);

    const hasCounterUpdate = Object.prototype.hasOwnProperty.call(req.body, "counterId");
    const hasServiceUpdate = Object.prototype.hasOwnProperty.call(req.body, "serviceType");
    const normalizedCounterId = hasCounterUpdate
      ? normalizeCounterId(req.body.counterId)
      : normalizeCounterId(user.counterId?._id || user.counterId);

    const { branchId } = await resolveManagedUserBranch({
      role: nextRole, ifsc: req.body.ifsc, counterId: normalizedCounterId,
      fallbackBranchId: user.branchId,
      allowBranchless:
        nextRole === USER_ROLES.ADMIN
        && !normalizeBranchId(user.branchId)
        && !(typeof req.body.ifsc === "string" && req.body.ifsc.trim())
        && !normalizedCounterId,
    });

    user.role = nextRole;
    user.branchId = branchId;

    if (typeof req.body.password === "string" && req.body.password.trim()) {
      user.password = await bcrypt.hash(req.body.password.trim(), 10);
    }

    if (hasServiceUpdate || hasCounterUpdate || nextRole !== originalRole || req.body.ifsc) {
      await syncCounterAssignment(user, normalizedCounterId,
        hasServiceUpdate ? req.body.serviceType : user.serviceType);
    }

    await user.save();
    const populated = await User.findById(user._id).populate("counterId").populate("branchId");
    res.json({ success: true, message: "User updated successfully", user: buildSafeUser(populated) });
  } catch (error) {
    next(error);
  }
}

export async function deleteManagedUser(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) throw createError("User not found", 404);
    if (req.user._id.equals(user._id)) throw createError("You cannot delete your own account", 400);

    await detachStaffFromCounter(user._id);
    await user.deleteOne();
    res.json({ success: true, message: "User deleted successfully" });
  } catch (error) {
    next(error);
  }
}

export async function getPendingUsers(req, res, next) {
  try {
    const branchId = req.user?.branchId?._id || req.user?.branchId || null;
    const isSuperAdmin = req.user?.email === "admin@gmail.com";

    const query = {
      isActive: false,
      status: { $ne: "rejected" }, // ✅ rejected users pending list mein na aayein
      role: { $in: [USER_ROLES.STAFF, USER_ROLES.ADMIN] },
    };

    if (!isSuperAdmin) {
      query.branchId = branchId;
      query.role = USER_ROLES.STAFF;
    }

    const users = await User.find(query).populate("branchId").populate("counterId");
    res.json({ success: true, users: users.map(buildSafeUser) });
  } catch (error) {
    next(error);
  }
}

export async function approveUser(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) throw createError("User not found", 404);

    user.isActive = true;
    user.status = "approved"; // ✅ status field set karo
    await user.save();

    res.json({ success: true, message: "User approved successfully" });
  } catch (error) {
    next(error);
  }
}

// ✅ NEW: rejectUser — isActive false rakhta hai, status = rejected set karta hai
export async function rejectUser(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) throw createError("User not found", 404);

    user.isActive = false;
    user.status = "rejected"; // ✅ login pe ye check hoga
    await user.save();

    res.json({ success: true, message: "User rejected successfully" });
  } catch (error) {
    next(error);
  }
}

export async function resetAdminQueue(req, res, next) {
  try {
    const queue = await resetQueue(req.user, resolveIo(req));
    res.json({ success: true, message: "Queue reset successfully", queue });
  } catch (error) {
    next(error);
  }
}