/**
 * QA Test Server Harness.
 *
 * - If process.env.BASE_URL is set (e.g., http://localhost:5000), connects directly to that server.
 * - Otherwise, spins up an ephemeral MongoMemoryServer + spawns /server/server.js on a free port.
 *
 * Never modifies /server or /client files.
 */
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER_DIR = path.resolve(__dirname, '../../server');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForHealth(baseUrl, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // retry until ready
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Server at ${baseUrl} did not become healthy within ${timeoutMs}ms`);
}

export async function startTestServer() {
  if (process.env.BASE_URL) {
    const baseUrl = process.env.BASE_URL.replace(/\/$/, '');
    await waitForHealth(baseUrl, 10000);
    return {
      baseUrl,
      apiUrl: `${baseUrl}/api`,
      stop: async () => {},
    };
  }

  const mongod = await MongoMemoryServer.create();
  const mongoUri = mongod.getUri('cramrumble_qa');
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;

  const child = spawn(process.execPath, ['server.js'], {
    cwd: SERVER_DIR,
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'test',
      CLIENT_URL: 'http://localhost:5173',
      MONGODB_URI: mongoUri,
      JWT_SECRET: 'cramrumble_qa_test_jwt_secret_1234567890',
      JWT_EXPIRES_IN: '7d',
      GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stderrLog = '';
  child.stderr.on('data', (chunk) => {
    stderrLog += chunk.toString();
  });

  try {
    await waitForHealth(baseUrl, 20000);
  } catch (err) {
    child.kill();
    await mongod.stop();
    throw new Error(`${err.message}\nServer stderr:\n${stderrLog}`);
  }

  return {
    baseUrl,
    apiUrl: `${baseUrl}/api`,
    stop: async () => {
      if (!child.killed) {
        child.kill('SIGTERM');
        await new Promise((resolve) => {
          const timer = setTimeout(() => {
            try { child.kill('SIGKILL'); } catch {}
            resolve();
          }, 3000);
          child.once('exit', () => {
            clearTimeout(timer);
            resolve();
          });
        });
      }
      await mongod.stop();
    },
  };
}

/**
 * Helper to register a unique user and return { token, user }.
 */
export async function registerTestUser(apiUrl, prefix = 'qa') {
  const uniq = `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  const username = uniq.slice(0, 22);
  const email = `${uniq}@cramrumble.test`;
  const password = 'QaPassword123!';

  const res = await fetch(`${apiUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, email, password }),
  });
  const body = await res.json();
  if (res.status !== 201) {
    throw new Error(`registerTestUser failed (${res.status}): ${JSON.stringify(body)}`);
  }
  return { token: body.token, user: body.user, email, password, username };
}
