import { USER_ROLES } from "../models/User.js";
import {
  addToken,
  callNextToken,
  cancelToken,
  completeCurrentToken,
  getQueueSnapshot,
  getTokenByNumber,
  recallCurrentToken,
} from "../services/queueService.js";

function resolveIo(req) {
  return req.app.get("io");
}

export async function getQueueStatus(req, res, next) {
  try {
    const queue = await getQueueSnapshot({
      branchId: req.user?.branchId?._id || req.user?.branchId || null,
    });
    res.json({ success: true, queue });
  } catch (error) {
    next(error);
  }
}

export async function getQueueList(req, res, next) {
  try {
    const queue = await getQueueSnapshot({
      branchId: req.user?.branchId?._id || req.user?.branchId || null,
    });
    res.json(queue.orderedTokens);
  } catch (error) {
    next(error);
  }
}

export async function getMyCounterQueue(req, res, next) {
  try {
    const queue = await getQueueSnapshot({
      counterId: req.user.counterId,
      serviceType: req.user.serviceType,
      branchId: req.user.branchId?._id || req.user.branchId || null,
    });

    res.json({ success: true, queue });
  } catch (error) {
    next(error);
  }
}

export async function createToken(req, res, next) {
  try {
    const isPriority = req.path.includes("priority") || req.body.priority === "high" || req.body.priority === true;
    const result = await addToken(
      {
        customerName: req.body.customerName || req.body.name,
        mobile: req.body.mobile || req.user?.mobile || "",
        serviceType: req.body.serviceType || req.body.service,
        counterId: req.body.counterId,
        branchId: req.body.branchId,
        priority: isPriority ? "high" : "normal",
        customerId: req.user?.role === USER_ROLES.CUSTOMER ? req.user._id : null,
        notes: req.body.notes || req.body.note,
      },
      req.user,
      resolveIo(req),
    );

    res.status(201).json({
      success: true,
      message: "Token created successfully",
      token: result.token,
      queue: result.snapshot,
    });
  } catch (error) {
    next(error);
  }
}

export async function nextToken(req, res, next) {
  try {
    const result = await callNextToken(req.user, resolveIo(req), {
      counterId: req.body.counterId,
      branchId: req.user?.branchId?._id || req.user?.branchId || null,
    });

    res.json({
      success: true,
      message: result.token ? "Next token called successfully" : "No waiting token available",
      token: result.token,
      queue: result.snapshot,
    });
  } catch (error) {
    next(error);
  }
}

export async function recallToken(req, res, next) {
  try {
    const result = await recallCurrentToken(req.user, resolveIo(req), {
      counterId: req.body.counterId,
      branchId: req.user?.branchId?._id || req.user?.branchId || null,
    });

    res.json({
      success: true,
      message: `Recall sent for ${result.token.tokenNumber}`,
      token: result.token,
      queue: result.snapshot,
    });
  } catch (error) {
    next(error);
  }
}

export async function completeToken(req, res, next) {
  try {
    const result = await completeCurrentToken(req.user, resolveIo(req), {
      counterId: req.body.counterId,
      branchId: req.user?.branchId?._id || req.user?.branchId || null,
    });

    res.json({
      success: true,
      message: `${result.token.tokenNumber} completed successfully`,
      token: result.token,
      queue: result.snapshot,
    });
  } catch (error) {
    next(error);
  }
}

export async function getTokenDetails(req, res, next) {
  try {
    const token = await getTokenByNumber(req.params.tokenNumber, {
      branchId: req.user?.branchId?._id || req.user?.branchId || null,
    });

    if (!token) {
      return res.status(404).json({
        success: false,
        message: "Token not found",
      });
    }

    res.json({ success: true, token });
  } catch (error) {
    next(error);
  }
}

export async function deleteToken(req, res, next) {
  try {
    const result = await cancelToken(req.params.tokenNumber, req.user, resolveIo(req), {
      branchId: req.user?.branchId?._id || req.user?.branchId || null,
    });
    res.json({
      success: true,
      message: "Token cancelled successfully",
      token: result.token,
      queue: result.snapshot,
    });
  } catch (error) {
    next(error);
  }
}
