import mongoose from "mongoose";
import { env } from "../config/env.js";
import Branch from "../models/Branch.js";
import User, { USER_ROLES } from "../models/User.js";

async function run() {
  await mongoose.connect(env.mongoUri);

  const branch = await Branch.findOne().sort({ createdAt: 1 });

  if (!branch) {
    throw new Error("No branch found to assign");
  }

  const result = await User.updateMany(
    {
      role: { $in: [USER_ROLES.ADMIN, USER_ROLES.STAFF] },
      $or: [{ branchId: null }, { branchId: { $exists: false } }],
    },
    {
      $set: { branchId: branch._id },
    },
  );

  console.log(`Assigned branch ${branch.ifsc} to ${result.modifiedCount} users`);
}

run()
  .then(async () => {
    await mongoose.disconnect();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error("assignBranchToUsers failed", error);
    await mongoose.disconnect();
    process.exit(1);
  });
