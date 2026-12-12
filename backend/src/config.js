const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const env = process.env;
const isProd = env.NODE_ENV === 'production';

let jwtSecret = env.JWT_SECRET;
if (!jwtSecret || jwtSecret === 'change-me-to-a-long-random-string') {
  if (isProd) {
    throw new Error('JWT_SECRET must be set to a long random string in production.');
  }
  jwtSecret = crypto.randomBytes(48).toString('hex');
  console.warn('[config] JWT_SECRET not set. Using a temporary secret; logins reset on restart.');
}

const anthropicKey = (env.ANTHROPIC_API_KEY || '').trim();
const openaiKey = (env.OPENAI_API_KEY || '').trim();
let aiProvider = (env.AI_PROVIDER || 'auto').toLowerCase();
if (aiProvider === 'auto') aiProvider = anthropicKey ? 'anthropic' : openaiKey ? 'openai' : 'none';
if (aiProvider === 'anthropic' && !anthropicKey) aiProvider = 'none';
if (aiProvider === 'openai' && !openaiKey) aiProvider = 'none';

module.exports = {
  isProd,
  port: Number(env.PORT) || 5000,
  mongoUri: env.MONGODB_URI || 'mongodb://127.0.0.1:27017/briefready',
  jwtSecret,
  jwtExpiresIn: env.JWT_EXPIRES_IN || '7d',
  clientOrigins: (env.CLIENT_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean),
  enableDemo: (env.ENABLE_DEMO_LOGIN || 'true').toLowerCase() !== 'false',
  ai: {
    provider: aiProvider,
    anthropicKey,
    openaiKey,
    model: (env.AI_MODEL || '').trim(),
  },
  frontendDir: path.join(__dirname, '..', '..', 'frontend'),
  limits: { requestChars: 5000, minRequestChars: 10 },
};
