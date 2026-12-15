import express from "express";
import { protect, admin } from "../middlewares/auth.middleware.js";
import upload from "../middlewares/multer.js";
import {
  registerForEvent,
  registerForPaidEvent,
  getRegistrations,
  cancelRegistration,
  getRegistrationsByUserId,
  updatePaymentStatus,
  createRazorpayOrder,
  verifyRazorpayPayment,
  validateReferralCode,
} from "../controllers/registration.controller.js";

const router = express.Router();


router.post("/validate-referral/:id", protect, validateReferralCode);
router.post("/register/:id", protect, registerForEvent);
router.post("/register-paid/:id", protect, upload.single("paymentScreenshot"), registerForPaidEvent);
router.post("/create-order/:id", protect, createRazorpayOrder);
router.post("/verify-payment/:id", protect, verifyRazorpayPayment);
router.get("/", protect, admin, getRegistrations); 
router.get("/:id",protect,getRegistrationsByUserId);
router.put("/:registrationId/payment-status", protect, admin, updatePaymentStatus);
router.delete("/register/:id/:userId", protect, cancelRegistration);

export default router;

