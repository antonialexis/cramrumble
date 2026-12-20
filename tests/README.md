# CramRumble QA Suite (`/tests`)

Owned by **QA Developer (Person 3)** per `/AGENTS.md`. All contracts match `/docs/SPEC.md`.

## Contents

- `fixtures/` — Sample `.txt`, `.pdf`, `.docx`, oversized (`>5,000` words), empty, corrupted `.pdf`/`.docx`, unsupported `.csv`, `.png` (OCR stub), and `badges-scenarios.json`. Regenerate via `npm run generate:fixtures`.
- `postman/` — `CramRumble.postman_collection.json` and `CramRumble.postman_environment.json` matching every REST endpoint in `/docs/SPEC.md`.
- `api/` — Automated REST API (`rest-api.test.mjs`) and Badges (`badges.test.mjs`) test suites.
- `socket/` — Automated Socket.io multiplayer edge-case suite (`multiplayer-edge-cases.test.mjs`): 5 simultaneous tabs, simultaneous answer submissions & anti-leak checks, mid-game disconnect/reconnect within 60s grace, host transfer, unbalanced Team Battle relay enforcement, and end-to-end `GameResult` persistence.
- `e2e/` — Playwright mobile responsiveness audit across iOS/Android viewports (`mobile-responsive.mjs`), outputting reproducible bug tickets to `reports/mobile-qa-report.md`.

## Quick Start

```bash
cd tests
npm install
npm run generate:fixtures
```

### Run Automated API, Badges & Socket.io Suites
Runs automatically against an ephemeral in-memory MongoDB + live `/server`:
```bash
npm test
```
Or point at an already-running server:
```bash
BASE_URL=http://localhost:5000 npm test
```

### Run Mobile Responsiveness Audit (iOS/Android Viewports)
```bash
npm run test:mobile
```
Review the generated report in `tests/reports/mobile-qa-report.md`.

### Postman Collection
1. Import `tests/postman/CramRumble.postman_collection.json` and `tests/postman/CramRumble.postman_environment.json` into Postman.
2. Select the **CramRumble Local** environment and run the collection (or individual folders) against `http://localhost:5000/api`.
