import Branch from "../models/Branch.js";
import Counter from "../models/Counter.js";

const DEFAULT_COUNTERS = [
  { counterName: "Loan Counter 1", serviceType: "loan" },
  { counterName: "Deposit Counter 1", serviceType: "deposit" },
  { counterName: "Account Counter 1", serviceType: "account" },
  { counterName: "Inquiry Counter 1", serviceType: "inquiry" },
  { counterName: "Withdrawal Counter 1", serviceType: "withdrawal" },
  { counterName: "FD Counter 1", serviceType: "fd" },
  { counterName: "Cheque Counter 1", serviceType: "cheque" },
  { counterName: "DD Counter 1", serviceType: "dd" },
  { counterName: "KYC Counter 1", serviceType: "kyc" },
  { counterName: "NetBanking Counter 1", serviceType: "netbanking" },
];

async function seedCountersForBranch(branchId) {
  const existing = await Counter.find({ branchId }).select("serviceType");
  const existingTypes = new Set(existing.map((c) => c.serviceType));

  const toInsert = DEFAULT_COUNTERS
    .filter((c) => !existingTypes.has(c.serviceType))
    .map((c) => ({ ...c, branchId, isActive: true }));

  if (toInsert.length > 0) {
    await Counter.insertMany(toInsert, { ordered: false });
  }
}
function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export function normalizeIfsc(value = "") {
  return String(value).trim().toUpperCase();
}

async function fetchBranchDetails(ifsc) {
  let response;

  try {
    response = await fetch(`https://ifsc.razorpay.com/${encodeURIComponent(ifsc)}`);
  } catch {
    throw createError("Unable to verify IFSC right now. Please try again later.", 502);
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw createError("Invalid IFSC", 400);
    }

    throw createError("Unable to verify IFSC right now. Please try again later.", 502);
  }

  const data = await response.json();

  if (!data?.BANK || !data?.BRANCH || !data?.CITY || !data?.IFSC) {
    throw createError("Invalid IFSC", 400);
  }

  return {
    bankName: String(data.BANK).trim(),
    name: String(data.BRANCH).trim(),
    city: String(data.CITY).trim(),
    ifsc: normalizeIfsc(data.IFSC),
  };
}

export async function resolveBranchByIfsc(rawIfsc) {
  const ifsc = normalizeIfsc(rawIfsc);
  if (!ifsc) {
    return null;
  }

  const existingBranch = await Branch.findOne({ ifsc });
  if (existingBranch) {
    await seedCountersForBranch(existingBranch._id); // ✅ existing branch ke missing counters bhi fill ho jaayenge
    return existingBranch;
  }

  const payload = await fetchBranchDetails(ifsc);
  try {
    const branch = await Branch.create(payload);
    await seedCountersForBranch(branch._id); // ✅ naye branch ke saare counters auto-create
    return branch;
  } catch (error) {
    if (error?.code === 11000) {
      const branch = await Branch.findOne({ ifsc: payload.ifsc });
      await seedCountersForBranch(branch._id);
      return branch;
    }
    throw error;
  }
}