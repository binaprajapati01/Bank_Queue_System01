import Counter from "../models/Counter.js";
import Token, { TOKEN_STATUSES } from "../models/Token.js";
import { formatServiceType, normalizeServiceType } from "./serviceTypes.js";

export function serializeToken(token) {
  if (!token) {
    return null;
  }

  const counter = token.counterId;

  return {
    id: token._id,
    tokenNumber: token.tokenNumber,
    customerName: token.customerName,
    mobile: token.mobile,
    serviceType: token.serviceType,
    serviceLabel: formatServiceType(token.serviceType),
    counterId: counter?._id || token.counterId || null,
    counterName: counter?.counterName || "",
    status: token.status,
    priority: token.priority,
    createdAt: token.createdAt,
    updatedAt: token.updatedAt,
    calledAt: token.calledAt,
    completedAt: token.completedAt,
    recalledAt: token.recalledAt,
  };
}

function buildCounterSummary(counter, tokensByCounter, activeByCounter) {
  const waitingTokens = (tokensByCounter[counter._id.toString()] || []).map(serializeToken);
  const activeToken = serializeToken(activeByCounter[counter._id.toString()] || null);

  return {
    counterId: counter._id,
    counterName: counter.counterName,
    serviceType: counter.serviceType,
    serviceLabel: formatServiceType(counter.serviceType),
    currentServing: activeToken,
    nextTokens: waitingTokens.slice(0, 5),
    waitingCount: waitingTokens.filter((token) => token.priority === "normal").length,
    priorityCount: waitingTokens.filter((token) => token.priority === "high").length,
    totalWaiting: waitingTokens.length,
  };
}

function mapByCounter(items = []) {
  return items.reduce((result, item) => {
    const counterId = item.counterId?._id?.toString?.() || item.counterId?.toString?.() || "";
    if (!counterId) {
      return result;
    }

    if (!result[counterId]) {
      result[counterId] = [];
    }

    result[counterId].push(item);
    return result;
  }, {});
}

export async function buildQueueSnapshot(scope = {}) {
  const branchId = scope.branchId?._id || scope.branchId || null;
  const counterQuery = {};

  if (branchId) {
    counterQuery.branchId = branchId;
  }

  if (scope.counterId) {
    counterQuery._id = scope.counterId;
  }

  if (scope.serviceType) {
    counterQuery.serviceType = normalizeServiceType(scope.serviceType);
  }

  const counters = await Counter.find(counterQuery).sort({ counterName: 1 });
  const scopedCounterIds = counters.map((counter) => counter._id);
  const tokenScopeFilter = {
    ...(scope.counterId
      ? { counterId: scope.counterId }
      : scopedCounterIds.length
        ? { counterId: { $in: scopedCounterIds } }
        : branchId
          ? { branchId }
          : {}),
    ...(scope.serviceType ? { serviceType: normalizeServiceType(scope.serviceType) } : {}),
  };

  const [waitingTokens, activeTokens, completedTokens] = await Promise.all([
    Token.find({
      ...tokenScopeFilter,
      status: { $in: [TOKEN_STATUSES.WAITING, TOKEN_STATUSES.PRIORITY] },
    }).populate("counterId").sort({ priority: 1, createdAt: 1 }),
    Token.find({
      ...tokenScopeFilter,
      status: { $in: [TOKEN_STATUSES.SERVING, TOKEN_STATUSES.RECALLED] },
    }).populate("counterId").sort({ updatedAt: -1 }),
    Token.find({
      ...tokenScopeFilter,
      status: TOKEN_STATUSES.COMPLETED,
    }).populate("counterId").sort({ updatedAt: -1 }).limit(20),
  ]);

  const waitingByCounter = mapByCounter(waitingTokens);
  const activeByCounter = activeTokens.reduce((result, token) => {
    const counterId = token.counterId?._id?.toString?.() || "";
    if (counterId && !result[counterId]) {
      result[counterId] = token;
    }
    return result;
  }, {});

  const counterSummaries = counters.map((counter) =>
    buildCounterSummary(counter, waitingByCounter, activeByCounter),
  );

  const orderedTokens = waitingTokens.map(serializeToken);
  const priorityQueue = orderedTokens.filter((token) => token.priority === "high");
  const normalQueue = orderedTokens.filter((token) => token.priority === "normal");
  const currentServingList = activeTokens.map(serializeToken);
  const currentServing = currentServingList[0] || null;
  const servedHistory = completedTokens.map(serializeToken);

  return {
    counters: counterSummaries,
    currentServing,
    currentServingList,
    priorityQueue,
    normalQueue,
    heldQueue: [],
    servedHistory,
    orderedTokens,
    waitingCount: normalQueue.length,
    priorityCount: priorityQueue.length,
    heldCount: 0,
    totalWaiting: orderedTokens.length,
    averageWaitMinutes: orderedTokens.length * 2,
    activityLog: [...currentServingList, ...servedHistory].slice(0, 12).map((token) => ({
      action: token.status,
      tokenNumber: token.tokenNumber,
      message: `${token.tokenNumber} ${token.status}`,
      actorName: token.counterName,
      createdAt: token.updatedAt,
    })),
    updatedAt: new Date().toISOString(),
  };
}
