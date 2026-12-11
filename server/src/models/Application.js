const { getDb, save, newId } = require("../config/db");

/** Application tracking repository (replaces the Mongoose model). */
const STATUSES = [
  "Draft",
  "Submitted",
  "Applied",
  "Under Review",
  "Shortlisted",
  "Accepted",
  "Rejected",
  "Waitlisted",
];

const collection = () => getDb().applications;

const all = () => collection();

const findById = (id) =>
  id ? collection().find((a) => a._id === String(id)) || null : null;

const findByStudent = (studentId) =>
  collection()
    .filter((a) => a.student === String(studentId))
    .sort(
      (a, b) => new Date(b.submittedDate) - new Date(a.submittedDate)
    );

const findByStudents = (studentIds) => {
  const wanted = new Set((studentIds || []).map(String));
  return collection()
    .filter((a) => wanted.has(String(a.student)))
    .sort(
      (a, b) => new Date(b.submittedDate) - new Date(a.submittedDate)
    );
};

/** Enforces the unique (student, university, course) rule from the old index. */
function existsFor(studentId, universityId, course) {
  const needle = String(course || "").trim().toLowerCase();
  return (
    collection().find(
      (a) =>
        a.student === String(studentId) &&
        a.university === String(universityId) &&
        String(a.course || "").trim().toLowerCase() === needle
    ) || null
  );
}

async function create(fields = {}) {
  const now = new Date().toISOString();
  const application = {
    _id: newId(),
    ...fields,
    status: STATUSES.includes(fields.status) ? fields.status : "Applied",
    submittedDate: fields.submittedDate || now,
    createdAt: now,
    updatedAt: now,
  };
  collection().push(application);
  await save();
  return application;
}

async function createMany(list) {
  const docs = [];
  for (const fields of list) {
    docs.push(await create(fields));
  }
  return docs;
}

async function updateStatus(id, status) {
  const application = findById(id);
  if (!application) return null;
  application.status = status;
  application.updatedAt = new Date().toISOString();
  await save();
  return application;
}

module.exports = {
  STATUSES,
  all,
  findById,
  findByStudent,
  findByStudents,
  existsFor,
  create,
  createMany,
  updateStatus,
};
