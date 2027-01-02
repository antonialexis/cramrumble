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
} = require('../middleware/rateLimit');

const router = express.Router();

const BCRYPT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

    const user = await User.create({
      username: normalizedUsername,
      email: normalizedEmail,
      passwordHash,
    });

    const token = signToken(user);

    return res.status(201).json({
      token,
      user: user.toPublicJSON(),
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

module.exports = router;
