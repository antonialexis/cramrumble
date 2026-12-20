const path = require('path');
const dotenv = require('dotenv');

dotenv.config({
  path: path.resolve(__dirname, '..', '.env'),
  quiet: true,
});

function loadEnv(source = process.env) {
  const nodeEnv = (source.NODE_ENV || 'development').trim() || 'development';

  const rawPort = source.PORT !== undefined && source.PORT !== '' ? source.PORT : '5000';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`[env] Invalid PORT value: "${rawPort}". Expected an integer between 1 and 65535.`);
  }

  const clientUrl = (source.CLIENT_URL || 'http://localhost:5173').trim();
  const jwtExpiresIn = (source.JWT_EXPIRES_IN || '7d').trim() || '7d';
  const mongodbUri = (source.MONGODB_URI || '').trim();
  const jwtSecret = (source.JWT_SECRET || '').trim();
  const geminiApiKey = (source.GEMINI_API_KEY || '').trim();
  const geminiModel = (source.GEMINI_MODEL || 'gemini-2.5-flash').trim() || 'gemini-2.5-flash';

  const smtpHost = (source.SMTP_HOST || '').trim();
  const smtpPort = Number(source.SMTP_PORT || '587') || 587;
  const smtpUser = (source.SMTP_USER || '').trim();
  const smtpPass = (source.SMTP_PASS || '').trim();
  const smtpFrom = (source.SMTP_FROM || 'no-reply@cramrumble.app').trim();
  const requireEmailVerification =
    source.REQUIRE_EMAIL_VERIFICATION !== undefined && source.REQUIRE_EMAIL_VERIFICATION !== ''
      ? String(source.REQUIRE_EMAIL_VERIFICATION).toLowerCase() === 'true'
      : Boolean(smtpHost);

  const missing = [];
  if (!mongodbUri) missing.push('MONGODB_URI');
  if (!jwtSecret) missing.push('JWT_SECRET');
  if (!clientUrl) missing.push('CLIENT_URL');

  if (missing.length > 0) {
    throw new Error(`[env] Missing required environment variable(s): ${missing.join(', ')}`);
  }

  if (!geminiApiKey && nodeEnv !== 'test') {
    console.warn('[env] Warning: GEMINI_API_KEY is not set; AI quiz generation will be unavailable.');
  }

  return Object.freeze({
    PORT: port,
    NODE_ENV: nodeEnv,
    CLIENT_URL: clientUrl,
    MONGODB_URI: mongodbUri,
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN: jwtExpiresIn,
    GEMINI_API_KEY: geminiApiKey,
    GEMINI_MODEL: geminiModel,
    SMTP_HOST: smtpHost,
    SMTP_PORT: smtpPort,
    SMTP_USER: smtpUser,
    SMTP_PASS: smtpPass,
    SMTP_FROM: smtpFrom,
    REQUIRE_EMAIL_VERIFICATION: requireEmailVerification,
  });
}

const env = loadEnv();

module.exports = {
  ...env,
  env,
  loadEnv,
};
