import express from "express";
import { protect, admin } from "../middlewares/auth.middleware.js";
import upload from "../middlewares/multer.js";
import {
  generateBulkCertificates,
  getCertificatesByEvent,
  issueSingleCertificate,
  getMyCertificates,
  verifyCertificate,
  uploadCertificateTemplate,
  updateCertificateStatus,
  deleteCertificate,
  getEventCandidates,
} from "../controllers/certificate.controller.js";

const router = express.Router();

/**
 * PUBLIC ROUTE:
 * Anyone scanning the QR code with any mobile device camera or visiting the link can verify.
 * No login or token required.
 */
router.get("/verify/:certificateId", verifyCertificate);

/**
 * PRIVATE ROUTE:
 * Logged-in students can view and download their own issued certificates.
 */
router.get("/my", protect, getMyCertificates);

/**
 * ADMIN ONLY ROUTES:
 * Manage templates, bulk generate, issue individual, status change, delete.
 */
router.get("/candidates/:eventId", protect, admin, getEventCandidates);
router.get("/event/:eventId", protect, admin, getCertificatesByEvent);
router.post("/generate-bulk", protect, admin, generateBulkCertificates);
router.post("/issue-single", protect, admin, issueSingleCertificate);
router.post("/template/:eventId", protect, admin, upload.single("template"), uploadCertificateTemplate);
router.patch("/:certificateId/status", protect, admin, updateCertificateStatus);
router.delete("/:certificateId", protect, admin, deleteCertificate);

export default router;
