import { Router } from "express";
import {
  signup,
  verifyOtp,
  login,
  refresh,
  getMe,
} from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

router.post("/signup", signup);
router.post("/verify-otp", verifyOtp);
router.post("/login", login);
router.post("/refresh", refresh);
router.get("/me", authenticate, getMe);

export default router;
