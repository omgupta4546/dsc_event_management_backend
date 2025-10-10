import express from "express";
import dotenv from "dotenv";
import mongoose from "mongoose";

// import userRoutes from "./routes/userRoutes.js";
// import eventRoutes from "./routes/eventRoutes.js";
// import registrationRoutes from "./routes/registrationRoutes.js";
// import mediaRoutes from "./routes/mediaRoutes.js";

dotenv.config();
const app = express();
app.use(express.json());

// Connect MongoDB
mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log("MongoDB connected"))
  .catch(err => console.error("MongoDB connection error", err));

// Routes
// app.use("/api/users", userRoutes);
// app.use("/api/events", eventRoutes);
// app.use("/api/events", registrationRoutes);
// app.use("/api/media", mediaRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
