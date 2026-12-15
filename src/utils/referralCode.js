import Event from "../models/Event/event.model.js";
import EventVolunteer from "../models/Event/eventVolunteer.model.js";
import Registration from "../models/Event/registration.model.js";

export const INVALID_REFERRAL_MESSAGE =
  "Invalid referral code. Please enter a valid volunteer referral code.";

/**
 * Extracts 2-letter uppercase initials from a volunteer's name (e.g. "Rahul Sharma" -> "RS").
 */
export const extractVolunteerInitials = (name = "") => {
  const words = String(name)
    .replace(/[^a-zA-Z\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length >= 2) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  }
  if (words.length === 1) {
    const clean = words[0].toUpperCase();
    if (clean.length >= 2) return clean.slice(0, 2);
    return `${clean}X`;
  }
  return "VL";
};

/**
 * Collects all referral codes already used in an event (active assignments + historical registrations of other volunteers).
 */
export const getUsedCodesForEvent = async (
  eventId,
  excludeAssignmentId = null,
  forVolunteerId = null
) => {
  const query = { eventId };
  if (excludeAssignmentId) {
    query._id = { $ne: excludeAssignmentId };
  }

  const [assignments, regCodes] = await Promise.all([
    EventVolunteer.find(query).select("referralCode volunteerId"),
    Registration.find({ eventId, referralCode: { $nin: ["", null] } }).select(
      "referralCode referredByVolunteerId"
    ),
  ]);

  const usedCodes = new Set();
  for (const a of assignments) {
    if (a.referralCode) usedCodes.add(a.referralCode.toUpperCase());
  }
  for (const r of regCodes) {
    if (
      r.referralCode &&
      (!forVolunteerId || String(r.referredByVolunteerId) !== String(forVolunteerId))
    ) {
      usedCodes.add(r.referralCode.toUpperCase());
    }
  }
  return usedCodes;
};

/**
 * Generates a unique referral code (<INITIALS><2 digits>, e.g. RS42) within an event.
 */
export const generateUniqueReferralCode = (name, usedCodesSet) => {
  const initials = extractVolunteerInitials(name);

  for (let i = 0; i < 120; i++) {
    const num = String(Math.floor(10 + Math.random() * 90)); // 10..99
    const candidate = `${initials}${num}`;
    if (!usedCodesSet.has(candidate)) {
      usedCodesSet.add(candidate);
      return candidate;
    }
  }

  for (let n = 0; n < 100; n++) {
    const num = String(n).padStart(2, "0");
    const candidate = `${initials}${num}`;
    if (!usedCodesSet.has(candidate)) {
      usedCodesSet.add(candidate);
      return candidate;
    }
  }

  // Ultimate fallback if all 100 two-digit numbers for the same initials are exhausted
  let counter = 100;
  while (usedCodesSet.has(`${initials}${counter}`)) {
    counter += 1;
  }
  const fallback = `${initials}${counter}`;
  usedCodesSet.add(fallback);
  return fallback;
};

/**
 * Validates an optional referral code against a specific event on the backend.
 */
export const validateReferralForEvent = async (eventId, rawCode) => {
  const trimmed = typeof rawCode === "string" ? rawCode.trim().toUpperCase() : "";
  if (!trimmed) {
    return { valid: true, empty: true, referralCode: "" };
  }

  const event = await Event.findById(eventId).select("referralEnabled");
  if (!event || !event.referralEnabled) {
    return { valid: false, message: INVALID_REFERRAL_MESSAGE };
  }

  const assignment = await EventVolunteer.findOne({
    eventId,
    referralCode: trimmed,
  });

  if (!assignment) {
    return { valid: false, message: INVALID_REFERRAL_MESSAGE };
  }

  return {
    valid: true,
    empty: false,
    referralCode: assignment.referralCode,
    assignment,
  };
};
