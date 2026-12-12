const mongoose = require('mongoose');

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const isId = (v) => typeof v === 'string' && mongoose.isValidObjectId(v) && String(new mongoose.Types.ObjectId(v)) === v;

function requireId(v, label = 'id') {
  if (!isId(v)) throw new HttpError(404, `${label} not found.`);
  return v;
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Trimmed string with length bounds. Throws a 400 with a field message.
function str(v, field, { min = 0, max = 1000, required = true } = {}) {
  if (v === undefined || v === null || v === '') {
    if (required) throw new HttpError(400, `${field} is required.`, { [field]: 'Required.' });
    return undefined;
  }
  if (typeof v !== 'string') throw new HttpError(400, `${field} must be text.`, { [field]: 'Must be text.' });
  const s = v.trim();
  if (s.length < min) throw new HttpError(400, `${field} must be at least ${min} characters.`, { [field]: `At least ${min} characters.` });
  if (s.length > max) throw new HttpError(400, `${field} must be at most ${max} characters.`, { [field]: `At most ${max} characters.` });
  return s;
}

const oneOf = (v, field, list) => {
  if (!list.includes(v)) throw new HttpError(400, `${field} must be one of: ${list.join(', ')}.`, { [field]: 'Invalid value.' });
  return v;
};

const bool = (v, field) => {
  if (typeof v !== 'boolean') throw new HttpError(400, `${field} must be true or false.`, { [field]: 'Must be true or false.' });
  return v;
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { HttpError, asyncHandler, isId, requireId, isObj, str, oneOf, bool, escapeRegex };
