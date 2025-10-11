import express from "express";
import { protect, admin } from "../middlewares/auth.middleware.js";
import { registerForEvent, getRegistrations, cancelRegistration } from "../controllers/registration.controller.js";

const router = express.Router();

router.post("/register/:id", protect, registerForEvent);
router.get("/registrations/:id", protect, admin, getRegistrations);
router.delete("/register/:id/:userId", protect, cancelRegistration);

export default router;

