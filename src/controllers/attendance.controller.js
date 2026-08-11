import MemberAttendance from "../models/Attendance/memberAttendance.model.js";
import OrdinaryAttendance from "../models/Attendance/ordinaryAttendance.model.js";
import User from "../models/User/user.model.js";
import Event from "../models/Event/event.model.js";

/**
 * @desc Mark attendance by scanning QR code (Admin only)
 * @route POST /api/attendance/mark
 * @access Admin
 * @body { userId, type?, eventId? }
 *   - type: "meeting" | "event" (for members), always "event" for ordinary
 *   - eventId: required when type is "event"
 */
export const markAttendance = async (req, res) => {
  try {
    const { userId, type, eventId } = req.body;
    const adminId = req.user._id;

    if (!userId) {
      return res.status(400).json({ message: "User ID is required" });
    }

    const user = await User.findById(userId).select("name email rollno userType");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD

    if (user.userType === "member") {
      // Core member — can have meeting or event attendance
      const attendanceType = type || "meeting";

      if (attendanceType === "event" && !eventId) {
        return res.status(400).json({ message: "Event ID is required for event attendance" });
      }

      if (attendanceType === "event") {
        const event = await Event.findById(eventId);
        if (!event) return res.status(404).json({ message: "Event not found" });
      }

      // Check duplicate
      const existing = await MemberAttendance.findOne({
        userId,
        date: today,
        type: attendanceType,
        eventId: attendanceType === "event" ? eventId : null,
      });

      if (existing) {
        return res.status(400).json({ 
          message: `Attendance already marked for ${user.name} today (${attendanceType})`,
          alreadyMarked: true,
          user: { name: user.name, email: user.email, rollno: user.rollno, userType: user.userType }
        });
      }

      const attendance = await MemberAttendance.create({
        userId,
        type: attendanceType,
        eventId: attendanceType === "event" ? eventId : null,
        date: today,
        markedBy: adminId,
      });

      return res.status(201).json({
        message: `✅ Attendance marked for ${user.name} (Core Member - ${attendanceType})`,
        attendance,
        user: { name: user.name, email: user.email, rollno: user.rollno, userType: user.userType },
      });
    } else {
      // Ordinary user — event-based attendance only
      if (!eventId) {
        return res.status(400).json({ message: "Event ID is required for ordinary user attendance" });
      }

      const event = await Event.findById(eventId);
      if (!event) return res.status(404).json({ message: "Event not found" });

      // Check duplicate
      const existing = await OrdinaryAttendance.findOne({
        userId,
        eventId,
        date: today,
      });

      if (existing) {
        return res.status(400).json({
          message: `Attendance already marked for ${user.name} today for this event`,
          alreadyMarked: true,
          user: { name: user.name, email: user.email, rollno: user.rollno, userType: user.userType }
        });
      }

      const attendance = await OrdinaryAttendance.create({
        userId,
        eventId,
        date: today,
        markedBy: adminId,
      });

      return res.status(201).json({
        message: `✅ Attendance marked for ${user.name} (Ordinary User - Event)`,
        attendance,
        user: { name: user.name, email: user.email, rollno: user.rollno, userType: user.userType },
      });
    }
  } catch (error) {
    // Handle duplicate key error
    if (error.code === 11000) {
      return res.status(400).json({ message: "Attendance already marked", alreadyMarked: true });
    }
    console.error("Mark attendance error:", error);
    res.status(500).json({ message: "Failed to mark attendance", error: error.message });
  }
};

/**
 * @desc Get attendance records (Admin only)
 * @route GET /api/attendance?type=member|ordinary|all&date=YYYY-MM-DD&eventId=xxx
 * @access Admin
 */
export const getAttendance = async (req, res) => {
  try {
    const { type = "all", date, eventId } = req.query;

    let memberRecords = [];
    let ordinaryRecords = [];

    if (type === "member" || type === "all") {
      const memberQuery = {};
      if (date) memberQuery.date = date;
      if (eventId) memberQuery.eventId = eventId;

      memberRecords = await MemberAttendance.find(memberQuery)
        .populate("userId", "name email rollno branch year userType")
        .populate("eventId", "title")
        .populate("markedBy", "name")
        .sort({ markedAt: -1 });
    }

    if (type === "ordinary" || type === "all") {
      const ordinaryQuery = {};
      if (date) ordinaryQuery.date = date;
      if (eventId) ordinaryQuery.eventId = eventId;

      ordinaryRecords = await OrdinaryAttendance.find(ordinaryQuery)
        .populate("userId", "name email rollno branch year userType")
        .populate("eventId", "title")
        .populate("markedBy", "name")
        .sort({ markedAt: -1 });
    }

    res.status(200).json({
      memberRecords,
      ordinaryRecords,
      totalMembers: memberRecords.length,
      totalOrdinary: ordinaryRecords.length,
      total: memberRecords.length + ordinaryRecords.length,
    });
  } catch (error) {
    console.error("Get attendance error:", error);
    res.status(500).json({ message: "Failed to fetch attendance", error: error.message });
  }
};

/**
 * @desc Get logged-in user's own attendance history
 * @route GET /api/attendance/my
 * @access Private (any logged-in user)
 */
export const getMyAttendance = async (req, res) => {
  try {
    const userId = req.user._id;
    const user = await User.findById(userId).select("userType");

    let records = [];

    if (user.userType === "member") {
      records = await MemberAttendance.find({ userId })
        .populate("eventId", "title")
        .sort({ markedAt: -1 });
    } else {
      records = await OrdinaryAttendance.find({ userId })
        .populate("eventId", "title")
        .sort({ markedAt: -1 });
    }

    res.status(200).json({
      records,
      total: records.length,
      userType: user.userType,
    });
  } catch (error) {
    console.error("Get my attendance error:", error);
    res.status(500).json({ message: "Failed to fetch your attendance", error: error.message });
  }
};
