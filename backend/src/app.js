
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const config = require('./config/env');
const errorHandler = require('./middleware/error-handler');

const app = express();

app.disable('x-powered-by');

// --------------------------------------------------
// Security
// --------------------------------------------------

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      'frame-src': [
        "'self'",
        'https://www.google.com',
        'https://maps.google.com'
      ]
    }
  },
  crossOriginResourcePolicy: {
    policy: 'cross-origin'
  }
}));

// --------------------------------------------------
// CORS configuration
// --------------------------------------------------

// Read allowed origins from config/env.js.
// Also support APP_ORIGIN directly as a fallback.
const configuredOrigins = [
  ...(Array.isArray(config.origins) ? config.origins : []),
  ...(process.env.APP_ORIGIN || '').split(',')
];

const allowedOrigins = [
  ...new Set(
    configuredOrigins
      .map(origin => String(origin).trim().replace(/\/+$/, ''))
      .filter(Boolean)
  )
];

app.use(cors({
  origin: (origin, callback) => {
    // Requests without an Origin header are allowed.
    if (!origin) {
      return callback(null, true);
    }

    const normalizedOrigin = origin.replace(/\/+$/, '');

    // Allow configured origins only.
    if (
      allowedOrigins.includes('*') ||
      allowedOrigins.includes(normalizedOrigin)
    ) {
      return callback(null, true);
    }

    console.warn(`Blocked CORS origin: ${origin}`);

    return callback(
      new Error(`Origin is not allowed by CORS: ${origin}`)
    );
  },

  methods: [
    'GET',
    'POST',
    'PUT',
    'PATCH',
    'DELETE',
    'OPTIONS'
  ],

  allowedHeaders: [
    'Content-Type',
    'Authorization'
  ],

  credentials: false,
  optionsSuccessStatus: 204
}));

// --------------------------------------------------
// Body parsing
// --------------------------------------------------

app.use(express.json({
  limit: '1mb'
}));

app.use(express.urlencoded({
  extended: false,
  limit: '1mb'
}));

// --------------------------------------------------
// Serve existing GCT frontend
// --------------------------------------------------

const frontendPath = path.resolve(__dirname, '../../');

app.use(express.static(frontendPath));

app.get('/login', (req, res) => {
  res.sendFile(
    path.join(frontendPath, 'login.html')
  );
});

// --------------------------------------------------
// API rate limiting
// --------------------------------------------------

app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false
}));

// --------------------------------------------------
// API root and health
// --------------------------------------------------

app.get('/', (req, res) => {
  res.json({
    service: 'GCT Sahiwal API',
    status: 'running',
    health: '/api/health'
  });
});

// --------------------------------------------------
// API routes
// --------------------------------------------------

app.use('/api/health', require('./routes/health'));

app.use('/api/auth', require('./routes/auth'));

app.use('/api/users', require('./routes/users'));

app.use('/api/admissions', require('./routes/admissions'));

app.use('/api/academic', require('./routes/academic'));

app.use('/api/notices', require('./routes/notices'));

app.use('/api/locations', require('./routes/locations'));

// --------------------------------------------------
// 404 handler
// --------------------------------------------------

app.use((req, res) => {
  res.status(404).json({
    error: 'API route not found.'
  });
});

// --------------------------------------------------
// Global error handler
// --------------------------------------------------

app.use(errorHandler);


module.exports = app;
