/**
 * Helpers that replace Mongoose's populate()/select()/toObject() for the
 * JSON database. They always work on deep copies so the in-memory store is
 * never handed out with populated references baked into it.
 */

const clone = (value) =>
  value === undefined ? value : JSON.parse(JSON.stringify(value));

/** Keep only `_id` plus the space-separated `select` fields. */
function project(doc, select) {
  if (!doc) return doc;
  if (!select) return doc;
  const out = { _id: doc._id };
  select
    .split(/\s+/)
    .filter(Boolean)
    .forEach((key) => {
      out[key] = doc[key];
    });
  return out;
}

/** doc[field] holds a single id -> replace with the referenced document. */
function attachOne(target, field, lookup, select) {
  const id = target[field];
  const found = id ? lookup(String(id)) : null;
  target[field] = found ? project(clone(found), select) : null;
  return target;
}

/** doc[field] holds an array of ids -> replace with the referenced documents. */
function attachMany(target, field, lookup, select) {
  const ids = Array.isArray(target[field]) ? target[field] : [];
  target[field] = ids
    .map((id) => {
      const found = lookup(String(id));
      return found ? project(clone(found), select) : null;
    })
    .filter(Boolean);
  return target;
}

/** Escape a user-supplied string for use inside a RegExp. */
const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = { clone, project, attachOne, attachMany, escapeRegex };
