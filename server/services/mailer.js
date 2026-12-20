const nodemailer = require('nodemailer');
const env = require('../config/env');

let cachedTransport = null;

function getTransport() {
  if (!env.SMTP_HOST) return null;
  if (!cachedTransport) {
    cachedTransport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth:
        env.SMTP_USER && env.SMTP_PASS
          ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
          : undefined,
    });
  }
  return cachedTransport;
}

async function sendVerificationEmail({ to, username, token }) {
  const verifyUrl = `${env.CLIENT_URL.replace(/\/$/, '')}/verify-email?token=${encodeURIComponent(token)}`;
  const transport = getTransport();

  if (!transport) {
    if (env.NODE_ENV !== 'test') {
      console.info(`[mailer] SMTP not configured. Verification link for ${to}: ${verifyUrl}`);
    }
    return { delivered: false, verifyUrl };
  }

  await transport.sendMail({
    from: env.SMTP_FROM,
    to,
    subject: 'Verify your CramRumble email',
    text: `Hi ${username},\n\nVerify your CramRumble account by opening this link:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
    html: `<p>Hi <strong>${username}</strong>,</p><p>Verify your CramRumble account by clicking below:</p><p><a href="${verifyUrl}">Verify email</a></p><p>This link expires in 24 hours.</p>`,
  });

  return { delivered: true, verifyUrl };
}

module.exports = {
  sendVerificationEmail,
};
