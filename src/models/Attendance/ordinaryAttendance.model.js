import mongoose from "mongoose";

/**
 * @module OrdinaryAttendance
 * @description Tracks attendance for ordinary users (event-based only)
 */
const ordinaryAttendanceSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    
    /**
     * @field eventId
     * @description Reference to the event (required — ordinary users only have event attendance)
     */
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
    
    /**
     * @field date
     * @description Date of attendance (stored as YYYY-MM-DD string for easy querying)
     */
    date: { type: String, required: true },
    
    /**
     * @field markedBy
     * @description Admin who scanned the QR and marked attendance
     */
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    markedAt: { type: Date, default: Date.now }
});

// Prevent duplicate attendance: one user per event per date
ordinaryAttendanceSchema.index({ userId: 1, eventId: 1, date: 1 }, { unique: true });

export default mongoose.model("OrdinaryAttendance", ordinaryAttendanceSchema);
