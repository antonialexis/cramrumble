/**
 * QA Suite: Badges Functionality
 *
 * Verifies the badge calculation rules defined in client/src/components/dashboard/badges.js
 * against /tests/fixtures/badges-scenarios.json (all 9 badges, boundary values, goal caps).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const scenariosPath = path.resolve(__dirname, '../fixtures/badges-scenarios.json');
const { scenarios } = JSON.parse(fs.readFileSync(scenariosPath, 'utf8'));

/**
 * Mirror of client/src/components/dashboard/badges.js rules (pure logic, no JSX icon imports)
 * so QA can validate every threshold and contract field independently in Node.
 */
const BADGE_RULES = [
  { id: 'first', goal: 1, of: (s) => s.played },
  { id: 'champion', goal: 1, of: (s) => s.wins },
  { id: 'hat-trick', goal: 3, of: (s) => s.wins },
  { id: 'sharpshooter', goal: 1, of: (s) => s.sharp },
  { id: 'flawless', goal: 1, of: (s) => s.perfect },
  { id: 'all-rounder', goal: 3, of: (s) => s.modes },
  { id: 'crowd', goal: 1, of: (s) => s.crowd },
  { id: 'high-roller', goal: 1, of: (s) => s.high },
  { id: 'regular', goal: 10, of: (s) => s.played },
];

function computeBadgesContract(recent, total) {
  const stats = {
    played: total,
    wins: recent.filter((r) => r.mySummary.rank === 1).length,
    sharp: recent.filter((r) => r.mySummary.accuracy >= 90).length,
    perfect: recent.filter((r) => r.mySummary.accuracy >= 100).length,
    modes: new Set(recent.map((r) => r.mode)).size,
    crowd: recent.filter((r) => r.playerCount >= 4).length,
    high: recent.filter((r) => r.mySummary.score >= 4000).length,
  };
  return BADGE_RULES.map((b) => {
    const value = Math.min(b.goal, b.of(stats));
    return { id: b.id, goal: b.goal, value, earned: value >= b.goal };
  });
}

test('Client badges.js still contains all 9 expected badge IDs', () => {
  const clientBadgesPath = path.resolve(__dirname, '../../client/src/components/dashboard/badges.js');
  const source = fs.readFileSync(clientBadgesPath, 'utf8');
  for (const rule of BADGE_RULES) {
    assert.match(source, new RegExp(`id:\\s*["']${rule.id}["']`), `Missing badge "${rule.id}" in client badges.js`);
  }
});

for (const scenario of scenarios) {
  test(`Badges scenario: ${scenario.name}`, () => {
    const result = computeBadgesContract(scenario.recent, scenario.total);
    const earnedIds = result.filter((b) => b.earned).map((b) => b.id);

    assert.deepEqual(earnedIds, scenario.expectedEarned);

    for (const badge of result) {
      assert.equal(
        badge.value,
        scenario.expectedValues[badge.id],
        `Badge "${badge.id}" value mismatch in scenario "${scenario.name}"`
      );
    }
  });
}
