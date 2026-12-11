const University = require("../models/University");
const { clone } = require("../utils/serialize");

// @desc    List all universities (public catalog)
// @route   GET /api/universities?country=&q=
// @access  Public
exports.getUniversities = async (req, res) => {
  try {
    const universities = University.query(req.query || {}).map(clone);
    return res.json(universities);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Get a single university
// @route   GET /api/universities/:id
// @access  Public
exports.getUniversityById = async (req, res) => {
  try {
    const university = University.findById(req.params.id);
    if (!university) {
      return res.status(404).json({ message: "University not found" });
    }
    return res.json(clone(university));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};
