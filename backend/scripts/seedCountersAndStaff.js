import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { env } from "../config/env.js";
import Counter from "../models/Counter.js";
import User, { USER_ROLES } from "../models/User.js";
import {
  assignStaffToCounter,
  ensureDefaultCounters,
  fixCounterStaffRelationships,
} from "../services/counterAssignmentService.js";

const defaultCounters = [
  { counterName: "Loan Counter 1", serviceType: "loan" },
  { counterName: "Deposit Counter 1", serviceType: "deposit" },
  { counterName: "Account Counter 1", serviceType: "account" },
  { counterName: "Inquiry Counter 1", serviceType: "inquiry" },
];

async function ensureDefaultStaff() {
  const email = env.defaultStaffEmail.toLowerCase();
  let staff = await User.findOne({ email });

  if (!staff) {
    staff = await User.create({
      name: "Default Staff",
      email,
      mobile: "8888888888",
      password: await bcrypt.hash(env.defaultStaffPassword, 10),
      role: USER_ROLES.STAFF,
      serviceType: env.defaultStaffServiceType,
    });
    console.log(`Created default staff: ${staff.email}`);
  }

  const counter = await assignStaffToCounter(staff, {
    counterId: staff.counterId,
    serviceType: staff.serviceType || env.defaultStaffServiceType,
  });
  await staff.save();

  console.log(`Assigned ${staff.email} -> ${counter.counterName}`);
}

async function run() {
  await mongoose.connect(env.mongoUri);
  await ensureDefaultCounters(defaultCounters);
  await ensureDefaultStaff();

  const logs = await fixCounterStaffRelationships();
  logs.forEach((line) => console.log(line));

  const counters = await Counter.find().populate("staffId").sort({ counterName: 1 });
  counters.forEach((counter) => {
    console.log(`${counter.counterName} [${counter.serviceType}] -> ${counter.staffId?.email || "UNASSIGNED"}`);
  });
}

run()
  .then(async () => {
    await mongoose.disconnect();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error("seedCountersAndStaff failed", error);
    await mongoose.disconnect();
    process.exit(1);
  });
