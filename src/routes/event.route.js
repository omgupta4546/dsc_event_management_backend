import express from "express";
import { protect, admin } from "../middlewares/auth.middleware.js";
import { createEvent, getEvents, getEventById, updateEvent, deleteEvent } from "../controllers/event.controller.js";

const router = express.Router();

router.post("/", protect, admin, createEvent);
router.get("/", getEvents);
router.get("/:id", getEventById);
router.put("/:id", protect, admin, updateEvent);
router.delete("/:id", protect, admin, deleteEvent);

export default router;

