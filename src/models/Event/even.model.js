import mongoose from "mongoose";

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

export default mongoose.model("Event", eventSchema);

