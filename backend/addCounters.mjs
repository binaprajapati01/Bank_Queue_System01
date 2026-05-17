import mongoose from "mongoose";
import { env } from "./config/env.js";

await mongoose.connect(env.mongoUri);

const Counter = mongoose.models.Counter || (await import("./models/Counter.js")).default;

const newCounters = [
  { counterName: "Withdrawal Counter 1", serviceType: "withdrawal" },
  { counterName: "Fixed Deposit Counter 1", serviceType: "fd" },
  { counterName: "Cheque Counter 1", serviceType: "cheque" },
  { counterName: "Demand Draft Counter 1", serviceType: "dd" },
  { counterName: "KYC Counter 1", serviceType: "kyc" },
  { counterName: "Net Banking Counter 1", serviceType: "netbanking" },
];

for (const c of newCounters) {
  const exists = await Counter.findOne({ counterName: c.counterName });
  if (!exists) {
    await Counter.create(c);
    console.log("Added:", c.counterName);
  } else {
    console.log("Already exists:", c.counterName);
  }
}

console.log("Done!");
process.exit(0);
