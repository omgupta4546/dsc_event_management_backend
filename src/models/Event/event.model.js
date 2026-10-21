import mongoose from "mongoose";
import Gallery from "../Gallery/gallery.model.js";
import Video from "../video/video.model.js";
import cloudinary from "../../utils/config/cloudinary.js";
/**
 * @module Event
 * @description Stores event details created by admin
 */
const eventSchema = new mongoose.Schema({
    /**
     * @field title
     * @type {String}
     * @required true
     * @description Event title
     */
    title: { type: String, required: true },

    /**
     * @field description
     * @type {String}
     * @description Detailed description of the event
     */
    description: { type: String },

    /**
     * @field startDate
     * @type {Date}
     * @required true
     * @description Event start date
     */
    startDate: { type: Date, required: true },

    /**
     * @field endDate
     * @type {Date}
     * @required true
     * @description Event end date
     */
    endDate: { type: Date, required: true },

    /**
     * @field location
     * @type {String}
     * @description Event location or venue
     */
    location: { type: String },

    /**
     * @field bannerImage
     * @type {String}
     * @description URL of banner image for the event
     */
    bannerImage: { type: String },

    fee: { type: Number, default: 0, min: 0 },

    upiId: { type: String },

    qrImage: { type: String },

    qrImagePublicId: { type: String },

    /**
     * @field whatsappLink
     * @type {String}
     * @description WhatsApp group link for registered students
     */
    whatsappLink: { type: String, trim: true, default: "" },

    /**
     * @field createdBy
     * @type {ObjectId}
     * @ref User
     * @required true
     * @description Admin who created the event
     */
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, {
    timestamps: true
});

/**OLD LOGIC DELETING EACH MEDIA ONE BY ONE NEW LOGIC DELETING BATCHES IN ONE GO */

// /**
//  * @function deleteCloudinaryFiles
//  * @description Deletes multiple Cloudinary assets asynchronously (non-blocking)
//  * @param {Array<String>} publicIds
//  */
// /**
//  * @function safeDeleteFromCloudinary
//  * @description Safely deletes a single Cloudinary asset with retry support on timeout
//  */
// const safeDeleteFromCloudinary = async (publicId, retries = 1) => {
//   try {
//     const result = await cloudinary.uploader.destroy(publicId);

//     if (result?.result === "ok" || result?.result === "not found") {
//       console.log(`Cloudinary deleted: ${publicId}`);
//       return;
//     }

//     console.warn(`Unexpected Cloudinary response for ${publicId}:`, result);
//   } catch (err) {
//     // Retry once on timeout
//     if (err?.error?.http_code === 499 && retries > 0) {
//       console.warn(`⏱ Timeout deleting ${publicId}, retrying...`);
//       await new Promise((r) => setTimeout(r, 3000)); // Wait 3s before retry
//       return safeDeleteFromCloudinary(publicId, retries - 1);
//     }

//     console.warn(
//       `Cloudinary deletion failed for ${publicId}:`,
//       err?.message || JSON.stringify(err, null, 2) || err
//     );
//   }
// };

// /**
//  * @function deleteCloudinaryFiles
//  * @description Deletes multiple Cloudinary assets asynchronously in sequence
//  * @param {Array<String>} publicIds - Array of Cloudinary public IDs to delete
//  */
// const deleteCloudinaryFiles = (publicIds) => {
//   if (!publicIds || publicIds.length === 0) return;

//   (async () => {
//     console.log(`🧹Starting Cloudinary cleanup for ${publicIds.length} files...`);

//     for (const id of publicIds) {
//       await safeDeleteFromCloudinary(id);
//       await new Promise((r) => setTimeout(r, 200)); // 200ms delay between deletions
//     }
//     console.log("Cloudinary cleanup complete");
//   })();
// };


/**
 * @function safeBatchDeleteFromCloudinary
 * @description Deletes a batch of Cloudinary assets safely with retries and type detection
 */
const safeBatchDeleteFromCloudinary = async (publicIds, resourceType, retries = 1) => {
  try {
    const result = await cloudinary.api.delete_resources(publicIds, {
      resource_type: resourceType,
    });

    const deletedCount = Object.values(result.deleted || {}).filter(
      (r) => r === "deleted" || r === "not_found"
    ).length;
    console.log(`Batch deleted ${deletedCount}/${publicIds.length} ${resourceType} files.`);
  } catch (err) {
    if (err?.error?.http_code === 499 && retries > 0) {
      console.warn(`⏱ Timeout deleting batch (${resourceType}), retrying...`);
      await new Promise((r) => setTimeout(r, 3000));
      return safeBatchDeleteFromCloudinary(publicIds, resourceType, retries - 1);
    }

    console.error(
      `Cloudinary batch deletion failed (${resourceType}):`,
      err?.message || err
    );
  }
};

/**
 * @function deleteCloudinaryFiles
 * @description Deletes multiple Cloudinary assets in efficient batches
 */
const deleteCloudinaryFiles = (publicIds) => {
  if (!publicIds || publicIds.length === 0) return;

  (async () => {
    console.log(`🧹 Starting Cloudinary cleanup for ${publicIds.length} files...`);

    // Separate image & video public IDs (by prefix or naming convention)
    const imageIds = publicIds.filter(
      (id) => !id.includes("video") && !id.includes("event_videos")
    );
    const videoIds = publicIds.filter(
      (id) => id.includes("video") || id.includes("event_videos")
    );

    // Helper: break into smaller batches
    const chunk = (arr, size) =>
      arr.reduce(
        (acc, _, i) => (i % size ? acc : [...acc, arr.slice(i, i + size)]),
        []
      );

    const imageBatches = chunk(imageIds, 20);
    const videoBatches = chunk(videoIds, 10);

    // Run batches sequentially by resource type (safer)
    for (const batch of imageBatches) {
      await safeBatchDeleteFromCloudinary(batch, "image");
      await new Promise((r) => setTimeout(r, 300)); // small delay between batches
    }

    for (const batch of videoBatches) {
      await safeBatchDeleteFromCloudinary(batch, "video");
      await new Promise((r) => setTimeout(r, 500));
    }

    console.log("Cloudinary cleanup complete");
  })();
};


/**
 * @function cascadeDelete
 * @description Deletes related Gallery and Video entries and their Cloudinary files when Event is deleted
 */

const cascadeDelete = async (eventId) => {
  try {
    const galleries = await Gallery.find({ eventId });
    const videos = await Video.find({ eventId });

    // Collect all Cloudinary public IDs
    const galleryPublicIds = galleries.map((g) => g.public_id);
    const videoPublicIds = videos.map((v) => v.public_id);

    // Delete docs from DB first
    await Promise.all([
      Gallery.deleteMany({ eventId }),
      Video.deleteMany({ eventId }),
    ]);

    // Delete all Cloudinary files in background (non-blocking)
    deleteCloudinaryFiles([...galleryPublicIds, ...videoPublicIds]);
  } catch (err) {
    console.error("Cascade deletion failed:", err);
  }
};

/**
 * Cascade delete middleware for Event
 */
eventSchema.pre("findOneAndDelete", async function (next) {
  const eventId = this.getQuery()["_id"];
  if (eventId) await cascadeDelete(eventId);
  next();
});

eventSchema.pre("findByIdAndDelete", async function (next) {
  const eventId = this.getQuery()["_id"];
  if (eventId) await cascadeDelete(eventId);
  next();
});

export default mongoose.model("Event", eventSchema);
