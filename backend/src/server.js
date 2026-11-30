const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const config = require('./config/env');
const apiRoutes = require('./routes/api');
const { isConfigured } = require('./services/supabaseService');

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin: config.frontendOrigin.split(',').map((origin) => origin.trim()),
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '32mb' }));
app.use(rateLimit({
  windowMs: config.rateLimitWindowMs,
  limit: config.rateLimitMax * 3,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
}));
app.use('/api', apiRoutes);
app.use((req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  console.error('API error:', error.message);
  const status = Number.isInteger(error.status) ? error.status : 500;
  const message = status >= 500 && !error.status
    ? 'An unexpected server error occurred.'
    : error.message;
  return res.status(status).json({ error: message });
});

app.listen(config.port, '127.0.0.1', () => {
  console.log(`CodeForge API listening on http://localhost:${config.port}`);
  console.log(`Ollama: ${config.ollamaBaseUrl} (${config.ollamaModel})`);
  if (!isConfigured()) console.warn('Supabase is not configured. Add credentials to the root .env file.');
});
