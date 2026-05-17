import mongoose from "mongoose";
import { env } from "../config/env.js";

const queueTokenSchema = new mongoose.Schema(
  {
    tokenNumber: {
      type: String,
      required: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    service: {
      type: String,
      required: true,
      trim: true,
    },
    priority: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["WAITING", "SERVING", "HELD", "SERVED", "CANCELLED"],
      default: "WAITING",
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    note: {
      type: String,
      trim: true,
      default: "",
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
    calledAt: Date,
    heldAt: Date,
    servedAt: Date,
    notifiedAt: Date,
  },
  { _id: false },
);

const activitySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
    },
    tokenNumber: String,
    message: String,
    actorId: String,
    actorName: String,
    actorRole: String,
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

const queueSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      default: env.queueName,
    },
    tokenPrefix: {
      type: String,
      default: env.tokenPrefix,
    },
    nextTokenNumber: {
      type: Number,
      default: 101,
    },
    normalQueue: {
      type: [queueTokenSchema],
      default: [],
    },
    priorityQueue: {
      type: [queueTokenSchema],
      default: [],
    },
    heldQueue: {
      type: [queueTokenSchema],
      default: [],
    },
    currentServing: {
      type: queueTokenSchema,
      default: null,
    },
    servedHistory: {
      type: [queueTokenSchema],
      default: [],
    },
    activityLog: {
      type: [activitySchema],
      default: [],
    },
    lastResetAt: Date,
  },
  {
    timestamps: true,
  },
);

export default mongoose.models.Queue || mongoose.model("Queue", queueSchema);
