import express from "express";
import { protect, admin } from "../middlewares/auth.middleware.js";
import {
  getPositions,
  getPositionById,
  createPosition,
  updatePosition,
  deletePosition,
  togglePositionStatus,
  applyForPosition,
  updateApplicationStatus,
  deleteApplication,
} from "../controllers/position.controller.js";

const router = express.Router();

// Public route to view positions
router.get("/", getPositions);

// Admin route to get positions with full applicant data
router.get("/admin", protect, admin, getPositions);

// Get single position details
router.get("/:id", getPositionById);

// Admin CRUD & status
router.post("/", protect, admin, createPosition);
router.put("/:id", protect, admin, updatePosition);
router.delete("/:id", protect, admin, deletePosition);
router.patch("/:id/toggle", protect, admin, togglePositionStatus);

// Application routes
router.post("/:id/apply", applyForPosition);
router.patch("/:id/applications/:appId/status", protect, admin, updateApplicationStatus);
router.delete("/:id/applications/:appId", protect, admin, deleteApplication);

export default router;
