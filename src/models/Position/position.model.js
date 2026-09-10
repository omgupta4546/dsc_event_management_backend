import mongoose from "mongoose";

const applicationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  rollno: { type: String, required: true, trim: true },
  branch: { type: String, required: true, trim: true },
  year: { type: Number, required: true },
  phone: { type: String, trim: true },
  resumeUrl: { type: String, trim: true },
  githubUrl: { type: String, trim: true },
  linkedinUrl: { type: String, trim: true },
  portfolioUrl: { type: String, trim: true },
  whyJoin: { type: String, trim: true },
  status: {
    type: String,
    enum: ["pending", "shortlisted", "accepted", "rejected"],
    default: "pending",
  },
  appliedAt: { type: Date, default: Date.now },
});

const positionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    domain: {
      type: String,
      trim: true,
      default: "Technical",
    },
    department: {
      type: String,
      trim: true,
      default: "Technical",
    },
    type: {
      type: String,
      default: "Core Member",
      trim: true,
    },
    location: {
      type: String,
      default: "",
      trim: true,
    },
    openings: {
      type: Number,
      default: 1,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    whatsappLink: {
      type: String,
      default: "",
      trim: true,
    },
    eligibleYears: {
      type: [Number], // e.g. [1, 2] means 1st and 2nd year. Empty [] means all years eligible.
      default: [],
    },
    requirements: {
      type: [String],
      default: [],
    },
    responsibilities: {
      type: [String],
      default: [],
    },
    deadline: {
      type: Date,
      default: null,
    },
    isOpen: {
      type: Boolean,
      default: true,
    },
    applications: [applicationSchema],
  },
  { timestamps: true }
);

export default mongoose.model("Position", positionSchema);
