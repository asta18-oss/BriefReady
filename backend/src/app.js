const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const config = require('./config');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'script-src': ["'self'", 'https://cdnjs.cloudflare.com'],
          'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          'font-src': ["'self'", 'https://fonts.gstatic.com'],
          'connect-src': ["'self'", ...config.clientOrigins],
          'upgrade-insecure-requests': config.isProd ? [] : null,
        },
      },
    })
  );

  if (config.clientOrigins.length) {
    app.use('/api', cors({ origin: config.clientOrigins, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], allowedHeaders: ['Content-Type', 'Authorization'] }));
  }
  app.use(express.json({ limit: '200kb' }));

  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/users', require('./routes/users'));
  app.use('/api/projects', require('./routes/projects'));
  app.use('/api', require('./routes/misc'));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  // The frontend is plain static HTML/CSS/JS.
  app.use(express.static(config.frontendDir, { extensions: ['html'] }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
    if (err.name === 'CastError') return res.status(404).json({ error: 'Not found.' });
    if (err.name === 'ValidationError') {
      const details = Object.fromEntries(Object.entries(err.errors || {}).map(([k, v]) => [k, v.message]));
      return res.status(400).json({ error: 'Some details are not valid.', details });
    }
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server.' : err.message, ...(err.details ? { details: err.details } : {}) });
  });

  return app;
}

module.exports = { createApp };
