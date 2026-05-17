import mongoose from "mongoose";
import { normalizeServiceType } from "../utils/serviceTypes.js";

export const TOKEN_STATUSES = {
  WAITING: "waiting",
  PRIORITY: "priority",
  SERVING: "serving",
  COMPLETED: "completed",
  RECALLED: "recalled",
};

export const TOKEN_PRIORITIES = {
  NORMAL: "normal",
  HIGH: "high",
};

const tokenSchema = new mongoose.Schema(
  {
    tokenNumber: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      index: true,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    mobile: {
      type: String,
      trim: true,
      default: "",
    },
    serviceType: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
      validate: {
        validator(value) {
          return Boolean(normalizeServiceType(value));
        },
        message: "Invalid token serviceType",
      },
    },
    counterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Counter",
      required: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      default: null,
    },
    status: {
      type: String,
      enum: Object.values(TOKEN_STATUSES),
      default: TOKEN_STATUSES.WAITING,
    },
    priority: {
      type: String,
      enum: Object.values(TOKEN_PRIORITIES),
      default: TOKEN_PRIORITIES.NORMAL,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    calledAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    recalledAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  },
);

tokenSchema.index({ branchId: 1, counterId: 1, status: 1, priority: 1, createdAt: 1 });
tokenSchema.index({ counterId: 1 });
tokenSchema.index({ branchId: 1 });
tokenSchema.index({ status: 1 });
tokenSchema.index({ createdAt: -1 });

tokenSchema.pre("validate", async function() {
  this.serviceType = normalizeServiceType(this.serviceType);

  if (!this.serviceType) {
    throw new Error("Token serviceType is invalid");
  }

  if (this.priority === TOKEN_PRIORITIES.HIGH && this.status === TOKEN_STATUSES.WAITING) {
    this.status = TOKEN_STATUSES.PRIORITY;
  }

  if (this.priority === TOKEN_PRIORITIES.NORMAL && this.status === TOKEN_STATUSES.PRIORITY) {
    this.status = TOKEN_STATUSES.WAITING;
  }

  
});

export default mongoose.models.Token || mongoose.model("Token", tokenSchema);

