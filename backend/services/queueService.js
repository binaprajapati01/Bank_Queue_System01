import Counter from "../models/Counter.js";
import Token, { TOKEN_PRIORITIES, TOKEN_STATUSES } from "../models/Token.js";
import { sendQueueTurnSms } from "./smsService.js";
import User from "../models/User.js";
import { sendQueueEventEmail } from "./emailService.js";
import { SOCKET_EVENTS } from "../socket/events.js";
import { buildQueueSnapshot, serializeToken } from "../utils/queue.js";
import { formatServiceType, getTokenPrefix, normalizeServiceType } from "../utils/serviceTypes.js";


function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// ✅ FIX: When branchId is given, match BOTH branch-specific AND global (null) documents.
// This ensures counters/tokens seeded without a branchId are still found.
function normalizeBranchId(branchId) {
  return branchId?._id || branchId || null;
}

function buildCounterBranchFilter(branchId) {
  const normalizedBranchId = normalizeBranchId(branchId);
  return normalizedBranchId ? { branchId: normalizedBranchId } : {};
}

async function buildTokenBranchFilter(branchId) {
  const normalizedBranchId = normalizeBranchId(branchId);

  if (!normalizedBranchId) {
    return {};
  }

  const counters = await Counter.find({ branchId: normalizedBranchId }).select("_id").lean();
  const counterIds = counters.map((counter) => counter._id);

  return {
    $or: [
      { branchId: normalizedBranchId },
      ...(counterIds.length ? [{ counterId: { $in: counterIds } }] : []),
    ],
  };
}

function sendQueueTurnSmsSafely(token) {
  if (!token) {
    return;
  }

  void sendQueueTurnSms(token).catch((error) => {
    console.warn(`Failed to send turn SMS for ${token.tokenNumber}: ${error.message}`);
  });
}

export async function getQueueSnapshot(scope = {}) {
  return buildQueueSnapshot(scope);
}

async function resolveCounter(serviceType, counterId, branchId = null) {
  const normalizedServiceType = normalizeServiceType(serviceType);

  if (!normalizedServiceType) {
    throw createError("Invalid service type");
  }

  if (counterId) {
    const counter = await Counter.findOne({
      _id: counterId,
      isActive: true,
      serviceType: normalizedServiceType,
      ...buildCounterBranchFilter(branchId),
    });

    if (!counter) {
      throw createError("Assigned counter was not found", 404);
    }

    return counter;
  }

  const counters = await Counter.find({
    serviceType: normalizedServiceType,
    isActive: true,
    ...buildCounterBranchFilter(branchId),
  }).sort({ counterName: 1 });

  if (!counters.length) {
    throw createError(`No active counter available for ${formatServiceType(normalizedServiceType)}`, 404);
  }

  const counts = await Token.aggregate([
    {
      $match: {
        counterId: { $in: counters.map((counter) => counter._id) },
        status: {
          $in: [
            TOKEN_STATUSES.WAITING,
            TOKEN_STATUSES.PRIORITY,
            TOKEN_STATUSES.SERVING,
            TOKEN_STATUSES.RECALLED,
          ],
        },
      },
    },
    {
      $group: {
        _id: "$counterId",
        total: { $sum: 1 },
      },
    },
  ]);

  const countMap = new Map(counts.map((item) => [item._id.toString(), item.total]));

  return counters
    .slice()
    .sort((left, right) => {
      const leftTotal = countMap.get(left._id.toString()) || 0;
      const rightTotal = countMap.get(right._id.toString()) || 0;

      if (leftTotal === rightTotal) {
        return left.counterName.localeCompare(right.counterName);
      }

      return leftTotal - rightTotal;
    })[0];
}

async function generateUniqueTokenNumber(serviceType) {
  const prefix = getTokenPrefix(serviceType);
  const regex = new RegExp(`^${prefix}(\\d+)$`);
  const lastToken = await Token.findOne({
    serviceType: normalizeServiceType(serviceType),
    tokenNumber: regex,
  }).sort({ createdAt: -1 });

  const lastSequence = lastToken
    ? Number(lastToken.tokenNumber.replace(prefix, "")) || 100
    : 100;

  return `${prefix}${lastSequence + 1}`;
}

async function createTokenDocument(payload) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const tokenNumber = await generateUniqueTokenNumber(payload.serviceType);

    try {
      return await Token.create({
        tokenNumber,
        customerName: payload.customerName,
        mobile: payload.mobile || "",
        serviceType: normalizeServiceType(payload.serviceType),
        counterId: payload.counterId,
        branchId: payload.branchId || null,
        status: payload.priority === TOKEN_PRIORITIES.HIGH
          ? TOKEN_STATUSES.PRIORITY
          : TOKEN_STATUSES.WAITING,
        priority: payload.priority || TOKEN_PRIORITIES.NORMAL,
        customerId: payload.customerId || null,
        notes: payload.notes || "",
      });
    } catch (error) {
      if (error.code !== 11000) {
        throw error;
      }
    }
  }

  throw createError("Unable to generate a unique token number", 500);
}

async function findReusableActiveToken(payload) {
  const identityFilter = payload.customerId
    ? { customerId: payload.customerId }
    : payload.mobile
      ? { mobile: payload.mobile }
      : null;

  if (!identityFilter) {
    return null;
  }

  return Token.findOne({
    ...identityFilter,
    serviceType: normalizeServiceType(payload.serviceType),
    counterId: payload.counterId,
    ...(payload.branchId ? { branchId: payload.branchId } : {}),
    status: {
      $in: [
        TOKEN_STATUSES.WAITING,
        TOKEN_STATUSES.PRIORITY,
        TOKEN_STATUSES.SERVING,
        TOKEN_STATUSES.RECALLED,
      ],
    },
  }).sort({ createdAt: -1 }).populate("counterId");
}

export async function addToken(payload, actor, io) {
  if (!payload?.customerName?.trim()) {
    throw createError("Customer name is required");
  }

  if (!payload?.serviceType?.trim()) {
    throw createError("Service type is required");
  }

  const branchId = payload.branchId || actor?.branchId?._id || actor?.branchId || null;
  const counter = await resolveCounter(payload.serviceType, payload.counterId || actor?.counterId, branchId);
  const tokenPayload = {
    customerName: payload.customerName.trim(),
    mobile: payload.mobile?.trim(),
    serviceType: payload.serviceType,
    counterId: counter._id,
    branchId: counter.branchId || branchId,
    priority: payload.priority || TOKEN_PRIORITIES.NORMAL,
    customerId: payload.customerId,
    notes: payload.notes?.trim(),
  };
  const existingToken = await findReusableActiveToken(tokenPayload);
  const populated = existingToken || await Token.findById(
    (await createTokenDocument(tokenPayload))._id,
  ).populate("counterId");
  const snapshot = await buildQueueSnapshot({
    branchId: counter.branchId || branchId,
  });

  if (!existingToken) {
    io?.emit(SOCKET_EVENTS.TOKEN_CREATED, {
      token: serializeToken(populated),
      snapshot,
    });
    io?.emit(SOCKET_EVENTS.QUEUE_UPDATED, snapshot);
  }

  return { token: serializeToken(populated), snapshot };
}

async function getScopedCounter(actor, overrideCounterId, branchId = null) {
  if (overrideCounterId) {
    const counter = await Counter.findOne({
      _id: overrideCounterId,
      ...buildCounterBranchFilter(branchId || actor?.branchId?._id || actor?.branchId || null),
    });

    if (!counter) {
      throw createError("Counter not found", 404);
    }

    return counter;
  }

  if (!actor?.counterId || !actor?.serviceType) {
    throw createError("Staff counter assignment is missing", 400);
  }

  // ✅ FIX: Don't filter by branchId here — counter may have null branchId
  const counter = await Counter.findOne({
    _id: actor.counterId,
    serviceType: actor.serviceType,
    isActive: true,
    ...buildCounterBranchFilter(branchId || actor?.branchId?._id || actor?.branchId || null),
  });

  if (!counter) {
    throw createError("Assigned counter is not active", 400);
  }

  return counter;
}

export async function callNextToken(actor, io, options = {}) {
  const branchId = options.branchId || actor?.branchId?._id || actor?.branchId || null;
  const counter = await getScopedCounter(actor, options.counterId, branchId);

  await Token.findOneAndUpdate(
    {
      counterId: counter._id,
      status: { $in: [TOKEN_STATUSES.SERVING, TOKEN_STATUSES.RECALLED] },
    },
    {
      status: TOKEN_STATUSES.COMPLETED,
      completedAt: new Date(),
    },
    {
      sort: { updatedAt: -1 },
    },
  );

  const nextToken = await Token.findOneAndUpdate(
    {
      counterId: counter._id,
      serviceType: counter.serviceType,
      status: { $in: [TOKEN_STATUSES.PRIORITY, TOKEN_STATUSES.WAITING] },
    },
    {
      status: TOKEN_STATUSES.SERVING,
      calledAt: new Date(),
    },
    {
      returnDocument: "after",
      sort: { priority: 1, createdAt: 1 },
    },
  ).populate("counterId");

  const snapshot = await buildQueueSnapshot({ branchId });

  if (nextToken) {
    sendQueueTurnSmsSafely(nextToken);

    void (async () => {
      try {
        let userEmail = null;

        if (nextToken.customerId) {
          const user = await User.findById(nextToken.customerId).select("email name");
          userEmail = user?.email || null;
        }

        if (!userEmail && nextToken.mobile) {
          const user = await User.findOne({ mobile: nextToken.mobile }).select("email name");
          userEmail = user?.email || null;
        }

        if (!userEmail && nextToken.email) {
          userEmail = nextToken.email;
        }

        if (!userEmail) {
          console.warn(`No email found for token ${nextToken.tokenNumber}`);
          return;
        }

        await sendQueueEventEmail({
          user: {
            name: nextToken.customerName,
            email: userEmail,
          },
          token: serializeToken(nextToken),
          event: "NEXT",
          message: `Your turn has arrived! Please proceed to the counter.`,
          actor,
        });
      } catch (error) {
        console.warn(`Failed to send turn email for ${nextToken.tokenNumber}: ${error.message}`);
      }
    })();

    io?.emit(SOCKET_EVENTS.TOKEN_CALLED, {
      token: serializeToken(nextToken),
      message: `Token ${nextToken.tokenNumber} please go to ${nextToken.counterId.counterName}`,
      snapshot,
    });
  }

  io?.emit(SOCKET_EVENTS.QUEUE_UPDATED, snapshot);

  return { token: nextToken ? serializeToken(nextToken) : null, snapshot };
}

export async function recallCurrentToken(actor, io, options = {}) {
  const branchId = options.branchId || actor?.branchId?._id || actor?.branchId || null;
  const counter = await getScopedCounter(actor, options.counterId, branchId);
  const token = await Token.findOneAndUpdate(
    {
      counterId: counter._id,
      status: { $in: [TOKEN_STATUSES.SERVING, TOKEN_STATUSES.RECALLED] },
    },
    {
      status: TOKEN_STATUSES.RECALLED,
      recalledAt: new Date(),
    },
    {
      returnDocument: "after",
      sort: { updatedAt: -1 },
    },
  ).populate("counterId");

  if (!token) {
    throw createError("No token to recall", 404);
  }

  const snapshot = await buildQueueSnapshot({ branchId });
  io?.emit(SOCKET_EVENTS.TOKEN_UPDATED, {
    token: serializeToken(token),
    message: `Token ${token.tokenNumber} please go to ${token.counterId.counterName}`,
    snapshot,
  });
  io?.emit(SOCKET_EVENTS.QUEUE_UPDATED, snapshot);

  return { token: serializeToken(token), snapshot };
}

export async function completeCurrentToken(actor, io, options = {}) {
  const branchId = options.branchId || actor?.branchId?._id || actor?.branchId || null;
  const counter = await getScopedCounter(actor, options.counterId, branchId);
  const token = await Token.findOneAndUpdate(
    {
      counterId: counter._id,
      status: { $in: [TOKEN_STATUSES.SERVING, TOKEN_STATUSES.RECALLED] },
    },
    {
      status: TOKEN_STATUSES.COMPLETED,
      completedAt: new Date(),
    },
    {
      returnDocument: "after",
      sort: { updatedAt: -1 },
    },
  ).populate("counterId");

  if (!token) {
    throw createError("No active token to complete", 404);
  }

  const snapshot = await buildQueueSnapshot({ branchId });
  io?.emit(SOCKET_EVENTS.TOKEN_UPDATED, {
    token: serializeToken(token),
    snapshot,
  });
  io?.emit(SOCKET_EVENTS.QUEUE_UPDATED, snapshot);

  return { token: serializeToken(token), snapshot };
}

export async function cancelToken(tokenNumber, actor, io, options = {}) {
  const branchId = options.branchId || actor?.branchId?._id || actor?.branchId || null;
  const tokenBranchFilter = await buildTokenBranchFilter(branchId);
  const token = await Token.findOne({
    tokenNumber,
    ...tokenBranchFilter,
  }).populate("counterId");

  if (!token) {
    throw createError("Token not found", 404);
  }

  const canDelete = actor?.role === "admin"
    || actor?.role === "staff"
    || (actor?._id && token.customerId?.toString() === actor._id.toString())
    || !actor;

  if (!canDelete) {
    throw createError("You do not have permission to cancel this token", 403);
  }

  await token.deleteOne();

  const snapshot = await buildQueueSnapshot({ branchId });
  io?.emit(SOCKET_EVENTS.TOKEN_UPDATED, {
    token: {
      ...serializeToken(token),
      status: "cancelled",
    },
    snapshot,
  });
  io?.emit(SOCKET_EVENTS.QUEUE_UPDATED, snapshot);

  return { token: serializeToken(token), snapshot };
}

export async function resetQueue(actor, io) {
  if (actor?.role !== "admin") {
    throw createError("Only admins can reset the queue", 403);
  }

  const branchId = actor?.branchId?._id || actor?.branchId || null;
  await Token.deleteMany(await buildTokenBranchFilter(branchId));
  const snapshot = await buildQueueSnapshot({ branchId });
  io?.emit(SOCKET_EVENTS.QUEUE_UPDATED, snapshot);
  return snapshot;
}

export async function getTokenByNumber(tokenNumber, scope = {}) {
  const tokenBranchFilter = await buildTokenBranchFilter(scope.branchId);
  const token = await Token.findOne({
    tokenNumber,
    ...tokenBranchFilter,
  }).populate("counterId");
  return token ? serializeToken(token) : null;
}
