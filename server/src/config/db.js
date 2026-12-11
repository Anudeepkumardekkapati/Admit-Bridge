const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

/**
 * Persistent JSON database (replaces MongoDB + Mongoose).
 *
 * - Data lives in server/data/db.json as plain JSON objects.
 * - Reads are served from an in-memory copy loaded once at startup.
 * - Writes are serialized through a queue and committed atomically
 *   (write temp file -> rename) so a crash can never leave a half-written file.
 */
const DATA_DIR = path.resolve(__dirname, "../../data");
const DB_FILE = path.join(DATA_DIR, "db.json");

const COLLECTIONS = [
  "users",
  "universities",
  "studentProfiles",
  "consultantProfiles",
  "applications",
  "predictions",
];

const emptyDb = () => {
  const db = {};
  COLLECTIONS.forEach((name) => {
    db[name] = [];
  });
  return db;
};

let state = null;
let writeChain = Promise.resolve();

/** Mongoose-style 24-hex id so existing frontend code keeps working. */
function newId() {
  const timestamp = Math.floor(Date.now() / 1000)
    .toString(16)
    .padStart(8, "0");
  return timestamp + crypto.randomBytes(8).toString("hex");
}

function writeAtomic(serialized) {
  const tmp = `${DB_FILE}.tmp-${process.pid}`;
  return fs.promises
    .writeFile(tmp, serialized, "utf8")
    .then(() => fs.promises.rename(tmp, DB_FILE));
}

/** Load db.json (creating it when missing) and repair an unreadable file. */
function loadDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });

  if (!fs.existsSync(DB_FILE)) {
    state = emptyDb();
    fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), "utf8");
    console.log(`[db] Created ${DB_FILE}`);
    return state;
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    state = emptyDb();
    COLLECTIONS.forEach((name) => {
      if (Array.isArray(parsed[name])) state[name] = parsed[name];
    });
  } catch (error) {
    const backup = `${DB_FILE}.corrupt-${Date.now()}`;
    try {
      fs.copyFileSync(DB_FILE, backup);
    } catch (_) {
      /* ignore backup failure */
    }
    console.error(
      `[db] db.json was unreadable (${error.message}). Backed up to ${backup} and started fresh.`
    );
    state = emptyDb();
    fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), "utf8");
  }
  return state;
}

function getDb() {
  if (!state) loadDb();
  return state;
}

/**
 * Queue an atomic write of the current snapshot.
 * The snapshot is stringified synchronously so concurrent mutations
 * can never produce a torn file.
 */
function save() {
  const serialized = JSON.stringify(getDb(), null, 2);
  writeChain = writeChain
    .then(() => writeAtomic(serialized))
    .catch((error) => {
      console.error("[db] write failed:", error.message);
    });
  return writeChain;
}

/** Wait for every queued write to hit disk (used by the seed script). */
async function flush() {
  await writeChain;
}

/** Force a reload from disk (used by tests). */
function reload() {
  state = null;
  return getDb();
}

module.exports = {
  DATA_DIR,
  DB_FILE,
  COLLECTIONS,
  initDb: getDb,
  getDb,
  save,
  flush,
  reload,
  newId,
};
