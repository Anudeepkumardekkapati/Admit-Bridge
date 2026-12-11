const StudentProfile = require("../models/StudentProfile");
const Prediction = require("../models/Prediction");
const Application = require("../models/Application");
const University = require("../models/University");
const { clone, attachOne } = require("../utils/serialize");

// @desc    Get student profile
// @route   GET /api/student/profile
// @access  Private (Student)
exports.getStudentProfile = async (req, res) => {
  try {
    const profile = StudentProfile.findByUser(req.user._id);
    if (!profile) {
      return res.status(404).json({ message: "Profile not found" });
    }
    return res.json(clone(profile));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Update student profile (upsert)
// @route   PUT /api/student/profile
// @access  Private (Student)
exports.updateStudentProfile = async (req, res) => {
  try {
    const profile = await StudentProfile.upsertByUser(
      req.user._id,
      req.body || {}
    );
    return res.json(clone(profile));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Get student applications
// @route   GET /api/student/applications
// @access  Private (Student)
exports.getStudentApplications = async (req, res) => {
  try {
    const applications = Application.findByStudent(req.user._id).map((row) => {
      const doc = clone(row);
      attachOne(doc, "university", University.findById);
      return doc;
    });
    return res.json(applications);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Apply for a college
// @route   POST /api/student/applications
// @access  Private (Student)
exports.createApplication = async (req, res) => {
  try {
    const { universityId, course, notes } = req.body || {};

    if (!universityId || !course) {
      return res
        .status(400)
        .json({ message: "universityId and course are required" });
    }

    const university = University.findById(universityId);
    if (!university) {
      return res.status(404).json({ message: "University not found" });
    }

    if (Application.existsFor(req.user._id, university._id, course)) {
      return res.status(400).json({
        message: "You have already applied to this college for this course",
      });
    }

    const application = await Application.create({
      student: req.user._id,
      university: university._id,
      course: String(course).trim(),
      status: "Applied",
      submittedDate: new Date().toISOString(),
      studentName: req.user.name,
      studentEmail: req.user.email,
      universityName: university.name,
      country: university.country,
      ...(notes ? { notes: String(notes) } : {}),
    });

    const populated = clone(application);
    attachOne(populated, "university", University.findById);

    return res.status(201).json(populated);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Get saved predictions for the logged-in student
// @route   GET /api/student/predictions  (legacy helper, unused by the UI)
exports.getPredictionsForStudent = async (req, res) => {
  try {
    const predictions = Prediction.findByStudent(req.user._id).map((row) => {
      const doc = clone(row);
      attachOne(doc, "university", University.findById);
      return doc;
    });
    return res.json(predictions);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};
