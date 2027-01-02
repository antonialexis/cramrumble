const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

function userOrIpKeyGenerator(req) {
  if (req.user && typeof req.user.id === 'string' && req.user.id) {
    return `user:${req.user.id}`;
  }
  return `ip:${ipKeyGenerator(req.ip || '')}`;
}

function createRateLimiter({ windowMs, limit, keyGenerator, message }) {
  const options = {
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message,
        },
      });
    },
  };

  if (keyGenerator) {
    options.keyGenerator = keyGenerator;
  }

  return rateLimit(options);
}

function createConcurrencyLimiter({ maxPerKey, maxGlobal, keyGenerator, message }) {
  const activeByKey = new Map();
  let activeGlobal = 0;

  return function concurrencyLimiter(req, res, next) {
    const key = keyGenerator(req);
    const currentForKey = activeByKey.get(key) || 0;

    if (activeGlobal >= maxGlobal || currentForKey >= maxPerKey) {
      res.set('Retry-After', '5');
      return res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message,
        },
      });
    }

    activeGlobal += 1;
    activeByKey.set(key, currentForKey + 1);

    let released = false;
    const release = () => {
      if (released) {
        return;
      }
      released = true;
      activeGlobal = Math.max(0, activeGlobal - 1);
      const remaining = (activeByKey.get(key) || 1) - 1;
      if (remaining <= 0) {
        activeByKey.delete(key);
      } else {
        activeByKey.set(key, remaining);
      }
    };

    res.once('finish', release);
    res.once('close', release);

    return next();
  };
}

const loginRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  limit: 15,
  message: 'Too many login attempts. Please try again later.',
});

const registerRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  limit: 10,
  message: 'Too many registration attempts. Please try again later.',
});

const authMeRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  limit: 120,
  message: 'Too many authentication checks. Please try again later.',
});

const authVerificationRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  limit: 30,
  message: 'Too many verification attempts. Please try again later.',
});

const noteUploadRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  limit: 30,
  keyGenerator: userOrIpKeyGenerator,
  message: 'Too many note uploads. Please try again later.',
});

const noteUploadConcurrencyLimiter = createConcurrencyLimiter({
  maxPerKey: 2,
  maxGlobal: 10,
  keyGenerator: userOrIpKeyGenerator,
  message: 'Too many note uploads in progress. Please wait and try again.',
});

const quizGenerateRateLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES_MS,
  limit: 10,
  keyGenerator: userOrIpKeyGenerator,
  message: 'Too many AI quiz generation requests. Please try again later.',
});

const quizGenerateConcurrencyLimiter = createConcurrencyLimiter({
  maxPerKey: 2,
  maxGlobal: 10,
  keyGenerator: userOrIpKeyGenerator,
  message: 'Too many AI quiz generations in progress. Please wait and try again.',
});

module.exports = {
  createRateLimiter,
  createConcurrencyLimiter,
  userOrIpKeyGenerator,
  loginRateLimiter,
  registerRateLimiter,
  authMeRateLimiter,
  authVerificationRateLimiter,
  noteUploadRateLimiter,
  noteUploadConcurrencyLimiter,
  quizGenerateRateLimiter,
  quizGenerateConcurrencyLimiter,
};
