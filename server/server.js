const http = require('http');
const env = require('./config/env');
const app = require('./app');
const { connectDB, disconnectDB } = require('./config/db');
const { attachSocketServer } = require('./socket');

async function startServer() {
  await connectDB();

  const server = http.createServer(app);
  const { io, roomManager } = attachSocketServer(server);
  server.io = io;
  server.roomManager = roomManager;

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(env.PORT, () => {
      server.removeListener('error', reject);
      console.log(`[server] CramRumble API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
      resolve();
    });
  });

  const shutdown = async (signal) => {
    console.log(`[server] Received ${signal}, shutting down...`);
    roomManager.clearAll();
    io.close();
    server.close(async () => {
      try {
        await disconnectDB();
        process.exit(0);
      } catch (err) {
        console.error('[server] Error during shutdown:', err);
        process.exit(1);
      }
    });
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('[server] Failed to start:', err.message);
    process.exit(1);
  });
}

module.exports = { startServer };
