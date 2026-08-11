import express from "express";
import { protect, admin } from "../middlewares/auth.middleware.js";
import {
  markAttendance,
  getAttendance,
  getMyAttendance,
} from "../controllers/attendance.controller.js";

const router = express.Router();

// User's own attendance
router.get("/my", protect, getMyAttendance);

// Admin: mark attendance via QR scan
router.post("/mark", protect, admin, markAttendance);

// Admin: get attendance records with filters
router.get("/", protect, admin, getAttendance);

export default router;
