import mongoose from "mongoose";

/**
 * @module EventVolunteer
 * @description Tracks event-specific volunteer assignments and unique referral codes per event
 */
const eventVolunteerSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },
    volunteerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    volunteerName: {
      type: String,
      required: true,
      trim: true,
    },
    volunteerEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    volunteerRollNo: {
      type: String,
      trim: true,
      default: "",
    },
    referralCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
  },
  { timestamps: true }
);

// Ensure one assignment per volunteer per event and unique referral codes within an event
eventVolunteerSchema.index({ eventId: 1, volunteerId: 1 }, { unique: true });
eventVolunteerSchema.index({ eventId: 1, referralCode: 1 }, { unique: true });

export default mongoose.model("EventVolunteer", eventVolunteerSchema);
