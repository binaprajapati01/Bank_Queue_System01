import bcrypt from "bcrypt";
import mongoose from "mongoose";
import User, { USER_ROLES } from "../models/User.js";
import {
  assignStaffToCounter,
  ensureDefaultCounters,
  fixCounterStaffRelationships,
} from "../services/counterAssignmentService.js";
import { repairDataIntegrity } from "../services/dataIntegrityService.js";
import { env } from "./env.js";

const defaultCounters = [
  { counterName: "Loan Counter 1",    serviceType: "loan" },
  { counterName: "Deposit Counter 1", serviceType: "deposit" },
  { counterName: "Account Counter 1", serviceType: "account" },
  { counterName: "Inquiry Counter 1", serviceType: "inquiry" },
];

async function seedAdmin() {
  const email = env.defaultAdminEmail.toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) return existing;
  return User.create({
    name: "System Admin",
    email,
    mobile: "9999999999",
    password: await bcrypt.hash(env.defaultAdminPassword, 10),
    role: USER_ROLES.ADMIN,
  });
}

async function seedStaff() {
  const email = env.defaultStaffEmail.toLowerCase();
  let staff = await User.findOne({ email });
  if (!staff) {
    staff = await User.create({
      name: "Default Staff",
      email,
      mobile: "8888888888",
      password: await bcrypt.hash(env.defaultStaffPassword, 10),
      role: USER_ROLES.STAFF,
      serviceType: env.defaultStaffServiceType.toLowerCase(),
    });
  } else {
    if (staff.role !== USER_ROLES.STAFF) staff.role = USER_ROLES.STAFF;
    if (!staff.mobile) staff.mobile = "8888888888";
    await staff.save();
  }
  await assignStaffToCounter(staff, {
    counterId: null,
    serviceType: staff.serviceType || env.defaultStaffServiceType,
  });
  await staff.save();
  return staff;
}

export async function connectDatabase() {
  await mongoose.connect(env.mongoUri);
  await ensureDefaultCounters(defaultCounters);
  await seedAdmin();
  await seedStaff();
  await fixCounterStaffRelationships();
  await repairDataIntegrity();
}
