import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_PLANT } from '../src/domain/plant.js';
import { buildHistory, DEMO_ACTIONS } from '../src/domain/simulate.js';
import { zoneStats, DAY } from '../src/domain/hotspots.js';
import { planScan, buildDashboard, buildHotspotDetail, buildSafetyBrief, buildFixRecord, fixSummary } from '../src/domain/engine.js';
import { VERDICT } from '../src/domain/stats.js';

const NOW = Date.parse('2026-12-01T12:00:00Z');

// The demo install plus one scan, the way the service does it: outcomes are kept at the final verdict.
function demoAfterScan() {
  const events = buildHistory(DEMO_PLANT, NOW);
  let id = 1;
  const hotspots = DEMO_ACTIONS.map((a) => {
    const raisedTs = NOW - (a.daysAgo + 2) * DAY;
    const s = zoneStats(events, DEMO_PLANT.zones, raisedTs).zones.find((z) => z.zoneId === a.zoneId);
    return { id: id++, zoneId: a.zoneId, status: 'verifying', createdTs: raisedTs, issueKey: `SAFE-${id}`, machineCount: s.machine, humanCount: s.human, ratePer100h: s.ratePer100h, vsSite: s.vsSite, actionText: a.action, actionTs: NOW - a.daysAgo * DAY, verdict: null, verdictDetail: null };
  });
  const plan = planScan({ plant: DEMO_PLANT, events, hotspots, now: NOW });
  const outcomes = [];
  for (const v of plan.verdicts) {
    if (!v.final) continue;
    Object.assign(v.hotspot, { status: v.result.verdict, verdict: v.result.verdict, verdictDetail: v.result, verdictTs: NOW });
    outcomes.push({ hotspotId: v.hotspot.id, issueKey: v.hotspot.issueKey, zoneId: v.hotspot.zoneId, actionText: v.hotspot.actionText, actionTs: v.hotspot.actionTs, verdict: v.result.verdict, verdictDetail: v.result, verdictTs: NOW });
  }
  for (const z of plan.raise) hotspots.push({ id: id++, zoneId: z.zoneId, status: 'open', createdTs: NOW, issueKey: `SAFE-${id}`, machineCount: z.machine, humanCount: z.human, ratePer100h: z.ratePer100h, vsSite: z.vsSite });
  return { events, hotspots, outcomes };
}

test('fix record: the demo scan yields one fix that worked (A1) and one that did not (C2), worked first', () => {
  const { hotspots, outcomes } = demoAfterScan();
  const fixes = buildFixRecord({ plant: DEMO_PLANT, outcomes, hotspots });
  assert.deepEqual(fixes.map((f) => [f.zoneId, f.verdict]), [['A1', VERDICT.EFFECTIVE], ['C2', VERDICT.NOT_EFFECTIVE]]);
  const [a1, c2] = fixes;
  assert.equal(a1.worked, true);
  assert.ok(a1.changePct <= -50, `A1 change ${a1.changePct}`);
  assert.ok(a1.pValue < 0.03);
  assert.equal(c2.worked, false);
  assert.ok(c2.changePct > -50);
  assert.match(a1.action, /traffic lights/i);
});

test('fix record keeps a failed attempt after the hotspot gets a new action', () => {
  const { hotspots, outcomes } = demoAfterScan();
  const c2 = hotspots.find((h) => h.zoneId === 'C2');
  // recordAction overwrites the hotspot row with the next attempt
  Object.assign(c2, { status: 'verifying', actionText: 'Added a pedestrian hold line and a light', actionTs: NOW + DAY, verdict: VERDICT.MONITORING, verdictDetail: null });
  const fixes = buildFixRecord({ plant: DEMO_PLANT, outcomes, hotspots, forZoneId: 'C2' });
  const kept = fixes.find((f) => f.zoneId === 'C2');
  assert.ok(kept, 'the failed C2 attempt is still listed');
  assert.match(kept.action, /repaint/i);
  assert.equal(kept.sameZone, true);
  assert.equal(fixes.some((f) => /hold line and a light/.test(f.action)), false, 'an attempt without a final verdict is not listed');
});

test('fix record: hotspots with a final verdict but no kept row (older data) are included once', () => {
  const { hotspots, outcomes } = demoAfterScan();
  assert.equal(buildFixRecord({ plant: DEMO_PLANT, outcomes: [], hotspots }).length, 2);
  assert.equal(buildFixRecord({ plant: DEMO_PLANT, outcomes, hotspots }).length, 2, 'no duplicates when both exist');
  assert.equal(buildFixRecord({ plant: DEMO_PLANT, outcomes: [], hotspots: [] }).length, 0);
});

test('fix record flags the same kind of zone', () => {
  const plant = { ...DEMO_PLANT, zones: DEMO_PLANT.zones.map((z) => (z.id === 'B7' ? { ...z, kind: 'dock' } : z)) };
  const { hotspots, outcomes } = demoAfterScan();
  const fixes = buildFixRecord({ plant, outcomes, hotspots, forZoneId: 'B7' });
  assert.equal(fixes.find((f) => f.zoneId === 'A1').sameKind, true);
  assert.equal(fixes.find((f) => f.zoneId === 'C2').sameKind, false);
});

test('the B7 panel, the dashboard and the safety brief carry the measured fixes', () => {
  const { events, hotspots, outcomes } = demoAfterScan();
  const b7 = hotspots.find((h) => h.zoneId === 'B7');
  assert.ok(b7, 'the scan raised B7');
  const detail = buildHotspotDetail({ plant: DEMO_PLANT, hotspot: b7, events, now: NOW, outcomes, hotspots });
  assert.equal(detail.fixes.length, 2);
  const d = buildDashboard({ plant: DEMO_PLANT, events, hotspots, config: null, now: NOW, outcomes });
  const brief = buildSafetyBrief(d);
  assert.equal(brief.measuredFixes.length, 2);
  assert.equal(brief.measuredFixes[0].result, 'worked');
  assert.match(brief.measuredFixes[0].change, /^close-call rate down \d+%$/);
  assert.equal(brief.measuredFixes[1].result, 'did not measurably reduce close calls');
  // without kept outcomes or final verdicts, older callers still work
  assert.deepEqual(buildDashboard({ plant: DEMO_PLANT, events, hotspots: [], config: null, now: NOW }).fixes, []);
});

test('fix summary words a rise and a missing change plainly', () => {
  assert.equal(fixSummary({ zone: 'C2 x', workItem: 'S-1', action: 'a', worked: false, changePct: 12, pValue: 0.4 }).change, 'close-call rate up 12%');
  assert.equal(fixSummary({ zone: 'C2 x', workItem: 'S-1', action: 'a', worked: true, changePct: null, pValue: null }).change, 'change unknown');
});
