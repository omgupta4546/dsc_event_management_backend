import Registration from "../models/Event/registration.model.js";
import Event from "../models/Event/event.model.js";
import { uploadToCloudinary } from "./media.controller.js";
import Razorpay from "razorpay";
import crypto from "crypto";
import { validateReferralForEvent } from "../utils/referralCode.js";

/**
 * @desc Register user for an event
 * @route POST /api/events/:id/register
 * @access User
 */
export const validateReferralCode = async (req, res) => {
  try {
    const { id } = req.params;
    const { referralCode } = req.body || {};
    const result = await validateReferralForEvent(id, referralCode);
    if (!result.valid) {
      return res.status(400).json({ valid: false, message: result.message });
    }
    return res.status(200).json({
      valid: true,
      empty: Boolean(result.empty),
      referralCode: result.referralCode || "",
    });
  } catch (error) {
    res.status(500).json({ valid: false, message: "Failed to validate referral code", error: error.message });
  }
};

export const registerForEvent = async (req, res) => {
  try {
    const {id} = req.params;
    const userId = req.user._id;
    const { referralCode } = req.body || {};

    // Check duplicate
    const exists = await Registration.findOne({ eventId:id, userId });
    if (exists) return res.status(400).json({ message: "Already registered" });

    const event = await Event.findById(id);
    if (!event) return res.status(404).json({ message: "Event not found" });

    if ((event.fee || 0) > 0) {
      return res.status(400).json({ message: "This is a paid event. Please upload payment screenshot." });
    }

    const referralCheck = await validateReferralForEvent(id, referralCode);
    if (!referralCheck.valid) {
      return res.status(400).json({ message: referralCheck.message });
    }

    const registration = await Registration.create({
      eventId:id,
      userId,
      paymentStatus: "free",
      amount: 0,
      referralCode: referralCheck.referralCode || "",
      referredByVolunteerId: referralCheck.assignment?.volunteerId || null,
      eventVolunteerId: referralCheck.assignment?._id || null,
      referredVolunteerName: referralCheck.assignment?.volunteerName || "",
    });
    res.status(201).json({
      message: "Congrats,You have registered successfully",
      registration,
      whatsappLink: event.whatsappLink || "",
      eventTitle: event.title,
    });
  } catch (error) {
    res.status(500).json({ message: "Registration failed", error });
  }
};

export const registerForPaidEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;
    const { referralCode } = req.body || {};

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

    const referralCheck = await validateReferralForEvent(id, referralCode);
    if (!referralCheck.valid) {
      return res.status(400).json({ message: referralCheck.message });
    }

    const uploadResult = await uploadToCloudinary(req.file.buffer, "image", "payment_screenshots");

    const registration = await Registration.create({
      eventId: id,
      userId,
      paymentStatus: "pending",
      amount: event.fee,
      paymentScreenshot: uploadResult.secure_url,
      paymentScreenshotPublicId: uploadResult.public_id,
      referralCode: referralCheck.referralCode || "",
      referredByVolunteerId: referralCheck.assignment?.volunteerId || null,
      eventVolunteerId: referralCheck.assignment?._id || null,
      referredVolunteerName: referralCheck.assignment?.volunteerName || "",
    });

    res.status(201).json({
      message: "Registration submitted. Payment verification is pending.",
      registration,
      whatsappLink: event.whatsappLink || "",
      eventTitle: event.title,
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
      .populate("eventId", "title description startDate endDate bannerImage fee upiId whatsappLink"); // populate event info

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
      .populate("eventId", "title startDate endDate image bannerImage fee upiId whatsappLink"); // include event info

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

/**
 * @desc Create a Razorpay order for paid registration
 * @route POST /api/registration/create-order/:id
 * @access User
 */
export const createRazorpayOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;
    const { referralCode } = req.body || {};

    // Check duplicate registration
    const exists = await Registration.findOne({ eventId: id, userId });
    if (exists) return res.status(400).json({ message: "Already registered for this event" });

    const event = await Event.findById(id);
    if (!event) return res.status(404).json({ message: "Event not found" });

    if ((event.fee || 0) <= 0) {
      return res.status(400).json({ message: "This event is free. Use normal registration." });
    }

    // Validate referral code BEFORE initiating Razorpay payment order
    const referralCheck = await validateReferralForEvent(id, referralCode);
    if (!referralCheck.valid) {
      return res.status(400).json({ message: referralCheck.message });
    }

    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      return res.status(500).json({ message: "Razorpay credentials are not configured on the server" });
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    const options = {
      amount: Math.round(event.fee * 100), // Razorpay expects amount in paise
      currency: "INR",
      receipt: `rcpt_${Date.now()}_${String(userId).slice(-6)}`,
      notes: {
        eventId: String(id),
        userId: String(userId),
        referralCode: referralCheck.referralCode || "",
      },
    };

    const order = await razorpay.orders.create(options);

    res.status(201).json({
      order,
      razorpayKeyId: process.env.RAZORPAY_KEY_ID,
      referralCode: referralCheck.referralCode || "",
    });
  } catch (error) {
    console.error("Razorpay Order Creation Error:", error);
    res.status(500).json({ message: "Failed to create Razorpay order", error: error.message });
  }
};

/**
 * @desc Verify Razorpay payment and register user for event
 * @route POST /api/registration/verify-payment/:id
 * @access User
 */
export const verifyRazorpayPayment = async (req, res) => {
  try {
    const { id } = req.params; // eventId
    const userId = req.user._id;
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      referralCode,
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: "Payment details are incomplete" });
    }

    // Verify cryptographic signature
    const sign = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSign = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(sign.toString())
      .digest("hex");

    if (expectedSign !== razorpay_signature) {
      return res.status(400).json({ message: "Transaction verification failed (Invalid signature)" });
    }

    // Double check duplicate registration
    const exists = await Registration.findOne({ eventId: id, userId });
    if (exists) return res.status(400).json({ message: "Already registered for this event" });

    const event = await Event.findById(id);
    if (!event) return res.status(404).json({ message: "Event not found" });

    const referralCheck = await validateReferralForEvent(id, referralCode);

    const registration = await Registration.create({
      eventId: id,
      userId,
      paymentStatus: "approved", // auto approved on successful razorpay payment
      amount: event.fee,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      referralCode: referralCheck.valid ? (referralCheck.referralCode || "") : "",
      referredByVolunteerId: referralCheck.valid ? (referralCheck.assignment?.volunteerId || null) : null,
      eventVolunteerId: referralCheck.valid ? (referralCheck.assignment?._id || null) : null,
      referredVolunteerName: referralCheck.valid ? (referralCheck.assignment?.volunteerName || "") : "",
    });

    res.status(201).json({
      message: "Payment verified successfully. You are now registered!",
      registration,
      whatsappLink: event.whatsappLink || "",
      eventTitle: event.title,
    });
  } catch (error) {
    res.status(500).json({ message: "Payment verification failed", error: error.message });
  }
};

