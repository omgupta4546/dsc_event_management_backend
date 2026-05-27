import express from "express";
import { protect, admin } from "../middlewares/auth.middleware.js";
import upload from "../middlewares/multer.js";
import {
  createTeamMember,
  deleteTeamMember,
  getTeamMembers,
  registerTeamMember,
  updateTeamMember,
} from "../controllers/team.controller.js";

const router = express.Router();

router.get("/", getTeamMembers);
router.post("/register", upload.single("profileImage"), registerTeamMember);
router.post("/", protect, admin, upload.single("profileImage"), createTeamMember);
router.put("/:id", protect, admin, upload.single("profileImage"), updateTeamMember);
router.delete("/:id", protect, admin, deleteTeamMember);

export default router;
