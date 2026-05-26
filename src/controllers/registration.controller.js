import Registration from "../models/Event/registration.model.js";
import Event from "../models/Event/event.model.js";
import { uploadToCloudinary } from "./media.controller.js";

/**
 * @desc Register user for an event
 * @route POST /api/events/:id/register
 * @access User
 */
export const registerForEvent = async (req, res) => {
  try {
    const {id} = req.params;
    const userId = req.user._id;

    // Check duplicate
    const exists = await Registration.findOne({ eventId:id, userId });
    if (exists) return res.status(400).json({ message: "Already registered" });

    const event = await Event.findById(id);
    if (!event) return res.status(404).json({ message: "Event not found" });

    if ((event.fee || 0) > 0) {
      return res.status(400).json({ message: "This is a paid event. Please upload payment screenshot." });
    }

    const registration = await Registration.create({
      eventId:id,
      userId,
      paymentStatus: "free",
      amount: 0,
    });
    res.status(201).json({ message: "Congrats,You have registered successfully", registration });
  } catch (error) {
    res.status(500).json({ message: "Registration failed", error });
  }
};

export const registerForPaidEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const exists = await Registration.findOne({ eventId: id, userId });
    if (exists) return res.status(400).json({ message: "Already registered" });

    const event = await Event.findById(id);
    if (!event) return res.status(404).json({ message: "Event not found" });

    if ((event.fee || 0) <= 0) {
      return res.status(400).json({ message: "This event is free. Use normal registration." });
    }

    if (!req.file?.buffer) {
      return res.status(400).json({ message: "Payment screenshot is required" });
    }

    const uploadResult = await uploadToCloudinary(req.file.buffer, "image", "payment_screenshots");

    const registration = await Registration.create({
      eventId: id,
      userId,
      paymentStatus: "pending",
      amount: event.fee,
      paymentScreenshot: uploadResult.secure_url,
      paymentScreenshotPublicId: uploadResult.public_id,
    });

    res.status(201).json({
      message: "Registration submitted. Payment verification is pending.",
      registration,
    });
  } catch (error) {
    res.status(500).json({ message: "Paid registration failed", error: error.message });
  }
};

/**
 * @desc List  registration for an event in which user registered
 * @route GET /api/events/:id
 * @access user
 */
export const getRegistrationsByUserId = async (req, res) => {
  try {
    const registrations = await Registration.find({ userId: req.params.id})
      .populate("userId", "name email rollno branch year")
      .populate("eventId", "title description startDate endDate bannerImage fee upiId"); // populate event info

    res.status(200).json({ registrations });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch registrations", error });
  }
};


/**
 * @desc List all registrations for an event (Admin)
 * @route GET /api/events/:id/registrations
 * @access Admin
 */
export const getRegistrations = async (req, res) => {
  try {
    const registrations = await Registration.find()
      .populate("userId", "name email rollno branch year")
      .populate("eventId", "title startDate endDate image fee upiId"); // include event info

    res.status(200).json({ registrations });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch registrations", error });
  }
};

export const updatePaymentStatus = async (req, res) => {
  try {
    const { registrationId } = req.params;
    const { paymentStatus, adminNote } = req.body;

    if (!["approved", "rejected", "pending"].includes(paymentStatus)) {
      return res.status(400).json({ message: "Invalid payment status" });
    }

    const registration = await Registration.findById(registrationId);
    if (!registration) return res.status(404).json({ message: "Registration not found" });

    registration.paymentStatus = paymentStatus;
    registration.adminNote = adminNote || "";
    await registration.save();

    res.status(200).json({ message: `Payment ${paymentStatus}`, registration });
  } catch (error) {
    res.status(500).json({ message: "Failed to update payment status", error: error.message });
  }
};


/**
 * @desc Cancel a registration
 * @route DELETE /api/events/:id/register/:userId
 * @access Admin/User
 */
export const cancelRegistration = async (req, res) => {
  try {
    const { id: eventId, userId:userId } = req.params;
    const registration = await Registration.findOneAndDelete({ eventId, userId });
    if (!registration) return res.status(404).json({ message: "Registration not found" });

    res.status(200).json({ message: "Registration canceled" });
  } catch (error) {
    res.status(500).json({ message: "Failed to cancel registration", error });
  }
};
