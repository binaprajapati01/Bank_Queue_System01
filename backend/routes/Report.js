import { Router } from "express";
import Token, { TOKEN_STATUSES } from "../models/Token.js";
import { formatServiceType, normalizeServiceType } from "../utils/serviceTypes.js";

const router = Router();

function buildDateFilter(query) {
  const { range = "today", startDate, endDate } = query;

  if (range === "custom" && startDate && endDate) {
    return {
      $gte: new Date(`${startDate}T00:00:00.000Z`),
      $lte: new Date(`${endDate}T23:59:59.999Z`),
    };
  }

  const today = new Date();
  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 0, 0, 0, 0));
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 23, 59, 59, 999));

  return { $gte: start, $lte: end };
}

router.get("/summary", async (req, res, next) => {
  try {
    const createdAt = buildDateFilter(req.query);
    const serviceType = normalizeServiceType(req.query.serviceType);
    const match = {
      createdAt,
      ...(serviceType ? { serviceType } : {}),
    };

    const [summary] = await Token.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalTokens: { $sum: 1 },
          completedTokens: {
            $sum: {
              $cond: [{ $eq: ["$status", TOKEN_STATUSES.COMPLETED] }, 1, 0],
            },
          },
          waitingTokens: {
            $sum: {
              $cond: [{ $eq: ["$status", TOKEN_STATUSES.WAITING] }, 1, 0],
            },
          },
          loan: {
            $sum: {
              $cond: [{ $eq: ["$serviceType", "loan"] }, 1, 0],
            },
          },
          deposit: {
            $sum: {
              $cond: [{ $eq: ["$serviceType", "deposit"] }, 1, 0],
            },
          },
          account: {
            $sum: {
              $cond: [{ $eq: ["$serviceType", "account"] }, 1, 0],
            },
          },
          inquiry: {
            $sum: {
              $cond: [{ $eq: ["$serviceType", "inquiry"] }, 1, 0],
            },
          },
        },
      },
    ]);

    res.json({
      success: true,
      summary: summary || {
        totalTokens: 0,
        completedTokens: 0,
        waitingTokens: 0,
        loan: 0,
        deposit: 0,
        account: 0,
        inquiry: 0,
      },
      filters: {
        range: req.query.range || "today",
        startDate: req.query.startDate || "",
        endDate: req.query.endDate || "",
        serviceType: serviceType || "",
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get("/export", async (req, res, next) => {
  try {
    const createdAt = buildDateFilter(req.query);
    const serviceType = normalizeServiceType(req.query.serviceType);
    const format = String(req.query.format || "json").toLowerCase();
    const rows = await Token.find({
      createdAt,
      ...(serviceType ? { serviceType } : {}),
    }).populate("counterId").sort({ createdAt: -1 });

    const serializedRows = rows.map((token) => ({
      tokenNumber: token.tokenNumber,
      serviceType: formatServiceType(token.serviceType),
      status: token.status,
      counterId: token.counterId?._id?.toString() || "",
      counterName: token.counterId?.counterName || "",
      createdAt: token.createdAt,
    }));

    if (format === "csv") {
      const header = "tokenNumber,serviceType,status,counterId,createdAt";
      const lines = serializedRows.map((row) =>
        [row.tokenNumber, row.serviceType, row.status, row.counterId, new Date(row.createdAt).toISOString()].join(","),
      );

      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=queue-report.csv");
      return res.send([header, ...lines].join("\n"));
    }

    return res.json({
      success: true,
      rows: serializedRows,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
