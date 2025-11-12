import mongoose from "mongoose";

/**
 * @module Gallery
 * @description Stores images for events uploaded by admin
 */
const gallerySchema = new mongoose.Schema({
    /**
     * @field eventId
     * @type {ObjectId}
     * @ref Event
     * @required true
     * @description Event to which the image belongs
     */
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },

    /**
     * @field title
     * @type {String}
     * @description Image title or caption
     */
    title: { type: String },

    /**
     * @field url
     * @type {String}
     * @required true
     * @description Cloudinary URL of the image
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
     * @description Timestamp when the image was uploaded
     */
    uploadedAt: { type: Date, default: Date.now }  
},
{ timestamps: true }
);

export default mongoose.model("Gallery", gallerySchema);

