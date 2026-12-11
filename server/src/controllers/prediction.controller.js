const Prediction = require("../models/Prediction");
const University = require("../models/University");
const StudentProfile = require("../models/StudentProfile");
const config = require("../config/env");
const { clone, attachOne } = require("../utils/serialize");

// Local heuristic used as a fallback when the ML service is unreachable.
const calculateProbability = (studentProfile, university) => {
  const greDiff = (studentProfile.greScore || 0) - (university.avgGre || 0);
  const cgpaDiff = (studentProfile.cgpa || 0) - (university.avgCgpa || 0);

  let baseProbability =
    (university.acceptanceRate || 50) + greDiff * 2 + cgpaDiff * 10;

  baseProbability = Math.max(5, Math.min(95, baseProbability));
  return Math.round(baseProbability);
};

const categorizeProbability = (prob) => {
  if (prob >= 70) return "Safe";
  if (prob >= 40) return "Target";
  return "Ambitious";
};

// Build stored prediction rows from a list of
// { university, probabilityScore, category, reason }.
const buildRows = (userId, studentProfile, results) =>
  results.map((r) => ({
    student: userId,
    university: r.university,
    probabilityScore: r.probabilityScore,
    category: r.category,
    reason: r.reason,
    featuresUsed: {
      greScore: studentProfile.greScore,
      cgpa: studentProfile.cgpa,
      researchExperience: studentProfile.researchExperience,
    },
  }));

// Ask the ML service (ml/app.py) to score the universities. Throws on failure.
const callMLService = async (studentProfile, universities) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    const res = await fetch(`${config.mlServiceUrl}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        student: {
          greScore: studentProfile.greScore,
          toeflScore: studentProfile.toeflScore,
          ieltsScore: studentProfile.ieltsScore,
          cgpa: studentProfile.cgpa,
          researchExperience: studentProfile.researchExperience,
          workExperience: studentProfile.workExperience,
          intendedMajor: studentProfile.intendedMajor,
          targetTerm: studentProfile.targetTerm,
          preferredCountry: studentProfile.preferredCountry,
          budget: studentProfile.budget,
        },
        universities: universities.map((u) => ({
          _id: u._id,
          name: u.name,
          country: u.country,
          worldRank: u.worldRank,
          avgGre: u.avgGre,
          avgToefl: u.avgToefl,
          ieltsRequirement: u.ieltsRequirement,
          avgCgpa: u.avgCgpa,
          acceptanceRate: u.acceptanceRate,
          tuitionFee: u.tuitionFee,
          programs: u.programs || [],
        })),
      }),
    });

    if (!res.ok) throw new Error(`ML service responded with ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data.results)) throw new Error("Malformed ML response");
    return data.results;
  } finally {
    clearTimeout(timeout);
  }
};

// Local fallback: same shape as the ML service response.
const localFallback = (studentProfile, universities) =>
  universities
    .map((uni) => {
      const probabilityScore = calculateProbability(studentProfile, uni);
      return {
        university: uni._id,
        probabilityScore,
        category: categorizeProbability(probabilityScore),
        reason: "Rule-based estimate (ML service unavailable)",
      };
    })
    .sort((a, b) => b.probabilityScore - a.probabilityScore);

// Keep only ML results that map onto a university we actually have.
const mapMLResults = (mlResults, universities) => {
  const known = new Set(universities.map((u) => u._id));
  return mlResults
    .filter((r) => r && known.has(String(r.universityId)))
    .map((r) => ({
      university: String(r.universityId),
      probabilityScore: Math.max(0, Math.min(100, Number(r.probabilityScore) || 0)),
      category: ["Safe", "Target", "Ambitious"].includes(r.category)
        ? r.category
        : categorizeProbability(Number(r.probabilityScore) || 0),
      reason: r.reason || "",
    }))
    .sort((a, b) => b.probabilityScore - a.probabilityScore);
};

const withUniversity = (row) => {
  const doc = clone(row);
  attachOne(doc, "university", University.findById);
  return doc;
};

// @desc    Generate predictions for a student
// @route   POST /api/prediction/generate
// @access  Private (Student)
exports.generatePredictions = async (req, res) => {
  try {
    const studentProfile = StudentProfile.findByUser(req.user._id);
    if (!studentProfile) {
      return res
        .status(400)
        .json({ message: "Please complete your profile first" });
    }

    const universities = University.all();

    let results;
    let usedML = true;
    try {
      const mlResults = await callMLService(studentProfile, universities);
      results = mapMLResults(mlResults, universities);
      if (results.length === 0) {
        throw new Error("ML service returned no usable results");
      }
    } catch (error) {
      console.warn(
        `ML service unavailable (${error.message}), using local fallback`
      );
      usedML = false;
      results = localFallback(studentProfile, universities);
    }

    await Prediction.replaceForStudent(
      req.user._id,
      buildRows(req.user._id, studentProfile, results)
    );

    const predictions = Prediction.findByStudent(req.user._id).map(
      withUniversity
    );

    return res.json({ usedML, predictions });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Get student predictions
// @route   GET /api/prediction
// @access  Private (Student)
exports.getPredictions = async (req, res) => {
  try {
    const predictions = Prediction.findByStudent(req.user._id).map(
      withUniversity
    );
    return res.json(predictions);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};
