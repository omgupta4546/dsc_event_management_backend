import cloudinary from "../utils/config/cloudinary.js";
import Gallery from "../models/Gallery/gallery.mode.js";
import Video from "../models/video/video.mode.js";
import streamifier from "streamifier";

/**
 * Helper: Upload file buffer to Cloudinary
 * @param {Buffer} fileBuffer
 * @param {String} resourceType - "image" or "video"
 */
export const uploadToCloudinary = (fileBuffer, resourceType) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: resourceType === "video" ? "event_videos" : "event_images",
        resource_type: resourceType,
      },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );
    streamifier.createReadStream(fileBuffer).pipe(stream);
  });
};

/**
 * @desc Upload multiple media files for an event
 * @route POST /api/media/:eventId
 * @access Admin
 * @params {files: Array, title: String}
 */
export const uploadMedia = async (req, res) => {
  try {
    const files = req.files;
    const eventId = req.params.eventId;

    if (!files || files.length === 0)
      return res.status(400).json({ message: "No files uploaded" });

    const uploadPromises = files.map(async (file) => {
      const isVideo = file.mimetype.startsWith("video/");
      const resourceType = isVideo ? "video" : "image";

      const result = await uploadToCloudinary(file.buffer, resourceType);

      if (resourceType === "video") {
        return await Video.create({
          eventId,
          title: req.body.title || "Untitled",
          url: result.secure_url,
          public_id: result.public_id
        });
      } else {
        return await Gallery.create({
          eventId,
          title: req.body.title || "Untitled",
          url: result.secure_url,
          public_id: result.public_id
        });
      }
    });

    const savedMedia = await Promise.all(uploadPromises);

    res.status(201).json({ message: "Media uploaded", data: savedMedia });
  } catch (error) {
    res.status(500).json({ message: "Upload failed", error });
  }
};

