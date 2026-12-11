const bcrypt = require("bcryptjs");
const { getDb, save, newId } = require("../config/db");

/**
 * User repository (JSON-backed; replaces the Mongoose User model).
 * Passwords are hashed with bcrypt before they ever reach disk.
 */
const ROLES = ["student", "consultant", "admin"];

const collection = () => getDb().users;

const all = () => collection();

const findById = (id) =>
  id ? collection().find((u) => u._id === String(id)) || null : null;

const findByEmail = (email) => {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) return null;
  return collection().find((u) => u.email === normalized) || null;
};

const findByGoogleId = (googleId) =>
  googleId
    ? collection().find((u) => u.googleId && u.googleId === googleId) || null
    : null;

const byRole = (role) => collection().filter((u) => u.role === role);

/** Never let the password hash leave the server. */
function sanitize(user) {
  if (!user) return user;
  const { password, ...rest } = user;
  return { ...rest };
}

async function hashPassword(plain) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plain, salt);
}

async function verifyPassword(user, entered) {
  if (!user || !user.password || !entered) return false;
  return bcrypt.compare(entered, user.password);
}

async function create({
  name,
  email,
  password,
  role,
  googleId,
  authProvider = "local",
  profileImage,
}) {
  const now = new Date().toISOString();
  const user = {
    _id: newId(),
    name: String(name || "").trim(),
    email: String(email || "").trim().toLowerCase(),
    role: ROLES.includes(role) ? role : "student",
    authProvider,
    createdAt: now,
    updatedAt: now,
  };

  if (googleId) user.googleId = googleId;
  if (profileImage) user.profileImage = profileImage;
  if (password) user.password = await hashPassword(password);

  collection().push(user);
  await save();
  return user;
}

async function updateById(id, patch) {
  const user = findById(id);
  if (!user) return null;
  Object.assign(user, patch, { updatedAt: new Date().toISOString() });
  await save();
  return user;
}

module.exports = {
  ROLES,
  all,
  findById,
  findByEmail,
  findByGoogleId,
  byRole,
  sanitize,
  hashPassword,
  verifyPassword,
  create,
  updateById,
};
