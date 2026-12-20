# CramRumble QA Tests

QA fixtures, Postman collection, automated API/Socket.io tests, and mobile layout checks for CramRumble (based on `/docs/SPEC.md`).

## Folder Overview

- `fixtures/`: sample `.txt`, `.pdf`, `.docx`, oversized note (>5,000 words), empty file, corrupted `.pdf`/`.docx`, unsupported `.csv`, `.png` (for the 501 OCR check), and `badges-scenarios.json`. Run `npm run generate:fixtures` if you need to regenerate the files.
- `postman/`: `CramRumble.postman_collection.json` and `CramRumble.postman_environment.json` for testing all REST routes manually in Postman.
- `api/`: REST API tests (`rest-api.test.mjs`) and badge logic tests (`badges.test.mjs`).
- `socket/`: multiplayer edge-case tests (`multiplayer-edge-cases.test.mjs`) covering 5 players joining together, simultaneous answers, answer-key leak checks, mid-game disconnect/reconnect, host transfer, unbalanced teams in Team Battle, and saving match results.
- `e2e/`: Playwright script (`mobile-responsive.mjs`) that checks mobile layouts on iPhone SE, iPhone 14 Pro, Pixel 7, and iPad Mini sizes and writes results to `reports/mobile-qa-report.md`.

## Setup

```bash
cd tests
npm install
npm run generate:fixtures
```

## Running the Tests

### API, Badges, and Socket.io tests
By default this spins up an in-memory MongoDB and starts `/server` automatically:

```bash
npm test
```

If you already have the backend running locally (or want to test a deployed URL), pass `BASE_URL`:

```bash
BASE_URL=http://localhost:5000 npm test
```

### Mobile layout check
Starts the Vite client in mock mode and checks all main pages across mobile/tablet screen sizes:

```bash
npm run test:mobile
```

Check `tests/reports/mobile-qa-report.md` after it finishes for the summary and any warnings.

### Postman
1. Import `tests/postman/CramRumble.postman_collection.json` and `tests/postman/CramRumble.postman_environment.json` in Postman.
2. Pick the **CramRumble Local** environment and run the requests against `http://localhost:5000/api`.
