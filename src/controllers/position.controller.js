import Position from "../models/Position/position.model.js";

/**
 * @desc Get all positions
 * @route GET /api/positions
 */
export const getPositions = async (req, res) => {
  try {
    const { domain, department, status } = req.query;
    const filter = {};

    const targetDomain = domain || department;
    if (targetDomain && targetDomain !== "All") {
      filter.$or = [{ domain: targetDomain }, { department: targetDomain }];
    }

    if (status === "open") {
      filter.isOpen = true;
    } else if (status === "closed") {
      filter.isOpen = false;
    }

    const positions = await Position.find(filter).sort({ createdAt: -1 });
    const isAdmin = req.user && req.user.role === "admin";

    const sanitizedPositions = positions.map((pos) => {
      const posObj = pos.toObject();
      posObj.domain = posObj.domain || posObj.department || "Technical";
      posObj.whatsappLink = posObj.whatsappLink || "";

      if (!isAdmin) {
        posObj.applicationsCount = posObj.applications ? posObj.applications.length : 0;
        delete posObj.applications;
      } else {
        posObj.applicationsCount = posObj.applications ? posObj.applications.length : 0;
      }
      return posObj;
    });

    res.status(200).json({
      success: true,
      message: "Positions fetched successfully",
      data: sanitizedPositions,
    });
  } catch (error) {
    console.error("Error fetching positions:", error);
    res.status(500).json({ success: false, message: "Failed to fetch positions", error: error.message });
  }
};

/**
 * @desc Get single position by ID
 * @route GET /api/positions/:id
 */
export const getPositionById = async (req, res) => {
  try {
    const position = await Position.findById(req.params.id);
    if (!position) {
      return res.status(404).json({ success: false, message: "Position not found" });
    }

    const isAdmin = req.user && req.user.role === "admin";
    const posObj = position.toObject();
    posObj.domain = posObj.domain || posObj.department || "Technical";
    posObj.whatsappLink = posObj.whatsappLink || "";

    if (!isAdmin) {
      posObj.applicationsCount = posObj.applications ? posObj.applications.length : 0;
      delete posObj.applications;
    }

    res.status(200).json({ success: true, data: posObj });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch position", error: error.message });
  }
};

/**
 * @desc Create a new position (Admin only)
 * @route POST /api/positions
 */
export const createPosition = async (req, res) => {
  try {
    const {
      title,
      domain,
      department,
      type,
      requirements,
      responsibilities,
      deadline,
      isOpen,
      whatsappLink,
      eligibleYears,
    } = req.body;

    if (!title) {
      return res.status(400).json({ success: false, message: "Position title is required" });
    }

    const chosenDomain = (domain || department || "Technical").trim();

    const formattedRequirements = Array.isArray(requirements)
      ? requirements.map((r) => r.trim()).filter(Boolean)
      : typeof requirements === "string"
      ? requirements.split("\n").map((r) => r.trim()).filter(Boolean)
      : [];

    const formattedResponsibilities = Array.isArray(responsibilities)
      ? responsibilities.map((r) => r.trim()).filter(Boolean)
      : typeof responsibilities === "string"
      ? responsibilities.split("\n").map((r) => r.trim()).filter(Boolean)
      : [];

    const formattedEligibleYears = Array.isArray(eligibleYears)
      ? eligibleYears.map((y) => Number(y)).filter((y) => !isNaN(y) && y >= 1 && y <= 4)
      : typeof eligibleYears === "string" && eligibleYears.trim()
      ? eligibleYears.split(",").map((y) => Number(y.trim())).filter((y) => !isNaN(y) && y >= 1 && y <= 4)
      : [];

    const newPosition = await Position.create({
      title: title.trim(),
      domain: chosenDomain,
      department: chosenDomain,
      type: type || "Core Member",
      whatsappLink: whatsappLink ? whatsappLink.trim() : "",
      eligibleYears: formattedEligibleYears,
      requirements: formattedRequirements,
      responsibilities: formattedResponsibilities,
      deadline: deadline ? new Date(deadline) : null,
      isOpen: isOpen !== undefined ? Boolean(isOpen) : true,
      applications: [],
    });

    res.status(201).json({
      success: true,
      message: "Position created successfully",
      data: newPosition,
    });
  } catch (error) {
    console.error("Error creating position:", error);
    res.status(500).json({ success: false, message: "Failed to create position", error: error.message });
  }
};

/**
 * @desc Update a position (Admin only)
 * @route PUT /api/positions/:id
 */
export const updatePosition = async (req, res) => {
  try {
    const position = await Position.findById(req.params.id);
    if (!position) {
      return res.status(404).json({ success: false, message: "Position not found" });
    }

    const {
      title,
      domain,
      department,
      type,
      requirements,
      responsibilities,
      deadline,
      isOpen,
      whatsappLink,
      eligibleYears,
    } = req.body;

    if (title !== undefined) position.title = title.trim();
    if (domain !== undefined || department !== undefined) {
      const chosen = (domain || department || "Technical").trim();
      position.domain = chosen;
      position.department = chosen;
    }
    if (type !== undefined) position.type = type;
    if (whatsappLink !== undefined) position.whatsappLink = whatsappLink.trim();
    if (deadline !== undefined) position.deadline = deadline ? new Date(deadline) : null;
    if (isOpen !== undefined) position.isOpen = Boolean(isOpen);

    if (eligibleYears !== undefined) {
      position.eligibleYears = Array.isArray(eligibleYears)
        ? eligibleYears.map((y) => Number(y)).filter((y) => !isNaN(y) && y >= 1 && y <= 4)
        : typeof eligibleYears === "string" && eligibleYears.trim()
        ? eligibleYears.split(",").map((y) => Number(y.trim())).filter((y) => !isNaN(y) && y >= 1 && y <= 4)
        : [];
    }

    if (requirements !== undefined) {
      position.requirements = Array.isArray(requirements)
        ? requirements.map((r) => r.trim()).filter(Boolean)
        : typeof requirements === "string"
        ? requirements.split("\n").map((r) => r.trim()).filter(Boolean)
        : [];
    }

    if (responsibilities !== undefined) {
      position.responsibilities = Array.isArray(responsibilities)
        ? responsibilities.map((r) => r.trim()).filter(Boolean)
        : typeof responsibilities === "string"
        ? responsibilities.split("\n").map((r) => r.trim()).filter(Boolean)
        : [];
    }

    await position.save();

    res.status(200).json({
      success: true,
      message: "Position updated successfully",
      data: position,
    });
  } catch (error) {
    console.error("Error updating position:", error);
    res.status(500).json({ success: false, message: "Failed to update position", error: error.message });
  }
};

/**
 * @desc Toggle position isOpen status (Admin only)
 * @route PATCH /api/positions/:id/toggle
 */
export const togglePositionStatus = async (req, res) => {
  try {
    const position = await Position.findById(req.params.id);
    if (!position) {
      return res.status(404).json({ success: false, message: "Position not found" });
    }

    position.isOpen = !position.isOpen;
    await position.save();

    res.status(200).json({
      success: true,
      message: `Position is now ${position.isOpen ? "open" : "closed"}`,
      data: position,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to toggle status", error: error.message });
  }
};

/**
 * @desc Delete a position (Admin only)
 * @route DELETE /api/positions/:id
 */
export const deletePosition = async (req, res) => {
  try {
    const position = await Position.findById(req.params.id);
    if (!position) {
      return res.status(404).json({ success: false, message: "Position not found" });
    }

    await Position.findByIdAndDelete(position._id);

    res.status(200).json({
      success: true,
      message: "Position deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to delete position", error: error.message });
  }
};

/**
 * @desc Apply for an open position (Public / Authenticated students)
 * @route POST /api/positions/:id/apply
 */
export const applyForPosition = async (req, res) => {
  try {
    const position = await Position.findById(req.params.id);
    if (!position) {
      return res.status(404).json({ success: false, message: "Position not found" });
    }

    if (!position.isOpen) {
      return res.status(400).json({
        success: false,
        message: "Applications for this position are currently closed.",
      });
    }

    if (position.deadline && new Date() > new Date(position.deadline)) {
      return res.status(400).json({
        success: false,
        message: "The deadline for this position has passed.",
      });
    }

    const {
      name,
      email,
      rollno,
      branch,
      year,
      phone,
      resumeUrl,
      githubUrl,
      linkedinUrl,
      portfolioUrl,
      whyJoin,
    } = req.body;

    if (!name || !email || !rollno || !branch || !year || !phone || !linkedinUrl) {
      return res.status(400).json({
        success: false,
        message: "Name, email, roll number, branch, year, phone number, and LinkedIn URL are required",
      });
    }

    // Validate Academic Year Eligibility if specific years are set
    if (position.eligibleYears && position.eligibleYears.length > 0) {
      const studentYear = Number(year);
      if (!position.eligibleYears.includes(studentYear)) {
        const yearLabels = position.eligibleYears
          .slice()
          .sort((a, b) => a - b)
          .map((y) => `${y}${y === 1 ? "st" : y === 2 ? "nd" : y === 3 ? "rd" : "th"} Year`)
          .join(", ");
        return res.status(400).json({
          success: false,
          message: `This position is only open for ${yearLabels}. Your selected academic year is ${studentYear}${
            studentYear === 1 ? "st" : studentYear === 2 ? "nd" : studentYear === 3 ? "rd" : "th"
          } Year.`,
        });
      }
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedRollno = rollno.trim().toLowerCase();

    // Check if candidate has already applied
    const alreadyApplied = position.applications.some(
      (app) =>
        app.email.toLowerCase() === normalizedEmail ||
        app.rollno.toLowerCase() === normalizedRollno
    );

    if (alreadyApplied) {
      return res.status(400).json({
        success: false,
        message: "You have already submitted an application for this position!",
      });
    }

    const newApplication = {
      name: name.trim(),
      email: normalizedEmail,
      rollno: rollno.trim(),
      branch: branch.trim(),
      year: Number(year),
      phone: phone?.trim() || "",
      resumeUrl: resumeUrl?.trim() || "",
      githubUrl: githubUrl?.trim() || "",
      linkedinUrl: linkedinUrl?.trim() || "",
      portfolioUrl: portfolioUrl?.trim() || "",
      whyJoin: whyJoin?.trim() || "",
      status: "pending",
      appliedAt: new Date(),
    };

    position.applications.push(newApplication);
    await position.save();

    res.status(201).json({
      success: true,
      message: "Application submitted successfully! Please join the WhatsApp group.",
      data: newApplication,
      whatsappLink: position.whatsappLink || "",
    });
  } catch (error) {
    console.error("Error applying for position:", error);
    res.status(500).json({ success: false, message: "Failed to submit application", error: error.message });
  }
};

/**
 * @desc Update an application status (Admin only)
 * @route PATCH /api/positions/:id/applications/:appId/status
 */
export const updateApplicationStatus = async (req, res) => {
  try {
    const { id, appId } = req.params;
    const { status } = req.body;

    if (!["pending", "shortlisted", "accepted", "rejected"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid application status" });
    }

    const position = await Position.findById(id);
    if (!position) {
      return res.status(404).json({ success: false, message: "Position not found" });
    }

    const application = position.applications.id(appId);
    if (!application) {
      return res.status(404).json({ success: false, message: "Application not found" });
    }

    application.status = status;
    await position.save();

    res.status(200).json({
      success: true,
      message: `Applicant status updated to ${status}`,
      data: application,
    });
  } catch (error) {
    console.error("Error updating application status:", error);
    res.status(500).json({ success: false, message: "Failed to update application status", error: error.message });
  }
};

/**
 * @desc Delete an application (Admin only)
 * @route DELETE /api/positions/:id/applications/:appId
 */
export const deleteApplication = async (req, res) => {
  try {
    const { id, appId } = req.params;
    const position = await Position.findById(id);
    if (!position) {
      return res.status(404).json({ success: false, message: "Position not found" });
    }

    const initialLength = position.applications.length;
    position.applications = position.applications.filter((app) => app._id.toString() !== appId);

    if (position.applications.length === initialLength) {
      return res.status(404).json({ success: false, message: "Application not found" });
    }

    await position.save();

    res.status(200).json({
      success: true,
      message: "Application deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to delete application", error: error.message });
  }
};
