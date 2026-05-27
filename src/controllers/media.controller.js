import cloudinary from "../utils/config/cloudinary.js";
import Gallery from "../models/Gallery/gallery.model.js";
import Video from "../models/video/video.model.js";
import streamifier from "streamifier";

/**
 * Helper: Upload file buffer to Cloudinary
 * @param {Buffer} fileBuffer
 * @param {String} resourceType - "image" or "video"
 */
export const uploadToCloudinary = (fileBuffer, resourceType, folder) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: folder || (resourceType === "video" ? "event_videos" : "event_images"),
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


/*************************************************************************************************/

/**
 * @desc Fetch all media (images + videos) for a specific event
 * @route GET /api/media/event/:eventId
 * @access Public
 */
export const getMediaByEventId = async (req, res) => {
  try {
    const { eventId } = req.params;
    const [images, videos] = await Promise.all([
      Gallery.find({ eventId }),
      Video.find({ eventId }),
    ]);

    const media = [...images, ...videos].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    res.status(200).json({ message: "Media fetched successfully", data: media });
  } catch (error) {
    console.error("Fetch media by event error:", error);
    res.status(500).json({ message: "Failed to fetch media", error });
  }
};


/*************************************************************************************************/

/**
 * @desc Fetch all media (images + videos) for gallery
 * @route GET /api/media
 * @access Public
 */
export const getAllMedia = async (req, res) => {
  try {
    const [images, videos] = await Promise.all([
      Gallery.find(),
      Video.find(),
    ]);

    const media = [...images, ...videos].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    res.status(200).json({ message: "All media fetched successfully", data: media });
  } catch (error) {
    console.error("Fetch all media error:", error);
    res.status(500).json({ message: "Failed to fetch all media", error });
  }
};








