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

/**
 * @desc Edit/Update a media item
 * @route PUT /api/media/:id
 * @access Admin
 */
export const updateMedia = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, eventId } = req.body;

    let mediaItem = await Gallery.findById(id);
    let isVideo = false;
    let Model = Gallery;

    if (!mediaItem) {
      mediaItem = await Video.findById(id);
      isVideo = true;
      Model = Video;
    }

    if (!mediaItem) {
      return res.status(404).json({ message: "Media item not found" });
    }

    // Update fields if provided
    if (title !== undefined) mediaItem.title = title;
    if (eventId !== undefined) mediaItem.eventId = eventId;

    // Handle file replacement if uploaded
    if (req.file?.buffer) {
      const isNewVideo = req.file.mimetype.startsWith("video/");
      const resourceType = isNewVideo ? "video" : "image";

      const uploadResult = await uploadToCloudinary(req.file.buffer, resourceType);

      // Delete the old file from Cloudinary
      if (mediaItem.public_id) {
        try {
          await cloudinary.uploader.destroy(mediaItem.public_id, {
            resource_type: isVideo ? "video" : "image",
          });
        } catch (error) {
          console.warn("Failed to delete old media from Cloudinary:", error?.message || error);
        }
      }

      if ((resourceType === "video") === isVideo) {
        // Same type, just update url and public_id
        mediaItem.url = uploadResult.secure_url;
        mediaItem.public_id = uploadResult.public_id;
        await mediaItem.save();
      } else {
        // Type changed: delete from old collection, create in the new collection
        await Model.findByIdAndDelete(id);

        const newDocData = {
          eventId: eventId || mediaItem.eventId,
          title: title || mediaItem.title || "Untitled",
          url: uploadResult.secure_url,
          public_id: uploadResult.public_id,
        };

        let newMedia;
        if (resourceType === "video") {
          newMedia = await Video.create(newDocData);
        } else {
          newMedia = await Gallery.create(newDocData);
        }
        return res.status(200).json({ message: "Media updated successfully (type changed)", data: newMedia });
      }
    } else {
      await mediaItem.save();
    }

    res.status(200).json({ message: "Media updated successfully", data: mediaItem });
  } catch (error) {
    console.error("Update media error:", error);
    res.status(500).json({ message: "Failed to update media", error: error.message });
  }
};

/**
 * @desc Delete a media item
 * @route DELETE /api/media/:id
 * @access Admin
 */
export const deleteMedia = async (req, res) => {
  try {
    const { id } = req.params;

    let mediaItem = await Gallery.findById(id);
    let isVideo = false;
    let Model = Gallery;

    if (!mediaItem) {
      mediaItem = await Video.findById(id);
      isVideo = true;
      Model = Video;
    }

    if (!mediaItem) {
      return res.status(404).json({ message: "Media item not found" });
    }

    // Delete from Cloudinary
    if (mediaItem.public_id) {
      try {
        await cloudinary.uploader.destroy(mediaItem.public_id, {
          resource_type: isVideo ? "video" : "image",
        });
      } catch (error) {
        console.warn("Failed to delete media from Cloudinary:", error?.message || error);
      }
    }

    // Delete from DB
    await Model.findByIdAndDelete(id);

    res.status(200).json({ message: "Media deleted successfully" });
  } catch (error) {
    console.error("Delete media error:", error);
    res.status(500).json({ message: "Failed to delete media", error: error.message });
  }
};








