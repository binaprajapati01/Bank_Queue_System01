import mongoose from "mongoose";
import { normalizeServiceType } from "../utils/serviceTypes.js";

export const USER_ROLES = {
  ADMIN: "admin",
  STAFF: "staff",
  CUSTOMER: "customer",
};

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
    },
    mobile: {
      type: String,
      required: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: Object.values(USER_ROLES),
      default: USER_ROLES.CUSTOMER,
      index: true,
    },
    counterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Counter",
      default: null,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      default: null,
      index: true,
    },
    serviceType: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
      index: true,
      validate: {
        validator(value) {
          return !value || Boolean(normalizeServiceType(value));
        },
        message: "Invalid serviceType for user",
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

userSchema.index(
  { counterId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      role: USER_ROLES.STAFF,
      counterId: { $type: "objectId" },
    },
  },
);

userSchema.pre("validate", async function() {
  if (this.serviceType) {
    this.serviceType = normalizeServiceType(this.serviceType);
  }
  if (this.role === USER_ROLES.STAFF && !this.serviceType && this.counterId) {
    throw new Error("Staff users with a counter must also have a valid serviceType");
  }
});

export default mongoose.models.User || mongoose.model("User", userSchema);

