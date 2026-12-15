const mongoose = require('mongoose');

const MODES = ['cram', 'party', 'team_battle'];
const TEAM_IDS = ['red', 'blue', null];

const topicStatSchema = new mongoose.Schema(
  {
    topic: { type: String, required: true },
    correct: { type: Number, required: true },
    total: { type: Number, required: true },
  },
  { _id: false }
);

const playerResultSchema = new mongoose.Schema(
  {
    playerId: { type: String, required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    displayName: { type: String, required: true },
    teamId: { type: String, enum: TEAM_IDS, default: null },
    score: { type: Number, required: true },
    rank: { type: Number, required: true, min: 1, validate: Number.isInteger },
    correctCount: { type: Number, required: true },
    totalAnswered: { type: Number, required: true },
    accuracy: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
      validate: {
        validator: (accuracy) => accuracy === Math.round(accuracy * 10) / 10,
        message: 'Accuracy must be rounded to one decimal place.',
      },
    },
    topicStats: [topicStatSchema],
    weakTopics: [String],
  },
  {
    _id: false,
    toJSON: {
      transform(_doc, ret) {
        ret.userId = ret.userId != null ? String(ret.userId) : null;
        return ret;
      },
    },
  }
);

const teamScoresSchema = new mongoose.Schema(
  {
    red: { type: Number, required: true },
    blue: { type: Number, required: true },
  },
  { _id: false }
);

const gameResultSchema = new mongoose.Schema(
  {
    roomCode: { type: String, required: true },
    quizId: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', required: true },
    quizTitle: { type: String, required: true },
    hostUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    mode: { type: String, enum: MODES, required: true },
    startedAt: { type: Date, required: true },
    endedAt: { type: Date, required: true },
    winnerPlayerId: { type: String, default: null },
    winnerTeamId: { type: String, enum: TEAM_IDS, default: null },
    teamScores: {
      type: teamScoresSchema,
      default: null,
      validate: {
        validator(scores) {
          return scores == null || this.mode === 'team_battle';
        },
        message: 'Team scores are only allowed in team_battle mode.',
      },
    },
    players: { type: [playerResultSchema], required: true, default: undefined },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret._id = String(ret._id);
        ret.quizId = ret.quizId != null ? String(ret.quizId) : null;
        ret.hostUserId = ret.hostUserId != null ? String(ret.hostUserId) : null;
        delete ret.__v;
        return ret;
      },
    },
  }
);

gameResultSchema.index({ 'players.userId': 1, endedAt: -1 });
gameResultSchema.index({ hostUserId: 1, endedAt: -1 });

const GameResult = mongoose.models.GameResult ||
  mongoose.model('GameResult', gameResultSchema, 'game_results');

module.exports = GameResult;
module.exports.MODES = MODES;
