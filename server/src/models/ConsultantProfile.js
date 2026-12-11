const { getDb, save, newId } = require("../config/db");

/** Consultant profile repository (replaces the Mongoose model). */
const collection = () => getDb().consultantProfiles;

const all = () => collection();

const findById = (id) =>
  id ? collection().find((p) => p._id === String(id)) || null : null;

const findByUser = (userId) =>
  userId
    ? collection().find((p) => p.user === String(userId)) || null
    : null;

async function create(userId, data = {}) {
  const now = new Date().toISOString();
  const profile = {
    _id: newId(),
    user: String(userId),
    expertise: Array.isArray(data.expertise) ? data.expertise : [],
    bio: typeof data.bio === "string" ? data.bio : "",
    assignedStudents: Array.isArray(data.assignedStudents)
      ? data.assignedStudents.map(String)
      : [],
    createdAt: now,
    updatedAt: now,
  };
  collection().push(profile);
  await save();
  return profile;
}

/** Get-or-create so every consultant has a dashboard to open. */
async function ensureForUser(userId) {
  return findByUser(userId) || create(userId);
}

async function setAssignedStudents(userId, studentIds) {
  const profile = await ensureForUser(userId);
  profile.assignedStudents = (studentIds || []).map(String);
  profile.updatedAt = new Date().toISOString();
  await save();
  return profile;
}

module.exports = {
  all,
  findById,
  findByUser,
  create,
  ensureForUser,
  setAssignedStudents,
};
