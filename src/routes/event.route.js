import express from "express";
import { protect, admin } from "../middlewares/auth.middleware.js";
import { createEvent, getEvents, getEventById, updateEvent, deleteEvent } from "../controllers/event.controller.js";
import {
  getEventVolunteers,
  addEventVolunteer,
  updateEventVolunteer,
  removeEventVolunteer,
  getEventLeaderboard,
} from "../controllers/volunteer.controller.js";
import upload from "../middlewares/multer.js";
const router = express.Router();

router.post("/", protect, admin, upload.single("bannerImage"), createEvent);
router.get("/", getEvents);
router.get("/:id/volunteers", protect, admin, getEventVolunteers);
router.post("/:id/volunteers", protect, admin, addEventVolunteer);
router.put("/:id/volunteers/:assignmentId", protect, admin, updateEventVolunteer);
router.delete("/:id/volunteers/:assignmentId", protect, admin, removeEventVolunteer);
router.get("/:id/leaderboard", protect, admin, getEventLeaderboard);
router.get("/:id", getEventById);
router.put("/:id", protect, admin, upload.single("bannerImage"), updateEvent);
router.delete("/:id", protect, admin, deleteEvent);

export default router;
