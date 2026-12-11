const { getDb, save, newId } = require("../config/db");
const { escapeRegex } = require("../utils/serialize");

/** University catalog repository (replaces the Mongoose model). */
const collection = () => getDb().universities;

const all = () => collection();

const findById = (id) =>
  id ? collection().find((u) => u._id === String(id)) || null : null;

const findByName = (name) => {
  const normalized = String(name || "").trim().toLowerCase();
  if (!normalized) return null;
  return (
    collection().find((u) => u.name.trim().toLowerCase() === normalized) || null
  );
};

/** Public catalog query: optional country filter + case-insensitive name search. */
function query({ country, q } = {}) {
  let rows = collection();

  if (country) {
    const needle = String(country).trim().toLowerCase();
    rows = rows.filter(
      (u) => String(u.country || "").trim().toLowerCase() === needle
    );
  }

  if (q) {
    const pattern = new RegExp(escapeRegex(String(q).trim()), "i");
    rows = rows.filter((u) => pattern.test(u.name || ""));
  }

  // Stable ascending world rank, unranked entries last.
  return rows
    .slice()
    .sort((a, b) => (a.worldRank ?? Infinity) - (b.worldRank ?? Infinity));
}

const sanitizeInput = (body = {}) => {
  const out = {};
  const numeric = [
    "worldRank",
    "avgGre",
    "avgToefl",
    "ieltsRequirement",
    "greRequirement",
    "avgCgpa",
    "acceptanceRate",
    "tuitionFee",
  ];
  const text = ["name", "country", "location", "eligibility", "applicationDeadline"];
  const lists = ["requirements", "programs"];

  text.forEach((key) => {
    if (typeof body[key] === "string" && body[key].trim()) {
      out[key] = body[key].trim();
    }
  });

  numeric.forEach((key) => {
    if (body[key] === "" || body[key] === null || body[key] === undefined) return;
    const value = Number(body[key]);
    if (Number.isFinite(value)) out[key] = value;
  });

  lists.forEach((key) => {
    if (Array.isArray(body[key])) {
      out[key] = body[key].map((v) => String(v).trim()).filter(Boolean);
    }
  });

  return out;
};

/** Returns { error } when the payload is invalid, otherwise the new document. */
async function create(body = {}) {
  const data = sanitizeInput(body);

  if (!data.name) return { error: "University name is required" };
  if (!data.country) return { error: "Country is required" };
  if (findByName(data.name)) {
    return { error: "A university with this name already exists" };
  }

  const now = new Date().toISOString();
  const university = {
    _id: newId(),
    ...data,
    createdAt: now,
    updatedAt: now,
  };
  collection().push(university);
  await save();
  return { university };
}

module.exports = { all, findById, findByName, query, sanitizeInput, create };
