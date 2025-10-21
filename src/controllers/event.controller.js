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

    // Validate dates
    if (new Date(endDate) < new Date(startDate)) {
      return res.status(400).json({ message: "End date cannot be before start date" });
    }

    const event = await Event.create({
      title,
      description,
      startDate,
      endDate,
      location,
      bannerImage,
      createdBy: req.user._id,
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
    const events = await Event.find()
      .populate("createdBy", "name email")
      .sort({ startDate: 1 });

    const formattedEvents = events.map((event) => ({
      _id: event._id,
      title: event.title,
      description: event.description,
      image: event.image || event.bannerImage || "",
      startDate: event.startDate.toISOString(),
      endDate: event.endDate.toISOString(),
      createdBy: event.createdBy,
    }));

    res.status(200).json(formattedEvents);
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

    // Ensure formatted dates
    const formattedEvent = {
      ...event.toObject(),
      startDate: event.startDate.toISOString(),
      endDate: event.endDate.toISOString(),
      image: event.image || event.bannerImage || "",
    };

    res.status(200).json(formattedEvent);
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

    // Validate dates if provided
    if (updates.startDate && updates.endDate) {
      if (new Date(updates.endDate) < new Date(updates.startDate)) {
        return res.status(400).json({ message: "End date cannot be before start date" });
      }
    }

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
