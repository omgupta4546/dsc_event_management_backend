import express from "express";
import {
  registerUser,
  loginUser,
  logoutUser,
  googleLogin,
  googleCheck,
  getUserProfile,
  updateUserProfile,
  getAllUsers,
} from "../controllers/user.controller.js";
import { protect, admin } from "../middlewares/auth.middleware.js";
import upload from "../middlewares/multer.js";
import { sendOTP, verifyOTP } from "../controllers/otp.controller.js";
import { otpLimiter } from "../middlewares/rateLimit.js";

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/google-login", googleLogin);
router.post("/google-check", googleCheck);
router.post("/logout", logoutUser);
router.get("/profile", protect, getUserProfile);
router.put("/profile", protect, upload.single("profileImage"), updateUserProfile);
router.get("/all", protect, admin, getAllUsers);

router.post("/send-otp", otpLimiter, sendOTP);
router.post("/verify-otp", verifyOTP);

export default router;

