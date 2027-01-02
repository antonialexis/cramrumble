# CramRumble Technical Specification (`/docs/SPEC.md`)

> **Single Source of Truth** for `/client`, `/server`, and `/tests`. Do not deviate from field names, types, routes, or event names defined here.

---

## 1. Architecture & Conventions

- **Client**: React + Vite + Tailwind CSS + `socket.io-client` (`http://localhost:5173`)
- **Server**: Node.js + Express + Mongoose + Socket.io + Google Gemini API (Structured Outputs) + `multer` (`memoryStorage`) + `pdf-parse` + `mammoth` (`http://localhost:5000`)
- **REST Base Path**: `/api`
- **Socket.io Endpoint**: `http://localhost:5000` (default namespace `/`)
- **Authentication**:
  - Registered users authenticate via `Authorization: Bearer <jwt>` (7-day expiry).
  - Registered users can upload notes, generate/CRUD quizzes, host rooms, and view personal history & weak topics.
  - **Guests** can join live Socket.io rooms with a `displayName` only (`userId: null`). Guests cannot call protected REST routes, host rooms, or save personal history.
- **REST Response Format**:
  - `2xx`: Direct JSON payload (no wrapper envelope), MongoDB `_id` serialized as string, dates as ISO-8601 strings.
  - `4xx` / `5xx`: Uniform error object:
    ```json
    { "error": { "code": "ERROR_CODE", "message": "Human-readable description" } }
    ```
- **Socket.io Response Format**:
  - Client -> Server events accept an optional ack callback:
    ```ts
    type SocketAck<T = unknown> =
      | { ok: true; data: T }
      | { ok: false; error: { code: string; message: string } };
    ```
  - For async/unacknowledged failures, server emits `room-error` with `{ code: string, message: string }`.
- **Standard Error Codes**:
  - Auth/HTTP: `VALIDATION_ERROR` (400), `WORD_LIMIT_EXCEEDED` (400), `EMPTY_NOTE` (400), `UNSUPPORTED_FILE_TYPE` (400), `FILE_TOO_LARGE` (413), `UNAUTHORIZED` (401), `INVALID_CREDENTIALS` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `EMAIL_TAKEN` (409), `USERNAME_TAKEN` (409), `RATE_LIMITED` (429), `OCR_NOT_IMPLEMENTED` (501), `AI_GENERATION_FAILED` (502), `INTERNAL_ERROR` (500).
  - Socket: `AUTH_REQUIRED`, `ROOM_NOT_FOUND`, `ROOM_FULL`, `GAME_ALREADY_STARTED`, `NOT_HOST`, `INVALID_PHASE`, `ALREADY_ANSWERED`, `NOT_YOUR_TURN`, `INVALID_TEAM`, `INSUFFICIENT_PLAYERS`, `POWERUP_NOT_OWNED`, `INVALID_TARGET`, `NO_POINTS_TO_STEAL`, `PLAYER_NOT_FOUND`.

---

## 2. Mongoose Schemas (MongoDB)

> **Rule:** Never store live `RoomState` in MongoDB. Only the 4 collections below exist.

### 2.1 `users` (Model: `User`)

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto-generated |
| `username` | `String` | `required`, `unique`, `trim`, `minlength: 3`, `maxlength: 24` |
| `email` | `String` | `required`, `unique`, `lowercase`, `trim` |
| `passwordHash` | `String` | `required`, `select: false` (bcrypt, cost 10). Never returned in API responses. |
| `createdAt` | `Date` | `timestamps: true` |
| `updatedAt` | `Date` | `timestamps: true` |

### 2.2 `notes` (Model: `Note`)

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto-generated |
| `userId` | `ObjectId` | `ref: 'User'`, `required`, `index: true` |
| `title` | `String` | `required`, `trim`, `maxlength: 120` |
| `sourceType` | `String` | `enum: ['pdf', 'docx', 'txt', 'text', 'image']`, `required` |
| `originalFileName` | `String` | `default: null`, `maxlength: 255` (sanitized basename) |
| `extractedText` | `String` | `required`, `maxlength: 60000` |
| `wordCount` | `Number` | `required`, `min: 1`, `max: 5000` |
| `createdAt` | `Date` | `timestamps: true` |
| `updatedAt` | `Date` | `timestamps: true` |

### 2.3 `quizzes` (Model: `Quiz`)

> **Important:** `quizzes` MUST NOT contain a `mode` field. Any quiz can be launched in `cram`, `party`, or `team_battle`.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto-generated |
| `userId` | `ObjectId` | `ref: 'User'`, `required`, `index: true` |
| `noteId` | `ObjectId` | `ref: 'Note'`, `default: null` |
| `title` | `String` | `required`, `trim`, `maxlength: 120` |
| `description` | `String` | `default: ''`, `maxlength: 500` |
| `difficulty` | `String` | `enum: ['easy', 'medium', 'hard', 'mixed']`, `default: 'mixed'` |
| `questions` | `QuestionSubdoc[]` | `required`, `min: 1`, `max: 30` |
| `createdAt` | `Date` | `timestamps: true` |
| `updatedAt` | `Date` | `timestamps: true` |

`QuestionSubdoc`:
```ts
{
  _id: ObjectId,           // Auto-generated subdocument ID
  prompt: String,          // required, trim, maxlength: 500
  options: [String],       // required, exact length 4 (non-empty strings, maxlength: 200 each)
  correctIndex: Number,    // required, integer 0..3
  topic: String,           // required, trim, maxlength: 80 (used for weak-topic tracking)
  explanation: String      // required, trim, maxlength: 600 (shown on question reveal)
}
```

### 2.4 `game_results` (Model: `GameResult`)

One document is inserted per completed game when a room transitions to `finished`.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto-generated |
| `roomCode` | `String` | `required` |
| `quizId` | `ObjectId` | `ref: 'Quiz'`, `required` |
| `quizTitle` | `String` | `required` (snapshot at game start) |
| `hostUserId` | `ObjectId` | `ref: 'User'`, `required` |
| `mode` | `String` | `enum: ['cram', 'party', 'team_battle']`, `required` |
| `startedAt` | `Date` | `required` |
| `endedAt` | `Date` | `required` |
| `winnerPlayerId` | `String` | `default: null` (`null` in `team_battle` or ties if applicable) |
| `winnerTeamId` | `String` | `enum: ['red', 'blue', null]`, `default: null` |
| `teamScores` | `{ red: Number, blue: Number } \| null` | `default: null` (populated only for `team_battle`) |
| `players` | `PlayerResultSubdoc[]` | `required` |
| `createdAt` | `Date` | `timestamps: true` |

Indexes: `{ 'players.userId': 1, endedAt: -1 }`, `{ hostUserId: 1, endedAt: -1 }`.

`PlayerResultSubdoc`:
```ts
{
  playerId: String,        // required (session UUID)
  userId: ObjectId | null, // ref: 'User', default: null (null for guests)
  displayName: String,     // required
  teamId: 'red' | 'blue' | null, // default: null
  score: Number,           // required
  rank: Number,            // required (1-based; ties share rank)
  correctCount: Number,    // required
  totalAnswered: Number,   // required
  accuracy: Number,        // required, 0..100 rounded to 1 decimal
  topicStats: [{
    topic: String,         // required
    correct: Number,       // required
    total: Number          // required
  }],
  weakTopics: [String]     // topics where total > 0 && (correct / total) < 0.7
}
```

---

## 3. In-Memory `RoomState` (Live Socket.io Games)

Stored exclusively in server memory (`Map<string, RoomState>`). Never persisted to MongoDB while live.

```ts
export type GameMode = 'cram' | 'party' | 'team_battle';
export type RoomPhase = 'lobby' | 'question' | 'reveal' | 'finished';
export type TeamId = 'red' | 'blue';
export type PowerUpType =
  | 'fifty_fifty'
  | 'double_points'
  | 'scramble_options'
  | 'steal_points';

export interface QuizQuestionSnapshot {
  questionId: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3; // SERVER ONLY — never sent during 'question' phase
  topic: string;
  explanation: string;         // SERVER ONLY — sent on 'question-revealed'
}

export interface RoomSettings {
  mode: GameMode;
  timeLimitSec: number | null; // null in 'cram'; 10..60 (default 20) in 'party' & 'team_battle'
  maxPlayers: number;          // default 12, range 1..20 (min 2 for team_battle)
}

export interface PlayerTopicStat {
  topic: string;
  correct: number;
  total: number;
}

export interface PlayerState {
  playerId: string;            // Client-generated UUID persisted in sessionStorage
  reconnectToken: string;      // Server-generated 32-byte hex secret; never broadcast in room-state
  socketId: string | null;     // Current active Socket.io ID (null while disconnected)
  userId: string | null;       // Registered User._id or null for guests
  displayName: string;
  isHost: boolean;             // Host plays as a participant (enables solo Cram)
  connected: boolean;
  disconnectedAt: number | null; // Epoch ms when disconnected; 60s reconnect grace
  joinedAt: number;            // Epoch ms (used for oldest-connected host transfer)
  teamId: TeamId | null;       // Populated in 'team_battle', null otherwise
  score: number;
  lastRoundPoints: number;     // Points gained in most recent revealed round (used by steal_points)
  streak: number;              // Consecutive correct answers
  correctCount: number;
  totalAnswered: number;
  powerUps: PowerUpType[];     // Party Mode only, max length 2
  topicStats: Record<string, PlayerTopicStat>; // keyed by topic
}

export interface TeamState {
  teamId: TeamId;
  name: string;                // 'Red Team' | 'Blue Team'
  score: number;
  memberOrder: string[];       // Ordered playerIds for round-robin relay
  turnIndex: number;           // Pointer into memberOrder for current/next active runner
}

export interface RoundAnswer {
  playerId: string;
  selectedIndex: 0 | 1 | 2 | 3;
  submittedAt: number;         // Epoch ms
  isCorrect: boolean;
  pointsAwarded: number;
}

export interface ActiveRoundEffects {
  eliminatedByPlayer: Record<string, number[]>;   // fifty_fifty -> 2 wrong option indices
  doublePointsPlayers: string[];                  // playerIds with active 2x this round
  scrambledForPlayers: Record<string, number[]>;  // target playerId -> permutation of [0,1,2,3]
}

export interface RoomState {
  roomCode: string;            // 6-char uppercase alphanumeric (excluding 0, O, 1, I)
  quizId: string;
  quizTitle: string;
  hostPlayerId: string;
  hostUserId: string;
  phase: RoomPhase;
  settings: RoomSettings;
  questions: QuizQuestionSnapshot[];
  currentQuestionIndex: number; // -1 in lobby, 0..questions.length-1 during game
  questionStartedAt: number | null; // Epoch ms
  questionEndsAt: number | null;    // Epoch ms (null in Cram Mode)
  startedAt: number | null;
  players: Record<string, PlayerState>; // keyed by playerId
  teams: Record<TeamId, TeamState> | null; // non-null only in 'team_battle'
  activeTurnPlayerIds: Record<TeamId, string | null> | null; // 'team_battle' active runners
  roundAnswers: Record<string, RoundAnswer>; // cleared on each new question
  roundEffects: ActiveRoundEffects;          // cleared on each new question
  resultId: string | null;     // Set after persisting GameResult on 'finished'
  timers: {
    questionTimer: NodeJS.Timeout | null;
    disconnectTimers: Record<string, NodeJS.Timeout>; // keyed by playerId (60s grace)
  };
}
```

### Sanitized Client View (`ClientRoomSnapshot`)

Whenever the server emits `room-state` (on join, reconnect, settings change, team switch, etc.), it strips `timers`, `players[].reconnectToken`, `questions[].correctIndex`, `questions[].explanation`, and other players' `roundAnswers[].selectedIndex` while `phase === 'question'`.

```ts
export interface ClientRoomSnapshot {
  roomCode: string;
  quizId: string;
  quizTitle: string;
  hostPlayerId: string;
  phase: RoomPhase;
  settings: RoomSettings;
  totalQuestions: number;
  currentQuestionIndex: number;
  questionEndsAt: number | null;
  players: Array<{
    playerId: string;
    userId: string | null;
    displayName: string;
    isHost: boolean;
    connected: boolean;
    teamId: TeamId | null;
    score: number;
    lastRoundPoints: number;
    streak: number;
    powerUps: PowerUpType[];     // Populated for all or self; visible for Party HUD
    hasAnswered: boolean;
  }>;
  teams: Record<TeamId, { teamId: TeamId; name: string; score: number; memberOrder: string[] }> | null;
  activeTurnPlayerIds: Record<TeamId, string | null> | null;
  currentQuestion: {
    questionId: string;
    index: number;
    total: number;
    prompt: string;
    options: [string, string, string, string];
    topic: string;
    endsAt: number | null;
    canAnswer: boolean;          // Personalized per recipient (relay check in team_battle)
    eliminatedIndices: number[]; // Personalized (fifty_fifty)
    optionOrder: number[];       // Personalized ([0,1,2,3] or scrambled permutation)
    doublePointsActive: boolean; // Personalized
  } | null;                      // Non-null in 'question' phase
  lastReveal: QuestionRevealPayload | null; // Non-null in 'reveal' phase (for reconnects)
  resultId: string | null;
}
```

### Disconnect & Host Transfer Lifecycle

1. Client generates a UUID v4 `playerId` once and stores it in `sessionStorage` (`cramrumble_player_id`), and stores the server-issued `reconnectToken` returned by `create-room` or `join-room` in `sessionStorage` for that room.
2. On socket disconnect, server marks `player.connected = false`, `player.socketId = null`, `player.disconnectedAt = Date.now()`, broadcasts `player-left` (`temporary: true`), and starts a **60-second** grace timer.
3. If the player emits `reconnect-room` with `{ roomCode, playerId, reconnectToken }` before 60s elapse, server verifies `reconnectToken` (constant-time) and, for authenticated players (`player.userId != null`), verifies `socket.data.user.id === player.userId` (rejecting mismatches with `UNAUTHORIZED`). On success, server cancels the timer, restores `socketId` & `connected = true`, broadcasts `player-reconnected`, and returns `{ reconnectToken, room: ClientRoomSnapshot }`.
4. If the 60s timer expires:
   - In `lobby`: player is removed from `players` (and `teams[teamId].memberOrder`).
   - In `question` / `reveal`: player stays in `players` with `connected: false` (to preserve scores/history) and is skipped in Cram auto-reveal checks and Team Battle rotations.
   - If the expired player was `hostPlayerId`: host transfers to the oldest (`min joinedAt`) connected player and server emits `host-changed`.
   - If **zero** players remain connected after the grace timer expires, the room is deleted from memory.

---

## 4. REST API Contracts

### 4.1 Health

- **`GET /api/health`** (Public)
  - Response `200`: `{ "status": "ok", "timestamp": "2026-12-06T14:00:00.000Z" }`

### 4.2 Auth

- **`POST /api/auth/register`** (Public)
  - Request JSON: `{ "username": "string", "email": "string", "password": "string (min 8 chars)" }`
  - Response `201`:
    ```json
    {
      "token": "<jwt>",
      "user": { "_id": "string", "username": "string", "email": "string", "createdAt": "ISO" }
    }
    ```
  - Errors: `400 VALIDATION_ERROR`, `409 EMAIL_TAKEN`, `409 USERNAME_TAKEN`, `429 RATE_LIMITED`.

- **`POST /api/auth/login`** (Public)
  - Request JSON: `{ "email": "string", "password": "string" }`
  - Response `200`:
    ```json
    {
      "token": "<jwt>",
      "user": { "_id": "string", "username": "string", "email": "string", "createdAt": "ISO" }
    }
    ```
  - Errors: `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `429 RATE_LIMITED`.

- **`GET /api/auth/me`** (Protected: `Bearer <jwt>`)
  - Response `200`:
    ```json
    { "user": { "_id": "string", "username": "string", "email": "string", "createdAt": "ISO" } }
    ```
  - Errors: `401 UNAUTHORIZED`, `429 RATE_LIMITED`.

### 4.3 Notes Upload & OCR-Ready `extractText` Service

**Service Contract (`/server/services/extractText.js`):**
```ts
// Input: either an uploaded multer file (memoryStorage, max 10 MB) or raw text
extractText(input: {
  file?: { buffer: Buffer; mimetype: string; originalname: string };
  text?: string;
}): Promise<{
  extractedText: string;
  wordCount: number;
  sourceType: 'pdf' | 'docx' | 'txt' | 'text' | 'image';
  originalFileName: string | null;
}>
```
- Supported MIME types:
  - `application/pdf` -> `pdf-parse` (`sourceType: 'pdf'`)
  - `application/vnd.openxmlformats-officedocument.wordprocessingml.document` -> `mammoth.extractRawText` (`sourceType: 'docx'`)
  - `text/plain` -> UTF-8 buffer decode (`sourceType: 'txt'`)
  - `image/png`, `image/jpeg`, `image/webp` -> routed to `extractImageOcr(buffer, mimetype)` stub (throws `501 OCR_NOT_IMPLEMENTED` until OCR provider is enabled; keeps route & service contract OCR-ready).
  - Raw JSON `text` field -> trimmed string (`sourceType: 'text'`).
- Word count calculation: `extractedText.trim().split(/\s+/).filter(Boolean).length`.
- Limits: `wordCount === 0` -> `400 EMPTY_NOTE`; `wordCount > 5000` or `extractedText.length > 60000` -> `400 WORD_LIMIT_EXCEEDED`; PDF max `100` pages; file magic bytes must match declared MIME type.

**Endpoints (All Protected: `Bearer <jwt>`):**

- **`POST /api/notes`**
  - Request (Option A — `multipart/form-data`): `file` (binary, max 10 MB), `title` (optional string; defaults to filename without extension).
  - Request (Option B — `application/json`): `{ "title": "string", "text": "string" }`
  - Response `201`:
    ```json
    {
      "note": {
        "_id": "string",
        "userId": "string",
        "title": "string",
        "sourceType": "pdf | docx | txt | text | image",
        "originalFileName": "string | null",
        "extractedText": "string",
        "wordCount": 1240,
        "createdAt": "ISO",
        "updatedAt": "ISO"
      }
    }
    ```
  - Errors: `400 EMPTY_NOTE`, `400 WORD_LIMIT_EXCEEDED`, `400 UNSUPPORTED_FILE_TYPE`, `413 FILE_TOO_LARGE`, `429 RATE_LIMITED`, `501 OCR_NOT_IMPLEMENTED`.

- **`GET /api/notes`**
  - Response `200`:
    ```json
    {
      "notes": [
        {
          "_id": "string",
          "title": "string",
          "sourceType": "pdf",
          "originalFileName": "lecture1.pdf",
          "wordCount": 1240,
          "createdAt": "ISO",
          "updatedAt": "ISO"
        }
      ]
    }
    ```
    *(List endpoint omits `extractedText` for payload efficiency; sorted `createdAt` desc.)*

- **`GET /api/notes/:id`**
  - Response `200`: `{ "note": { ...full Note including extractedText } }`
  - Errors: `403 FORBIDDEN`, `404 NOT_FOUND`.

- **`DELETE /api/notes/:id`**
  - Response `200`: `{ "deletedId": "string" }`
  - Errors: `403 FORBIDDEN`, `404 NOT_FOUND`.

### 4.4 Quizzes (Gemini Structured Outputs & CRUD)

All endpoints Protected (`Bearer <jwt>`). Users may only read/edit/delete quizzes they own (`quiz.userId === req.user.id`).

- **`POST /api/quizzes/generate`**
  - Request JSON:
    ```json
    {
      "noteId": "string",
      "title": "string (optional; defaults to Gemini-generated title)",
      "questionCount": 10,
      "difficulty": "easy | medium | hard | mixed"
    }
    ```
    Constraints: `questionCount` integer `5..30` (default `10`), `difficulty` default `'mixed'`.
  - **Gemini Structured Output Schema** (`responseMimeType: "application/json"`):
    ```json
    {
      "type": "object",
      "required": ["title", "questions"],
      "properties": {
        "title": { "type": "string" },
        "questions": {
          "type": "array",
          "items": {
            "type": "object",
            "required": ["prompt", "options", "correctIndex", "topic", "explanation"],
            "properties": {
              "prompt": { "type": "string" },
              "options": { "type": "array", "items": { "type": "string" }, "minItems": 4, "maxItems": 4 },
              "correctIndex": { "type": "integer", "minimum": 0, "maximum": 3 },
              "topic": { "type": "string" },
              "explanation": { "type": "string" }
            }
          }
        }
      }
    }
    ```
  - Response `201`: `{ "quiz": { ...full Quiz document } }`
  - Errors: `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `404 NOT_FOUND` (note not found), `429 RATE_LIMITED`, `502 AI_GENERATION_FAILED`.

- **`POST /api/quizzes`** (Manual create)
  - Request JSON:
    ```json
    {
      "title": "string",
      "description": "string (optional)",
      "noteId": "string | null (optional)",
      "difficulty": "easy | medium | hard | mixed (optional)",
      "questions": [
        {
          "prompt": "string",
          "options": ["A", "B", "C", "D"],
          "correctIndex": 0,
          "topic": "string",
          "explanation": "string"
        }
      ]
    }
    ```
  - Response `201`: `{ "quiz": { ...full Quiz document } }`

- **`GET /api/quizzes`**
  - Response `200`:
    ```json
    {
      "quizzes": [
        {
          "_id": "string",
          "noteId": "string | null",
          "title": "string",
          "description": "string",
          "difficulty": "mixed",
          "questionCount": 10,
          "createdAt": "ISO",
          "updatedAt": "ISO"
        }
      ]
    }
    ```
    *(Sorted `createdAt` desc; omits full `questions` array.)*

- **`GET /api/quizzes/:id`**
  - Response `200`: `{ "quiz": { ...full Quiz document with questions } }`
  - Errors: `403 FORBIDDEN`, `404 NOT_FOUND`.

- **`PUT /api/quizzes/:id`**
  - Request JSON: Partial or full `{ title?, description?, difficulty?, questions? }` (if `questions` is provided, replaces the array after full validation).
  - Response `200`: `{ "quiz": { ...updated Quiz document } }`
  - Errors: `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `404 NOT_FOUND`.

- **`DELETE /api/quizzes/:id`**
  - Response `200`: `{ "deletedId": "string" }`
  - Errors: `403 FORBIDDEN`, `404 NOT_FOUND`.

### 4.5 Results & Weak Topics

All endpoints Protected (`Bearer <jwt>`).

- **`GET /api/results`**
  - Query params: `mode` (optional: `cram | party | team_battle`), `page` (default `1`), `limit` (default `20`, max `50`).
  - Returns matches where `players.userId === req.user.id`, sorted `endedAt` desc.
  - Response `200`:
    ```json
    {
      "results": [
        {
          "_id": "string",
          "roomCode": "ABC234",
          "quizId": "string",
          "quizTitle": "string",
          "mode": "party",
          "endedAt": "ISO",
          "playerCount": 4,
          "mySummary": {
            "score": 4200,
            "rank": 1,
            "accuracy": 80.0,
            "weakTopics": ["Cell Mitosis"]
          }
        }
      ],
      "pagination": { "page": 1, "limit": 20, "total": 12 }
    }
    ```

- **`GET /api/results/weak-topics`**
  - Aggregates `players.topicStats` across all `game_results` for `req.user.id`.
  - Weak-topic threshold: `accuracy < 70` (`correct / total < 0.7`).
  - Response `200`:
    ```json
    {
      "threshold": 70,
      "weakTopics": [
        { "topic": "Cell Mitosis", "correct": 2, "total": 5, "accuracy": 40.0 }
      ],
      "allTopics": [
        { "topic": "Cell Mitosis", "correct": 2, "total": 5, "accuracy": 40.0 },
        { "topic": "Photosynthesis", "correct": 9, "total": 10, "accuracy": 90.0 }
      ]
    }
    ```
    *(Sorted by `accuracy` ascending, then `total` descending.)*

- **`GET /api/results/:id`**
  - Accessible if `req.user.id` is `hostUserId` or appears in `players[].userId`.
  - Response `200`: `{ "result": { ...full GameResult document } }`
  - Errors: `403 FORBIDDEN`, `404 NOT_FOUND`.

---

## 5. Socket.io Events & Game Mode Rules

### 5.1 Connection & Auth Handshake

- Client connects with optional JWT:
  ```js
  io(SERVER_URL, { auth: { token: jwtOrUndefined } })
  ```
- If `auth.token` is valid, server attaches `socket.data.user = { id, username }`. If omitted, `socket.data.user = null` (guest). If provided but invalid, server rejects handshake with `UNAUTHORIZED`.

### 5.2 Lobby & Reconnect Events

| Direction | Event | Payload | Ack / Broadcast |
| :--- | :--- | :--- | :--- |
| C -> S | `create-room` | `{ quizId: string, playerId: string, displayName?: string, mode: GameMode, timeLimitSec?: number }` | **Auth required.** Ack: `{ ok: true, data: { roomCode, reconnectToken, room: ClientRoomSnapshot } }` |
| C -> S | `join-room` | `{ roomCode: string, playerId: string, displayName: string, reconnectToken?: string }` | Guest or Auth. Rejoining an existing `playerId` requires matching `reconnectToken` and `userId` binding (`UNAUTHORIZED` otherwise). Ack: `{ ok: true, data: { reconnectToken, room: ClientRoomSnapshot } }`. Broadcasts `player-joined` to others. |
| C -> S | `reconnect-room` | `{ roomCode: string, playerId: string, reconnectToken: string }` | Restores session within 60s grace period after verifying `reconnectToken` and `userId` binding (`UNAUTHORIZED` on mismatch). Ack: `{ ok: true, data: { reconnectToken, room: ClientRoomSnapshot } }`. Broadcasts `player-reconnected`. |
| C -> S | `leave-room` | `{ roomCode: string }` | Immediately removes player in lobby (or marks disconnected in game). Broadcasts `player-left` (`{ playerId, temporary: false }`). |
| C -> S | `update-room-settings` | `{ roomCode: string, mode?: GameMode, timeLimitSec?: number \| null, maxPlayers?: number }` | **Host only, `lobby` phase.** Re-initializes/clears `teams` when switching to/from `team_battle`. Broadcasts `room-state`. |
| C -> S | `switch-team` | `{ roomCode: string, teamId: 'red' \| 'blue' }` | **`lobby` phase, `team_battle` only.** Moves caller to target team. Broadcasts `room-state`. |
| C -> S | `start-game` | `{ roomCode: string }` | **Host only, `lobby` phase.** Validates min players (`1` for `cram`/`party`, `>= 1` connected per team for `team_battle`). Emits `question-started` (personalized per socket). |
| S -> C | `room-state` | `ClientRoomSnapshot` | Sent to affected socket(s) on lobby updates or sync. |
| S -> C | `player-joined` | `{ player: ClientRoomSnapshot['players'][number] }` | Broadcast to room. |
| S -> C | `player-left` | `{ playerId: string, temporary: boolean }` | Broadcast to room. |
| S -> C | `player-reconnected` | `{ playerId: string }` | Broadcast to room. |
| S -> C | `host-changed` | `{ newHostPlayerId: string }` | Broadcast to room when host transfers. |
| S -> C | `room-error` | `{ code: string, message: string }` | Sent to offending socket on async errors. |

### 5.3 Core Gameplay Loop (All Modes)

| Direction | Event | Payload | Behavior |
| :--- | :--- | :--- | :--- |
| S -> C | `question-started` | `{ questionId, index, total, prompt, options, topic, endsAt, canAnswer, activeTurnPlayerIds, optionOrder }` | Personalized per socket (`canAnswer` is `false` for spectating teammates in `team_battle`; `optionOrder` is `[0,1,2,3]`). **Never includes `correctIndex` or `explanation`.** |
| C -> S | `submit-answer` | `{ roomCode: string, questionId: string, selectedIndex: 0 \| 1 \| 2 \| 3 }` | `selectedIndex` is the **canonical** option index (`0..3`), even if UI displayed scrambled order. Ack: `{ ok: true, data: { accepted: true } }`. |
| S -> C | `player-answered` | `{ playerId: string, answeredCount: number, expectedCount: number }` | Broadcast to room without revealing choice or correctness. |
| S -> C | `question-revealed` | `QuestionRevealPayload` (see below) | Broadcast when round ends (timer expires, all expected players answered, or host forces reveal in Cram). |
| C -> S | `next-question` | `{ roomCode: string, action?: 'reveal' \| 'advance' }` | **Host only.** In `cram`: `action: 'reveal'` forces early reveal during `question`; `action: 'advance'` (default) advances from `reveal` to next `question` (or finishes game). In `party` / `team_battle`: advances from `reveal` (or auto-advances after 5s). |
| S -> C | `game-finished` | `{ resultId: string, mode: GameMode, winnerPlayerId: string \| null, winnerTeamId: TeamId \| null, teamScores: { red: number, blue: number } \| null, leaderboard: PlayerFinalSummary[] }` | Emitted after `GameResult` is saved to MongoDB. |

`QuestionRevealPayload`:
```ts
{
  questionId: string;
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  topic: string;
  optionCounts: [number, number, number, number];
  playerResults: Array<{
    playerId: string;
    selectedIndex: number | null;
    isCorrect: boolean;
    pointsAwarded: number;
    totalScore: number;
    streak: number;
  }>;
  teamScores: { red: number; blue: number } | null;
  isLastQuestion: boolean;
}
```

### 5.4 Mode-Specific Rules & Events

#### A. Cram Mode (`mode: 'cram'`)
- **Untimed:** `settings.timeLimitSec = null`, `questionEndsAt = null`.
- **Scoring:** Accuracy-only (`+100` for correct, `0` for wrong). No speed bonus, no power-ups.
- **Pacing:** Auto-reveals when all connected players submit, OR when host sends `next-question` (`action: 'reveal'`). Stays on `reveal` (showing `explanation`) until host sends `next-question` (`action: 'advance'`).
- **Solo Play:** Allowed (`minPlayers = 1`, host plays as a participant).

#### B. Party Mode (`mode: 'party'`)
- **Timed:** `timeLimitSec` defaults to `20` (`10..60`). Auto-reveals when all connected players answer or timer hits `0`; auto-advances after `5s` (or earlier via host `next-question`).
- **Scoring:**
  - Base speed score on correct answer: `Math.round(500 + 500 * Math.max(0, remainingMs / totalMs))` (`500..1000`).
  - Streak bonus: `Math.min(streak - 1, 5) * 100` (where `streak` is incremented before calculation).
  - If `double_points` is active for this player on this round: multiply round total by `2`.
- **Earning Power-Ups:** Every time a player reaches an even streak (`streak > 0 && streak % 2 === 0`) and `powerUps.length < 2`, server grants 1 random `PowerUpType` and emits `powerup-earned` to that player.
- **Power-Up Semantics** (usable only during `question` phase, before the actor has submitted for self-buffs):
  1. `fifty_fifty` (self): Server picks 2 random incorrect option indices and sends `powerup-effect` to caller (`eliminatedIndices`).
  2. `double_points` (self): Marks caller in `roundEffects.doublePointsPlayers` for the current question.
  3. `scramble_options` (requires `targetPlayerId !== caller`): Generates a non-identity permutation of `[0,1,2,3]` and sends `powerup-effect` to target (UI reorders displayed buttons while still submitting the canonical `selectedIndex`).
  4. `steal_points` (requires `targetPlayerId !== caller` and `target.lastRoundPoints > 0`; else `NO_POINTS_TO_STEAL`): Immediately transfers `stolen = Math.min(target.score, Math.round(target.lastRoundPoints * 0.2))` from `target.score` to `actor.score` and broadcasts `powerup-activated` with updated scores.

| Direction | Event | Payload |
| :--- | :--- | :--- |
| C -> S | `use-powerup` | `{ roomCode: string, powerUp: PowerUpType, targetPlayerId?: string }` |
| S -> C | `powerup-earned` | `{ powerUp: PowerUpType, inventory: PowerUpType[] }` (to earning player) |
| S -> C | `powerup-activated` | `{ actorPlayerId: string, powerUp: PowerUpType, targetPlayerId: string \| null, pointsStolen?: number, updatedScores?: Record<string, number> }` (broadcast to room) |
| S -> C | `powerup-effect` | `{ powerUp: 'fifty_fifty', eliminatedIndices: number[] }` OR `{ powerUp: 'scramble_options', optionOrder: [number, number, number, number], fromPlayerId: string }` (to affected player only) |

#### C. Team Battle (`mode: 'team_battle'`)
- **Teams:** 2 teams (`red`, `blue`). Joining players are auto-assigned to the smaller team (tie -> `red`). Players can emit `switch-team` in `lobby`.
- **Start Requirement:** At least 1 connected player on `red` AND 1 connected player on `blue` (else `INSUFFICIENT_PLAYERS`).
- **Timed & Scoring:** Same timer (`default 20s`) and speed + streak scoring as Party Mode (no power-ups). Points awarded to an active runner are added to both `player.score` and `teams[teamId].score`.
- **Relay Turns:**
  - Each question, 1 active runner per team (`activeTurnPlayerIds: { red, blue }`) answers simultaneously while teammates spectate (`canAnswer: false`).
  - Submissions from non-active players are rejected with `NOT_YOUR_TURN`.
  - Round ends as soon as both active runners submit or the timer expires.
  - On each new question, each team's `turnIndex` advances round-robin through `memberOrder`, skipping players where `connected === false`.
  - If an active runner disconnects mid-question before answering, server immediately selects the next connected teammate for that team and emits `relay-turn-updated` (`{ teamId, activePlayerId, activeTurnPlayerIds }`); if none are connected, that team forfeits the round.
