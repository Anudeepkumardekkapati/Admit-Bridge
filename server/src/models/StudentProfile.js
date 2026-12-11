const { getDb, save, newId } = require("../config/db");

/**
 * Student academic profile repository (replaces the Mongoose model).
 * One document per user, keyed by the `user` field.
 */
const NUMERIC_FIELDS = [
  "greScore",
  "toeflScore",
  "ieltsScore",
  "cgpa",
  "percentage",
  "budget",
  "researchExperience",
  "workExperience",
];

const STRING_FIELDS = [
  "preferredCountry",
  "intendedMajor",
  "specialization",
  "bachelorDegree",
  "bachelorUniversity",
  "targetTerm",
];

const RANGES = {
  greScore: [260, 340],
  toeflScore: [0, 120],
  ieltsScore: [0, 9],
  cgpa: [0, 10],
  percentage: [0, 100],
  budget: [0, 1_000_000],
  researchExperience: [0, 600],
  workExperience: [0, 600],
};

const collection = () => getDb().studentProfiles;

const all = () => collection();

const findByUser = (userId) =>
  userId
    ? collection().find((p) => p.user === String(userId)) || null
    : null;

const findById = (id) =>
  id ? collection().find((p) => p._id === String(id)) || null : null;

/**
 * Coerce and clamp an incoming payload to the allowed profile shape.
 * Unknown keys (e.g. a client-supplied `_id` or `user`) are dropped.
 */
function sanitizeInput(body = {}) {
  const out = {};

  NUMERIC_FIELDS.forEach((key) => {
    if (!(key in body)) return;
    const raw = body[key];
    if (raw === "" || raw === null || raw === undefined) return;
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    const [min, max] = RANGES[key];
    out[key] = Math.min(max, Math.max(min, value));
  });

  STRING_FIELDS.forEach((key) => {
    if (!(key in body)) return;
    const raw = body[key];
    if (raw === null || raw === undefined) return;
    const value = String(raw).trim();
    if (value) out[key] = value;
  });

  if ("skills" in body && Array.isArray(body.skills)) {
    out.skills = body.skills
      .map((s) => String(s).trim())
      .filter(Boolean)
      .slice(0, 50);
  }

  return out;
}

async function create(userId, data = {}) {
  const now = new Date().toISOString();
  const profile = {
    _id: newId(),
    user: String(userId),
    researchExperience: 0,
    workExperience: 0,
    ...sanitizeInput(data),
    createdAt: now,
    updatedAt: now,
  };
  collection().push(profile);
  await save();
  return profile;
}

/** Partial update; creates the profile when it does not exist yet. */
async function upsertByUser(userId, data = {}) {
  const existing = findByUser(userId);
  const patch = sanitizeInput(data);

  if (existing) {
    Object.assign(existing, patch, { updatedAt: new Date().toISOString() });
    await save();
    return existing;
  }
  return create(userId, patch);
}

module.exports = {
  all,
  findById,
  findByUser,
  sanitizeInput,
  create,
  upsertByUser,
};
