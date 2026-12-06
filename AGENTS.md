# AGENTS.md — CramRumble Monorepo Rules

This repository is a 3-developer MERN monorepo for **CramRumble**, a real-time multiplayer AI quiz web app. Every human contributor and AI coding agent MUST follow these rules strictly.

## 1. Single Source of Truth

- `/docs/SPEC.md` is the **single source of truth** for all REST API routes, request/response JSON shapes, error codes, Mongoose schemas, in-memory `RoomState` structures, and Socket.io events/payloads.
- Before implementing or testing any feature, read the relevant section of `/docs/SPEC.md`.
- If a requirement is missing or ambiguous, stop and update `/docs/SPEC.md` (via the Backend developer) rather than inventing undocumented fields or events.

## 2. Directory Ownership Boundaries

Each role owns a strict slice of the repository. **Do not edit files outside your assigned directory:**

| Role | Allowed Paths | Forbidden Paths |
| :--- | :--- | :--- |
| **Frontend Dev** | `/client` | `/server`, `/docs`, `/tests`, root config |
| **Backend Dev** | `/server`, `/docs` | `/client`, `/tests` |
| **QA Dev** | `/tests` | `/client`, `/server`, `/docs` |

- Shared root files (`.gitignore`, `AGENTS.md`) require explicit agreement from all developers before modification.

## 3. Contract & Refactoring Discipline

- **Never rename API fields, query params, Mongoose fields, or Socket.io event names/payload keys.** Field names must match `/docs/SPEC.md` character-for-character.
- **Never refactor unrelated files** or reformat code outside the scope of your current task.
- **Never add a `mode` field to the `quizzes` collection.** Quizzes are mode-agnostic; `mode` (`cram` | `party` | `team_battle`) belongs only on live `RoomState` and persisted `game_results`.
- **Never store live game state in MongoDB.** `RoomState` lives strictly in server memory (`Map<string, RoomState>`). Only completed matches are persisted to `game_results`.
- **Never leak answer keys to clients early.** `correctIndex` and `explanation` MUST NOT be emitted in `question-started` or `room-state` during the `question` phase; only emit them on `question-revealed` (and in authenticated quiz-editing REST endpoints for the quiz owner).
- **Keep `extractText` OCR-ready.** All file/text extraction in `/server` must go through the single `extractText` service so OCR can be plugged into image MIME types without changing route contracts.

## 4. Tech Stack & Local Defaults

- `/client`: React + Vite + Tailwind CSS + `socket.io-client` (dev server: `http://localhost:5173`)
- `/server`: Node.js + Express + Mongoose + Socket.io + Google Gemini API (Structured Outputs) + `multer` (`memoryStorage`) + `pdf-parse` + `mammoth` (API & Socket server: `http://localhost:5000`, REST prefix: `/api`)
- `/tests`: QA scripts (API, Socket.io, E2E) and sample note fixtures (`.pdf`, `.docx`, `.txt`, >5,000-word fixture)
- `/docs`: Project specifications (`/docs/SPEC.md`)

## 5. Change Protocol

1. **Contract changes:** Only the Backend dev edits `/docs/SPEC.md`. Any breaking change must be announced to Frontend and QA before merging.
2. **Error handling:** Backend returns `{ error: { code, message } }` on all `4xx`/`5xx` REST responses and `{ ok: false, error: { code, message } }` (plus `room-error` on async failures) over Socket.io. Frontend and QA must assert on `error.code`, not freeform `error.message` strings.
3. **Secrets:** Never commit `.env` files, MongoDB URIs, JWT secrets, or Gemini API keys.
