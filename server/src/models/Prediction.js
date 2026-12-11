const { getDb, save, newId } = require("../config/db");

/** Saved prediction results repository (replaces the Mongoose model). */
const CATEGORIES = ["Safe", "Target", "Ambitious"];

const collection = () => getDb().predictions;

const all = () => collection();

const findByStudent = (studentId) =>
  collection().filter((p) => p.student === String(studentId));

/** Replace every prediction for a student with a fresh set. */
async function replaceForStudent(studentId, docs) {
  const id = String(studentId);
  const db = getDb();
  db.predictions = db.predictions.filter((p) => p.student !== id);

  const now = new Date().toISOString();
  docs.forEach((doc) => {
    db.predictions.push({
      _id: newId(),
      student: id,
      ...doc,
      createdAt: now,
      updatedAt: now,
    });
  });

  await save();
  return findByStudent(studentId);
}

module.exports = { CATEGORIES, all, findByStudent, replaceForStudent };
