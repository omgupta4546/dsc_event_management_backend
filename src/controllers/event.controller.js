import Event from "../models/Event/even.model.js";

/**
 * @desc Create new event (Admin)
 * @route POST /api/events
 * @access Admin
 * @params {title, description, startDate, endDate, location, bannerImage}
 */
export const createEvent = async (req, res) => {
  try {
    const { title, description, startDate, endDate, location, bannerImage } = req.body;

    const event = await Event.create({
      title, description, startDate, endDate, location,
      bannerImage, createdBy: req.user._id
    });

    res.status(201).json({ message: "Event created", event });
  } catch (error) {
    res.status(500).json({ message: "Event creation failed", error });
  }
};

/**
 * @desc Get all events
 * @route GET /api/events
 * @access Public
 */
export const getEvents = async (req, res) => {
  try {
    const events = await Event.find().populate("createdBy", "name email");
    res.status(200).json(events);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch events", error });
  }
};

/**
 * @desc Get single event details
 * @route GET /api/events/:id
 * @access Public
 */
export const getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).populate("createdBy", "name email");
    if (!event) return res.status(404).json({ message: "Event not found" });
    res.status(200).json(event);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch event", error });
  }
};

/**
 * @desc Update event (Admin)
 * @route PUT /api/events/:id
 * @access Admin
 */
export const updateEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: "Event not found" });

    const updates = req.body;
    Object.assign(event, updates);
    await event.save();

    res.status(200).json({ message: "Event updated", event });
  } catch (error) {
    res.status(500).json({ message: "Failed to update event", error });
  }
};

/**
 * @desc Delete event (Admin)
 * @route DELETE /api/events/:id
 * @access Admin
 */
export const deleteEvent = async (req, res) => {
  try {
    const event = await Event.findByIdAndDelete(req.params.id);
    if (!event) return res.status(404).json({ message: "Event not found" });

    res.status(200).json({ message: "Event deleted" });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete event", error });
  }
};

