import mongoose from "mongoose";

/**
 * @module MemberAttendance
 * @description Tracks attendance for core DSC members (meetings + events)
 */
const memberAttendanceSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    
    /**
     * @field type
     * @description "meeting" for DSC meetings, "event" for site events
     */
    type: { type: String, enum: ["meeting", "event"], required: true },
    
    /**
     * @field eventId
     * @description Reference to event (only when type is "event")
     */
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", default: null },
    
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

// Prevent duplicate attendance: one user per date per type (and per event if event-based)
memberAttendanceSchema.index({ userId: 1, date: 1, type: 1, eventId: 1 }, { unique: true });

export default mongoose.model("MemberAttendance", memberAttendanceSchema);
