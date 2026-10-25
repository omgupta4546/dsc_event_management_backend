import dotenv from 'dotenv';
import express from "express";
import mongoose from "mongoose";
import contactRouter from './routes/contact.route.js';
import userRoutes from "./routes/user.route.js";
import eventRoutes from "./routes/event.route.js";
import registrationRoutes from "./routes/registration.route.js";
import mediaRoutes from "./routes/media.route.js";
import teamRoutes from "./routes/team.route.js";
import attendanceRoutes from "./routes/attendance.route.js";
import positionRoutes from "./routes/position.route.js";
import certificateRoutes from "./routes/certificate.route.js";
import cookieParser from 'cookie-parser';
import cors from "cors";
import User from "./models/User/user.model.js";
import TeamMember from "./models/Team/team.model.js";

dotenv.config();
const app = express();
app.set("trust proxy", 1);

const allowedOrigins = [
  "https://developer-students-club.onrender.com",
  "https://developer-students-club-4qfd.vercel.app",
];

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true);

    const isLocalOrigin = /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(origin);
    const isVercelOrRender = /^https:\/\/.*(vercel\.app|onrender\.com)$/.test(origin);
    const isExplicitlyAllowed = allowedOrigins.includes(origin);

    if (isLocalOrigin || isVercelOrRender || isExplicitlyAllowed) {
      return callback(null, true);
    }

    return callback(null, false);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};
app.use(cors(corsOptions));
app.use(express.json());
app.use(cookieParser());

// Connect MongoDB
mongoose.connect(process.env.MONGO_URI)
  .then(async () => {
    console.log("MongoDB connected");

    // One-time migration: mark existing TeamMember-linked users as "member"
    try {
      const teamMembers = await TeamMember.find({ userId: { $ne: null } }).select("userId");
      const teamUserIds = teamMembers.map((m) => m.userId);
      if (teamUserIds.length > 0) {
        const result = await User.updateMany(
          { _id: { $in: teamUserIds }, userType: { $ne: "member" } },
          { $set: { userType: "member" } }
        );
        if (result.modifiedCount > 0) {
          console.log(`Migration: Updated ${result.modifiedCount} existing team members to userType "member"`);
        }
      }
    } catch (migrationErr) {
      console.warn("Migration warning:", migrationErr.message);
    }
  })
  .catch(err => console.error("MongoDB connection error", err));


// Routes
app.use("/api/users", userRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/registration", registrationRoutes);
app.use("/api/media", mediaRoutes);
app.use("/api/team", teamRoutes);
app.use('/api/contact', contactRouter);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/positions", positionRoutes);
app.use("/api/certificates", certificateRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

