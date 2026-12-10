# CramRumble

**Upload notes. Generate a quiz with AI. Compete with friends in real time.**

CramRumble is a full-stack MERN and Socket.io web application that turns study notes (PDF, DOCX, TXT, or pasted text) into multiple-choice quizzes using the Google Gemini API. Players can review solo or join real-time multiplayer rooms with a 6-digit room code.

[Technical Specification](docs/SPEC.md) | [Agent & Repo Rules](AGENTS.md)

---

## Demo & Screenshots

- **Live Demo:** `[Add deployed URL here]`

| Landing Page | Quiz Studio | Live Multiplayer Room |
| :--- | :--- | :--- |
| `![Landing Page](docs/screenshots/landing.png)` | `![Quiz Studio](docs/screenshots/studio.png)` | `![Live Room](docs/screenshots/room.png)` |

---

## Core Features

- **Notes-to-quiz AI pipeline.** Upload `.pdf`, `.docx`, `.txt`, or pasted text (up to 5,000 words) to generate 5 to 30 multiple-choice questions (`easy`, `medium`, `hard`, or `mixed`) with explanations and topic tags via Gemini Structured Outputs.
- **Question editor.** Review, edit, or manually create quizzes before launching a session.
- **Three game modes on one engine.**
  - **Cram Mode.** Untimed solo or group review with accuracy-only scoring and immediate explanations after each question.
  - **Party Mode.** Timed multiplayer with speed and streak scoring plus four power-ups (`50/50`, `Double Points`, `Scramble Options`, and `Steal Points`).
  - **Team Battle.** Red vs. Blue round-robin relay where one active runner per team answers each question while teammates spectate.
- **Guest join and reconnect.** Players join rooms with a 6-digit code and display name (no account required) and can reconnect within a 60-second grace window.
- **Results and weak topics report.** Tracks post-game rankings, accuracy, and per-topic performance, flagging topics below 70% accuracy for review.

---

## Architecture

Live room state stays in server memory (`Map<string, RoomState>`) during active matches. Only completed matches are written to MongoDB.

```mermaid
flowchart LR
  Client["Client (React + Vite)"]
  API["Express REST API (/api)"]
  Extract["extractText (PDF, DOCX, TXT)"]
  Gemini["Google Gemini API"]
  Socket["Socket.io Server"]
  Memory["In-Memory RoomState Map"]
  DB[("MongoDB")]

  Client -- "REST (JWT)" --> API
  API --> Extract
  API --> Gemini
  API --> DB
  Client <-- "WebSocket (Auth or Guest)" --> Socket
  Socket <--> Memory
  Socket -- "Persist on finish" --> DB
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend (`/client`)** | React 19, Vite 8, Tailwind CSS 4, React Hook Form, Zod, Motion, Recharts, Three.js, `socket.io-client` (planned) |
| **Backend (`/server`)** | Node.js, Express 5, Mongoose 9, Socket.io 4, JWT (`jsonwebtoken`), `bcryptjs` |
| **Database & Live State** | MongoDB (`users`, `notes`, `quizzes`, `game_results`) and in-memory `Map` for live rooms |
| **AI & File Parsing** | Google Gemini API (`@google/genai` Structured Outputs), `multer` (`memoryStorage`), `pdf-parse`, `mammoth` |
| **Linting** | Oxlint (`/client`) |
| **Deployment** | Vercel (Frontend), Render or Railway (Backend) |

---

## Project Status

CramRumble is under active development against [docs/SPEC.md](docs/SPEC.md).

- [x] Monorepo architecture and full API/Socket specification (`docs/SPEC.md`)
- [x] Backend auth (`/api/auth`), notes extraction (`/api/notes`), and Gemini quiz generation/CRUD (`/api/quizzes`)
- [x] Frontend landing page, authentication pages, and dev mock API fallback
- [ ] Backend Socket.io room engine (`cram`, `party`, `team_battle`) and `/api/results` endpoints
- [ ] Frontend notes upload, quiz studio, live game rooms, and results views
- [ ] Automated API, Socket.io, and E2E test suite in `/tests`

---

## Getting Started

### Prerequisites

- **Node.js** 20.19+ or 22.12+ (required by Vite 8 and `node --watch`) and **npm**
- **MongoDB** running locally (`mongodb://127.0.0.1:27017/cramrumble`) or a MongoDB Atlas connection string
- **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/) (optional if you only test auth and note extraction, required for AI quiz generation)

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

3. Update `server/.env` with your local values. The server requires `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL` on startup, and needs `GEMINI_API_KEY` to generate quizzes (`PORT` defaults to `5000`, `JWT_EXPIRES_IN` to `7d`, and `GEMINI_MODEL` to `gemini-3.1-flash-lite`).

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
   { "status": "ok", "timestamp": "2026-12-11T00:00:00.000Z" }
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

   `VITE_API_URL` defaults to `http://localhost:5000`. In development, leaving `VITE_USE_MOCKS` unset lets the frontend fall back to `src/mocks/mockApi.js` when the API is unreachable. Set `VITE_USE_MOCKS=true` to force mocks or `VITE_USE_MOCKS=false` to disable fallback.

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
| `npm run dev` | Start the Express server with `node --watch server.js` |
| `npm start` | Start the Express server in production mode (`node server.js`) |
| `npm test` | Placeholder test script (exits with an error until tests are configured) |

---

## Monorepo Structure

```text
cramrumble/
├── AGENTS.md                  # Guardrails and directory ownership rules
├── README.md                  # Project overview and setup guide
├── docs/
│   └── SPEC.md                # Single source of truth (schemas, REST API, Socket events)
├── client/                    # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── components/        # Landing, auth, and shared UI components
│   │   ├── mocks/             # Dev mock API fallback
│   │   └── App.jsx
│   ├── .env.example
│   └── package.json
├── server/                    # Express + Mongoose + Socket.io backend
│   ├── config/                # Environment validation and MongoDB connection
│   ├── middleware/            # JWT auth and unified error handling
│   ├── models/                # Mongoose models (User, Note, Quiz)
│   ├── routes/                # REST route handlers (auth, notes, quizzes)
│   ├── services/              # OCR-ready extractText and Gemini quiz generator
│   ├── utils/                 # AppError helper
│   ├── app.js                 # Express app setup
│   ├── server.js              # HTTP server bootstrap and graceful shutdown
│   ├── .env.example
│   └── package.json
└── tests/                     # QA fixtures and integration test scripts (planned)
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
| **Results** *(planned)* | `GET /api/results`, `GET /api/results/weak-topics`, `GET /api/results/:id` | Bearer JWT |

All `4xx` and `5xx` REST responses return `{ "error": { "code": "ERROR_CODE", "message": "..." } }`.

### Socket.io Events *(planned)*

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
   - `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-2.5-flash`

### Frontend (Vercel)

1. Import this repository in Vercel and set the root directory to `client`.
2. Keep the Vite defaults (build command `npm run build`, output directory `dist`).
3. Set `VITE_API_URL` to your deployed backend URL (without a trailing `/api`) and `VITE_USE_MOCKS=false`.
4. Redeploy if you update `CLIENT_URL` on the backend so CORS matches the exact Vercel domain.

---

## Team

| Role | Contributor | Scope |
| :--- | :--- | :--- |
| **Frontend Developer** | `[Name / @handle]` | `/client` |
| **Backend Developer** | `[Name / @handle]` | `/server`, `/docs` |
| **QA Developer** | `[Name / @handle]` | `/tests` |

---

## License

Declared as **ISC** in [server/package.json](server/package.json). Add a root `LICENSE` file if you publish the repository publicly or switch to another license such as MIT.
