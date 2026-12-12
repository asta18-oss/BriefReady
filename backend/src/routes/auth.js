const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const User = require('../models/User');
const { signToken, requireAuth } = require('../middleware/auth');
const { userOut } = require('../services/serializers');
const { HttpError, asyncHandler, isObj, str } = require('../utils');

const router = express.Router();

const DEMO_EMAIL = 'alex.demo@example.com';
const EMAIL_RE = /^\S+@\S+\.\S+$/;
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

const body = (req) => (isObj(req.body) ? req.body : {});

function cleanEmail(v) {
  const email = str(v, 'email', { max: 200 }).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Enter an email like name@example.com.', { email: 'Enter an email like name@example.com.' });
  return email;
}

function cleanPassword(v, field = 'password') {
  if (typeof v !== 'string' || v.length < 8) throw new HttpError(400, 'Use at least 8 characters.', { [field]: 'Use at least 8 characters.' });
  if (v.length > 128) throw new HttpError(400, 'Use at most 128 characters.', { [field]: 'Use at most 128 characters.' });
  return v;
}

const session = (user) => ({ token: signToken(user), user: userOut(user) });

router.post('/signup', limiter, asyncHandler(async (req, res) => {
  const b = body(req);
  const name = str(b.name, 'name', { min: 2, max: 100 });
  const email = cleanEmail(b.email);
  const password = cleanPassword(b.password);
  if (email === DEMO_EMAIL || (await User.exists({ email }))) {
    throw new HttpError(409, 'An account with this email already exists. Try logging in.', { email: 'An account with this email already exists.' });
  }
  let user;
  try {
    user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10) });
  } catch (err) {
    if (err && err.code === 11000) throw new HttpError(409, 'An account with this email already exists. Try logging in.', { email: 'An account with this email already exists.' });
    throw err;
  }
  res.status(201).json(session(user));
}));

router.post('/login', limiter, asyncHandler(async (req, res) => {
  const b = body(req);
  const email = cleanEmail(b.email);
  if (typeof b.password !== 'string' || !b.password) throw new HttpError(400, 'Enter your password.', { password: 'Enter your password.' });
  const user = await User.findOne({ email });
  const ok = await bcrypt.compare(b.password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok || user.isDemo) throw new HttpError(401, 'Incorrect email or password.');
  res.json(session(user));
}));

router.post('/demo', limiter, asyncHandler(async (req, res) => {
  if (!config.enableDemo) throw new HttpError(403, 'Demo login is turned off.');
  let user = await User.findOne({ email: DEMO_EMAIL, isDemo: true });
  if (!user) {
    // Random password: the demo account can only be entered through this button.
    const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
    try {
      user = await User.create({ name: 'Alex', email: DEMO_EMAIL, passwordHash, isDemo: true });
    } catch (err) {
      if (err && err.code === 11000) user = await User.findOne({ email: DEMO_EMAIL, isDemo: true });
      else throw err;
    }
  }
  if (!user) throw new HttpError(500, 'Could not open the demo account.');
  res.json(session(user));
}));

router.get('/me', requireAuth, (req, res) => res.json({ user: userOut(req.user) }));

// Tokens are stateless, so logging out is done by the client dropping its token.
router.post('/logout', (req, res) => res.json({ ok: true }));

module.exports = router;
module.exports.cleanEmail = cleanEmail;
module.exports.cleanPassword = cleanPassword;
module.exports.DEMO_EMAIL = DEMO_EMAIL;
