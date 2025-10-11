import express from "express";
import { protect, admin } from "../middlewares/auth.middleware.js";
import upload from "../middlewares/multer.js";
import { uploadMedia } from "../controllers/media.controller.js";

const router = express.Router();

// Upload multiple images/videos for an event
router.post("/:eventId", protect, admin, upload.array("files", 10), uploadMedia);

export default router;

