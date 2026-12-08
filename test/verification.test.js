import test from 'node:test';
import assert from 'node:assert/strict';
import { assessEffectiveness, alphaFor, DEFAULTS, VERDICT } from '../src/domain/stats.js';
import { effectivenessFor, DAY } from '../src/domain/hotspots.js';
import { runStudy, simulateAction, PREVIOUS_RULE } from '../tools/study/verification-study.mjs';
import { mulberry32 } from '../src/domain/simulate.js';

const ACTION = Date.parse('2026-11-01T00:00:00Z');
const ZONE = { id: 'Z', exposureHoursPerDay: 10 };

// n events spread evenly over [from, from + days)
function spread(n, from, days, prefix) {
  return Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, zoneId: 'Z', ts: from + ((i + 0.5) / n) * days * DAY }));
}

test('alpha is strict on early looks and 3% on the decision days', () => {
  assert.equal(alphaFor(7), DEFAULTS.interimAlpha);
  assert.equal(alphaFor(13), DEFAULTS.interimAlpha);
  assert.equal(alphaFor(14), DEFAULTS.alpha);
  assert.equal(alphaFor(20), DEFAULTS.interimAlpha);
  assert.equal(alphaFor(28), DEFAULTS.alpha);
  assert.equal(alphaFor(40), DEFAULTS.alpha);
});

test('an early look needs strong evidence; the same evidence passes on day 14', () => {
  // 20 before, 4 in 14 days after: p is between 0.005 and 0.03 when judged at day 14 ...
  const day14 = assessEffectiveness({ beforeCount: 20, beforeHours: 140, afterCount: 4, afterHours: 140, afterDays: 14 });
  assert.equal(day14.verdict, VERDICT.EFFECTIVE);
  assert.ok(day14.pValue >= 0.0005);
  // ... while a borderline result on day 9 keeps monitoring instead of closing.
  const early = assessEffectiveness({ beforeCount: 20, beforeHours: 140, afterCount: 4, afterHours: 90, afterDays: 9 });
  assert.ok(early.pValue > DEFAULTS.interimAlpha);
  assert.equal(early.verdict, VERDICT.MONITORING);
});

test('a promising but inconclusive drop on day 14 extends the check instead of reopening', () => {
  const r = assessEffectiveness({ beforeCount: 8, beforeHours: 140, afterCount: 4, afterHours: 140, afterDays: 14 });
  assert.equal(r.verdict, VERDICT.MONITORING);
  assert.equal(r.extend, true);
  assert.match(r.reason, /continues to day 28/);
});

test('a small drop on day 14 is reopened, not extended', () => {
  const r = assessEffectiveness({ beforeCount: 13, beforeHours: 84, afterCount: 10, afterHours: 84, afterDays: 14 });
  assert.equal(r.verdict, VERDICT.NOT_EFFECTIVE);
  assert.match(r.reason, /did not measurably reduce/);
});

test('the extended check decides on day 28', () => {
  const still = assessEffectiveness({ beforeCount: 8, beforeHours: 140, afterCount: 8, afterHours: 200, afterDays: 20, extended: true });
  assert.equal(still.verdict, VERDICT.MONITORING);
  assert.match(still.reason, /extended and ends on day 28/);
  const fail = assessEffectiveness({ beforeCount: 8, beforeHours: 140, afterCount: 12, afterHours: 280, afterDays: 28, extended: true });
  assert.equal(fail.verdict, VERDICT.NOT_EFFECTIVE);
  const pass = assessEffectiveness({ beforeCount: 8, beforeHours: 140, afterCount: 3, afterHours: 280, afterDays: 28, extended: true });
  assert.equal(pass.verdict, VERDICT.EFFECTIVE);
});

test('effectivenessFor decides day 14 on exactly 14 days of data, whenever the scan runs', () => {
  const events = [...spread(20, ACTION - 14 * DAY, 14, 'b'), ...spread(4, ACTION, 14, 'a'), ...spread(30, ACTION + 14 * DAY, 10, 'late')];
  const atDay14 = effectivenessFor(events, ZONE, ACTION, ACTION + 14 * DAY + 3600e3);
  const atDay20 = effectivenessFor(events, ZONE, ACTION, ACTION + 20 * DAY);
  assert.equal(atDay14.verdict, VERDICT.EFFECTIVE);
  assert.deepEqual(
    { v: atDay20.verdict, after: atDay20.afterCount, days: atDay20.afterDays },
    { v: atDay14.verdict, after: atDay14.afterCount, days: 14 },
    'events after day 14 do not change a day-14 decision',
  );
});

test('effectivenessFor carries an extended check to day 28', () => {
  const events = [...spread(10, ACTION - 14 * DAY, 14, 'b'), ...spread(4, ACTION, 14, 'a'), ...spread(1, ACTION + 14 * DAY, 14, 'c')];
  const day14 = effectivenessFor(events, ZONE, ACTION, ACTION + 14 * DAY);
  assert.equal(day14.extend, true);
  const day21 = effectivenessFor(events, ZONE, ACTION, ACTION + 21 * DAY);
  assert.equal(day21.extended, true);
  assert.equal(day21.windowDays, 28);
  const day30 = effectivenessFor(events, ZONE, ACTION, ACTION + 30 * DAY);
  assert.equal(day30.afterDays, 28);
  assert.equal(day30.verdict, VERDICT.EFFECTIVE, '10 before in 14 days vs 5 in 28 days is a clear drop');
});

test('the simulated action stops at the first final verdict', () => {
  const rand = mulberry32(1);
  const r = simulateAction(rand, 3, 0.9);
  assert.equal(r.verdict, VERDICT.EFFECTIVE);
  assert.ok(r.day >= 7 && r.day <= 14);
});

test('study: a fix that changes nothing is rarely closed as fixed (< 5%)', () => {
  const rows = runStudy({ runs: 3000, perDayRates: [0.6, 1.5, 3], reductions: [0] });
  for (const r of rows) assert.ok(r.closed < 0.05, `${r.perDay}/day: ${r.closed}`);
});

test('study: big fixes are confirmed, and the current rule beats the previous one', () => {
  const now = runStudy({ runs: 3000, perDayRates: [1.5], reductions: [0, 0.9] });
  const before = runStudy({ runs: 3000, perDayRates: [1.5], reductions: [0, 0.9], opts: PREVIOUS_RULE });
  assert.ok(now[1].closed > 0.95);
  assert.ok(now[0].closed < before[0].closed, 'fewer false closes than the previous rule');
});
