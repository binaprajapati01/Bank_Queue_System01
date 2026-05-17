import { Router } from "express";
import {
  getProfile,
  login,
  logout,
  register,
  staffRegister,
  adminRegister,
 
} from "../controllers/authController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.post("/logout", authenticate, logout);
router.get("/me", authenticate, getProfile);
router.post("/staff/register", staffRegister);
router.post("/admin/register", adminRegister);

export default router;