import { Router } from "express";
import {
  createManagedUser,
  deleteManagedUser,
  getAdminDashboard,
  getCounters,
  getUsers,
  resetAdminQueue,
  updateManagedUser,
  getPendingUsers,
  approveUser,
  rejectUser, // ✅ new
} from "../controllers/adminController.js";
import { authenticate } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";
import { USER_ROLES } from "../models/User.js";

const router = Router();
router.use(authenticate, authorize(USER_ROLES.ADMIN));

router.get("/dashboard", getAdminDashboard);
router.get("/users", getUsers);
router.get("/counters", getCounters);
router.post("/users", createManagedUser);
router.patch("/users/:id", updateManagedUser);
router.delete("/users/:id", deleteManagedUser);
router.post("/reset-queue", resetAdminQueue);
router.get("/pending", getPendingUsers);
router.patch("/users/:id/approve", approveUser);
router.patch("/users/:id/reject", rejectUser); // ✅ new

export default router;