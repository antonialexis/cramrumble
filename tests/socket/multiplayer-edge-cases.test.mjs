/**
 * QA Suite: Multiplayer Socket.io Edge-Case Tests (SPEC.md §3 & §5)
 *
 * Covers Arlindo's multiplayer edge-case checklist:
 *  1. 4+ clients joining a room simultaneously (host + 4 guests = 5 players)
 *  2. Simultaneous answer submissions & answer-key anti-leak verification
 *  3. Mid-game refresh / disconnect + reconnect within 60s grace window
 *  4. Host leaving mid-lobby / mid-game -> host transfer to oldest connected player
 *  5. Team Battle unbalanced teams (e.g., 3 Red vs 1 Blue), relay turn enforcement (NOT_YOUR_TURN),
 *     and insufficient players validation (all on one team -> INSUFFICIENT_PLAYERS)
 *  6. Full match completion -> GameResult persisted and readable via GET /api/results & weak-topics
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { io } from 'socket.io-client';
import { startTestServer, registerTestUser } from '../helpers/testServer.mjs';

let server;
let hostUser;
let quizId;

const openSockets = [];

function connectSocket(token) {
  return new Promise((resolve, reject) => {
    const socket = io(server.baseUrl, {
      auth: token ? { token } : {},
      transports: ['websocket'],
      reconnection: false,
      timeout: 5000,
    });
    openSockets.push(socket);
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', (err) => reject(err));
  });
}

function emitAck(socket, event, payload) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for ack on "${event}"`)), 5000);
    socket.emit(event, payload, (ack) => {
      clearTimeout(timer);
      resolve(ack);
    });
  });
}

function waitForEvent(socket, event, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for event "${event}"`)), timeoutMs);
    socket.once(event, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

function closeSockets(list) {
  for (const s of list) {
    try {
      if (s && s.connected) s.disconnect();
    } catch {}
  }
}

before(async () => {
  server = await startTestServer();
  hostUser = await registerTestUser(server.apiUrl, 'sockhost');

  // Create a 3-question quiz for multiplayer tests
  const res = await fetch(`${server.apiUrl}/quizzes`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${hostUser.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: 'Socket QA Quiz',
      difficulty: 'mixed',
      questions: [
        {
          prompt: 'Q1: Primary pigment in photosynthesis?',
          options: ['Chlorophyll', 'Hemoglobin', 'Melanin', 'Keratin'],
          correctIndex: 0,
          topic: 'Photosynthesis',
          explanation: 'Chlorophyll absorbs light energy in chloroplasts.',
        },
        {
          prompt: 'Q2: Phase where chromosomes line up at the equator?',
          options: ['Prophase', 'Metaphase', 'Anaphase', 'Telophase'],
          correctIndex: 1,
          topic: 'Cell Mitosis',
          explanation: 'Chromosomes align at the metaphase plate during metaphase.',
        },
        {
          prompt: 'Q3: Enzyme that fixes CO2 in the Calvin cycle?',
          options: ['Amylase', 'Pepsin', 'RuBisCO', 'Lipase'],
          correctIndex: 2,
          topic: 'Photosynthesis',
          explanation: 'RuBisCO catalyzes carbon fixation in the stroma.',
        },
      ],
    }),
  });
  assert.equal(res.status, 201);
  quizId = (await res.json()).quiz._id;
});

after(async () => {
  closeSockets(openSockets);
  if (server) await server.stop();
});

test('Edge Case 1 & 2: 5 clients (host + 4 guests) join & submit answers simultaneously without answer-key leaks', async () => {
  const hostSocket = await connectSocket(hostUser.token);
  const hostPlayerId = crypto.randomUUID();

  const createAck = await emitAck(hostSocket, 'create-room', {
    quizId,
    playerId: hostPlayerId,
    displayName: 'HostPlayer',
    mode: 'party',
    timeLimitSec: 20,
  });
  assert.equal(createAck.ok, true, JSON.stringify(createAck));
  const { roomCode } = createAck.data;
  assert.match(roomCode, /^[A-Z2-9]{6}$/);

  // 4 guest tabs joining simultaneously
  const guestSockets = await Promise.all([
    connectSocket(),
    connectSocket(),
    connectSocket(),
    connectSocket(),
  ]);
  const guestIds = guestSockets.map(() => crypto.randomUUID());

  const joinAcks = await Promise.all(
    guestSockets.map((sock, idx) =>
      emitAck(sock, 'join-room', {
        roomCode,
        playerId: guestIds[idx],
        displayName: `Guest_${idx + 1}`,
      })
    )
  );
  for (const ack of joinAcks) {
    assert.equal(ack.ok, true, JSON.stringify(ack));
  }
  const maxSeenPlayers = Math.max(...joinAcks.map((a) => a.data.room.players.length));
  assert.equal(maxSeenPlayers, 5);

  const allSockets = [hostSocket, ...guestSockets];
  const questionPromises = allSockets.map((s) => waitForEvent(s, 'question-started'));

  const startAck = await emitAck(hostSocket, 'start-game', { roomCode });
  assert.equal(startAck.ok, true, JSON.stringify(startAck));

  const qStarts = await Promise.all(questionPromises);
  for (const q of qStarts) {
    // Anti-leak invariant (AGENTS.md §3)
    assert.equal(q.correctIndex, undefined, 'correctIndex leaked in question-started!');
    assert.equal(q.explanation, undefined, 'explanation leaked in question-started!');
    assert.equal(q.index, 0);
  }

  // Simultaneous answer submissions from all 5 tabs
  const revealPromises = allSockets.map((s) => waitForEvent(s, 'question-revealed'));
  const submitAcks = await Promise.all(
    allSockets.map((s, idx) =>
      emitAck(s, 'submit-answer', {
        roomCode,
        questionId: qStarts[0].questionId,
        selectedIndex: idx % 2 === 0 ? 0 : 1,
      })
    )
  );
  for (const ack of submitAcks) {
    assert.equal(ack.ok, true, JSON.stringify(ack));
  }

  // Duplicate submission from same player must fail (ALREADY_ANSWERED or INVALID_PHASE)
  const dupAck = await emitAck(hostSocket, 'submit-answer', {
    roomCode,
    questionId: qStarts[0].questionId,
    selectedIndex: 0,
  });
  assert.equal(dupAck.ok, false);
  assert.ok(['ALREADY_ANSWERED', 'INVALID_PHASE'].includes(dupAck.error.code));

  const reveals = await Promise.all(revealPromises);
  assert.equal(reveals[0].correctIndex, 0);
  assert.ok(reveals[0].explanation.length > 0);
  assert.equal(reveals[0].playerResults.length, 5);

  closeSockets(allSockets);
});

test('Edge Case 3: Mid-game refresh / disconnect and reconnect within grace window', async () => {
  const hostSocket = await connectSocket(hostUser.token);
  const guestSocket = await connectSocket();
  const hostPlayerId = crypto.randomUUID();
  const guestPlayerId = crypto.randomUUID();

  const { data: { roomCode } } = await emitAck(hostSocket, 'create-room', {
    quizId,
    playerId: hostPlayerId,
    displayName: 'CramHost',
    mode: 'cram',
  });

  const joinAck = await emitAck(guestSocket, 'join-room', {
    roomCode,
    playerId: guestPlayerId,
    displayName: 'RefreshingGuest',
  });
  assert.equal(joinAck.ok, true);

  const qStartHost = waitForEvent(hostSocket, 'question-started');
  const qStartGuest = waitForEvent(guestSocket, 'question-started');
  await emitAck(hostSocket, 'start-game', { roomCode });
  const q = await qStartHost;
  await qStartGuest;

  // Simulate mid-game tab refresh: disconnect guest socket
  const leftPromise = waitForEvent(hostSocket, 'player-left');
  guestSocket.disconnect();
  const leftEvt = await leftPromise;
  assert.equal(leftEvt.playerId, guestPlayerId);
  assert.equal(leftEvt.temporary, true);

  // Reconnect with a fresh socket using the same playerId
  const reconnectedSocket = await connectSocket();
  const reconnectedPromise = waitForEvent(hostSocket, 'player-reconnected');
  const reconAck = await emitAck(reconnectedSocket, 'reconnect-room', {
    roomCode,
    playerId: guestPlayerId,
  });
  assert.equal(reconAck.ok, true, JSON.stringify(reconAck));
  assert.equal(reconAck.data.room.phase, 'question');
  assert.equal(reconAck.data.room.currentQuestion.questionId, q.questionId);
  // Anti-leak check on reconnect snapshot
  assert.equal(reconAck.data.room.currentQuestion.correctIndex, undefined);

  const reconEvt = await reconnectedPromise;
  assert.equal(reconEvt.playerId, guestPlayerId);

  closeSockets([hostSocket, reconnectedSocket]);
});

test('Edge Case 4: Host leaving transfers host role to oldest connected player', async () => {
  const hostSocket = await connectSocket(hostUser.token);
  const guest1 = await connectSocket();
  const guest2 = await connectSocket();

  const hostId = crypto.randomUUID();
  const g1Id = crypto.randomUUID();
  const g2Id = crypto.randomUUID();

  const { data: { roomCode } } = await emitAck(hostSocket, 'create-room', {
    quizId,
    playerId: hostId,
    displayName: 'OriginalHost',
    mode: 'cram',
  });

  await emitAck(guest1, 'join-room', { roomCode, playerId: g1Id, displayName: 'OldestGuest' });
  await new Promise((r) => setTimeout(r, 25)); // ensure strictly older joinedAt
  await emitAck(guest2, 'join-room', { roomCode, playerId: g2Id, displayName: 'SecondGuest' });

  const hostChangedPromise = waitForEvent(guest1, 'host-changed');
  const leaveAck = await emitAck(hostSocket, 'leave-room', { roomCode });
  assert.equal(leaveAck.ok, true);

  const hostChanged = await hostChangedPromise;
  assert.equal(hostChanged.newHostPlayerId, g1Id);

  // Verify new host (guest1) can now start the game
  const startAck = await emitAck(guest1, 'start-game', { roomCode });
  assert.equal(startAck.ok, true, JSON.stringify(startAck));

  closeSockets([hostSocket, guest1, guest2]);
});

test('Edge Case 5: Team Battle unbalanced teams (3 Red vs 1 Blue), empty-team rejection & relay turn enforcement', async () => {
  const hostSocket = await connectSocket(hostUser.token);
  const g1 = await connectSocket();
  const g2 = await connectSocket();
  const g3 = await connectSocket();

  const hostId = crypto.randomUUID();
  const g1Id = crypto.randomUUID();
  const g2Id = crypto.randomUUID();
  const g3Id = crypto.randomUUID();

  const { data: { roomCode } } = await emitAck(hostSocket, 'create-room', {
    quizId,
    playerId: hostId,
    displayName: 'RedCap',
    mode: 'team_battle',
    timeLimitSec: 20,
  });

  // Cannot start Team Battle with 0 players on Blue -> INSUFFICIENT_PLAYERS
  const badStart = await emitAck(hostSocket, 'start-game', { roomCode });
  assert.equal(badStart.ok, false);
  assert.equal(badStart.error.code, 'INSUFFICIENT_PLAYERS');

  await emitAck(g1, 'join-room', { roomCode, playerId: g1Id, displayName: 'P2' });
  await emitAck(g2, 'join-room', { roomCode, playerId: g2Id, displayName: 'P3' });
  await emitAck(g3, 'join-room', { roomCode, playerId: g3Id, displayName: 'P4' });

  // Force unbalanced 3 Red vs 1 Blue via switch-team
  await emitAck(hostSocket, 'switch-team', { roomCode, teamId: 'red' });
  await emitAck(g1, 'switch-team', { roomCode, teamId: 'red' });
  await emitAck(g2, 'switch-team', { roomCode, teamId: 'red' });
  const blueSwitch = await emitAck(g3, 'switch-team', { roomCode, teamId: 'blue' });
  assert.equal(blueSwitch.ok, true);

  const sockets = [
    { id: hostId, sock: hostSocket },
    { id: g1Id, sock: g1 },
    { id: g2Id, sock: g2 },
    { id: g3Id, sock: g3 },
  ];
  const qPromises = sockets.map(({ sock }) => waitForEvent(sock, 'question-started'));

  const startAck = await emitAck(hostSocket, 'start-game', { roomCode });
  assert.equal(startAck.ok, true, JSON.stringify(startAck));

  const qEvents = await Promise.all(qPromises);
  const activeRed = qEvents[0].activeTurnPlayerIds.red;
  const activeBlue = qEvents[0].activeTurnPlayerIds.blue;
  assert.equal(activeBlue, g3Id);

  // Spectating Red teammate MUST be rejected with NOT_YOUR_TURN
  const spectator = sockets.find((s) => s.id !== activeRed && s.id !== activeBlue);
  assert.ok(spectator);
  const spectateAck = await emitAck(spectator.sock, 'submit-answer', {
    roomCode,
    questionId: qEvents[0].questionId,
    selectedIndex: 0,
  });
  assert.equal(spectateAck.ok, false);
  assert.equal(spectateAck.error.code, 'NOT_YOUR_TURN');

  // Active runners submit -> round reveals immediately
  const revealPromise = waitForEvent(hostSocket, 'question-revealed');
  const redRunner = sockets.find((s) => s.id === activeRed);
  const blueRunner = sockets.find((s) => s.id === activeBlue);

  assert.equal((await emitAck(redRunner.sock, 'submit-answer', {
    roomCode,
    questionId: qEvents[0].questionId,
    selectedIndex: 0,
  })).ok, true);
  assert.equal((await emitAck(blueRunner.sock, 'submit-answer', {
    roomCode,
    questionId: qEvents[0].questionId,
    selectedIndex: 1,
  })).ok, true);

  const reveal = await revealPromise;
  assert.ok(reveal.teamScores.red > 0);
  assert.equal(reveal.teamScores.blue, 0);

  closeSockets(sockets.map((s) => s.sock));
});

test('End-to-End: Completed Cram match persists GameResult & updates /api/results + weak-topics', async () => {
  const hostSocket = await connectSocket(hostUser.token);
  const hostId = crypto.randomUUID();

  const { data: { roomCode } } = await emitAck(hostSocket, 'create-room', {
    quizId,
    playerId: hostId,
    displayName: 'SoloCrammer',
    mode: 'cram',
  });

  // Play all 3 questions: Q1 right (Photosynthesis), Q2 wrong (Cell Mitosis), Q3 right (Photosynthesis)
  const answers = [0, 0, 2]; // correct are [0, 1, 2]
  let qPromise = waitForEvent(hostSocket, 'question-started');
  await emitAck(hostSocket, 'start-game', { roomCode });

  for (let i = 0; i < answers.length; i += 1) {
    const q = await qPromise;
    const revPromise = waitForEvent(hostSocket, 'question-revealed');
    await emitAck(hostSocket, 'submit-answer', {
      roomCode,
      questionId: q.questionId,
      selectedIndex: answers[i],
    });
    await revPromise;

    if (i < answers.length - 1) {
      qPromise = waitForEvent(hostSocket, 'question-started');
      await emitAck(hostSocket, 'next-question', { roomCode, action: 'advance' });
    }
  }

  const finishedPromise = waitForEvent(hostSocket, 'game-finished');
  await emitAck(hostSocket, 'next-question', { roomCode, action: 'advance' });
  const finished = await finishedPromise;
  assert.ok(finished.resultId, 'game-finished must include persisted resultId');

  // Verify via REST GET /api/results/:id
  const detailRes = await fetch(`${server.apiUrl}/results/${finished.resultId}`, {
    headers: { Authorization: `Bearer ${hostUser.token}` },
  });
  assert.equal(detailRes.status, 200);
  const { result } = await detailRes.json();
  assert.equal(result.mode, 'cram');
  assert.equal(result.players[0].correctCount, 2);
  assert.ok(result.players[0].weakTopics.includes('Cell Mitosis'));

  // Verify via GET /api/results/weak-topics
  const weakRes = await fetch(`${server.apiUrl}/results/weak-topics`, {
    headers: { Authorization: `Bearer ${hostUser.token}` },
  });
  assert.equal(weakRes.status, 200);
  const weakBody = await weakRes.json();
  assert.ok(weakBody.weakTopics.some((t) => t.topic === 'Cell Mitosis'));

  closeSockets([hostSocket]);
});

test('Edge Case 6: Party Mode power-ups (unowned rejection, 2-streak earn, and activation)', async () => {
  const hostSocket = await connectSocket(hostUser.token);
  const guestSocket = await connectSocket();
  const hostId = crypto.randomUUID();
  const guestId = crypto.randomUUID();

  const { data: { roomCode } } = await emitAck(hostSocket, 'create-room', {
    quizId,
    playerId: hostId,
    displayName: 'PowerHost',
    mode: 'party',
    timeLimitSec: 20,
  });

  await emitAck(guestSocket, 'join-room', { roomCode, playerId: guestId, displayName: 'PowerGuest' });

  let qHost = waitForEvent(hostSocket, 'question-started');
  let qGuest = waitForEvent(guestSocket, 'question-started');
  await emitAck(hostSocket, 'start-game', { roomCode });
  let q1 = await qHost;
  await qGuest;

  // Trying to use an unowned power-up must fail with POWERUP_NOT_OWNED
  const unownedAck = await emitAck(hostSocket, 'use-powerup', {
    roomCode,
    powerUp: 'double_points',
  });
  assert.equal(unownedAck.ok, false);
  assert.equal(unownedAck.error.code, 'POWERUP_NOT_OWNED');

  // Round 1: both answer Q1 correctly (index 0) -> streak 1
  let rev1 = waitForEvent(hostSocket, 'question-revealed');
  await emitAck(hostSocket, 'submit-answer', { roomCode, questionId: q1.questionId, selectedIndex: 0 });
  await emitAck(guestSocket, 'submit-answer', { roomCode, questionId: q1.questionId, selectedIndex: 0 });
  await rev1;

  // Advance to Q2
  qHost = waitForEvent(hostSocket, 'question-started');
  qGuest = waitForEvent(guestSocket, 'question-started');
  await emitAck(hostSocket, 'next-question', { roomCode, action: 'advance' });
  const q2 = await qHost;
  await qGuest;

  // Round 2: host answers Q2 correctly (index 1) -> streak 2 earns 1 random power-up
  const earnedPromise = waitForEvent(hostSocket, 'powerup-earned');
  const rev2 = waitForEvent(hostSocket, 'question-revealed');
  await emitAck(hostSocket, 'submit-answer', { roomCode, questionId: q2.questionId, selectedIndex: 1 });
  await emitAck(guestSocket, 'submit-answer', { roomCode, questionId: q2.questionId, selectedIndex: 1 });
  await rev2;

  const earned = await earnedPromise;
  assert.ok(['fifty_fifty', 'double_points', 'scramble_options', 'steal_points'].includes(earned.powerUp));
  assert.equal(earned.inventory.length, 1);

  // Advance to Q3 and activate the earned power-up
  qHost = waitForEvent(hostSocket, 'question-started');
  qGuest = waitForEvent(guestSocket, 'question-started');
  await emitAck(hostSocket, 'next-question', { roomCode, action: 'advance' });
  await qHost;
  await qGuest;

  const activatedPromise = waitForEvent(guestSocket, 'powerup-activated');
  const needsTarget = earned.powerUp === 'scramble_options' || earned.powerUp === 'steal_points';
  const useAck = await emitAck(hostSocket, 'use-powerup', {
    roomCode,
    powerUp: earned.powerUp,
    ...(needsTarget ? { targetPlayerId: guestId } : {}),
  });
  assert.equal(useAck.ok, true, JSON.stringify(useAck));

  const activated = await activatedPromise;
  assert.equal(activated.actorPlayerId, hostId);
  assert.equal(activated.powerUp, earned.powerUp);

  closeSockets([hostSocket, guestSocket]);
});
