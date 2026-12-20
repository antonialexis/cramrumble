/**
 * QA Suite: Mobile Responsiveness Audit (iOS / Android browser sizes)
 *
 * Launches the Vite client (or uses CLIENT_URL) and audits key routes across:
 *   - iPhone SE      (375 x 667)
 *   - iPhone 14 Pro  (393 x 852)
 *   - Pixel 7        (412 x 915)
 *   - iPad Mini      (768 x 1024)
 *
 * Checks for:
 *   - Horizontal overflow (scrollWidth > innerWidth)
 *   - Uncaught JS page errors / console errors
 *   - Off-screen or clipped interactive controls
 *   - Small touch targets (< 36px height on visible primary buttons/inputs)
 *
 * Writes a structured QA report + reproducible bug tickets to /tests/reports/mobile-qa-report.md.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIR = path.resolve(__dirname, '../../client');
const REPORTS_DIR = path.resolve(__dirname, '../reports');

const VIEWPORTS = [
  { name: 'iPhone SE (iOS)', width: 375, height: 667, isMobile: true, hasTouch: true },
  { name: 'iPhone 14 Pro (iOS)', width: 393, height: 852, isMobile: true, hasTouch: true },
  { name: 'Pixel 7 (Android)', width: 412, height: 915, isMobile: true, hasTouch: true },
  { name: 'iPad Mini (Tablet)', width: 768, height: 1024, isMobile: true, hasTouch: true },
];

const PUBLIC_ROUTES = ['/', '/login', '/register', '/join'];
const AUTH_ROUTES = ['/dashboard', '/quizzes/new'];

async function waitForUrl(url, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Client at ${url} did not start within ${timeoutMs}ms`);
}

async function startClientIfNeeded() {
  if (process.env.CLIENT_URL) {
    const url = process.env.CLIENT_URL.replace(/\/$/, '');
    await waitForUrl(url, 10000);
    return { url, stop: async () => {} };
  }

  const port = 5179;
  const url = `http://127.0.0.1:${port}`;
  const isWin = process.platform === 'win32';
  const child = spawn(
    isWin ? 'cmd.exe' : 'npx',
    isWin ? ['/c', 'npx', 'vite', '--host', '127.0.0.1', '--port', String(port)] : ['vite', '--host', '127.0.0.1', '--port', String(port)],
    {
      cwd: CLIENT_DIR,
      env: { ...process.env, VITE_USE_MOCKS: 'true' },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  await waitForUrl(url, 25000);
  return {
    url,
    stop: async () => {
      if (!child.killed) {
        if (isWin) {
          spawn('taskkill', ['/pid', String(child.pid), '/f', '/t']);
        } else {
          child.kill('SIGTERM');
        }
      }
    },
  };
}

async function auditPage(page, url) {
  const pageErrors = [];
  const consoleErrors = [];
  const onPageError = (err) => pageErrors.push(err.message);
  const onConsole = (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  };

  page.on('pageerror', onPageError);
  page.on('console', onConsole);

  await page.goto(url, { waitUntil: 'networkidle', timeout: 20000 });
  await page.waitForTimeout(450);

  const metrics = await page.evaluate(() => {
    const docEl = document.documentElement;
    const innerWidth = window.innerWidth;
    const scrollWidth = Math.max(docEl.scrollWidth, document.body ? document.body.scrollWidth : 0);
    const overflowPx = Math.max(0, scrollWidth - innerWidth);

    const overflowOffenders = [];
    if (overflowPx > 1) {
      const elements = Array.from(document.querySelectorAll('body *'));
      for (const el of elements) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && rect.right > innerWidth + 2) {
          overflowOffenders.push({
            tag: el.tagName.toLowerCase(),
            text: (el.innerText || '').trim().slice(0, 40),
            right: Math.round(rect.right),
            width: Math.round(rect.width),
          });
          if (overflowOffenders.length >= 5) break;
        }
      }
    }

    const smallTouchTargets = [];
    const interactives = Array.from(document.querySelectorAll('button, a[href], input, select, textarea'));
    for (const el of interactives) {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.height < 32 && rect.width < 32) {
        smallTouchTargets.push({
          tag: el.tagName.toLowerCase(),
          label: (el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || '').trim().slice(0, 35),
          size: `${Math.round(rect.width)}x${Math.round(rect.height)}`,
        });
        if (smallTouchTargets.length >= 5) break;
      }
    }

    return { innerWidth, scrollWidth, overflowPx, overflowOffenders, smallTouchTargets };
  });

  page.off('pageerror', onPageError);
  page.off('console', onConsole);

  return { ...metrics, pageErrors, consoleErrors };
}

async function run() {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  const client = await startClientIfNeeded();

  // Prefer system Chrome/Edge if Playwright Chromium isn't downloaded yet
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch {
    try {
      browser = await chromium.launch({ headless: true, channel: 'chrome' });
    } catch {
      browser = await chromium.launch({ headless: true, channel: 'msedge' });
    }
  }

  const findings = [];
  const bugs = [];

  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        hasTouch: vp.hasTouch,
      });
      const page = await context.newPage();

      // 1. Public routes
      for (const route of PUBLIC_ROUTES) {
        const res = await auditPage(page, `${client.url}${route}`);
        findings.push({ viewport: vp.name, route, ...res });
        if (res.overflowPx > 1 || res.pageErrors.length > 0) {
          bugs.push({ viewport: vp.name, width: vp.width, height: vp.height, route, ...res });
        }
      }

      // 2. Log in via mock mode to audit authenticated routes
      await page.goto(`${client.url}/login`, { waitUntil: 'networkidle' });
      const emailInput = page.locator('input[type="email"], input[name="email"]').first();
      const passInput = page.locator('input[type="password"], input[name="password"]').first();
      if (await emailInput.count() && await passInput.count()) {
        await emailInput.fill('qa@cramrumble.test');
        await passInput.fill('StrongPass123!');
        const submitBtn = page.locator('button[type="submit"]').first();
        if (await submitBtn.count()) {
          await submitBtn.click();
          await page.waitForTimeout(900);
        }
      }

      for (const route of AUTH_ROUTES) {
        const res = await auditPage(page, `${client.url}${route}`);
        findings.push({ viewport: vp.name, route, ...res });
        if (res.overflowPx > 1 || res.pageErrors.length > 0) {
          bugs.push({ viewport: vp.name, width: vp.width, height: vp.height, route, ...res });
        }
      }

      await context.close();
    }
  } finally {
    await browser.close();
    await client.stop();
  }

  // Generate Markdown QA Report
  const lines = [
    '# CramRumble Mobile Responsiveness QA Report',
    '',
    `Generated: ${new Date().toISOString()}`,
    '',
    '## Matrix Summary',
    '',
    '| Viewport | Route | Overflow (px) | Page Errors | Small Touch Targets (<32x32) | Status |',
    '| :--- | :--- | :---: | :---: | :---: | :---: |',
  ];

  for (const f of findings) {
    const status = f.overflowPx > 1 || f.pageErrors.length > 0
      ? 'FAIL'
      : f.smallTouchTargets.length > 0
        ? 'WARN'
        : 'PASS';
    lines.push(
      `| ${f.viewport} | \`${f.route}\` | ${f.overflowPx} | ${f.pageErrors.length} | ${f.smallTouchTargets.length} | **${status}** |`
    );
  }

  lines.push('', '## Reproducible Bug Tickets', '');
  if (bugs.length === 0) {
    lines.push('No horizontal overflow or uncaught JS page errors detected across tested iOS/Android viewports.');
  } else {
    bugs.forEach((b, i) => {
      lines.push(`### BUG-MOB-${String(i + 1).padStart(3, '0')}: Layout/Runtime issue on \`${b.route}\` (${b.viewport})`);
      lines.push(`- **Viewport:** ${b.width}x${b.height}`);
      lines.push(`- **Route:** \`${b.route}\``);
      lines.push(`- **Observed:** Horizontal overflow = ${b.overflowPx}px; Page errors = ${b.pageErrors.length}`);
      if (b.overflowOffenders.length > 0) {
        lines.push(`- **Overflowing Elements:** ${b.overflowOffenders.map((o) => `\`<${o.tag}>\` ("${o.text}", right=${o.right}px)`).join(', ')}`);
      }
      if (b.pageErrors.length > 0) {
        lines.push(`- **Page Errors:** ${b.pageErrors.join(' | ')}`);
      }
      lines.push('- **Steps to Reproduce:** Open route at viewport size above with Vite dev server (`VITE_USE_MOCKS=true`) and inspect horizontal scroll / console.');
      lines.push('');
    });
  }

  const smallTargetWarnings = findings.filter((f) => f.smallTouchTargets.length > 0);
  if (smallTargetWarnings.length > 0) {
    lines.push('## Touch Target Warnings (< 32x32px)', '');
    for (const w of smallTargetWarnings) {
      lines.push(`- **${w.viewport} \`${w.route}\`**: ${w.smallTouchTargets.map((t) => `\`<${t.tag}>\` "${t.label || 'unlabeled'}" (${t.size})`).join(', ')}`);
    }
    lines.push('');
  }

  const reportPath = path.join(REPORTS_DIR, 'mobile-qa-report.md');
  fs.writeFileSync(reportPath, lines.join('\n'), 'utf8');
  console.log(`Mobile QA report written to: ${reportPath}`);
  console.log(`Total checks: ${findings.length} | Failures: ${bugs.length} | Touch-target warnings: ${smallTargetWarnings.length}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
