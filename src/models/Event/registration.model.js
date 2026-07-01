import mongoose from "mongoose";

/**
 * @module Registration
 * @description Tracks user registrations for events
 */
const registrationSchema = new mongoose.Schema({
    /**
     * @field eventId
     * @type {ObjectId}
     * @ref Event
     * @required true
     * @description Event that the user registered for
     */
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },

    /**
     * @field userId
     * @type {ObjectId}
     * @ref User
     * @required true
     * @description User who registered
     */
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    /**
     * @field status
     * @type {String}
     * @enum ["registered", "canceled"]
     * @default "registered"
     * @description Registration status
     */
    status: { type: String, enum: ["registered", "canceled"], default: "registered" },

    paymentStatus: {
        type: String,
        enum: ["free", "pending", "approved", "rejected"],
        default: "free"
    },

    amount: { type: Number, default: 0 },

    paymentScreenshot: { type: String },

    paymentScreenshotPublicId: { type: String },

    adminNote: { type: String },

    razorpayOrderId: { type: String },

    razorpayPaymentId: { type: String },

    razorpaySignature: { type: String },

    /**
     * @field registeredAt
     * @type {Date}
     * @default Date.now
     * @description Timestamp of registration
     */
    registeredAt: { type: Date, default: Date.now }
});

export default mongoose.model("Registration", registrationSchema);
