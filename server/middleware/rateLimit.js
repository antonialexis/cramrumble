const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');

function createLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message,
        },
      });
    },
  });
}

// Strict signup limit: 10 signups per 15 minutes per IP
const signupLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many signup attempts from this IP. Please try again in 15 minutes.',
});

// General auth limit: 30 requests per 15 minutes per IP
const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many authentication attempts. Please try again shortly.',
});

module.exports = {
  signupLimiter,
  authLimiter,
};
