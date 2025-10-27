import express from "express";
import { protect, admin } from "../middlewares/auth.middleware.js";
import { registerForEvent, getRegistrations, cancelRegistration, getRegistrationsByUserId } from "../controllers/registration.controller.js";

const router = express.Router();


router.post("/register/:eventId", protect, registerForEvent);
router.get("/", protect, admin, getRegistrations); 
router.get("/:id",protect,getRegistrationsByUserId);
router.delete("/register/:id/:userId", protect, cancelRegistration);

export default router;


