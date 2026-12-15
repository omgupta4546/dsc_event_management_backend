import Event from "../models/Event/event.model.js";
import { uploadToCloudinary } from "./media.controller.js";
import cloudinary from "../utils/config/cloudinary.js";
import { extractPublicId } from "../utils/ExtractPublicId.js";
import { syncEventVolunteersList } from "./volunteer.controller.js";

/**************************************************EVENT CONTROLLERS*************************************************/

/**
 * @desc Create new event (Admin)
 * @route POST /api/events
 * @access Admin
 * @params {title, description, startDate, endDate, location, bannerImage}
 */
export const createEvent = async (req, res) => {
  try {
    const {
      title,
      description,
      startDate,
      endDate,
      location,
      fee,
      upiId,
      whatsappLink,
      referralEnabled,
      volunteers,
    } = req.body;

    // Validate dates
    if (new Date(endDate) < new Date(startDate)) {
      return res.status(400).json({ message: "End date cannot be before start date" });
    }

    const isReferralEnabled = referralEnabled === true || referralEnabled === "true";

    let parsedVolunteers = [];
    if (isReferralEnabled && volunteers) {
      try {
        parsedVolunteers = typeof volunteers === "string" ? JSON.parse(volunteers) : volunteers;
      } catch {
        return res.status(400).json({ message: "Invalid volunteers data format" });
      }
    }

    let bannerImageUrl = null;

    // If a file was uploaded
    if (req.file && req.file.buffer) {
      const result = await uploadToCloudinary(req.file.buffer, "image");
      bannerImageUrl = result.secure_url;
    }

    const event = await Event.create({
      title,
      description,
      startDate,
      endDate,
      location,
      fee: Number(fee) || 0,
      upiId,
      whatsappLink: whatsappLink ? whatsappLink.trim() : "",
      referralEnabled: isReferralEnabled,
      bannerImage: bannerImageUrl,
      createdBy: req.user._id,
    });

    let assignedVolunteers = [];
    if (isReferralEnabled && Array.isArray(parsedVolunteers) && parsedVolunteers.length > 0) {
      try {
        assignedVolunteers = await syncEventVolunteersList(event._id, parsedVolunteers);
      } catch (volErr) {
        await Event.findByIdAndDelete(event._id);
        return res.status(400).json({ message: volErr.message || "Invalid volunteer configuration" });
      }
    }

    res.status(201).json({
      message: "Event created successfully",
      event,
      volunteers: assignedVolunteers,
    });
  } catch (error) {
    console.error("Event creation failed:", error);
    res.status(500).json({
      message: "Event creation failed",
      error: error.message,
    });
  }
};

/*******************************************************************************************************************/

/**
 * @desc Get all events
 * @route GET /api/events
 * @access Public
 */
export const getEvents = async (req, res) => {
  try {
    const events = await Event.find()
      .populate("createdBy", "name email")
      .sort({ startDate: 1 });

    const formattedEvents = events.map((event) => ({
      _id: event._id,
      title: event.title,
      description: event.description,
      image: event.image || event.bannerImage || "",
      fee: event.fee || 0,
      upiId: event.upiId || "",
      qrImage: event.qrImage || "",
      whatsappLink: event.whatsappLink || "",
      referralEnabled: Boolean(event.referralEnabled),
      startDate: event.startDate ? new Date(event.startDate).toISOString() : new Date().toISOString(),
      endDate: event.endDate ? new Date(event.endDate).toISOString() : new Date().toISOString(),
      createdBy: event.createdBy,
    }));

    res.status(200).json(formattedEvents);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch events", error: error.message });
  }
};

/*******************************************************************************************************************/

/**
 * @desc Get single event details
 * @route GET /api/events/:id
 * @access Public
 */
export const getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).populate("createdBy", "name email");
    if (!event) return res.status(404).json({ message: "Event not found" });

    // Ensure formatted dates
    const formattedEvent = {
      ...event.toObject(),
      startDate: event.startDate ? new Date(event.startDate).toISOString() : new Date().toISOString(),
      endDate: event.endDate ? new Date(event.endDate).toISOString() : new Date().toISOString(),
      image: event.image || event.bannerImage || "",
      fee: event.fee || 0,
      upiId: event.upiId || "",
      qrImage: event.qrImage || "",
      whatsappLink: event.whatsappLink || "",
      referralEnabled: Boolean(event.referralEnabled),
    };

    res.status(200).json(formattedEvent);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch event", error: error.message });
  }
};

/*******************************************************************************************************************/

/**
 * @desc Update event (Admin)
 * @route PUT /api/events/:id
 * @access Admin
 */
export const updateEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: "Event not found" });

    const updates = { ...req.body }; // contains text fields
    const volunteersPayload = updates.volunteers;
    delete updates.volunteers;
const publicId = event?.bannerImage ? extractPublicId(event.bannerImage) : null;
if (req.file) {
      if (publicId){
        try {
          const result = await cloudinary.uploader.destroy(publicId);
          if (result?.result === "ok" || result?.result === "not found") {
            console.log(`Old banner image deleted: ${publicId}`);
          } else {
            console.warn(`Cloudinary deletion issue:`, result);
          }
        } catch (err) {
          console.warn(`Failed to delete old banner image:`, err?.message || err);
        }
      }

      // Upload new image to Cloudinary
      const uploadResult = await uploadToCloudinary(req.file.buffer, "image");
      updates.bannerImage = uploadResult.secure_url;
      updates.bannerImagePublicId = uploadResult.public_id; // Store new public_id
    } else {
      // No new file uploaded → retain existing data
      updates.bannerImage = event.bannerImage;
      updates.bannerImagePublicId = event.bannerImagePublicId;
    }

    // Validate dates if both provided
    if (updates.startDate && updates.endDate) {
      if (new Date(updates.endDate) < new Date(updates.startDate)) {
        return res.status(400).json({ message: "End date cannot be before start date" });
      }
    }

    if (updates.fee !== undefined) {
      updates.fee = Number(updates.fee) || 0;
    }

    if (updates.whatsappLink !== undefined) {
      updates.whatsappLink = updates.whatsappLink ? updates.whatsappLink.trim() : "";
    }

    if (updates.referralEnabled !== undefined) {
      updates.referralEnabled =
        updates.referralEnabled === true || updates.referralEnabled === "true";
    }

    let parsedVolunteers = null;
    if (volunteersPayload !== undefined) {
      try {
        parsedVolunteers =
          typeof volunteersPayload === "string"
            ? JSON.parse(volunteersPayload)
            : volunteersPayload;
      } catch {
        return res.status(400).json({ message: "Invalid volunteers data format" });
      }
    }

    Object.assign(event, updates);
    await event.save();

    if (event.referralEnabled && Array.isArray(parsedVolunteers)) {
      try {
        await syncEventVolunteersList(event._id, parsedVolunteers);
      } catch (volErr) {
        return res.status(400).json({ message: volErr.message || "Invalid volunteer configuration" });
      }
    }

    res.status(200).json({ message: "Event updated", event });
  } catch (error) {
    console.error(error); // log the actual error
    res.status(500).json({ message: "Failed to update event", error: error.message });
  }
};

/*******************************************************************************************************************/

/**
 * @desc Delete event (Admin)
 * @route DELETE /api/events/:id
 * @access Admin
 */
export const deleteEvent = async (req, res) => {
  // try {
  //   const eventId= req.params.id;
  //   const event = await Event.findById(eventId);
  //   if (!event) return res.status(404).json({ message: "Event not found" });

  //   // Delete the image from Cloudinary if bannerImage exists
  //   if (event.bannerImage) {
  //     try {
  //       const imageUrl = new URL(event.bannerImage);
  //       const parts = imageUrl.pathname.split('/');
  //       const uploadIndex = parts.indexOf('upload');
  //       const filePathParts = parts.slice(uploadIndex + 1);

  //       const filteredParts = filePathParts.filter(part => !part.startsWith('v'));
  //       const fileNameWithExt = filteredParts.pop();

  //       const publicId = [...filteredParts, fileNameWithExt.substring(0, fileNameWithExt.lastIndexOf('.'))].join('/');

  //       const result = await cloudinary.uploader.destroy(publicId);
  //       if (result.result !== "ok") {
  //         console.warn("Cloudinary deletion warning:", result);
  //       } else {
  //         console.log("Image deleted from Cloudinary:", publicId);
  //       }
  //     } catch (cloudErr) {
  //       console.error("Error deleting image from Cloudinary:", cloudErr);
  //     }
  //   }
  //   await Event.findByIdAndDelete(event._id);

  //   res.status(200).json({ message: "Event and banner image deleted" });
  // } catch (error) {
  //   console.error("Delete Event Error:", error);
  //   res.status(500).json({ message: "Failed to delete event", error });
  // }

  try {
    const eventId = req.params.id;
    const event = await Event.findById(eventId);

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    // Extract Cloudinary public_id if bannerImage exists
    let publicId = null;
    if (event.bannerImage) {
      try {
        const imageUrl = new URL(event.bannerImage);
        const parts = imageUrl.pathname.split('/');
        const uploadIndex = parts.indexOf('upload');
        const filePathParts = parts.slice(uploadIndex + 1);
        const filteredParts = filePathParts.filter(part => !part.startsWith('v'));
        const fileNameWithExt = filteredParts.pop();

        publicId = [...filteredParts, fileNameWithExt.substring(0, fileNameWithExt.lastIndexOf('.'))].join('/');
      } catch (err) {
        console.warn("Failed to parse Cloudinary URL:", err.message);
      }
    }

    // Delete event from database
    await Event.findByIdAndDelete(event._id);

    // Delete Cloudinary image in the background (non-blocking)
    if (publicId) {
      (async () => {
        try {
          const result = await cloudinary.uploader.destroy(publicId);
          if (result?.result === "ok" || result?.result === "not found") {
            console.log("Cloudinary image deleted:", publicId);
          } else {
            console.warn("Cloudinary deletion issue:", result);
          }
        } catch (err){
           console.warn("Background Cloudinary deletion failed:", err?.message || JSON.stringify(err, null, 2) || err);
        }
      })();
    }

    // Send success response immediately
    res.status(200).json({ message: "Event deleted successfully" });
  } catch (error) {
    console.error("Delete Event Error:", error);
    res.status(500).json({ message: "Failed to delete event", error });
  }
};
