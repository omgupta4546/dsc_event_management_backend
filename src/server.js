import dotenv from 'dotenv';
import express from "express";
import mongoose from "mongoose";
import contactRouter from './routes/contact.route.js';
import userRoutes from "./routes/user.route.js";
import eventRoutes from "./routes/event.route.js";
import registrationRoutes from "./routes/registration.route.js";
import mediaRoutes from "./routes/media.route.js";
import teamRoutes from "./routes/team.route.js";
import cookieParser from 'cookie-parser';
import cors from "cors";

dotenv.config();
const app = express();

const allowedOrigins = [
  "https://developer-students-club.onrender.com",
  "https://developer-students-club-4qfd.vercel.app",
];

const corsOptions = {
  origin: (origin, callback) => {
    const isLocalViteOrigin = /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}):5173$/.test(origin || "");

    if (!origin || allowedOrigins.includes(origin) || isLocalViteOrigin) {
      return callback(null, true);
    }

    return callback(new Error("Not allowed by CORS"));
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
  .then(() => console.log("MongoDB connected"))
  .catch(err => console.error("MongoDB connection error", err));


// Routes
app.use("/api/users", userRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/registration", registrationRoutes);
app.use("/api/media", mediaRoutes);
app.use("/api/team", teamRoutes);
app.use('/api/contact', contactRouter);
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
