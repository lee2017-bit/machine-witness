import test from 'node:test';
import assert from 'node:assert/strict';
import { matchReport, matchReports, describeMatch, MATCH_RULES } from '../src/domain/corroborate.js';
import { DEMO_PLANT } from '../src/domain/plant.js';
import { buildHistory, DEMO_ACTIONS } from '../src/domain/simulate.js';
import { zoneStats, effectivenessFor, DAY } from '../src/domain/hotspots.js';
import { buildDashboard, buildZoneHistory, buildSafetyBrief, buildHotspotDetail } from '../src/domain/engine.js';

const NOW = Date.parse('2026-12-01T12:00:00Z');
const MIN = 60 * 1000;

const machine = (id, ts, x, y, extra = {}) => ({ id, ts, x, y, zoneId: 'B7', source: 'machine', type: 'protective_stop', deviceId: 'AMR-01', ...extra });
const report = (id, ts, x, y) => ({ id, ts, x, y, zoneId: 'B7', source: 'human', type: 'human_report', note: 'robot came round the corner' });

test('a report matches a nearby machine event logged shortly before it', () => {
  const m = matchReport(report('r1', NOW, 33, 15), [machine('m1', NOW - 12 * MIN, 34, 15.5)]);
  assert.deepEqual(m, { eventId: 'm1', deviceId: 'AMR-01', type: 'protective_stop', minutesBefore: 12, distanceM: 1.1, machineEvents: 1 });
  assert.equal(describeMatch(m), 'Matches AMR-01 protective stop, 12 min earlier, 1.1 m away');
});

test('no match when the machine event is too far away or outside the time window', () => {
  const r = report('r1', NOW, 33, 15);
  assert.equal(matchReport(r, [machine('far', NOW - 5 * MIN, 33 + MATCH_RULES.radiusM + 0.5, 15)]), null);
  assert.equal(matchReport(r, [machine('old', NOW - MATCH_RULES.beforeMs - MIN, 33, 15)]), null);
  assert.equal(matchReport(r, [machine('late', NOW + MATCH_RULES.afterMs + MIN, 33, 15)]), null);
});

test('window edges are inclusive and clock drift after the report is allowed', () => {
  const r = report('r1', NOW, 33, 15);
  assert.equal(matchReport(r, [machine('edge', NOW - MATCH_RULES.beforeMs, 33, 15)]).eventId, 'edge');
  const after = matchReport(r, [machine('drift', NOW + 3 * MIN, 33, 15)]);
  assert.equal(after.minutesBefore, -3);
  assert.equal(describeMatch(after), 'Matches AMR-01 protective stop, 3 min later, 0 m away');
});

test('the closest match in time wins and all nearby machine events are counted', () => {
  const list = [machine('a', NOW - 50 * MIN, 33, 15), machine('b', NOW - 8 * MIN, 35, 15), machine('c', NOW - 30 * MIN, 33.5, 15)];
  const m = matchReport(report('r1', NOW, 33, 15), list.sort((x, y) => x.ts - y.ts));
  assert.equal(m.eventId, 'b');
  assert.equal(m.machineEvents, 3);
});

test('equal time gaps fall back to the nearer machine event', () => {
  const list = [machine('far', NOW - 10 * MIN, 37, 15), machine('near', NOW - 10 * MIN, 33.5, 15)];
  assert.equal(matchReport(report('r1', NOW, 33, 15), list).eventId, 'near');
});

test('machine events never match other machine events, and reports without a position never match', () => {
  assert.equal(matchReport(machine('m0', NOW, 33, 15), [machine('m1', NOW - MIN, 33, 15)]), null);
  assert.equal(matchReport({ ...report('r1', NOW, 33, 15), x: null }, [machine('m1', NOW - MIN, 33, 15)]), null);
});

test('describeMatch names each machine event type', () => {
  const base = { deviceId: 'FL-12', minutesBefore: 5, distanceM: 2 };
  assert.match(describeMatch({ ...base, type: 'proximity_alert' }), /pedestrian proximity alert/);
  assert.match(describeMatch({ ...base, type: 'hard_brake' }), /hard brake/);
  assert.match(describeMatch({ ...base, minutesBefore: 0, type: 'protective_stop' }), /at the same minute/);
  assert.equal(describeMatch(null), null);
});

test('matchReports maps every matched report id', () => {
  const events = [machine('m1', NOW - 20 * MIN, 33, 15), report('r1', NOW, 33, 15), report('r2', NOW, 50, 30)];
  const map = matchReports(events);
  assert.equal(map.size, 1);
  assert.equal(map.get('r1').eventId, 'm1');
});

test('demo data: about half of person reports match a machine event', () => {
  const history = buildHistory(DEMO_PLANT, NOW);
  const s = zoneStats(history, DEMO_PLANT.zones, NOW);
  assert.ok(s.humanReports > 0);
  assert.ok(s.corroborated >= s.humanReports * 0.3 && s.corroborated <= s.humanReports, `${s.corroborated} of ${s.humanReports}`);
  for (const z of s.zones) assert.ok(z.corroborated <= z.human);
});

test('echoing demo reports leaves every count and verdict unchanged', () => {
  // Counting only depends on zone and day, and echoes never cross a window boundary,
  // so per-zone totals over every window the demo uses must match a recount by day.
  const history = buildHistory(DEMO_PLANT, NOW);
  for (const windowEnd of [NOW, NOW - 22 * DAY, NOW - 20 * DAY]) {
    const s = zoneStats(history, DEMO_PLANT.zones, windowEnd);
    for (const z of s.zones) {
      const inWindow = history.filter((e) => e.zoneId === z.zoneId && e.ts >= windowEnd - 30 * DAY && e.ts <= windowEnd);
      assert.equal(z.total, inWindow.length);
    }
  }
  const verdicts = DEMO_ACTIONS.map((a) => effectivenessFor(history, DEMO_PLANT.zones.find((z) => z.id === a.zoneId), NOW - a.daysAgo * DAY, NOW).verdict);
  assert.deepEqual(verdicts, DEMO_ACTIONS.map((a) => a.expected));
});

test('read models carry matches to the board, the issue panel and the Rovo tools', () => {
  const history = buildHistory(DEMO_PLANT, NOW);
  const d = buildDashboard({ plant: DEMO_PLANT, events: history, hotspots: [], config: {}, now: NOW });
  const linked = d.events.filter((e) => e.matchId);
  assert.ok(linked.length > 0);
  for (const e of linked) assert.ok(d.events.some((m) => m.id === e.matchId && m.source === 'machine'), 'linked machine event is on the board');
  for (const e of d.latest) if (e.matchText) assert.match(e.matchText, /^Matches /);

  const brief = buildSafetyBrief(d);
  assert.match(brief.corroboration, /^\d+ of \d+ person reports match a machine event/);

  const zone = DEMO_PLANT.zones.find((z) => z.id === 'C2');
  const hist = buildZoneHistory({ plant: DEMO_PLANT, zone, events: history, days: 30, now: NOW });
  assert.ok(hist.personReportsMatchingAMachineEvent <= hist.human);

  const detail = buildHotspotDetail({ plant: DEMO_PLANT, hotspot: { zoneId: 'C2', actionTs: null }, events: history, now: NOW });
  assert.ok(detail.reports.every((r) => !r.matchText || r.matchText.startsWith('Matches ')));
});
