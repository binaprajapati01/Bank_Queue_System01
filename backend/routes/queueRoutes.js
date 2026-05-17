import { Router } from "express";
import {
  completeToken,
  createToken,
  deleteToken,
  getMyCounterQueue,
  getQueueList,
  getQueueStatus,
  getTokenDetails,
  nextToken,
  recallToken,
} from "../controllers/queueController.js";
import { authenticate, optionalAuthenticate } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";
import { USER_ROLES } from "../models/User.js";

const router = Router();
const staffRoles = [USER_ROLES.ADMIN, USER_ROLES.STAFF];

router.get("/", optionalAuthenticate, getQueueList);
router.get("/status", optionalAuthenticate, getQueueStatus);
router.get("/staff", authenticate, authorize(...staffRoles), getMyCounterQueue);
router.get("/token/:tokenNumber", optionalAuthenticate, getTokenDetails);

router.post("/add", optionalAuthenticate, createToken);
router.post("/priority", authenticate, authorize(...staffRoles), createToken);
router.post("/next", authenticate, authorize(...staffRoles), nextToken);
router.post("/recall", authenticate, authorize(...staffRoles), recallToken);
router.post("/complete", authenticate, authorize(...staffRoles), completeToken);

router.delete("/token/:tokenNumber", optionalAuthenticate, deleteToken);

export default router;
