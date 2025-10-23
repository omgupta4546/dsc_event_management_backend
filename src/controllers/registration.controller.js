import Registration from "../models/Event/registration.model.js";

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

    const registration = await Registration.create({ eventId:id, userId });
    res.status(201).json({ message: "Congrats,You have registered successfully", registration });
  } catch (error) {
    res.status(500).json({ message: "Registration failed", error });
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
      .populate("eventId", "title description startDate endDate bannerImage"); // populate event info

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
      .populate("eventId", "title startDate endDate image"); // include event info

    res.status(200).json({ registrations });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch registrations", error });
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

