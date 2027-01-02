const mongoose = require('mongoose');
const GameResult = require('../models/GameResult');

const WEAK_TOPIC_RATIO = 0.7;

function roundAccuracy(correctCount, totalAnswered) {
  if (!totalAnswered || totalAnswered <= 0) {
    return 0;
  }
  return Math.round((correctCount / totalAnswered) * 1000) / 10;
}

function toObjectIdOrNull(value) {
  if (value == null) {
    return null;
  }
  if (value instanceof mongoose.Types.ObjectId) {
    return value;
  }
  return mongoose.isValidObjectId(value) ? new mongoose.Types.ObjectId(value) : null;
}

function computeFinalResults(room, endedAtInput = Date.now()) {
  const endedAt = endedAtInput instanceof Date ? endedAtInput : new Date(endedAtInput);
  const startedAt = room.startedAt instanceof Date
    ? room.startedAt
    : new Date(room.startedAt || endedAt.getTime());

  const sortedPlayers = Object.values(room.players).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    return a.joinedAt - b.joinedAt;
  });

  const leaderboard = sortedPlayers.map((player) => {
    const rank = sortedPlayers.findIndex((other) => other.score === player.score) + 1;
    const topicStats = Object.values(player.topicStats || {})
      .filter((stat) => stat && typeof stat.topic === 'string' && stat.total > 0)
      .map((stat) => ({
        topic: stat.topic,
        correct: stat.correct,
        total: stat.total,
      }));

    const weakTopics = topicStats
      .filter((stat) => stat.total > 0 && stat.correct / stat.total < WEAK_TOPIC_RATIO)
      .map((stat) => stat.topic);

    return {
      playerId: player.playerId,
      userId: player.userId != null ? String(player.userId) : null,
      displayName: player.displayName,
      teamId: player.teamId ?? null,
      score: player.score,
      rank,
      correctCount: player.correctCount,
      totalAnswered: player.totalAnswered,
      accuracy: roundAccuracy(player.correctCount, player.totalAnswered),
      topicStats,
      weakTopics,
    };
  });

  const isTeamBattle = room.settings.mode === 'team_battle';
  const teamScores = isTeamBattle && room.teams
    ? {
        red: room.teams.red.score,
        blue: room.teams.blue.score,
      }
    : null;

  let winnerTeamId = null;
  if (teamScores) {
    if (teamScores.red > teamScores.blue) {
      winnerTeamId = 'red';
    } else if (teamScores.blue > teamScores.red) {
      winnerTeamId = 'blue';
    }
  }

  const firstPlaceCount = leaderboard.filter((entry) => entry.rank === 1).length;
  const winnerPlayerId = isTeamBattle || firstPlaceCount !== 1
    ? null
    : leaderboard[0].playerId;

  const documentData = {
    roomCode: room.roomCode,
    quizId: toObjectIdOrNull(room.quizId),
    quizTitle: room.quizTitle,
    hostUserId: toObjectIdOrNull(room.hostUserId),
    mode: room.settings.mode,
    startedAt,
    endedAt,
    winnerPlayerId,
    winnerTeamId,
    teamScores,
    players: leaderboard.map((entry) => ({
      ...entry,
      userId: toObjectIdOrNull(entry.userId),
    })),
  };

  return {
    documentData,
    summary: {
      mode: room.settings.mode,
      winnerPlayerId,
      winnerTeamId,
      teamScores,
      leaderboard,
    },
  };
}

async function persistGameResult(room, endedAt = Date.now()) {
  const { documentData, summary } = computeFinalResults(room, endedAt);
  const saved = await GameResult.create(documentData);

  return {
    resultId: String(saved._id),
    mode: summary.mode,
    winnerPlayerId: summary.winnerPlayerId,
    winnerTeamId: summary.winnerTeamId,
    teamScores: summary.teamScores,
    leaderboard: summary.leaderboard,
  };
}

module.exports = {
  computeFinalResults,
  persistGameResult,
  roundAccuracy,
};
