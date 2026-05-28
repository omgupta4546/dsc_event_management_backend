import express from "express";
import { protect, admin } from "../middlewares/auth.middleware.js";
import upload from "../middlewares/multer.js";
import { uploadMedia, getAllMedia, getMediaByEventId, updateMedia, deleteMedia } from "../controllers/media.controller.js";

const router = express.Router();

// Upload multiple images/videos for an event
router.post("/:eventId", protect, admin, upload.array("files", 20), uploadMedia);
router.get("/event/:eventId", getMediaByEventId);
router.get("/", getAllMedia);
router.put("/:id", protect, admin, upload.single("file"), updateMedia);
router.delete("/:id", protect, admin, deleteMedia);

export default router;

