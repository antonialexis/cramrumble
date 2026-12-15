const express = require('express');
const mongoose = require('mongoose');
const GameResult = require('../models/GameResult');
const requireAuth = require('../middleware/auth');
const AppError = require('../utils/AppError');

const router = express.Router();
const WEAK_TOPIC_THRESHOLD = 70;

function parsePaginationParam(value, name, defaultValue, max = Number.MAX_SAFE_INTEGER) {
  if (value === undefined) {
    return defaultValue;
  }

  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const number = Number(value);
    if (number >= 1 && number <= max) {
      return number;
    }
  }

  throw new AppError(400, 'VALIDATION_ERROR', `${name} must be an integer from 1 to ${max}.`);
}

router.use(requireAuth);
router.use((req, _res, next) => {
  if (!mongoose.isValidObjectId(req.user.id)) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
  }
  next();
});

router.get('/', async (req, res) => {
  const { mode, page: rawPage, limit: rawLimit } = req.query;
  const page = parsePaginationParam(rawPage, 'page', 1);
  const limit = parsePaginationParam(rawLimit, 'limit', 20, 50);

  const filter = { 'players.userId': req.user.id };
  if (mode !== undefined) {
    if (!GameResult.MODES.includes(mode)) {
      throw new AppError(400, 'VALIDATION_ERROR', `mode must be one of ${GameResult.MODES.join(', ')}.`);
    }
    filter.mode = mode;
  }

  const total = await GameResult.countDocuments(filter);
  const offset = (page - 1) * limit;
  const pagination = { page, limit, total };
  if (offset >= total) {
    return res.status(200).json({ results: [], pagination });
  }

  const matches = await GameResult.find(filter)
    .select(
      'roomCode quizId quizTitle mode endedAt players.userId players.score ' +
      'players.rank players.accuracy players.weakTopics'
    )
    .sort({ endedAt: -1, _id: -1 })
    .skip(offset)
    .limit(limit);

  const results = matches.map((result) => {
    const { score, rank, accuracy, weakTopics } = result.players.find(
      (player) => player.userId?.equals(req.user.id)
    );

    return {
      _id: String(result._id),
      roomCode: result.roomCode,
      quizId: String(result.quizId),
      quizTitle: result.quizTitle,
      mode: result.mode,
      endedAt: result.endedAt,
      playerCount: result.players.length,
      mySummary: { score, rank, accuracy, weakTopics },
    };
  });

  return res.status(200).json({ results, pagination });
});

router.get('/weak-topics', async (req, res) => {
  const participant = { 'players.userId': new mongoose.Types.ObjectId(req.user.id) };
  const topicCounts = await GameResult.aggregate([
    { $match: participant },
    { $unwind: '$players' },
    { $match: participant },
    { $unwind: '$players.topicStats' },
    {
      $group: {
        _id: '$players.topicStats.topic',
        correct: { $sum: '$players.topicStats.correct' },
        total: { $sum: '$players.topicStats.total' },
      },
    },
    { $match: { total: { $gt: 0 } } },
  ]);

  const allTopics = topicCounts.map(({ _id: topic, correct, total }) => ({
    topic,
    correct,
    total,
    accuracy: Math.round((correct / total) * 1000) / 10,
  }));
  allTopics.sort((a, b) =>
    a.accuracy - b.accuracy || b.total - a.total || a.topic.localeCompare(b.topic)
  );

  // Classify topics using the raw ratio so rounding cannot move a topic across the threshold.
  const weakTopics = allTopics.filter(({ correct, total }) =>
    correct / total < WEAK_TOPIC_THRESHOLD / 100
  );

  return res.status(200).json({ threshold: WEAK_TOPIC_THRESHOLD, weakTopics, allTopics });
});

router.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new AppError(404, 'NOT_FOUND', 'Result not found.');
  }

  const result = await GameResult.findById(req.params.id);
  if (!result) {
    throw new AppError(404, 'NOT_FOUND', 'Result not found.');
  }

  const isHost = result.hostUserId?.equals(req.user.id);
  const isParticipant = result.players.some((player) => player.userId?.equals(req.user.id));
  if (!isHost && !isParticipant) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to access this result.');
  }

  return res.status(200).json({ result });
});

module.exports = router;
