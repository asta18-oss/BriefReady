const Activity = require('../models/Activity');

const KEEP = 50;

async function log(userId, text) {
  try {
    await Activity.create({ user: userId, text });
    const old = await Activity.find({ user: userId }).sort({ createdAt: -1 }).skip(KEEP).select('_id').lean();
    if (old.length) await Activity.deleteMany({ _id: { $in: old.map((o) => o._id) } });
  } catch (err) {
    console.warn('[activity] could not log:', err.message);
  }
}

async function recent(userId, limit = 6) {
  const rows = await Activity.find({ user: userId }).sort({ createdAt: -1 }).limit(limit).lean();
  return rows.map((r) => ({ text: r.text, at: r.createdAt }));
}

module.exports = { log, recent };
