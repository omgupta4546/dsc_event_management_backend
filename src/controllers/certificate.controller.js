import crypto from "crypto";
import Certificate from "../models/Certificate/certificate.model.js";
import Event from "../models/Event/event.model.js";
import User from "../models/User/user.model.js";
import Registration from "../models/Event/registration.model.js";
import OrdinaryAttendance from "../models/Attendance/ordinaryAttendance.model.js";
import MemberAttendance from "../models/Attendance/memberAttendance.model.js";
import { uploadToCloudinary } from "./media.controller.js";
import cloudinary from "../utils/config/cloudinary.js";

/**
 * Generate a clean, unique certificate ID
 * Format: DSC-GC-2026-XXXXX
 */
const generateCertificateCode = (eventTitle = "") => {
  let prefix = "DSC";
  const titleClean = eventTitle.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  if (titleClean.includes("GIT")) {
    prefix = "DSC-GC";
  } else if (titleClean.length >= 2) {
    prefix = `DSC-${titleClean.substring(0, 3)}`;
  }

  const year = new Date().getFullYear();
  const randomChars = crypto.randomBytes(3).toString("hex").toUpperCase().substring(0, 5);
  return `${prefix}-${year}-${randomChars}`;
};

/**
 * @desc Bulk generate authentic certificates for an event
 * @route POST /api/certificates/generate-bulk
 * @access Admin
 * @body { eventId, target: "attended" | "all_registered" | "custom_users", userIds?: string[], certificateType?: string, issueDate?: string }
 */
export const generateBulkCertificates = async (req, res) => {
  try {
    const { eventId, target = "attended", userIds = [], certificateType = "participation", issueDate } = req.body;
    const adminId = req.user._id;

    if (!eventId) {
      return res.status(400).json({ message: "Event ID is required" });
    }

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    let targetUserIds = [];

    if (target === "attended" || target === "both_days") {
      // Fetch users who attended BOTH days (all event dates: 22 & 23 Oct)
      const ordinaryAttendances = await OrdinaryAttendance.find({ eventId }).select("userId date");
      const memberAttendances = await MemberAttendance.find({ eventId, type: "event" }).select("userId date");

      const allRecords = [...ordinaryAttendances, ...memberAttendances];
      const distinctDates = Array.from(new Set(allRecords.map((r) => r.date))).sort();

      const userDateMap = new Map();
      for (const r of allRecords) {
        const uid = r.userId.toString();
        if (!userDateMap.has(uid)) userDateMap.set(uid, new Set());
        userDateMap.get(uid).add(r.date);
      }

      // If multi-day event (distinctDates >= 2), require both days; otherwise 1 day
      const requiredDaysCount = distinctDates.length >= 2 ? distinctDates.length : 1;
      const eligibleUsers = [];

      for (const [uid, dSet] of userDateMap.entries()) {
        if (dSet.size >= requiredDaysCount) {
          eligibleUsers.push(uid);
        }
      }

      targetUserIds = eligibleUsers;
    } else if (target === "attended_any") {
      // Users who attended any day (1 or more days)
      const ordinaryAttendances = await OrdinaryAttendance.find({ eventId }).select("userId");
      const memberAttendances = await MemberAttendance.find({ eventId, type: "event" }).select("userId");

      const uniqueSet = new Set([
        ...ordinaryAttendances.map((a) => a.userId.toString()),
        ...memberAttendances.map((a) => a.userId.toString()),
      ]);

      targetUserIds = Array.from(uniqueSet);
    } else if (target === "all_registered") {
      // Fetch all registered users
      const registrations = await Registration.find({
        eventId,
        status: "registered",
        paymentStatus: { $in: ["free", "approved"] },
      }).select("userId");

      const uniqueSet = new Set(registrations.map((r) => r.userId.toString()));
      targetUserIds = Array.from(uniqueSet);
    } else if (target === "custom_users") {
      targetUserIds = Array.isArray(userIds) ? userIds : [];
    }

    if (targetUserIds.length === 0) {
      return res.status(400).json({
        message: target === "attended" || target === "both_days"
          ? "No students found who attended both days of this event (22 & 23 Oct)" 
          : "No eligible users found to generate certificates",
        totalEligible: 0,
        createdCount: 0,
        existingCount: 0,
      });
    }

    // Fetch existing certificates for this event to avoid duplicate creation
    const existingCertificates = await Certificate.find({ eventId }).select("userId certificateId");
    const existingUserMap = new Map();
    existingCertificates.forEach((c) => existingUserMap.set(c.userId.toString(), c));

    // Fetch user details
    const users = await User.find({ _id: { $in: targetUserIds } }).select("name email rollno branch year");

    const newCertificatesToInsert = [];
    const finalDate = issueDate ? new Date(issueDate) : (event.certificateTemplate?.issueDate || new Date());

    for (const student of users) {
      const studentIdStr = student._id.toString();
      if (existingUserMap.has(studentIdStr)) {
        continue; // Already has certificate
      }

      // Generate unique code and ensure no collision
      let uniqueCode = generateCertificateCode(event.title);
      while (await Certificate.findOne({ certificateId: uniqueCode })) {
        uniqueCode = generateCertificateCode(event.title);
      }

      newCertificatesToInsert.push({
        certificateId: uniqueCode,
        eventId: event._id,
        userId: student._id,
        recipientName: student.name,
        recipientRollNo: student.rollno || "N/A",
        recipientBranch: student.branch || "",
        recipientYear: student.year || 1,
        recipientEmail: student.email || "",
        eventTitle: event.title.trim(),
        issueDate: finalDate,
        certificateType: certificateType || "participation",
        issuedBy: adminId,
        templateConfig: {
          imageUrl: event.certificateTemplate?.imageUrl || "",
          qrPosition: event.certificateTemplate?.qrPosition || "bottom-center",
          nameX: event.certificateTemplate?.nameX ?? 50,
          nameY: event.certificateTemplate?.nameY ?? 47,
          nameFontSize: event.certificateTemplate?.nameFontSize ?? 54,
          nameColor: event.certificateTemplate?.nameColor || "#000000",
          nameFontWeight: event.certificateTemplate?.nameFontWeight || "bold",
          showRollNo: Boolean(event.certificateTemplate?.showRollNo),
          showBranch: Boolean(event.certificateTemplate?.showBranch),
          qrX: event.certificateTemplate?.qrX ?? 50,
          qrY: event.certificateTemplate?.qrY ?? 88,
          qrSize: event.certificateTemplate?.qrSize ?? 140,
          transparentQr: event.certificateTemplate?.transparentQr !== false,
        },
      });
    }

    let insertedDocs = [];
    if (newCertificatesToInsert.length > 0) {
      insertedDocs = await Certificate.insertMany(newCertificatesToInsert);
    }

    const totalEligible = users.length;
    const createdCount = insertedDocs.length;
    const existingCount = totalEligible - createdCount;

    return res.status(200).json({
      message: `Successfully generated ${createdCount} new certificate(s) for ${event.title}!`,
      totalEligible,
      createdCount,
      existingCount,
      event: {
        id: event._id,
        title: event.title,
      },
    });
  } catch (error) {
    console.error("Bulk certificate generation error:", error);
    return res.status(500).json({
      message: "Failed to generate certificates",
      error: error.message,
    });
  }
};

/**
 * @desc Get all certificates for an event (Admin)
 * @route GET /api/certificates/event/:eventId
 * @access Admin
 */
export const getCertificatesByEvent = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { search = "", status } = req.query;

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    // Get attendance & registration counts for dashboard stats
    const ordRecords = await OrdinaryAttendance.find({ eventId }).select("userId date");
    const memRecords = await MemberAttendance.find({ eventId, type: "event" }).select("userId date");
    const allRecords = [...ordRecords, ...memRecords];
    const distinctDates = Array.from(new Set(allRecords.map((r) => r.date))).sort();

    const userDateMap = new Map();
    for (const r of allRecords) {
      const uid = r.userId.toString();
      if (!userDateMap.has(uid)) userDateMap.set(uid, new Set());
      userDateMap.get(uid).add(r.date);
    }

    const requiredDays = distinctDates.length >= 2 ? distinctDates.length : 1;
    let attendedBothDaysCount = 0;
    let attendedSingleDayCount = 0;

    for (const dSet of userDateMap.values()) {
      if (dSet.size >= requiredDays) attendedBothDaysCount++;
      else attendedSingleDayCount++;
    }

    const totalAttendeesAnyDay = userDateMap.size;
    const attendedCount = attendedBothDaysCount; // Primary eligible count (Both days)
    const registeredCount = await Registration.countDocuments({ eventId, status: "registered" });

    const query = { eventId };
    if (status) query.status = status;

    if (search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      query.$or = [
        { recipientName: regex },
        { recipientRollNo: regex },
        { recipientBranch: regex },
        { certificateId: regex },
        { recipientEmail: regex },
      ];
    }

    const certificates = await Certificate.find(query)
      .populate("userId", "name rollno branch year email")
      .populate("issuedBy", "name")
      .populate("eventId", "title startDate endDate certificateTemplate")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      event: {
        _id: event._id,
        title: event.title,
        startDate: event.startDate,
        endDate: event.endDate,
        certificateTemplate: event.certificateTemplate,
      },
      stats: {
        totalCertificates: certificates.length,
        attendedCount,
        attendedBothDaysCount,
        attendedSingleDayCount,
        totalAttendeesAnyDay,
        registeredCount,
        distinctDates,
      },
      certificates,
    });
  } catch (error) {
    console.error("Get certificates by event error:", error);
    return res.status(500).json({
      message: "Failed to fetch event certificates",
      error: error.message,
    });
  }
};

/**
 * @desc Issue or update a single certificate manually (Admin)
 * Admin has 100% authority to issue authentic certificates to ANY student/individual,
 * whether attendance was marked or not!
 * @route POST /api/certificates/issue-single
 * @access Admin
 */
export const issueSingleCertificate = async (req, res) => {
  try {
    const {
      eventId,
      userId,
      recipientName,
      recipientRollNo,
      recipientBranch,
      recipientEmail,
      certificateType = "participation",
      issueDate,
      customNotes,
    } = req.body;

    if (!eventId) {
      return res.status(400).json({ message: "Event ID is required" });
    }

    if (!recipientName?.trim() && !userId) {
      return res.status(400).json({ message: "Student Name or User is required" });
    }

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: "Event not found" });

    // Look up or link to student user
    let user = null;
    if (userId) {
      user = await User.findById(userId);
    }
    if (!user && recipientEmail?.trim()) {
      user = await User.findOne({ email: recipientEmail.trim().toLowerCase() });
    }
    if (!user && recipientRollNo?.trim() && recipientRollNo.trim() !== "N/A") {
      user = await User.findOne({ rollno: recipientRollNo.trim() });
    }

    // If still no user exists in MongoDB, create an official student record
    if (!user) {
      const cleanEmail = recipientEmail?.trim().toLowerCase() || `student_${Date.now()}@dsc.rtu`;
      user = await User.create({
        name: (recipientName || "DSC Student").trim(),
        email: cleanEmail,
        rollno: recipientRollNo?.trim() || "N/A",
        branch: recipientBranch?.trim() || "General",
        year: 1,
        role: "user",
        password: crypto.randomBytes(8).toString("hex"),
      });
    }

    // Check if certificate already exists for this event + user
    let existing = await Certificate.findOne({ eventId, userId: user._id });

    const finalDate = issueDate ? new Date(issueDate) : (existing?.issueDate || event.certificateTemplate?.issueDate || new Date());

    const tConfig = {
      imageUrl: event.certificateTemplate?.imageUrl || "",
      qrPosition: event.certificateTemplate?.qrPosition || "bottom-center",
      nameX: event.certificateTemplate?.nameX,
      nameY: event.certificateTemplate?.nameY,
      nameFontSize: event.certificateTemplate?.nameFontSize,
      nameColor: event.certificateTemplate?.nameColor,
      showRollNo: event.certificateTemplate?.showRollNo,
      qrX: event.certificateTemplate?.qrX,
      qrY: event.certificateTemplate?.qrY,
      qrSize: event.certificateTemplate?.qrSize,
      transparentQr: event.certificateTemplate?.transparentQr,
    };

    if (existing) {
      existing.recipientName = recipientName?.trim() || user.name;
      existing.recipientRollNo = recipientRollNo?.trim() || user.rollno || "N/A";
      existing.recipientBranch = recipientBranch?.trim() || user.branch || "";
      existing.recipientEmail = recipientEmail?.trim() || user.email;
      existing.certificateType = certificateType;
      existing.issueDate = finalDate;
      existing.status = "active";
      existing.templateConfig = tConfig;
      if (customNotes !== undefined) existing.customNotes = customNotes;
      await existing.save();

      return res.status(200).json({
        message: `Updated certificate for ${existing.recipientName} (Admin Override)`,
        certificate: existing,
      });
    }

    let uniqueCode = generateCertificateCode(event.title);
    while (await Certificate.findOne({ certificateId: uniqueCode })) {
      uniqueCode = generateCertificateCode(event.title);
    }

    const certificate = await Certificate.create({
      certificateId: uniqueCode,
      eventId: event._id,
      userId: user._id,
      recipientName: recipientName?.trim() || user.name,
      recipientRollNo: recipientRollNo?.trim() || user.rollno || "N/A",
      recipientBranch: recipientBranch?.trim() || user.branch || "General",
      recipientYear: user.year || 1,
      recipientEmail: recipientEmail?.trim() || user.email,
      eventTitle: event.title.trim(),
      issueDate: finalDate,
      certificateType,
      issuedBy: req.user._id,
      customNotes: customNotes || "Manually issued by administrator",
      templateConfig: tConfig,
    });

    return res.status(201).json({
      message: `Successfully issued authentic certificate to ${certificate.recipientName}`,
      certificate,
    });
  } catch (error) {
    console.error("Issue single certificate error:", error);
    return res.status(500).json({
      message: "Failed to issue certificate",
      error: error.message,
    });
  }
};

/**
 * @desc Get all registered students & attendees for an event with attendance and certificate status
 * Enables Admin to see who attended vs did not attend, and issue certificates to ANY individual!
 * @route GET /api/certificates/candidates/:eventId
 * @access Admin
 */
export const getEventCandidates = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { search = "" } = req.query;

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: "Event not found" });

    // 1. Fetch Registrations
    const registrations = await Registration.find({
      eventId,
      status: "registered",
    }).populate("userId", "name email rollno branch year");

    // 2. Fetch Attendances with Dates
    const [ordinaryAtt, memberAtt] = await Promise.all([
      OrdinaryAttendance.find({ eventId }).select("userId date"),
      MemberAttendance.find({ eventId, type: "event" }).select("userId date"),
    ]);

    const allRecords = [...ordinaryAtt, ...memberAtt];
    const distinctDates = Array.from(new Set(allRecords.map((r) => r.date))).sort();
    const requiredDays = distinctDates.length >= 2 ? distinctDates.length : 1;

    const userDateMap = new Map();
    for (const r of allRecords) {
      const uid = r.userId.toString();
      if (!userDateMap.has(uid)) userDateMap.set(uid, new Set());
      userDateMap.get(uid).add(r.date);
    }

    // 3. Fetch Existing Certificates
    const existingCerts = await Certificate.find({ eventId });
    const certMap = new Map();
    existingCerts.forEach((c) => certMap.set(c.userId.toString(), c));

    // 4. Combine all unique users from registrations
    const candidateMap = new Map();

    registrations.forEach((r) => {
      if (r.userId) {
        const uId = r.userId._id.toString();
        const dSet = userDateMap.get(uId);
        const daysCount = dSet ? dSet.size : 0;
        const attendedBothDays = daysCount >= requiredDays;
        const attendedDates = dSet ? Array.from(dSet) : [];

        candidateMap.set(uId, {
          userId: uId,
          name: r.userId.name,
          email: r.userId.email,
          rollno: r.userId.rollno || "N/A",
          branch: r.userId.branch || "",
          registered: true,
          attended: attendedBothDays,
          attendedBothDays,
          daysAttendedCount: daysCount,
          attendedDates,
          hasCertificate: certMap.has(uId),
          certificateId: certMap.get(uId)?.certificateId || null,
          certificateStatus: certMap.get(uId)?.status || null,
        });
      }
    });

    // Also include anyone who attended but wasn't in registrations (e.g. spot entries)
    for (const [uId, dSet] of userDateMap.entries()) {
      if (!candidateMap.has(uId)) {
        const u = await User.findById(uId).select("name email rollno branch year");
        if (u) {
          const daysCount = dSet.size;
          const attendedBothDays = daysCount >= requiredDays;
          const attendedDates = Array.from(dSet);

          candidateMap.set(uId, {
            userId: uId,
            name: u.name,
            email: u.email,
            rollno: u.rollno || "N/A",
            branch: u.branch || "",
            registered: false,
            attended: attendedBothDays,
            attendedBothDays,
            daysAttendedCount: daysCount,
            attendedDates,
            hasCertificate: certMap.has(uId),
            certificateId: certMap.get(uId)?.certificateId || null,
            certificateStatus: certMap.get(uId)?.status || null,
          });
        }
      }
    }

    let candidates = Array.from(candidateMap.values());

    // Search filter
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      candidates = candidates.filter(
        (c) =>
          c.name?.toLowerCase().includes(q) ||
          c.rollno?.toLowerCase().includes(q) ||
          c.email?.toLowerCase().includes(q)
      );
    }

    // Sort: Attendees and Registered first, then alphabetically
    candidates.sort((a, b) => {
      if (a.hasCertificate !== b.hasCertificate) return a.hasCertificate ? 1 : -1;
      return a.name.localeCompare(b.name);
    });

    return res.status(200).json({
      totalCandidates: candidates.length,
      candidates,
    });
  } catch (error) {
    console.error("Get event candidates error:", error);
    return res.status(500).json({
      message: "Failed to fetch event candidates",
      error: error.message,
    });
  }
};

/**
 * @desc Get certificates issued to the logged-in student
 * @route GET /api/certificates/my
 * @access Private (Student / Member)
 */
export const getMyCertificates = async (req, res) => {
  try {
    const userId = req.user._id;

    const certificates = await Certificate.find({ userId, status: "active" })
      .populate("eventId", "title startDate endDate bannerImage certificateTemplate location")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      count: certificates.length,
      certificates,
    });
  } catch (error) {
    console.error("Get my certificates error:", error);
    return res.status(500).json({
      message: "Failed to fetch your certificates",
      error: error.message,
    });
  }
};

/**
 * @desc Public Verification Endpoint (NO AUTH REQUIRED)
 * @route GET /api/certificates/verify/:certificateId
 * @access Public
 * @param certificateId (e.g. DSC-GC-2026-7K9PX)
 */
export const verifyCertificate = async (req, res) => {
  try {
    const rawId = req.params.certificateId;
    if (!rawId) {
      return res.status(400).json({ valid: false, message: "Certificate ID is required" });
    }

    const certificateId = rawId.trim().toUpperCase();

    const certificate = await Certificate.findOne({ certificateId })
      .populate("eventId", "title startDate endDate certificateTemplate")
      .populate("userId", "name rollno branch year email");

    if (!certificate) {
      return res.status(404).json({
        valid: false,
        status: "not_found",
        certificateId,
        message: "This certificate could not be found or is not authentic. Please verify the ID or QR code.",
      });
    }

    if (certificate.status === "revoked") {
      return res.status(200).json({
        valid: false,
        status: "revoked",
        certificateId: certificate.certificateId,
        recipientName: certificate.recipientName,
        eventTitle: certificate.eventTitle,
        message: "This certificate has been revoked by Developer Student Club RTU.",
      });
    }

    return res.status(200).json({
      valid: true,
      status: "active",
      message: "Official credential verified authentic by Developer Student Club (DSC) RTU.",
      certificate: {
        _id: certificate._id,
        certificateId: certificate.certificateId,
        recipientName: certificate.recipientName,
        recipientRollNo: certificate.recipientRollNo,
        recipientBranch: certificate.recipientBranch,
        recipientYear: certificate.recipientYear,
        recipientEmail: certificate.recipientEmail,
        eventTitle: certificate.eventTitle,
        issueDate: certificate.issueDate,
        certificateType: certificate.certificateType,
        customNotes: certificate.customNotes,
        issuingOrganization: "Developer Student Club (DSC) RTU",
        verifiedAt: new Date(),
        event: certificate.eventId,
      },
    });
  } catch (error) {
    console.error("Verify certificate error:", error);
    return res.status(500).json({
      valid: false,
      message: "Verification service temporarily unavailable",
      error: error.message,
    });
  }
};

/**
 * @desc Upload custom certificate background template for an event
 * @route POST /api/certificates/template/:eventId
 * @access Admin
 */
export const uploadCertificateTemplate = async (req, res) => {
  try {
    const { eventId } = req.params;
    const {
      title,
      subtitle,
      bodyText,
      signatory1Name,
      signatory1Role,
      signatory2Name,
      signatory2Role,
      qrPosition,
      issueDate,
      nameX,
      nameY,
      nameFontSize,
      nameColor,
      nameFontWeight,
      showRollNo,
      showBranch,
      qrX,
      qrY,
      qrSize,
      transparentQr,
    } = req.body;

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    if (!event.certificateTemplate) {
      event.certificateTemplate = {};
    }

    // If an image file was uploaded
    if (req.file && req.file.buffer) {
      // Remove old image from Cloudinary if exists
      if (event.certificateTemplate?.imagePublicId) {
        try {
          await cloudinary.uploader.destroy(event.certificateTemplate.imagePublicId);
        } catch (delErr) {
          console.warn("Could not delete previous template image:", delErr.message);
        }
      }

      const uploadResult = await uploadToCloudinary(req.file.buffer, "image", "certificate_templates");
      event.certificateTemplate.imageUrl = uploadResult.secure_url;
      event.certificateTemplate.imagePublicId = uploadResult.public_id;
    }

    if (title) event.certificateTemplate.title = title;
    if (subtitle) event.certificateTemplate.subtitle = subtitle;
    if (bodyText) event.certificateTemplate.bodyText = bodyText;
    if (signatory1Name) event.certificateTemplate.signatory1Name = signatory1Name;
    if (signatory1Role) event.certificateTemplate.signatory1Role = signatory1Role;
    if (signatory2Name) event.certificateTemplate.signatory2Name = signatory2Name;
    if (signatory2Role) event.certificateTemplate.signatory2Role = signatory2Role;
    if (qrPosition) event.certificateTemplate.qrPosition = qrPosition;
    if (issueDate) event.certificateTemplate.issueDate = new Date(issueDate);

    // Position & Style overrides
    if (nameX !== undefined) event.certificateTemplate.nameX = Number(nameX);
    if (nameY !== undefined) event.certificateTemplate.nameY = Number(nameY);
    if (nameFontSize !== undefined) event.certificateTemplate.nameFontSize = Number(nameFontSize);
    if (nameColor !== undefined) event.certificateTemplate.nameColor = nameColor;
    if (nameFontWeight !== undefined) event.certificateTemplate.nameFontWeight = nameFontWeight;
    if (showRollNo !== undefined) event.certificateTemplate.showRollNo = showRollNo === "true" || showRollNo === true;
    if (showBranch !== undefined) event.certificateTemplate.showBranch = showBranch === "true" || showBranch === true;
    if (qrX !== undefined) event.certificateTemplate.qrX = Number(qrX);
    if (qrY !== undefined) event.certificateTemplate.qrY = Number(qrY);
    if (qrSize !== undefined) event.certificateTemplate.qrSize = Number(qrSize);
    if (transparentQr !== undefined) event.certificateTemplate.transparentQr = transparentQr === "true" || transparentQr === true;

    await event.save();

    // Also update all existing certificates for this event to use the new template settings
    await Certificate.updateMany(
      { eventId },
      {
        $set: {
          "templateConfig.imageUrl": event.certificateTemplate.imageUrl || "",
          "templateConfig.qrPosition": event.certificateTemplate.qrPosition || "bottom-center",
          "templateConfig.nameX": event.certificateTemplate.nameX,
          "templateConfig.nameY": event.certificateTemplate.nameY,
          "templateConfig.nameFontSize": event.certificateTemplate.nameFontSize,
          "templateConfig.nameColor": event.certificateTemplate.nameColor,
          "templateConfig.nameFontWeight": event.certificateTemplate.nameFontWeight || "bold",
          "templateConfig.showRollNo": event.certificateTemplate.showRollNo,
          "templateConfig.showBranch": event.certificateTemplate.showBranch,
          "templateConfig.qrX": event.certificateTemplate.qrX,
          "templateConfig.qrY": event.certificateTemplate.qrY,
          "templateConfig.qrSize": event.certificateTemplate.qrSize,
          "templateConfig.transparentQr": event.certificateTemplate.transparentQr,
        },
      }
    );

    return res.status(200).json({
      message: "Certificate template updated successfully!",
      certificateTemplate: event.certificateTemplate,
    });
  } catch (error) {
    console.error("Upload template error:", error);
    return res.status(500).json({
      message: "Failed to upload certificate template",
      error: error.message,
    });
  }
};

/**
 * @desc Revoke or activate a certificate (Admin)
 * @route PATCH /api/certificates/:certificateId/status
 * @access Admin
 */
export const updateCertificateStatus = async (req, res) => {
  try {
    const { certificateId } = req.params;
    const { status } = req.body;

    if (!["active", "revoked"].includes(status)) {
      return res.status(400).json({ message: "Invalid status value" });
    }

    const certificate = await Certificate.findOneAndUpdate(
      { certificateId: certificateId.toUpperCase() },
      { $set: { status } },
      { new: true }
    );

    if (!certificate) {
      return res.status(404).json({ message: "Certificate not found" });
    }

    return res.status(200).json({
      message: `Certificate status updated to ${status}`,
      certificate,
    });
  } catch (error) {
    console.error("Update certificate status error:", error);
    return res.status(500).json({
      message: "Failed to update certificate status",
      error: error.message,
    });
  }
};

/**
 * @desc Delete a certificate (Admin)
 * @route DELETE /api/certificates/:certificateId
 * @access Admin
 */
export const deleteCertificate = async (req, res) => {
  try {
    const { certificateId } = req.params;

    const certificate = await Certificate.findOneAndDelete({
      certificateId: certificateId.toUpperCase(),
    });

    if (!certificate) {
      return res.status(404).json({ message: "Certificate not found" });
    }

    return res.status(200).json({
      message: `Certificate ${certificateId} deleted successfully`,
    });
  } catch (error) {
    console.error("Delete certificate error:", error);
    return res.status(500).json({
      message: "Failed to delete certificate",
      error: error.message,
    });
  }
};
