const crypto = require('crypto');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const requireAuth = require('../middleware/auth');
const {
  loginRateLimiter,
  registerRateLimiter,
  authMeRateLimiter,
  authVerificationRateLimiter,
} = require('../middleware/rateLimit');
const { sendVerificationEmail } = require('../services/mailer');

const router = express.Router();

const BCRYPT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function createVerificationToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  return {
    rawToken,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + VERIFY_TTL_MS),
  };
}

function signToken(user) {
  return jwt.sign(
    {
      id: String(user._id),
      username: user.username,
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN,
    }
  );
}

router.post('/register', registerRateLimiter, async (req, res, next) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { username, email, password } = body;

    if (typeof username !== 'string' || username.trim().length < 3 || username.trim().length > 24) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Username must be between 3 and 24 characters.');
    }

    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim().toLowerCase())) {
      throw new AppError(400, 'VALIDATION_ERROR', 'A valid email address is required.');
    }

    if (typeof password !== 'string' || password.length < 8) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Password must be at least 8 characters long.');
    }

    const normalizedUsername = username.trim();
    const normalizedEmail = email.trim().toLowerCase();

    const [existingEmail, existingUsername] = await Promise.all([
      User.exists({ email: normalizedEmail }),
      User.exists({ username: normalizedUsername }),
    ]);

    if (existingEmail) {
      throw new AppError(409, 'EMAIL_TAKEN', 'Email is already registered.');
    }

    if (existingUsername) {
      throw new AppError(409, 'USERNAME_TAKEN', 'Username is already taken.');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const shouldVerify = env.REQUIRE_EMAIL_VERIFICATION;
    const verification = shouldVerify ? createVerificationToken() : null;

    const user = await User.create({
      username: normalizedUsername,
      email: normalizedEmail,
      passwordHash,
      emailVerified: !shouldVerify,
      emailVerificationTokenHash: verification ? verification.tokenHash : null,
      emailVerificationExpiresAt: verification ? verification.expiresAt : null,
    });

    if (verification) {
      try {
        await sendVerificationEmail({
          to: user.email,
          username: user.username,
          token: verification.rawToken,
        });
      } catch (mailErr) {
        console.error('[auth] Failed to send verification email:', mailErr.message);
      }
    }

    const token = signToken(user);

    return res.status(201).json({
      token,
      user: user.toPublicJSON(),
      verificationRequired: shouldVerify,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', loginRateLimiter, async (req, res, next) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { email, password } = body;

    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Email and password are required.');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    if (env.REQUIRE_EMAIL_VERIFICATION && user.emailVerified === false) {
      throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email address before signing in.');
    }

    const token = signToken(user);

    return res.status(200).json({
      token,
      user: user.toPublicJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', authMeRateLimiter, requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.user.id)) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    }

    return res.status(200).json({
      user: user.toPublicJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/verify-email', authVerificationRateLimiter, async (req, res, next) => {
  try {
    const rawToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    if (!rawToken) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Verification token is required.');
    }

    const tokenHash = hashToken(rawToken);
    const user = await User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: { $gt: new Date() },
    }).select('+emailVerificationTokenHash +emailVerificationExpiresAt');

    if (!user) {
      throw new AppError(400, 'INVALID_TOKEN', 'Verification link is invalid or has expired.');
    }

    user.emailVerified = true;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpiresAt = null;
    await user.save();

    return res.status(200).json({
      verified: true,
      user: user.toPublicJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/resend-verification', authVerificationRateLimiter, async (req, res, next) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email || !EMAIL_REGEX.test(email)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'A valid email address is required.');
    }

    const user = await User.findOne({ email }).select('+emailVerificationTokenHash +emailVerificationExpiresAt');
    if (user && user.emailVerified === false) {
      const verification = createVerificationToken();
      user.emailVerificationTokenHash = verification.tokenHash;
      user.emailVerificationExpiresAt = verification.expiresAt;
      await user.save();
      await sendVerificationEmail({
        to: user.email,
        username: user.username,
        token: verification.rawToken,
      });
    }

    return res.status(200).json({ sent: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
