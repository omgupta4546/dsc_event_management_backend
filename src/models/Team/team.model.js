import mongoose from "mongoose";

const teamMemberSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true, trim: true },
    role: { type: String, required: true, trim: true },
    branch: { type: String, trim: true },
    year: { type: String, trim: true },
    linkedinUrl: { type: String, trim: true },
    profileImage: { type: String, required: true },
    profileImagePublicId: { type: String, required: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model("TeamMember", teamMemberSchema);
