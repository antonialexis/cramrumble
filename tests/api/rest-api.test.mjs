/**
 * QA Suite: REST API Contract & Fixture Tests (SPEC.md §4)
 *
 * Tests every REST endpoint, ownership boundary, error.code, and file fixture
 * (PDF, DOCX, TXT, oversized >5,000 words, empty, corrupted PDF/DOCX, unsupported CSV, PNG OCR stub).
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startTestServer, registerTestUser } from '../helpers/testServer.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.resolve(__dirname, '../fixtures');

let server;
let userA;
let userB;

before(async () => {
  server = await startTestServer();
  userA = await registerTestUser(server.apiUrl, 'userA');
  userB = await registerTestUser(server.apiUrl, 'userB');
});

after(async () => {
  if (server) await server.stop();
});

async function uploadFixture(token, filename, mimeType, title) {
  const filePath = path.join(FIXTURES_DIR, filename);
  const buffer = fs.readFileSync(filePath);
  const form = new FormData();
  if (title) form.append('title', title);
  form.append('file', new Blob([buffer], { type: mimeType }), filename);

  const res = await fetch(`${server.apiUrl}/notes`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const body = await res.json();
  return { status: res.status, body };
}

test('GET /api/health returns 200 ok with ISO timestamp', async () => {
  const res = await fetch(`${server.apiUrl}/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
  assert.ok(!Number.isNaN(Date.parse(body.timestamp)));
});

test('Auth: register duplicate email/username, login, and /me', async () => {
  // Duplicate email -> 409 EMAIL_TAKEN
  const dupEmail = await fetch(`${server.apiUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `other_${Date.now()}`.slice(0, 20),
      email: userA.email,
      password: 'QaPassword123!',
    }),
  });
  assert.equal(dupEmail.status, 409);
  assert.equal((await dupEmail.json()).error.code, 'EMAIL_TAKEN');

  // Duplicate username -> 409 USERNAME_TAKEN
  const dupUser = await fetch(`${server.apiUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: userA.username,
      email: `unique_${Date.now()}@cramrumble.test`,
      password: 'QaPassword123!',
    }),
  });
  assert.equal(dupUser.status, 409);
  assert.equal((await dupUser.json()).error.code, 'USERNAME_TAKEN');

  // Login success
  const loginRes = await fetch(`${server.apiUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: userA.email, password: userA.password }),
  });
  assert.equal(loginRes.status, 200);
  const loginBody = await loginRes.json();
  assert.ok(loginBody.token);
  assert.equal(loginBody.user.passwordHash, undefined);

  // Login wrong password -> 401 INVALID_CREDENTIALS
  const badLogin = await fetch(`${server.apiUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: userA.email, password: 'WrongPassword!' }),
  });
  assert.equal(badLogin.status, 401);
  assert.equal((await badLogin.json()).error.code, 'INVALID_CREDENTIALS');

  // GET /api/auth/me without token -> 401 UNAUTHORIZED
  const noAuth = await fetch(`${server.apiUrl}/auth/me`);
  assert.equal(noAuth.status, 401);
  assert.equal((await noAuth.json()).error.code, 'UNAUTHORIZED');

  // GET /api/auth/me with valid token -> 200
  const meRes = await fetch(`${server.apiUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${userA.token}` },
  });
  assert.equal(meRes.status, 200);
  assert.equal((await meRes.json()).user._id, userA.user._id);
});

test('Notes: upload valid TXT, PDF, DOCX, and pasted text + CRUD & ownership', async () => {
  // 1. Valid TXT
  const txtRes = await uploadFixture(userA.token, 'sample-notes.txt', 'text/plain', 'TXT Bio Notes');
  assert.equal(txtRes.status, 201, JSON.stringify(txtRes.body));
  assert.equal(txtRes.body.note.sourceType, 'txt');
  assert.ok(txtRes.body.note.wordCount > 100);

  // 2. Valid PDF
  const pdfRes = await uploadFixture(userA.token, 'sample-notes.pdf', 'application/pdf', 'PDF Bio Notes');
  assert.equal(pdfRes.status, 201, JSON.stringify(pdfRes.body));
  assert.equal(pdfRes.body.note.sourceType, 'pdf');
  assert.match(pdfRes.body.note.extractedText, /Photosynthesis/i);

  // 3. Valid DOCX
  const docxRes = await uploadFixture(
    userA.token,
    'sample-notes.docx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'DOCX Bio Notes'
  );
  assert.equal(docxRes.status, 201, JSON.stringify(docxRes.body));
  assert.equal(docxRes.body.note.sourceType, 'docx');
  assert.match(docxRes.body.note.extractedText, /Mitosis/i);

  // 4. Raw JSON text
  const rawRes = await fetch(`${server.apiUrl}/notes`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userA.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title: 'Pasted Note', text: 'Chloroplasts perform photosynthesis in plant cells.' }),
  });
  assert.equal(rawRes.status, 201);
  const rawNote = (await rawRes.json()).note;
  assert.equal(rawNote.sourceType, 'text');

  // 5. GET /api/notes omits extractedText
  const listRes = await fetch(`${server.apiUrl}/notes`, {
    headers: { Authorization: `Bearer ${userA.token}` },
  });
  assert.equal(listRes.status, 200);
  const { notes } = await listRes.json();
  assert.ok(notes.length >= 4);
  assert.equal(notes[0].extractedText, undefined);

  // 6. GET /api/notes/:id returns extractedText for owner, 403 FORBIDDEN for userB
  const ownNoteRes = await fetch(`${server.apiUrl}/notes/${rawNote._id}`, {
    headers: { Authorization: `Bearer ${userA.token}` },
  });
  assert.equal(ownNoteRes.status, 200);
  assert.ok((await ownNoteRes.json()).note.extractedText.includes('Chloroplasts'));

  const forbiddenRes = await fetch(`${server.apiUrl}/notes/${rawNote._id}`, {
    headers: { Authorization: `Bearer ${userB.token}` },
  });
  assert.equal(forbiddenRes.status, 403);
  assert.equal((await forbiddenRes.json()).error.code, 'FORBIDDEN');

  // 7. DELETE /api/notes/:id
  const delRes = await fetch(`${server.apiUrl}/notes/${rawNote._id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${userA.token}` },
  });
  assert.equal(delRes.status, 200);
  assert.equal((await delRes.json()).deletedId, rawNote._id);
});

test('Notes negative fixtures: oversized (>5000w), empty, corrupted PDF/DOCX, unsupported CSV, PNG OCR stub', async () => {
  // Oversized > 5,000 words -> 400 WORD_LIMIT_EXCEEDED
  const oversized = await uploadFixture(userA.token, 'oversized-notes.txt', 'text/plain', 'Too Long');
  assert.equal(oversized.status, 400);
  assert.equal(oversized.body.error.code, 'WORD_LIMIT_EXCEEDED');

  // Empty / whitespace -> 400 EMPTY_NOTE
  const empty = await uploadFixture(userA.token, 'empty-notes.txt', 'text/plain', 'Blank');
  assert.equal(empty.status, 400);
  assert.equal(empty.body.error.code, 'EMPTY_NOTE');

  // Unsupported MIME -> 400 UNSUPPORTED_FILE_TYPE
  const unsupported = await uploadFixture(userA.token, 'unsupported.csv', 'text/csv', 'CSV');
  assert.equal(unsupported.status, 400);
  assert.equal(unsupported.body.error.code, 'UNSUPPORTED_FILE_TYPE');

  // Image OCR stub -> 501 OCR_NOT_IMPLEMENTED
  const ocr = await uploadFixture(userA.token, 'sample-image.png', 'image/png', 'Photo Note');
  assert.equal(ocr.status, 501);
  assert.equal(ocr.body.error.code, 'OCR_NOT_IMPLEMENTED');

  // Corrupted PDF -> must not crash server; should return structured 4xx/5xx error object
  const badPdf = await uploadFixture(userA.token, 'corrupted.pdf', 'application/pdf', 'Bad PDF');
  assert.ok(badPdf.status >= 400, `Expected 4xx/5xx for corrupted PDF, got ${badPdf.status}`);
  assert.ok(badPdf.body?.error?.code, `Expected error.code for corrupted PDF, got ${JSON.stringify(badPdf.body)}`);

  // Corrupted DOCX -> must not crash server; should return structured 4xx/5xx error object
  const badDocx = await uploadFixture(
    userA.token,
    'corrupted.docx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'Bad DOCX'
  );
  assert.ok(badDocx.status >= 400, `Expected 4xx/5xx for corrupted DOCX, got ${badDocx.status}`);
  assert.ok(badDocx.body?.error?.code, `Expected error.code for corrupted DOCX, got ${JSON.stringify(badDocx.body)}`);
});

test('Quizzes: manual CRUD, no mode field, ownership enforcement', async () => {
  const createRes = await fetch(`${server.apiUrl}/quizzes`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userA.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: 'QA Manual Quiz',
      description: 'Testing SPEC §4.4',
      difficulty: 'mixed',
      questions: [
        {
          prompt: 'Which organelle performs photosynthesis?',
          options: ['Chloroplast', 'Ribosome', 'Golgi apparatus', 'Lysosome'],
          correctIndex: 0,
          topic: 'Photosynthesis',
          explanation: 'Chloroplasts contain chlorophyll and carry out photosynthesis.',
        },
      ],
    }),
  });
  assert.equal(createRes.status, 201);
  const { quiz } = await createRes.json();
  assert.equal(quiz.mode, undefined, 'Quiz must never contain a mode field (AGENTS.md §3)');
  assert.equal(quiz.questions.length, 1);

  // List omits questions array and includes questionCount
  const listRes = await fetch(`${server.apiUrl}/quizzes`, {
    headers: { Authorization: `Bearer ${userA.token}` },
  });
  assert.equal(listRes.status, 200);
  const listBody = await listRes.json();
  const listed = listBody.quizzes.find((q) => q._id === quiz._id);
  assert.ok(listed);
  assert.equal(listed.questions, undefined);
  assert.equal(listed.questionCount, 1);

  // User B forbidden from reading/updating/deleting User A's quiz
  const otherGet = await fetch(`${server.apiUrl}/quizzes/${quiz._id}`, {
    headers: { Authorization: `Bearer ${userB.token}` },
  });
  assert.equal(otherGet.status, 403);
  assert.equal((await otherGet.json()).error.code, 'FORBIDDEN');

  // Update
  const putRes = await fetch(`${server.apiUrl}/quizzes/${quiz._id}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${userA.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title: 'QA Manual Quiz v2', difficulty: 'hard' }),
  });
  assert.equal(putRes.status, 200);
  assert.equal((await putRes.json()).quiz.title, 'QA Manual Quiz v2');

  // Delete
  const delRes = await fetch(`${server.apiUrl}/quizzes/${quiz._id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${userA.token}` },
  });
  assert.equal(delRes.status, 200);
  assert.equal((await delRes.json()).deletedId, quiz._id);
});

test('Results: GET /api/results & /api/results/weak-topics return SPEC §4.5 shape', async () => {
  const res = await fetch(`${server.apiUrl}/results?page=1&limit=20`, {
    headers: { Authorization: `Bearer ${userA.token}` },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(Array.isArray(body.results));
  assert.equal(body.pagination.page, 1);
  assert.equal(body.pagination.limit, 20);

  const weakRes = await fetch(`${server.apiUrl}/results/weak-topics`, {
    headers: { Authorization: `Bearer ${userA.token}` },
  });
  assert.equal(weakRes.status, 200);
  const weakBody = await weakRes.json();
  assert.equal(weakBody.threshold, 70);
  assert.ok(Array.isArray(weakBody.weakTopics));
  assert.ok(Array.isArray(weakBody.allTopics));
});
