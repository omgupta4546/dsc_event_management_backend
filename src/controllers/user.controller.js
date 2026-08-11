import User from "../models/User/user.model.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import TeamMember from "../models/Team/team.model.js";
import { uploadTeamImageToCloudinary } from "./team.controller.js";
import cloudinary from "../utils/config/cloudinary.js";

/**
 * @desc Register a new user
 * @route POST /api/users/register
 * @access Public
 */
export const registerUser = async (req, res) => {
  try {
    const { name, email, password, rollno, branch, year } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      rollno,
      branch,
      year,
    });

    // Create JWT token
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "2d" }
    );

    // Set cookie
    res.cookie("token", token, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      path: "/",
      maxAge: 2 * 24 * 60 * 60 * 1000,
    });

    res.status(201).json({
      message: "User registered successfully",
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Registration failed", error });
  }
};

/**
 * @desc Login user using cookie-based JWT
 * @route POST /api/users/login
 * @access Public
 */
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check user existence
    const user = await User.findOne({ email });
    if (!user)
      return res.status(400).json({ message: "Invalid email or password" });

    // Compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res.status(400).json({ message: "Invalid email or password" });

    // Create JWT token
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "2d" }
    );

    // Send token in HTTP-only cookie
    res.cookie("token", token, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      path: "/",
      maxAge: 2 * 24 * 60 * 60 * 1000,
    });

    res.status(200).json({
      message: "Login successful",
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Login failed", error });
  }
};

/**
 * @desc Logout user by clearing JWT cookie
 * @route POST /api/users/logout
 * @access Private
 */

export const logoutUser = async (req, res) => {
  try {
   res.clearCookie("token", {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      path: "/",
    });

    res.status(200).json({ message: "Logout successful" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Logout failed", error });
  }
};

/**
 * @desc Get logged-in user profile details
 * @route GET /api/users/profile
 * @access Private
 */
export const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Check if the user is a team member
    const teamMember = await TeamMember.findOne({ userId: user._id });

    res.status(200).json({
      success: true,
      user,
      teamMember: teamMember || null
    });
  } catch (error) {
    console.error("Get profile error:", error);
    res.status(500).json({ message: "Failed to fetch profile", error: error.message });
  }
};

/**
 * @desc Update logged-in user profile details
 * @route PUT /api/users/profile
 * @access Private
 */
export const updateUserProfile = async (req, res) => {
  try {
    const userId = req.user._id;
    const { name, email, rollno, branch, year, linkedinUrl } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Check unique email
    if (email && email !== user.email) {
      const emailExists = await User.findOne({ email });
      if (emailExists) {
        return res.status(400).json({ message: "Email is already in use" });
      }
      user.email = email;
    }

    // Check unique rollno
    if (rollno && rollno !== user.rollno) {
      const rollnoExists = await User.findOne({ rollno });
      if (rollnoExists) {
        return res.status(400).json({ message: "Roll number is already in use" });
      }
      user.rollno = rollno;
    }

    // Update other fields
    if (name) user.name = name;
    if (branch) user.branch = branch;
    if (year) user.year = year;

    await user.save();

    // Check if this user is a team member
    let teamMember = await TeamMember.findOne({ userId: user._id });
    if (teamMember) {
      // Sync changes to TeamMember
      if (name) teamMember.name = name;
      if (branch) teamMember.branch = branch;
      if (year) teamMember.year = year;
      if (linkedinUrl !== undefined) teamMember.linkedinUrl = linkedinUrl;

      // Handle profile photo upload for team member if provided
      if (req.file?.buffer) {
        const imageResult = await uploadTeamImageToCloudinary(req.file.buffer);

        // Delete old image from Cloudinary
        if (teamMember.profileImagePublicId) {
          try {
            await cloudinary.uploader.destroy(teamMember.profileImagePublicId);
          } catch (err) {
            console.warn("Failed to delete old team image from Cloudinary:", err.message || err);
          }
        }

        teamMember.profileImage = imageResult.secure_url;
        teamMember.profileImagePublicId = imageResult.public_id;
      }

      await teamMember.save();
    }

    const updatedUser = await User.findById(userId).select("-password");

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: updatedUser,
      teamMember: teamMember || null
    });
  } catch (error) {
    console.error("Update profile error:", error);
    res.status(500).json({ message: "Failed to update profile", error: error.message });
  }
};

/**
 * @desc Get all users (Admin only) — for QR code PDF generation
 * @route GET /api/users/all
 * @access Admin
 */
export const getAllUsers = async (req, res) => {
  try {
    const { type } = req.query; // "member", "ordinary", or undefined for all

    const query = {};
    if (type === "member" || type === "ordinary") {
      query.userType = type;
    }

    const users = await User.find(query)
      .select("name email rollno branch year userType")
      .sort({ userType: 1, name: 1 });

    res.status(200).json({
      success: true,
      users,
      total: users.length,
    });
  } catch (error) {
    console.error("Get all users error:", error);
    res.status(500).json({ message: "Failed to fetch users", error: error.message });
  }
};
