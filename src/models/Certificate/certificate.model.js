import mongoose from "mongoose";

/**
 * @module Certificate
 * @description Tracks authentic event certificates issued to students with verification QR
 */
const certificateSchema = new mongoose.Schema(
  {
    /**
     * @field certificateId
     * @description Unique identifier used for QR verification (e.g. DSC-GC-2026-7K9PX)
     */
    certificateId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      uppercase: true,
    },

    /**
     * @field eventId
     * @description Reference to the Event
     */
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },

    /**
     * @field userId
     * @description Reference to the User (student)
     */
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Snapshot of user details at time of certificate generation
    recipientName: {
      type: String,
      required: true,
      trim: true,
    },
    recipientRollNo: {
      type: String,
      required: true,
      trim: true,
    },
    recipientBranch: {
      type: String,
      default: "",
    },
    recipientYear: {
      type: Number,
    },
    recipientEmail: {
      type: String,
      trim: true,
    },

    // Snapshot of event details
    eventTitle: {
      type: String,
      required: true,
      trim: true,
    },

    issueDate: {
      type: Date,
      default: Date.now,
    },

    certificateType: {
      type: String,
      enum: ["participation", "completion", "merit", "speaker", "organizer"],
      default: "participation",
    },

    status: {
      type: String,
      enum: ["active", "revoked"],
      default: "active",
    },

    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    customNotes: {
      type: String,
      default: "",
    },

    // Optional snapshot of template used
    templateConfig: {
      imageUrl: { type: String, default: "" },
      qrPosition: {
        type: String,
        enum: ["bottom-right", "bottom-left", "bottom-center"],
        default: "bottom-right",
      },
    },
  },
  {
    timestamps: true,
  }
);

// One certificate per user per event
certificateSchema.index({ eventId: 1, userId: 1 }, { unique: true });

export default mongoose.model("Certificate", certificateSchema);
