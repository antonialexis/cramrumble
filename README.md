# CramRumble

**Upload notes. Generate a quiz with AI. Compete with friends in real time.**

CramRumble is a full-stack MERN + Socket.io web application that turns study notes (PDF, DOCX, TXT, or pasted text) into structured multiple-choice quizzes using the Google Gemini API, then lets students review solo or battle friends in real-time multiplayer rooms.

---

## Core Features

- **Notes-to-Quiz AI Pipeline:** Upload `.pdf`, `.docx`, `.txt`, or raw text (up to 5,000 words) and generate 5–30 customizable multiple-choice questions (`easy`, `medium`, `hard`, or `mixed`) with explanations and topic tags via Gemini Structured Outputs.
- **Question Editor:** Review, edit, or manually create quizzes before launching a session.
- **Three Real-Time Game Modes (One Engine):**
  - **Cram Mode:** Untimed, distraction-free solo or group review with accuracy-only scoring and immediate post-question explanations.
  - **Party Mode:** Fast-paced multiplayer with speed + streak scoring and 4 interactive power-ups (`50/50`, `Double Points`, `Scramble Options`, and `Steal Points`).
  - **Team Battle:** Red vs. Blue round-robin relay mode where one active runner per team answers each question while teammates spectate.
- **Guest Join & Session Reconnect:** Players can join rooms with a 6-digit room code and display name (no account required) and recover disconnected sessions within a 60-second grace window.
- **Results & Weak Topics Report:** Tracks post-game rankings, accuracy, and per-topic performance (`< 70%` accuracy flagged for review).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend (`/client`)** | React, Vite, Tailwind CSS, `socket.io-client` |
| **Backend (`/server`)** | Node.js, Express, Mongoose, Socket.io |
| **Database** | MongoDB (persistent users, notes, quizzes, and game results) + in-memory `Map` for live room state |
| **AI & File Parsing** | Google Gemini API (`@google/genai` with `responseSchema`), `multer` (`memoryStorage`), `pdf-parse`, `mammoth` |
| **Deployment** | Vercel (Frontend), Render / Railway (Backend) |

---

## Monorepo Structure

```text
cramrumble/
├── AGENTS.md                  # Guardrails and folder boundaries for AI coding agents
├── README.md                  # Project overview and setup guide
├── docs/
│   └── SPEC.md                # Single source of truth (DB schemas, REST API, Socket events)
├── client/                    # React + Vite + Tailwind CSS frontend
│   ├── src/
│   └── package.json
├── server/                    # Express + Mongoose + Socket.io backend
│   ├── config/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   └── package.json
└── tests/                     # QA fixtures and integration test scripts
