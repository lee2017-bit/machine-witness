// How often does the fix-verification check get it wrong?
//
// Simulates corrective actions whose true effect is known, then runs each one
// through the app's own code (effectivenessFor in src/domain/hotspots.js), looking
// at the evidence once a day from day 7 to day 28 after the action, the way the
// hourly scan does. "Effective" and "not effective" are final, as in the app.
//
//   node tools/study/verification-study.mjs [runs] [--md]
//
// Seeded and deterministic: the same command prints the same numbers.
import { effectivenessFor, DAY } from '../../src/domain/hotspots.js';
import { VERDICT } from '../../src/domain/stats.js';
import { mulberry32 } from '../../src/domain/simulate.js';

const ZONE = { id: 'Z', exposureHoursPerDay: 10 }; // exposure cancels out: same hours per day before and after
const ACTION_TS = Date.parse('2026-01-15T00:00:00Z');

// The rule the app used before this study: 5% at every daily look, decide on day 14.
export const PREVIOUS_RULE = { alpha: 0.05, interimAlpha: 0.05, extendToDays: 14 };

function poissonTimes(rand, perDay, fromTs, days) {
  // Event times of a Poisson process with `perDay` events per day.
  const out = [];
  let t = fromTs;
  const end = fromTs + days * DAY;
  for (;;) {
    t += (-Math.log(1 - rand()) / perDay) * DAY;
    if (t >= end) return out;
    out.push(t);
  }
}

/** One corrective action with a known true effect; returns the verdict the app ends with. */
export function simulateAction(rand, perDay, trueReduction, opts = {}) {
  const events = [
    ...poissonTimes(rand, perDay, ACTION_TS - 14 * DAY, 14),
    ...poissonTimes(rand, perDay * (1 - trueReduction), ACTION_TS, 28),
  ].map((ts, i) => ({ id: String(i), ts, zoneId: 'Z' }));
  let extended = false;
  let last = null;
  for (let day = 7; day <= 28; day++) {
    last = effectivenessFor(events, ZONE, ACTION_TS, ACTION_TS + day * DAY, opts);
    if (last.extend || last.extended) extended = true;
    if (last.verdict === VERDICT.EFFECTIVE || last.verdict === VERDICT.NOT_EFFECTIVE) return { verdict: last.verdict, day, extended };
    if (!extended && day >= 14 && !last.extend) break; // decided "insufficient" or still open at day 14 without an extension
  }
  return { verdict: last.verdict, day: 28, extended };
}

export function runStudy({ runs = 10000, seed = 2026, perDayRates = [0.3, 0.6, 1, 1.5, 3], reductions = [0, 0.15, 0.3, 0.5, 0.7, 0.9], opts = {} } = {}) {
  const rows = [];
  for (const perDay of perDayRates) {
    for (const reduction of reductions) {
      const rand = mulberry32(seed + Math.round(perDay * 1000) * 31 + Math.round(reduction * 100));
      const c = { effective: 0, not_effective: 0, other: 0, extended: 0 };
      for (let i = 0; i < runs; i++) {
        const r = simulateAction(rand, perDay, reduction, opts);
        if (r.verdict === VERDICT.EFFECTIVE) c.effective++;
        else if (r.verdict === VERDICT.NOT_EFFECTIVE) c.not_effective++;
        else c.other++;
        if (r.extended) c.extended++;
      }
      rows.push({ perDay, reduction, runs, closed: c.effective / runs, reopened: c.not_effective / runs, noVerdict: c.other / runs, extended: c.extended / runs });
    }
  }
  return rows;
}

const pct = (v) => `${(v * 100).toFixed(1)}%`;

function table(rows, title) {
  const lines = [`### ${title}`, '', '| Close calls per day | True drop | Closed as fixed | Reopened | No verdict (too little data) | Check extended |', '|---|---|---|---|---|---|'];
  for (const r of rows) lines.push(`| ${r.perDay} | ${pct(r.reduction)} | ${pct(r.closed)} | ${pct(r.reopened)} | ${pct(r.noVerdict)} | ${pct(r.extended)} |`);
  return lines.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const runs = Number(process.argv[2]) || 10000;
  const now = runStudy({ runs });
  const before = runStudy({ runs, opts: PREVIOUS_RULE });
  if (process.argv.includes('--md')) {
    console.log(table(now, `Current rule (${runs.toLocaleString('en-US')} simulated actions per row)`));
    console.log('');
    console.log(table(before, 'Previous rule, for comparison'));
  } else {
    console.log('perDay drop | current: closed reopened none ext | previous: closed reopened none');
    now.forEach((r, i) => {
      const b = before[i];
      console.log(`${r.perDay} ${pct(r.reduction)} | ${pct(r.closed)} ${pct(r.reopened)} ${pct(r.noVerdict)} ${pct(r.extended)} | ${pct(b.closed)} ${pct(b.reopened)} ${pct(b.noVerdict)}`);
    });
  }
}
