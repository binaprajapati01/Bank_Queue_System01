// SIRF YAHI RAKHO — duplicate mat karo
import bcrypt from "bcrypt";
import User, { USER_ROLES } from "../models/User.js";
import { resolveBranchByIfsc } from "../services/branchService.js";
import { buildSafeUser, clearAuthCookie, setAuthCookie, signAuthToken } from "../utils/auth.js";
import { normalizeServiceType } from "../utils/serviceTypes.js";



function normalizeRole(value = "") {
  const normalized = String(value).trim().toLowerCase();
  return Object.values(USER_ROLES).includes(normalized) ? normalized : USER_ROLES.CUSTOMER;
}

export async function register(req, res, next) {
  try {
    const { name, email, mobile, password, ifsc } = req.body;

    if (!name || !email || !mobile || !password) {
      throw createError("Name, email, mobile and password are required");
    }

    const existingUser = await User.findOne({
      $or: [{ email: email.trim().toLowerCase() }, { mobile: mobile.trim() }],
    });

    if (existingUser) {
      throw createError("User already exists", 409);
    }

    const branch = await resolveBranchByIfsc(ifsc);

    const user = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      mobile: mobile.trim(),
      password: await bcrypt.hash(password, 10),
      role: USER_ROLES.CUSTOMER,
      branchId: branch?._id || null,
    });

    const populatedUser = await User.findById(user._id).populate("counterId").populate("branchId");
    const token = signAuthToken(populatedUser);

    clearAuthCookie(res);
    setAuthCookie(res, token);

    res.status(201).json({
      success: true,
      message: "Registered successfully",
      user: buildSafeUser(populatedUser),
      branch: populatedUser.branchId || null,
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { identifier, password, role } = req.body;

    if (!identifier || !password) {
      throw createError("Identifier and password are required");
    }

    const normalizedIdentifier = identifier.trim().toLowerCase();
    const expectedRole = normalizeRole(role);
    const user = await User.findOne({
      $or: [
        { email: normalizedIdentifier },
        { mobile: identifier.trim() },
      ],
    }).populate("counterId").populate("branchId");

    if (!user || user.role !== expectedRole) {
      throw createError("Invalid credentials", 401);
    }

    const passwordMatches = await bcrypt.compare(password, user.password);

    if (!passwordMatches) {
      throw createError("Invalid credentials", 401);
    }

    if (!user.isActive) {
      throw createError("User is inactive", 403);
    }

    if (user.role === USER_ROLES.STAFF && !user.branchId) {
      throw createError("Staff must be assigned to a branch", 400);
    }

    if (user.role === USER_ROLES.STAFF && (!user.counterId || !normalizeServiceType(user.serviceType))) {
      throw createError("Staff account is missing counter or service assignment", 400);
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signAuthToken(user);
    clearAuthCookie(res);
    setAuthCookie(res, token);

    res.json({
      success: true,
      message: "Login successful",
      user: buildSafeUser(user),
      branch: user.branchId || null,
    });
  } catch (error) {
    next(error);
  }
}

export async function logout(req, res) {
  clearAuthCookie(res);
  res.json({
    success: true,
    message: `${req.user?.role || req.body?.role || USER_ROLES.CUSTOMER} logged out successfully`,
  });
}

export async function getProfile(req, res, next) {
  try {
    const user = await User.findById(req.user._id).populate("counterId").populate("branchId");

    if (!user) {
      throw createError("User not found", 404);
    }

    res.json({
      success: true,
      user: buildSafeUser(user),
      branch: user.branchId || null,
    });
  } catch (error) {
    next(error);
  }
}  

export async function staffRegister(req, res, next) {
  try {
    const { name, email, mobile, password, ifsc } = req.body;

    if (!name || !email || !mobile || !password || !ifsc) {
      throw createError("All fields are required");
    }

    const existingUser = await User.findOne({
      $or: [{ email: email.trim().toLowerCase() }, { mobile: mobile.trim() }],
    });

    if (existingUser) {
      throw createError("User already exists with this email or mobile", 409);
    }

    const branch = await resolveBranchByIfsc(ifsc);

    if (!branch) {
      throw createError("Invalid IFSC code", 400);
    }

    await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      mobile: mobile.trim(),
      password: await bcrypt.hash(password, 10),
      role: USER_ROLES.STAFF,
      branchId: branch._id,
      isActive: false,
    });

    res.status(201).json({
      success: true,
      message: "Registration successful! Please wait for admin approval.",
    });
  } catch (error) {
    next(error);
  }
}

export async function adminRegister(req, res, next) {
  try {
    const { name, email, mobile, password, ifsc } = req.body;

    if (!name || !email || !mobile || !password || !ifsc) {
      throw createError("All fields are required");
    }

    const existingUser = await User.findOne({
      $or: [{ email: email.trim().toLowerCase() }, { mobile: mobile.trim() }],
    });

    if (existingUser) {
      throw createError("User already exists with this email or mobile", 409);
    }

    const branch = await resolveBranchByIfsc(ifsc);

    if (!branch) {
      throw createError("Invalid IFSC code", 400);
    }

    await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      mobile: mobile.trim(),
      password: await bcrypt.hash(password, 10),
      role: USER_ROLES.ADMIN,
      branchId: branch._id,
      isActive: false,
    });

    res.status(201).json({
      success: true,
      message: "Registration successful! Please wait for Super Admin approval.",
    });
  } catch (error) {
    next(error);
  }
}