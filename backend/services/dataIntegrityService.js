import Branch from "../models/Branch.js";
import Counter from "../models/Counter.js";
import Token from "../models/Token.js";
import User, { USER_ROLES } from "../models/User.js";
import { normalizeServiceType } from "../utils/serviceTypes.js";

void Branch;

function normalizeId(value) {
  return value?._id || value || null;
}

async function findBestCounterForToken(token, branchId = null) {
  const serviceType = normalizeServiceType(token.serviceType);

  if (!serviceType) {
    return null;
  }

  const counters = await Counter.find({
    serviceType,
    isActive: true,
    ...(branchId ? { branchId } : { branchId: { $ne: null } }),
  })
    .sort({ staffId: -1, counterName: 1 })
    .limit(2);

  return counters.length === 1 ? counters[0] : null;
}

export async function repairDataIntegrity() {
  const logs = [];
  const users = await User.find().populate("branchId").populate("counterId");
  const usersByMobile = new Map(
    users
      .filter((user) => user.mobile)
      .map((user) => [String(user.mobile).trim(), user]),
  );

  for (const user of users) {
    const userBranchId = normalizeId(user.branchId);
    const counterBranchId = normalizeId(user.counterId?.branchId);

    if (user.role === USER_ROLES.STAFF && !userBranchId && counterBranchId) {
      user.branchId = counterBranchId;
      await user.save();
      logs.push(`Backfilled staff branch for ${user.email}`);
    }

    if (
      user.role === USER_ROLES.STAFF
      && userBranchId
      && counterBranchId
      && String(userBranchId) !== String(counterBranchId)
    ) {
      user.counterId = null;
      user.serviceType = "";
      await user.save();
      logs.push(`Cleared cross-branch counter for ${user.email}`);
    }
  }

  const counters = await Counter.find().populate("staffId");

  for (const counter of counters) {
    const counterBranchId = normalizeId(counter.branchId);
    const staffBranchId = normalizeId(counter.staffId?.branchId);

    if (!counterBranchId && staffBranchId) {
      counter.branchId = staffBranchId;
      await counter.save();
      logs.push(`Backfilled branch for counter ${counter.counterName}`);
    }
  }

  const tokens = await Token.find().populate("counterId").populate("customerId");

  for (const token of tokens) {
    let tokenBranchId = normalizeId(token.branchId);
    let counter = token.counterId || null;

    if (!tokenBranchId) {
      const customerBranchId =
        normalizeId(token.customerId?.branchId)
        || normalizeId(usersByMobile.get(String(token.mobile || "").trim())?.branchId);

      if (customerBranchId) {
        token.branchId = customerBranchId;
        tokenBranchId = customerBranchId;
        logs.push(`Backfilled branch for token ${token.tokenNumber} from customer`);
      }
    }

    if (!counter) {
      counter = await findBestCounterForToken(token, tokenBranchId);

      if (!counter && tokenBranchId) {
        counter = await findBestCounterForToken(token, null);
      }

      if (counter) {
        token.counterId = counter._id;
        logs.push(`Backfilled counter for token ${token.tokenNumber}`);
      }
    }

    const counterBranchId = normalizeId(counter?.branchId);

    if (!tokenBranchId && counterBranchId) {
      token.branchId = counterBranchId;
      tokenBranchId = counterBranchId;
      logs.push(`Backfilled branch for token ${token.tokenNumber} from counter`);
    }

    if (
      tokenBranchId
      && counterBranchId
      && String(tokenBranchId) !== String(counterBranchId)
    ) {
      token.branchId = counterBranchId;
      logs.push(`Aligned token ${token.tokenNumber} branch with counter`);
    }

    if (token.isModified("branchId") || token.isModified("counterId")) {
      await token.save();
    }
  }

  return logs;
}
