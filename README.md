# CramRumble

**Upload study notes, generate multiple-choice quizzes with AI, and run live multiplayer rooms.**

CramRumble turns study notes (PDF, DOCX, TXT, or pasted text) into quizzes using the Google Gemini API. You can edit quizzes in the dashboard, host real-time games over Socket.io in three modes, and review match history and weak topics saved in MongoDB.

[Technical Specification](docs/SPEC.md) | [Agent & Repo Rules](AGENTS.md)

---

## Screenshots

The screenshots below switch between light mode and dark mode to match your viewer theme.

### Landing Page

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screens/dark-mode/landing-page.png">
  <img alt="CramRumble landing page with notes upload CTA, 6-character room code join form, and a Party Mode preview card" src="screens/light-mode/landing-page.png">
</picture>

### Dashboard

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screens/dark-mode/dashboard.png">
  <img alt="CramRumble dashboard overview showing recent matches, upload actions, weakest topic badge, and the quiz library" src="screens/light-mode/dashboard.png">
</picture>

### Live Quiz Screen (Cram Mode)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screens/dark-mode/quiz-screen.png">
  <img alt="CramRumble live quiz screen in Cram Mode showing question 1 of 10, four answer options, a Reveal answer button, and standings" src="screens/light-mode/quiz-screen.png">
</picture>

---

## Core Features

- **Notes-to-quiz AI pipeline.** Upload `.pdf`, `.docx`, `.txt`, or pasted text (up to 5,000 words) to generate 5 to 30 multiple-choice questions (`easy`, `medium`, `hard`, or `mixed`) with explanations and topic tags via Gemini Structured Outputs.
- **Quiz library and question editor.** Browse, create, edit, reorder, preview, and delete quizzes from the dashboard and editor (`/quizzes/new`, `/quizzes/:id/edit`).
- **Live multiplayer on Socket.io.** Host a room with a six-character room code, QR code, and configurable mode, time limit (10 to 60 seconds), and player cap (up to 20 players). Players join as guests at `/join` or `/join/:code` without an account and can reconnect within a 60-second grace window.
  - **Cram Mode.** Untimed solo or group review with accuracy-only scoring (100 points per correct answer), host-controlled reveal and advance, and explanations after each question.
  - **Party Mode.** Timed multiplayer with speed and streak scoring, auto-advance after reveal, and four power-ups (`fifty_fifty`, `double_points`, `scramble_options`, and `steal_points`, up to 2 held per player).
  - **Team Battle.** Red vs. Blue round-robin relay where one active runner per team answers each question while teammates spectate.
- **Match history and weak topics.** Completed matches persist to MongoDB (`game_results`) and power the dashboard history, rankings, accuracy stats, and weak topics (topics below 70% accuracy).

---

## Architecture

The React client calls the Express REST API for authentication, notes, quizzes, and saved results. It also connects to the Socket.io room engine on the same server for live matches. The server keeps active `RoomState` strictly in memory (`Map<string, RoomState>`) and writes only completed match summaries to MongoDB.

```mermaid
flowchart LR
  Client["Client (React + Vite)"]
  API["Express REST API (/api)"]
  Socket["Socket.io Room Engine (in-memory RoomState)"]
  Extract["extractText (PDF, DOCX, TXT, pasted text)"]
  Gemini["Google Gemini API"]
  Persist["persistGameResult"]
  DB[("MongoDB")]

  Client -- "REST (JWT on protected routes)" --> API
  Client <-- "WebSocket / polling (Socket.io)" --> Socket
  API --> Extract
  API --> Gemini
  API --> DB
  Socket --> Persist
  Persist --> DB
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend (`/client`)** | React 19, Vite 8, Tailwind CSS 4, React Hook Form, Zod, Motion, Recharts, Three.js, `socket.io-client` |
| **Backend (`/server`)** | Node.js, Express 5, Mongoose 9, JWT (`jsonwebtoken`), `bcryptjs`, Socket.io 4 |
| **Database** | MongoDB (`users`, `notes`, `quizzes`, `game_results`) |
| **AI & File Parsing** | Google Gemini API (`@google/genai` Structured Outputs), `multer` (`memoryStorage`), `pdf-parse`, `mammoth` |
| **Linting** | Oxlint (`/client`) |
| **Deployment** | Vercel (Frontend), Render or Railway (Backend) |

---

## Project Status

The REST API, Socket.io room engine, dashboard, question editor, and live game screens are implemented against [docs/SPEC.md](docs/SPEC.md). Automated tests in `/tests` remain to be written.

- [x] Monorepo architecture and full API/Socket specification (`docs/SPEC.md`)
- [x] Backend auth (`/api/auth`), notes extraction (`/api/notes`), and Gemini quiz generation and CRUD (`/api/quizzes`)
- [x] Backend Results API (`/api/results`) for match history, match details, and weak topics
- [x] Backend Socket.io room engine (`server/socket/`) and completed match persistence (`server/services/persistGameResult.js`)
- [x] Frontend landing page, authentication pages, and dev mock fallbacks (`src/mocks/mockApi.js`, `src/mocks/mockSocket.js`)
- [x] Frontend dashboard with notes upload, quiz generation, quiz library, match history, and weak topics
- [x] Frontend question editor (`/quizzes/new`, `/quizzes/:id/edit`), live lobby (`/room/:code`), guest join (`/join/:code`), and game screen
- [ ] Automated API, Socket.io, and E2E test suite in `/tests`

---

## Getting Started

### Prerequisites

- **Node.js** 22.12 or later and **npm**
- **MongoDB** running locally (`mongodb://127.0.0.1:27017/cramrumble`) or a MongoDB Atlas connection string
- **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/) (optional if you only test auth, note extraction, or multiplayer on manual quizzes, required for AI quiz generation)

### 1. Clone the repository

```bash
git clone https://github.com/antonialexis/cramrumble.git
cd cramrumble
```

### 2. Set up the backend (`/server`)

1. Install dependencies:

   ```bash
   cd server
   npm install
   ```

2. Create your environment file from [server/.env.example](server/.env.example):

   ```bash
   cp .env.example .env
   ```

3. Update `server/.env` with your local values. Set `MONGODB_URI` and `JWT_SECRET` to start the server. Set `GEMINI_API_KEY` to enable quiz generation. `CLIENT_URL` defaults to `http://localhost:5173`, `PORT` to `5000`, `JWT_EXPIRES_IN` to `7d`, and `GEMINI_MODEL` to `gemini-2.5-flash`.

4. Start the backend in watch mode:

   ```bash
   npm run dev
   ```

5. Verify the server is running:

   ```bash
   curl http://localhost:5000/api/health
   ```

   Expected response:

   ```json
   { "status": "ok", "timestamp": "2026-12-20T00:00:00.000Z" }
   ```

### 3. Set up the frontend (`/client`)

Open a second terminal from the repository root:

1. Install dependencies:

   ```bash
   cd client
   npm install
   ```

2. Optional: create `client/.env.local` from [client/.env.example](client/.env.example) if you need to override the backend URL or mock mode:

   ```bash
   cp .env.example .env.local
   ```

   `VITE_API_URL` defaults to `http://localhost:5000` for both REST and Socket.io requests. In development, leaving `VITE_USE_MOCKS` unset lets the frontend fall back to `src/mocks/mockApi.js` and `src/mocks/mockSocket.js` (including the practice room `CRAM42`) when the server cannot be reached. Set `VITE_USE_MOCKS=true` to force mocks or `VITE_USE_MOCKS=false` to disable fallback.

3. Start the Vite dev server:

   ```bash
   npm run dev
   ```

4. Open `http://localhost:5173` in your browser.

---

## Available Scripts

Run each command from its workspace folder (`/client` or `/server`).

### Frontend (`/client`)

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Vite development server on `http://localhost:5173` |
| `npm run build` | Build the production bundle into `client/dist` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run Oxlint across the frontend codebase |

### Backend (`/server`)

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Express and Socket.io server with `node --watch server.js` |
| `npm start` | Start the Express and Socket.io server with `node server.js`. `NODE_ENV` defaults to `development`. |
| `npm test` | Placeholder test script (exits with an error until tests are configured) |

---

## Monorepo Structure

```text
cramrumble/
├── AGENTS.md                  # Guardrails and directory ownership rules
├── README.md                  # Project overview and setup guide
├── docs/
│   └── SPEC.md                # Single source of truth (schemas, REST API, Socket events)
├── screens/                   # Light-mode and dark-mode app screenshots
│   ├── dark-mode/
│   └── light-mode/
├── client/                    # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── components/        # account, auth, dashboard, editor, game, icons, landing, room, transitions, ui, vfx
│   │   ├── lib/               # REST client, Socket.io client, auth, room state, preferences, router
│   │   ├── mocks/             # Dev mock API and Socket.io fallback (mockApi.js, mockSeed.js, mockSocket.js)
│   │   ├── pages/             # LandingPage, DashboardPage, QuizEditorPage, JoinPage, RoomPage
│   │   └── App.jsx
│   ├── .env.example
│   └── package.json
├── server/                    # Express + Mongoose + Socket.io backend
│   ├── config/                # Environment validation and MongoDB connection
│   ├── middleware/            # JWT auth and unified error handling
│   ├── models/                # Mongoose models (User, Note, Quiz, GameResult)
│   ├── routes/                # REST route handlers (auth, notes, quizzes, results)
│   ├── services/              # extractText, geminiQuiz, and persistGameResult
│   ├── socket/                # Socket.io auth, event handlers, and in-memory RoomManager
│   ├── utils/                 # AppError helper
│   ├── app.js                 # Express app setup
│   ├── server.js              # HTTP and Socket.io server bootstrap with graceful shutdown
│   ├── .env.example
│   └── package.json
└── tests/                     # Reserved for API, Socket.io, and E2E tests (empty)
```

---

## API & Socket.io Overview

See [docs/SPEC.md](docs/SPEC.md) for complete request bodies, response shapes, error codes, and payload types.

### REST API (`/api`)

| Group | Endpoints | Auth |
| :--- | :--- | :--- |
| **Health** | `GET /api/health` | Public |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | Public / Bearer JWT (`me`) |
| **Notes** | `POST /api/notes`, `GET /api/notes`, `GET /api/notes/:id`, `DELETE /api/notes/:id` | Bearer JWT |
| **Quizzes** | `POST /api/quizzes/generate`, `POST /api/quizzes`, `GET /api/quizzes`, `GET /api/quizzes/:id`, `PUT /api/quizzes/:id`, `DELETE /api/quizzes/:id` | Bearer JWT |
| **Results** | `GET /api/results`, `GET /api/results/weak-topics`, `GET /api/results/:id` | Bearer JWT |

All `4xx` and `5xx` REST responses return `{ "error": { "code": "ERROR_CODE", "message": "..." } }`.

### Socket.io Events

| Group | Client -> Server | Server -> Client |
| :--- | :--- | :--- |
| **Lobby & Reconnect** | `create-room`, `join-room`, `reconnect-room`, `leave-room`, `update-room-settings`, `switch-team`, `start-game` | `room-state`, `player-joined`, `player-left`, `player-reconnected`, `host-changed`, `room-error` |
| **Gameplay Loop** | `submit-answer`, `next-question` | `question-started`, `player-answered`, `question-revealed`, `game-finished` |
| **Party & Team Extras** | `use-powerup` | `powerup-earned`, `powerup-activated`, `powerup-effect`, `relay-turn-updated` |

---

## Contributing & Workflow

This monorepo follows strict directory boundaries defined in [AGENTS.md](AGENTS.md). Check [docs/SPEC.md](docs/SPEC.md) before changing any route, model, or event payload.

| Role | Allowed Paths | Forbidden Paths |
| :--- | :--- | :--- |
| **Frontend Dev** | `/client` | `/server`, `/docs`, `/tests`, root config |
| **Backend Dev** | `/server`, `/docs` | `/client`, `/tests` |
| **QA Dev** | `/tests` | `/client`, `/server`, `/docs` |

Key project rules:

- Never rename API fields, query params, Mongoose fields, or Socket.io event keys without updating `docs/SPEC.md` first.
- Never add a `mode` field to the `quizzes` collection or store live `RoomState` in MongoDB.
- Never leak `correctIndex` or `explanation` before `question-revealed`.
- Never commit `.env` files, database URIs, JWT secrets, or Gemini API keys.

---

## Deployment

### Backend (Render or Railway)

1. Create a new Web Service pointing to this repository with the root directory set to `server`.
2. Set the build command to `npm install` and the start command to `npm start`.
3. Add the environment variables from `server/.env.example`:
   - `NODE_ENV=production`
   - `PORT` (usually injected by the host)
   - `CLIENT_URL` set to your deployed frontend origin (for example `https://cramrumble.vercel.app`)
   - `MONGODB_URI` pointing to your MongoDB Atlas cluster
   - `JWT_SECRET` set to a strong random string
   - `JWT_EXPIRES_IN=7d`
   - `GEMINI_API_KEY` for quiz generation. `GEMINI_MODEL` defaults to `gemini-2.5-flash`.

### Frontend (Vercel)

1. Import this repository in Vercel and set the root directory to `client`.
2. Keep the Vite defaults (build command `npm run build`, output directory `dist`).
3. Set `VITE_API_URL` to your deployed backend URL (without a trailing `/api`) and `VITE_USE_MOCKS=false`. That origin handles both REST and Socket.io connections.
4. Set the backend's `CLIENT_URL` to the exact frontend origin and redeploy the backend to apply the CORS setting.

---

## Team

| Role | Contributor | Scope |
| :--- | :--- | :--- |
| **Frontend Developer** | `[Rozencrantz Oñada / @Rzenz]` | `/client` |
| **Backend Developer** | `[Antoni Alexis Descartin / @antonialexis]` | `/server`, `/docs` |
| **QA Developer** | `[Arlindo Mayor / @cindigo9]` | `/tests` |

---
