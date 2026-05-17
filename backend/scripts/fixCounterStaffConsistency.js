import mongoose from "mongoose";
import { env } from "../config/env.js";
import Counter from "../models/Counter.js";
import { fixCounterStaffRelationships } from "../services/counterAssignmentService.js";

async function run() {
  await mongoose.connect(env.mongoUri);

  const before = await Counter.find({
    $or: [{ staffId: null }, { staffId: { $exists: false } }],
  }).sort({ counterName: 1 });

  console.log("Counters with null staffId before repair:");
  before.forEach((counter) => {
    console.log(`- ${counter.counterName} [${counter.serviceType}]`);
  });

  const logs = await fixCounterStaffRelationships();
  logs.forEach((line) => console.log(line));

  const after = await Counter.find().populate("staffId").sort({ counterName: 1 });
  console.log("Final counter to staff mapping:");
  after.forEach((counter) => {
    console.log(`- ${counter.counterName} [${counter.serviceType}] -> ${counter.staffId?.email || "UNASSIGNED"}`);
  });
}

run()
  .then(async () => {
    await mongoose.disconnect();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error("fixCounterStaffConsistency failed", error);
    await mongoose.disconnect();
    process.exit(1);
  });
