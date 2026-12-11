const ConsultantProfile = require("../models/ConsultantProfile");
const StudentProfile = require("../models/StudentProfile");
const Application = require("../models/Application");
const University = require("../models/University");
const User = require("../models/User");
const { clone, attachOne, attachMany } = require("../utils/serialize");

const APPLICATION_STATUSES = [
  "Applied",
  "Under Review",
  "Shortlisted",
  "Accepted",
  "Rejected",
  "Waitlisted",
];

// @desc    Get consultant profile, assigned students, and their applications
// @route   GET /api/consultant/dashboard
// @access  Private (Consultant, Admin)
exports.getConsultantDashboard = async (req, res) => {
  try {
    // Auto-create so a newly registered consultant always has a dashboard.
    const profile = await ConsultantProfile.ensureForUser(req.user._id);

    const profileDoc = clone(profile);
    attachMany(
      profileDoc,
      "assignedStudents",
      User.findById,
      "name email"
    );

    const assignedIds = profile.assignedStudents.map(String);

    // Academic profiles of the assigned students.
    const assignedStudentProfiles = StudentProfile.all()
      .filter((p) => assignedIds.includes(String(p.user)))
      .map((row) => {
        const doc = clone(row);
        attachOne(doc, "user", User.findById, "name email");
        return doc;
      });

    // Real applications submitted by those students, newest first.
    const profileByUser = {};
    assignedStudentProfiles.forEach((p) => {
      if (p.user) profileByUser[String(p.user._id)] = p;
    });

    const applications = Application.findByStudents(assignedIds).map((row) => {
      const doc = clone(row);
      attachOne(doc, "student", User.findById, "name email");
      attachOne(doc, "university", University.findById);
      doc.studentProfile =
        (doc.student && profileByUser[String(doc.student._id)]) || null;
      return doc;
    });

    return res.json({
      profile: profileDoc,
      assignedStudentProfiles,
      applications,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Update an application's status
// @route   PATCH /api/consultant/applications/:id/status
// @access  Private (Consultant, Admin)
exports.updateApplicationStatus = async (req, res) => {
  try {
    const { status } = req.body || {};

    if (!APPLICATION_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `Invalid status. Must be one of: ${APPLICATION_STATUSES.join(", ")}`,
      });
    }

    const application = await Application.updateStatus(req.params.id, status);
    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }

    const populated = clone(application);
    attachOne(populated, "student", User.findById, "name email");
    attachOne(populated, "university", University.findById);

    return res.json(populated);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};
