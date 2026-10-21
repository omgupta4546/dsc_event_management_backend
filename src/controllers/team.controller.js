import cloudinary from "../utils/config/cloudinary.js";
import TeamMember from "../models/Team/team.model.js";
import User from "../models/User/user.model.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import streamifier from "streamifier";

export const uploadTeamImageToCloudinary = (fileBuffer) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "team_profiles",
        resource_type: "image",
        transformation: [
          { width: 600, height: 600, crop: "fill", gravity: "face" },
          { quality: "auto", fetch_format: "auto" },
        ],
      },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );

    streamifier.createReadStream(fileBuffer).pipe(stream);
  });
};

export const getTeamMembers = async (req, res) => {
  try {
    const members = await TeamMember.find().sort({ order: 1, createdAt: 1 });
    res.status(200).json({ message: "Team members fetched successfully", data: members });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch team members", error: error.message });
  }
};

export const createTeamMember = async (req, res) => {
  try {
    const { name, role, branch, year, linkedinUrl, order } = req.body;

    if (!name || !role) {
      return res.status(400).json({ message: "Name and role are required" });
    }

    if (!req.file?.buffer) {
      return res.status(400).json({ message: "Profile image is required" });
    }

    const imageResult = await uploadTeamImageToCloudinary(req.file.buffer);

    const member = await TeamMember.create({
      name,
      role,
      branch,
      year,
      linkedinUrl,
      order: Number(order) || 0,
      profileImage: imageResult.secure_url,
      profileImagePublicId: imageResult.public_id,
    });

    res.status(201).json({ message: "Team member created successfully", data: member });
  } catch (error) {
    res.status(500).json({ message: "Failed to create team member", error: error.message });
  }
};

export const registerTeamMember = async (req, res) => {
  try {
    const { name, email, password, rollno, branch, year } = req.body || {};

    if (!name || !email || !password || !rollno || !branch || !year) {
      return res.status(400).json({ message: "All signup fields are required" });
    }

    if (!req.file?.buffer) {
      return res.status(400).json({ message: "Profile photo is required" });
    }

    const existingUser = await User.findOne({
      $or: [{ email }, { rollno }],
    });

    if (existingUser) {
      return res.status(400).json({ message: "User with this email or roll number already exists" });
    }

    const imageResult = await uploadTeamImageToCloudinary(req.file.buffer);
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      rollno,
      branch,
      year,
      userType: "member",
    });

    const member = await TeamMember.create({
      userId: user._id,
      name,
      role: "Team Member",
      branch,
      year,
      profileImage: imageResult.secure_url,
      profileImagePublicId: imageResult.public_id,
    });

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "2d" }
    );

    const isSecure = req.secure || req.headers["x-forwarded-proto"] === "https";

    res.cookie("token", token, {
      httpOnly: true,
      secure: isSecure,
      sameSite: isSecure ? "none" : "lax",
      path: "/",
      maxAge: 2 * 24 * 60 * 60 * 1000,
    });

    res.status(201).json({
      message: "Team member registered successfully",
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
      teamMember: member,
    });
  } catch (error) {
    res.status(500).json({ message: "Team member registration failed", error: error.message });
  }
};

export const updateTeamMember = async (req, res) => {
  try {
    const member = await TeamMember.findById(req.params.id);

    if (!member) {
      return res.status(404).json({ message: "Team member not found" });
    }

    const updates = { ...req.body };

    if (updates.order !== undefined) {
      updates.order = Number(updates.order) || 0;
    }

    if (req.file?.buffer) {
      const imageResult = await uploadTeamImageToCloudinary(req.file.buffer);

      if (member.profileImagePublicId) {
        try {
          await cloudinary.uploader.destroy(member.profileImagePublicId);
        } catch (error) {
          console.warn("Failed to delete old team image:", error?.message || error);
        }
      }

      updates.profileImage = imageResult.secure_url;
      updates.profileImagePublicId = imageResult.public_id;
    }

    Object.assign(member, updates);
    await member.save();

    res.status(200).json({ message: "Team member updated successfully", data: member });
  } catch (error) {
    res.status(500).json({ message: "Failed to update team member", error: error.message });
  }
};

export const deleteTeamMember = async (req, res) => {
  try {
    const member = await TeamMember.findById(req.params.id);

    if (!member) {
      return res.status(404).json({ message: "Team member not found" });
    }

    await TeamMember.findByIdAndDelete(member._id);

    if (member.profileImagePublicId) {
      try {
        await cloudinary.uploader.destroy(member.profileImagePublicId);
      } catch (error) {
        console.warn("Failed to delete team image:", error?.message || error);
      }
    }

    res.status(200).json({ message: "Team member deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete team member", error: error.message });
  }
};
