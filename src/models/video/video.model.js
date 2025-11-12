import mongoose from "mongoose";

/**
 * @module Video
 * @description Stores videos for events uploaded by admin
 */
const videoSchema = new mongoose.Schema({
    /**
     * @field eventId
     * @type {ObjectId}
     * @ref Event
     * @required true
     * @description Event to which the video belongs
     */
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },

    /**
     * @field title
     * @type {String}
     * @description Video title or caption
     */
    title: { type: String },

    /**
     * @field url
     * @type {String}
     * @required true
     * @description Cloudinary URL of the video
     */
    url: { type: String, required: true },

    /**
     * @field public_id
     * @type {String}
     * @required true
     * @description Cloudinary public ID for deletion
     */
    public_id: { type: String, required: true },

    /**
     * @field uploadedAt
     * @type {Date}
     * @default Date.now
     * @description Timestamp when the video was uploaded
     */
    uploadedAt: { type: Date, default: Date.now }
},
{ timestamps: true }
);

export default mongoose.model("Video", videoSchema);
