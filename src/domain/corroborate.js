// Corroboration: does a person's report match something a machine logged?
//
// A person usually reports a close call some minutes after it happened, and taps
// its location on the floor plan from memory. A machine event "matches" a report
// when it was logged near that spot shortly before the report (or just after it,
// to allow for clock drift between systems). The closest match in time wins.
//
// Matches link the two records; they do not merge them. Rates keep counting each
// machine event and each person report as a signal, so before/after comparisons
// stay like for like.

const MIN = 60 * 1000;

export const MATCH_RULES = {
  radiusM: 6, // tap-on-a-floor-plan accuracy plus the machine's own position error
  beforeMs: 120 * MIN, // a report filed up to 2 hours after the machine event
  afterMs: 15 * MIN, // clock drift between the machine and Jira
};

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Best machine match for one person report, or null.
 * @param {object} report a human event (ts, x, y)
 * @param {Array} machineEvents machine events sorted by ts ascending
 */
export function matchReport(report, machineEvents, rules = MATCH_RULES) {
  if (!report || report.source !== 'human' || report.x == null || report.y == null) return null;
  const from = report.ts - rules.beforeMs;
  const to = report.ts + rules.afterMs;
  let best = null;
  let count = 0;
  for (const m of machineEvents) {
    if (m.ts < from) continue;
    if (m.ts > to) break;
    if (m.source !== 'machine' || m.x == null || m.y == null) continue;
    const d = distance(report, m);
    if (d > rules.radiusM) continue;
    count++;
    const dt = Math.abs(report.ts - m.ts);
    if (!best || dt < best.dt || (dt === best.dt && d < best.d)) best = { m, dt, d };
  }
  if (!best) return null;
  return {
    eventId: best.m.id,
    deviceId: best.m.deviceId || null,
    type: best.m.type,
    minutesBefore: Math.round((report.ts - best.m.ts) / MIN),
    distanceM: Math.round(best.d * 10) / 10,
    machineEvents: count,
  };
}

/** Map of report id -> match for every person report in `events` that has one. */
export function matchReports(events, rules = MATCH_RULES) {
  const machine = events.filter((e) => e.source === 'machine').sort((a, b) => a.ts - b.ts);
  const out = new Map();
  for (const e of events) {
    if (e.source !== 'human') continue;
    const m = matchReport(e, machine, rules);
    if (m) out.set(e.id, m);
  }
  return out;
}

/** Plain-English line for a match, used in the UI, Jira comments and the Rovo tools. */
export function describeMatch(m) {
  if (!m) return null;
  const what = m.type === 'protective_stop' ? 'protective stop' : m.type === 'proximity_alert' ? 'pedestrian proximity alert' : 'hard brake';
  const when = m.minutesBefore > 0 ? `${m.minutesBefore} min earlier` : m.minutesBefore < 0 ? `${-m.minutesBefore} min later` : 'at the same minute';
  return `Matches ${m.deviceId ? `${m.deviceId} ` : ''}${what}, ${when}, ${m.distanceM} m away`;
}
