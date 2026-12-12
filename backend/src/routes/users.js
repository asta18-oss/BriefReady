const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Project = require('../models/Project');
const Activity = require('../models/Activity');
const { requireAuth, signToken } = require('../middleware/auth');
const { userOut } = require('../services/serializers');
const { cleanEmail, cleanPassword, DEMO_EMAIL } = require('./auth');
const { HttpError, asyncHandler, isObj, str, oneOf, bool } = require('../utils');

const router = express.Router();
router.use(requireAuth);

const ACCOUNT_TYPES = ['Freelancer', 'Software team', 'Project coordinator', 'Project owner'];
const body = (req) => (isObj(req.body) ? req.body : {});

router.get('/me', (req, res) => res.json({ user: userOut(req.user) }));

router.put('/me', asyncHandler(async (req, res) => {
  const b = body(req);
  const u = req.user;
  if (b.name !== undefined) u.name = str(b.name, 'name', { min: 2, max: 100 });
  if (b.accountType !== undefined) u.accountType = oneOf(b.accountType, 'accountType', ACCOUNT_TYPES);
  if (b.email !== undefined) {
    const email = cleanEmail(b.email);
    if (u.isDemo && email !== u.email) throw new HttpError(400, 'The demo account email can’t be changed.', { email: 'Not allowed for the demo account.' });
    if (email !== u.email) {
      if (email === DEMO_EMAIL || (await User.exists({ email, _id: { $ne: u._id } }))) {
        throw new HttpError(409, 'That email is already in use.', { email: 'That email is already in use.' });
      }
      u.email = email;
    }
  }
  try {
    await u.save();
  } catch (err) {
    if (err && err.code === 11000) throw new HttpError(409, 'That email is already in use.', { email: 'That email is already in use.' });
    throw err;
  }
  res.json({ user: userOut(u) });
}));

router.put('/me/password', asyncHandler(async (req, res) => {
  if (req.user.isDemo) throw new HttpError(400, 'The demo account password can’t be changed.');
  const password = cleanPassword(body(req).newPassword, 'newPassword');
  req.user.passwordHash = await bcrypt.hash(password, 10);
  req.user.tokenVersion = (req.user.tokenVersion || 0) + 1; // signs out other devices
  await req.user.save();
  res.json({ token: signToken(req.user), user: userOut(req.user) });
}));

router.put('/me/prefs', asyncHandler(async (req, res) => {
  const b = body(req);
  for (const k of ['calm', 'quiet', 'collapsed']) {
    if (b[k] !== undefined) req.user.prefs[k] = bool(b[k], k);
  }
  await req.user.save();
  res.json({ user: userOut(req.user) });
}));

// Settings: "Reset demo data". Removes projects and activity, keeps the account.
router.delete('/me/data', asyncHandler(async (req, res) => {
  const [p, a] = await Promise.all([
    Project.deleteMany({ user: req.user._id }),
    Activity.deleteMany({ user: req.user._id }),
  ]);
  res.json({ ok: true, projectsDeleted: p.deletedCount, activityDeleted: a.deletedCount });
}));

// Permanently deletes the account and everything in it.
router.delete('/me', asyncHandler(async (req, res) => {
  await Promise.all([
    Project.deleteMany({ user: req.user._id }),
    Activity.deleteMany({ user: req.user._id }),
  ]);
  await User.deleteOne({ _id: req.user._id });
  res.json({ ok: true });
}));

module.exports = router;
