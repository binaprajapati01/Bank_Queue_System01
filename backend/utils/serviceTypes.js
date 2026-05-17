export const SERVICE_PREFIX_MAP = {
  loan: "L",
  deposit: "D",
  account: "A",
  inquiry: "I",
  withdrawal: "W",
  fd: "F",
  cheque: "C",
  dd: "DD",
  kyc: "K",
  netbanking: "N",
};
export const SERVICE_LABELS = {
  loan: "Loan",
  deposit: "Deposit",
  account: "Account",
  inquiry: "Inquiry",
  withdrawal: "Withdrawal",
  fd: "Fixed Deposit (FD)",
  cheque: "Cheque",
  dd: "Demand Draft (DD)",
  kyc: "KYC Update",
  netbanking: "Net Banking",
};
export function normalizeServiceType(value = "") {
  const normalized = String(value).trim().toLowerCase();
  return SERVICE_PREFIX_MAP[normalized] ? normalized : "";
}
export function getTokenPrefix(serviceType) {
  return SERVICE_PREFIX_MAP[normalizeServiceType(serviceType)] || "A";
}
export function formatServiceType(serviceType) {
  return SERVICE_LABELS[normalizeServiceType(serviceType)] || serviceType || "";
}
