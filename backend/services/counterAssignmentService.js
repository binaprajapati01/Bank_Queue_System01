import Counter from "../models/Counter.js";
import User, { USER_ROLES } from "../models/User.js";
import { normalizeServiceType } from "../utils/serviceTypes.js";

const DEFAULT_COUNTER_NAMES = {
  loan: "Loan Counter",
  deposit: "Deposit Counter",
  account: "Account Counter",
  inquiry: "Inquiry Counter",
};

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function buildBranchFilter(branchId) {
  const normalizedBranchId = branchId?._id || branchId || null;
  return normalizedBranchId ? { branchId: normalizedBranchId } : {};
}

function ensureStaffRole(user) {
  if (user.role !== USER_ROLES.STAFF) {
    throw createError("Counter assignment is only supported for staff users", 400);
  }
}

// FIX 3: Use findOneAndUpdate with upsert instead of bare create — safe on retries/restarts
async function createCounterForService(serviceType, branchId = null) {
  const normalizedServiceType = normalizeServiceType(serviceType) || "inquiry";
  const baseName = DEFAULT_COUNTER_NAMES[normalizedServiceType] || "Service Counter";
  const totalForService = await Counter.countDocuments({
    serviceType: normalizedServiceType,
    ...buildBranchFilter(branchId),
  });

  const counterName = `${baseName} ${totalForService + 1}`;

  return Counter.findOneAndUpdate(
    { counterName, branchId: branchId || null },
    {
      $setOnInsert: {
        counterName,
        serviceType: normalizedServiceType,
        branchId: branchId || null,
        isActive: true,
      },
    },
    { upsert: true, returnDocument: "after" }
  );
}

export async function assignStaffToCounter(user, options = {}) {
  ensureStaffRole(user);

  const requestedServiceType = normalizeServiceType(options.serviceType || user.serviceType);
  const requestedCounterId = options.counterId || user.counterId || null;

  let counter = null;

  if (requestedCounterId) {
    counter = await Counter.findOne({
      _id: requestedCounterId,
      ...buildBranchFilter(user.branchId),
    });

    // FIX 1: Instead of crashing, fall back to auto-assignment if counter is stale/missing
    if (!counter) {
      user.counterId = null;
    } else if (requestedServiceType && counter.serviceType !== requestedServiceType) {
      throw createError("Counter does not match the selected service type", 400);
    }
  }

  // Auto-find or create counter if none resolved above
  if (!counter) {
    const serviceType = requestedServiceType;
    const availableCounterQuery = {
      isActive: true,
      $or: [
        { staffId: null },
        { staffId: { $exists: false } },
        { staffId: user._id }, // FIX 2: reclaim own counter on restart
      ],
      ...buildBranchFilter(user.branchId),
      ...(serviceType ? { serviceType } : {}),
    };

    counter = await Counter.findOne(availableCounterQuery).sort({ counterName: 1 });

    if (!counter) {
      counter = await createCounterForService(
        serviceType || "inquiry",
        user.branchId?._id || user.branchId || null
      );
    }
  }

  await Counter.updateMany(
    {
      staffId: user._id,
      _id: { $ne: counter._id },
    },
    { $set: { staffId: null } },
  );

  const previousOccupant =
    counter.staffId && counter.staffId.toString() !== user._id.toString()
      ? await User.findById(counter.staffId)
      : null;

  if (previousOccupant?.role === USER_ROLES.STAFF) {
    previousOccupant.counterId = null;
    previousOccupant.serviceType = "";
    await previousOccupant.save();
  }

  counter.staffId = user._id;
  counter.serviceType = normalizeServiceType(counter.serviceType);
  counter.branchId = user.branchId?._id || user.branchId || counter.branchId || null;
  await counter.save();

  user.counterId = counter._id;
  user.serviceType = counter.serviceType;

  return counter;
}

export async function detachStaffFromCounter(userId) {
  await Counter.updateMany({ staffId: userId }, { $set: { staffId: null } });
}

export async function fixCounterStaffRelationships() {
  const staffUsers = await User.find({ role: USER_ROLES.STAFF }).sort({ createdAt: 1 });
  const counters = await Counter.find().sort({ counterName: 1 });
  const logs = [];
  const assignedStaffIds = new Set();

  for (const counter of counters) {
    if (counter.staffId) {
      const staff = staffUsers.find(
        (item) => item._id.toString() === counter.staffId.toString()
      );

      if (staff) {
        staff.counterId = counter._id;
        staff.serviceType = counter.serviceType;
        await staff.save();
        assignedStaffIds.add(staff._id.toString());
        logs.push(`Kept ${staff.email} -> ${counter.counterName}`);
        continue;
      }

      counter.staffId = null;
      await counter.save();
      logs.push(`Cleared invalid staff link on ${counter.counterName}`);
    }
  }

  for (const staff of staffUsers) {
    if (assignedStaffIds.has(staff._id.toString())) {
      continue;
    }

    const counter = await assignStaffToCounter(staff, {
      counterId: staff.counterId || null,
      serviceType: staff.serviceType || "inquiry",
    });

    await staff.save();
    assignedStaffIds.add(staff._id.toString());
    logs.push(`Assigned ${staff.email} -> ${counter.counterName}`);
  }

  const nullStaffCounters = await Counter.find({
    $or: [{ staffId: null }, { staffId: { $exists: false } }],
  }).sort({ counterName: 1 });

  for (const counter of nullStaffCounters) {
    logs.push(`Counter without staff remains available: ${counter.counterName}`);
  }

  return logs;
}

// FIX 3: Use findOneAndUpdate with upsert instead of bare create — safe on repeated restarts
export async function ensureDefaultCounters(defaultCounters = []) {
  const counters = [];

  for (const counter of defaultCounters) {
    const saved = await Counter.findOneAndUpdate(
      {
        counterName: counter.counterName,
        branchId: counter.branchId || null,
      },
      {
        $setOnInsert: {
          counterName: counter.counterName,
          serviceType: normalizeServiceType(counter.serviceType),
          branchId: counter.branchId || null,
          isActive: true,
        },
      },
      { upsert: true, returnDocument: "after" }
    );
    counters.push(saved);
  }

  return counters;
}
