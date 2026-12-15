import Event from "../models/Event/event.model.js";
import EventVolunteer from "../models/Event/eventVolunteer.model.js";
import Registration from "../models/Event/registration.model.js";
import User from "../models/User/user.model.js";
import {
  generateUniqueReferralCode,
  getUsedCodesForEvent,
} from "../utils/referralCode.js";

/**
 * Syncs event volunteers array (used during event creation / editing).
 * Preserves existing historical Registration records even when assignments are removed or codes change.
 */
export const syncEventVolunteersList = async (eventId, volunteersInput = []) => {
  if (!Array.isArray(volunteersInput)) return [];

  // Deduplicate by volunteerId
  const seenVolunteerIds = new Set();
  const normalizedInput = [];
  for (const item of volunteersInput) {
    const vid = String(item?.volunteerId || item?._id || "").trim();
    if (!vid || seenVolunteerIds.has(vid)) continue;
    seenVolunteerIds.add(vid);
    normalizedInput.push({
      volunteerId: vid,
      referralCode: typeof item?.referralCode === "string" ? item.referralCode.trim().toUpperCase() : "",
    });
  }

  // Validate volunteer user records exist
  const userIds = normalizedInput.map((v) => v.volunteerId);
  const users = await User.find({ _id: { $in: userIds } }).select(
    "name email rollno userType"
  );
  const userMap = new Map(users.map((u) => [String(u._id), u]));

  // Historical registration codes mapped by code -> referredByVolunteerId
  const historicalRegs = await Registration.find({
    eventId,
    referralCode: { $nin: ["", null] },
  }).select("referralCode referredByVolunteerId");

  const historicalCodeOwner = new Map();
  for (const reg of historicalRegs) {
    if (reg.referralCode && reg.referredByVolunteerId) {
      historicalCodeOwner.set(
        reg.referralCode.toUpperCase(),
        String(reg.referredByVolunteerId)
      );
    }
  }

  // Check duplicate explicit codes in payload
  const assignedCodes = new Set();
  const prepared = [];

  for (const item of normalizedInput) {
    const userDoc = userMap.get(item.volunteerId);
    if (!userDoc) {
      throw new Error(`Volunteer user not found: ${item.volunteerId}`);
    }

    let code = item.referralCode;
    if (code) {
      if (assignedCodes.has(code)) {
        throw new Error(`Duplicate referral code "${code}" within this event`);
      }
      const histOwner = historicalCodeOwner.get(code);
      if (histOwner && histOwner !== item.volunteerId) {
        throw new Error(
          `Referral code "${code}" was already used by another volunteer in this event`
        );
      }
      assignedCodes.add(code);
    }

    prepared.push({
      userDoc,
      referralCode: code,
    });
  }

  // Generate codes for any entries without an explicit code, avoiding both assignedCodes and historical codes of other volunteers
  for (const entry of prepared) {
    if (!entry.referralCode) {
      const blocked = new Set(assignedCodes);
      for (const [histCode, ownerId] of historicalCodeOwner.entries()) {
        if (ownerId !== String(entry.userDoc._id)) {
          blocked.add(histCode);
        }
      }
      entry.referralCode = generateUniqueReferralCode(entry.userDoc.name, blocked);
      assignedCodes.add(entry.referralCode);
    }
  }

  // Replace assignments for this event only (registrations remain untouched)
  await EventVolunteer.deleteMany({ eventId });

  if (prepared.length === 0) return [];

  const docsToInsert = prepared.map((entry) => ({
    eventId,
    volunteerId: entry.userDoc._id,
    volunteerName: entry.userDoc.name,
    volunteerEmail: entry.userDoc.email,
    volunteerRollNo: entry.userDoc.rollno || "",
    referralCode: entry.referralCode,
  }));

  return EventVolunteer.insertMany(docsToInsert);
};

/**
 * @desc Get volunteers assigned to a specific event
 * @route GET /api/events/:id/volunteers
 * @access Admin
 */
export const getEventVolunteers = async (req, res) => {
  try {
    const { id: eventId } = req.params;
    const event = await Event.findById(eventId).select("title referralEnabled");
    if (!event) return res.status(404).json({ message: "Event not found" });

    const volunteers = await EventVolunteer.find({ eventId })
      .populate("volunteerId", "name email rollno branch year userType")
      .sort({ createdAt: 1 });

    res.status(200).json({
      eventId: event._id,
      eventTitle: event.title,
      referralEnabled: Boolean(event.referralEnabled),
      volunteers,
    });
  } catch (error) {
    console.error("Failed to fetch event volunteers:", error);
    res.status(500).json({ message: "Failed to fetch event volunteers", error: error.message });
  }
};

/**
 * @desc Add a volunteer to an event with auto-generated or custom unique referral code
 * @route POST /api/events/:id/volunteers
 * @access Admin
 */
export const addEventVolunteer = async (req, res) => {
  try {
    const { id: eventId } = req.params;
    const { volunteerId, referralCode } = req.body;

    if (!volunteerId) {
      return res.status(400).json({ message: "Volunteer user ID is required" });
    }

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: "Event not found" });

    if (!event.referralEnabled) {
      return res.status(400).json({
        message: "Volunteer Referral System is disabled for this event",
      });
    }

    const userDoc = await User.findById(volunteerId).select("name email rollno");
    if (!userDoc) return res.status(404).json({ message: "Volunteer user not found" });

    const alreadyAssigned = await EventVolunteer.findOne({ eventId, volunteerId });
    if (alreadyAssigned) {
      return res.status(400).json({
        message: "This volunteer is already assigned to this event",
      });
    }

    const usedCodes = await getUsedCodesForEvent(eventId, null, volunteerId);
    let finalCode = typeof referralCode === "string" ? referralCode.trim().toUpperCase() : "";

    if (finalCode) {
      if (usedCodes.has(finalCode)) {
        return res.status(400).json({
          message: `Referral code "${finalCode}" is already in use for this event`,
        });
      }
    } else {
      finalCode = generateUniqueReferralCode(userDoc.name, usedCodes);
    }

    const assignment = await EventVolunteer.create({
      eventId,
      volunteerId: userDoc._id,
      volunteerName: userDoc.name,
      volunteerEmail: userDoc.email,
      volunteerRollNo: userDoc.rollno || "",
      referralCode: finalCode,
    });

    const populated = await EventVolunteer.findById(assignment._id).populate(
      "volunteerId",
      "name email rollno branch year userType"
    );

    res.status(201).json({
      message: "Volunteer added to event successfully",
      volunteer: populated,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        message: "Duplicate volunteer or referral code within this event",
      });
    }
    console.error("Add event volunteer error:", error);
    res.status(500).json({ message: "Failed to add volunteer", error: error.message });
  }
};

/**
 * @desc Edit or regenerate referral code for a volunteer in a specific event
 * @route PUT /api/events/:id/volunteers/:assignmentId
 * @access Admin
 */
export const updateEventVolunteer = async (req, res) => {
  try {
    const { id: eventId, assignmentId } = req.params;
    const { referralCode, regenerate } = req.body;

    const event = await Event.findById(eventId).select("referralEnabled");
    if (!event) return res.status(404).json({ message: "Event not found" });

    if (!event.referralEnabled) {
      return res.status(400).json({
        message: "Volunteer Referral System is disabled for this event",
      });
    }

    const assignment = await EventVolunteer.findOne({ _id: assignmentId, eventId });
    if (!assignment) {
      return res.status(404).json({ message: "Volunteer assignment not found for this event" });
    }

    const usedCodes = await getUsedCodesForEvent(
      eventId,
      assignment._id,
      assignment.volunteerId
    );

    let nextCode = "";
    if (regenerate) {
      usedCodes.add(assignment.referralCode.toUpperCase());
      nextCode = generateUniqueReferralCode(assignment.volunteerName, usedCodes);
    } else {
      nextCode = typeof referralCode === "string" ? referralCode.trim().toUpperCase() : "";
      if (!nextCode) {
        return res.status(400).json({ message: "Referral code cannot be empty" });
      }
      if (usedCodes.has(nextCode)) {
        return res.status(400).json({
          message: `Referral code "${nextCode}" is already used in this event`,
        });
      }
    }

    assignment.referralCode = nextCode;
    await assignment.save();

    const populated = await EventVolunteer.findById(assignment._id).populate(
      "volunteerId",
      "name email rollno branch year userType"
    );

    res.status(200).json({
      message: "Referral code updated successfully",
      volunteer: populated,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        message: "Referral code already exists in this event",
      });
    }
    console.error("Update event volunteer error:", error);
    res.status(500).json({ message: "Failed to update referral code", error: error.message });
  }
};

/**
 * @desc Remove a volunteer assignment from an event (historical registrations remain intact)
 * @route DELETE /api/events/:id/volunteers/:assignmentId
 * @access Admin
 */
export const removeEventVolunteer = async (req, res) => {
  try {
    const { id: eventId, assignmentId } = req.params;

    const assignment = await EventVolunteer.findOneAndDelete({
      _id: assignmentId,
      eventId,
    });

    if (!assignment) {
      return res.status(404).json({ message: "Volunteer assignment not found for this event" });
    }

    res.status(200).json({
      message: "Volunteer removed from event. Historical referral registrations remain preserved.",
      removedId: assignment._id,
    });
  } catch (error) {
    console.error("Remove event volunteer error:", error);
    res.status(500).json({ message: "Failed to remove volunteer", error: error.message });
  }
};

/**
 * @desc Get event-specific Volunteer Referral Leaderboard (Admin only)
 * @route GET /api/events/:id/leaderboard
 * @access Admin
 */
export const getEventLeaderboard = async (req, res) => {
  try {
    const { id: eventId } = req.params;
    const event = await Event.findById(eventId).select("title referralEnabled");
    if (!event) return res.status(404).json({ message: "Event not found" });

    const assignedVolunteers = await EventVolunteer.find({ eventId }).populate(
      "volunteerId",
      "name email rollno branch year userType"
    );

    // Count only successful / confirmed registrations for this event
    const successfulRegs = await Registration.find({
      eventId,
      status: "registered",
      paymentStatus: { $in: ["free", "approved"] },
      $or: [
        { referredByVolunteerId: { $ne: null } },
        { referralCode: { $nin: ["", null] } },
      ],
    }).select("referredByVolunteerId eventVolunteerId referralCode");

    const countByVolunteerId = new Map();
    const countByCode = new Map();

    for (const reg of successfulRegs) {
      if (reg.referredByVolunteerId) {
        const key = String(reg.referredByVolunteerId);
        countByVolunteerId.set(key, (countByVolunteerId.get(key) || 0) + 1);
      } else if (reg.referralCode) {
        const codeKey = reg.referralCode.toUpperCase();
        countByCode.set(codeKey, (countByCode.get(codeKey) || 0) + 1);
      }
    }

    const entries = assignedVolunteers.map((v) => {
      const userObj = v.volunteerId;
      const vid = String(userObj?._id || v.volunteerId);
      const totalReferred =
        (countByVolunteerId.get(vid) || 0) +
        (countByCode.get((v.referralCode || "").toUpperCase()) || 0);

      return {
        assignmentId: v._id,
        volunteerId: vid,
        volunteerRollNo: userObj?.rollno || v.volunteerRollNo || "",
        volunteerName: userObj?.name || v.volunteerName,
        volunteerEmail: userObj?.email || v.volunteerEmail,
        referralCode: v.referralCode,
        totalReferred,
      };
    });

    entries.sort((a, b) => {
      if (b.totalReferred !== a.totalReferred) {
        return b.totalReferred - a.totalReferred;
      }
      return a.volunteerName.localeCompare(b.volunteerName);
    });

    const leaderboard = entries.map((entry, idx) => ({
      rank: idx + 1,
      ...entry,
    }));

    res.status(200).json({
      eventId: event._id,
      eventTitle: event.title,
      referralEnabled: Boolean(event.referralEnabled),
      leaderboard,
    });
  } catch (error) {
    console.error("Get event leaderboard error:", error);
    res.status(500).json({ message: "Failed to fetch leaderboard", error: error.message });
  }
};
