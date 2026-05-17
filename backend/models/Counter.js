import mongoose from "mongoose";
import { normalizeServiceType } from "../utils/serviceTypes.js";

const counterSchema = new mongoose.Schema(
  {
    counterName: {
      type: String,
      required: true,
      trim: true,
    },
    serviceType: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      default: null,
      index: true,
    },
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

counterSchema.index({ counterName: 1, branchId: 1 }, { unique: true });
counterSchema.index(
  { staffId: 1 },
  {
    unique: true,
    partialFilterExpression: { staffId: { $type: "objectId" } },
  },
);

counterSchema.pre("validate", async function() {
  this.serviceType = normalizeServiceType(this.serviceType);
  if (!this.serviceType) {
    throw new Error("Counter serviceType is invalid");
  }
});


export default mongoose.models.Counter || mongoose.model("Counter", counterSchema);
