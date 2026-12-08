import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_PLANT, zoneById } from '../src/domain/plant.js';
import { buildHistory, liveEvent, mulberry32 } from '../src/domain/simulate.js';
import { zoneStats, newHotspotCandidates, HOTSPOT_RULES, DAY } from '../src/domain/hotspots.js';
import { planScan, buildDashboard, buildHotspotDetail, buildSafetyBrief, buildZoneHistory, findZone, hotspotSummary, withLiveVerdict, isFinalVerdict } from '../src/domain/engine.js';
import { VERDICT } from '../src/domain/stats.js';
import { hotspotDescription } from '../src/jira.js';

const NOW = Date.parse('2026-12-01T12:00:00Z');
const HISTORY = buildHistory(DEMO_PLANT, NOW);

test('demo history is deterministic for a seed and differs between seeds', () => {
  assert.deepEqual(buildHistory(DEMO_PLANT, NOW).map((e) => e.id), HISTORY.map((e) => e.id));
  assert.notDeepEqual(buildHistory(DEMO_PLANT, NOW, 8).map((e) => e.id), HISTORY.map((e) => e.id));
  assert.ok(HISTORY.every((e, i) => i === 0 || HISTORY[i - 1].ts <= e.ts), 'sorted by time');
  assert.ok(HISTORY.every((e) => e.ts < NOW && e.ts >= NOW - 45 * DAY));
});

test('mulberry32 is uniform enough for demo data', () => {
  const r = mulberry32(42);
  const xs = Array.from({ length: 20000 }, () => r());
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  assert.ok(Math.abs(mean - 0.5) < 0.01);
  assert.ok(xs.every((x) => x >= 0 && x < 1));
});

test('zone stats: rates use exposure hours, median and hotspot rule', () => {
  const s = zoneStats(HISTORY, DEMO_PLANT.zones, NOW);
  assert.equal(s.zones.length, DEMO_PLANT.zones.length);
  for (const z of s.zones) {
    const zone = zoneById(DEMO_PLANT, z.zoneId);
    assert.equal(z.total, z.machine + z.human);
    assert.ok(Math.abs(z.ratePer100h - (z.total / (zone.exposureHoursPerDay * 30)) * 100) < 0.01);
    assert.equal(z.isHotspot, z.total >= HOTSPOT_RULES.minEvents && z.ratePer100h >= 2 * s.siteMedianPer100h);
    assert.equal(z.weekly.reduce((a, b) => a + b, 0) <= z.total, true);
  }
  assert.ok(s.zones.every((z, i) => i === 0 || s.zones[i - 1].ratePer100h >= z.ratePer100h), 'sorted by rate');
});

test('zone stats ignore events outside the window and unknown zones', () => {
  const events = [
    { id: 'a', ts: NOW - 40 * DAY, zoneId: 'B7', source: 'machine', severity: 2 },
    { id: 'b', ts: NOW + DAY, zoneId: 'B7', source: 'machine', severity: 2 },
    { id: 'c', ts: NOW - DAY, zoneId: 'XX', source: 'machine', severity: 2 },
  ];
  const s = zoneStats(events, DEMO_PLANT.zones, NOW);
  assert.equal(s.zones.reduce((n, z) => n + z.total, 0), 0);
  assert.equal(s.siteMedianPer100h, 0);
  assert.ok(s.zones.every((z) => !z.isHotspot && z.vsSite === null));
});

test('a zone with an active hotspot is not raised again', () => {
  const s = zoneStats(HISTORY, DEMO_PLANT.zones, NOW);
  const all = newHotspotCandidates(s, []).map((z) => z.zoneId);
  assert.ok(all.includes('B7'));
  assert.ok(!newHotspotCandidates(s, ['B7']).some((z) => z.zoneId === 'B7'));
});

test('planScan does not re-raise zones with a recent hotspot, even when closed', () => {
  const hotspots = [{ id: 1, zoneId: 'B7', status: 'effective', createdTs: NOW - 5 * DAY }];
  const plan = planScan({ plant: DEMO_PLANT, events: HISTORY, hotspots, now: NOW });
  assert.ok(!plan.raise.some((z) => z.zoneId === 'B7'));
  const old = planScan({ plant: DEMO_PLANT, events: HISTORY, hotspots: [{ ...hotspots[0], createdTs: NOW - 40 * DAY }], now: NOW });
  assert.ok(old.raise.some((z) => z.zoneId === 'B7'), 'a closed hotspot older than the window no longer blocks');
});

test('only effective and not effective verdicts are final', () => {
  assert.equal(isFinalVerdict(VERDICT.EFFECTIVE), true);
  assert.equal(isFinalVerdict(VERDICT.NOT_EFFECTIVE), true);
  assert.equal(isFinalVerdict(VERDICT.MONITORING), false);
  assert.equal(isFinalVerdict(VERDICT.INSUFFICIENT), false);
});

test('withLiveVerdict only touches hotspots being verified', () => {
  const open = { zoneId: 'B7', status: 'open' };
  assert.equal(withLiveVerdict(open, HISTORY, DEMO_PLANT, NOW), open);
  const v = withLiveVerdict({ zoneId: 'A1', status: 'verifying', actionTs: NOW - 20 * DAY }, HISTORY, DEMO_PLANT, NOW);
  assert.equal(v.liveVerdict.verdict, VERDICT.EFFECTIVE);
});

test('dashboard: 30-day events only, newest 12 first, hotspots newest first', () => {
  const hotspots = [
    { id: 1, zoneId: 'A1', status: 'effective', createdTs: NOW - 22 * DAY },
    { id: 2, zoneId: 'B7', status: 'open', createdTs: NOW - DAY },
  ];
  const d = buildDashboard({ plant: DEMO_PLANT, events: HISTORY, hotspots, config: { projectKey: 'SAFE' }, now: NOW });
  assert.ok(d.events.every((e) => e.ts >= NOW - 30 * DAY));
  assert.equal(d.latest.length, 12);
  assert.ok(d.latest.every((e, i) => i === 0 || d.latest[i - 1].ts >= e.ts));
  assert.deepEqual(d.hotspots.map((h) => h.id), [2, 1]);
  assert.ok(d.events.every((e) => !('note' in e) && !('deviceId' in e)), 'board events carry no notes or device ids');
});

test('hotspot detail: 45 daily bars, recent zone events and the live check', () => {
  const d = buildHotspotDetail({ plant: DEMO_PLANT, hotspot: { zoneId: 'A1', status: 'verifying', actionTs: NOW - 20 * DAY }, events: HISTORY, now: NOW });
  assert.equal(d.days.length, 45);
  assert.equal(d.days.at(-1).day, 0);
  assert.ok(d.events.every((e) => e.zoneId === 'A1'));
  assert.equal(d.live.verdict, VERDICT.EFFECTIVE);
  assert.ok(d.reports.length <= 5);
  const total = d.days.reduce((n, x) => n + x.machine + x.human, 0);
  assert.equal(total, HISTORY.filter((e) => e.zoneId === 'A1' && e.ts >= NOW - 45 * DAY).length);
});

test('safety brief: top five zones, under-reported zones and hotspot summaries', () => {
  const d = buildDashboard({ plant: DEMO_PLANT, events: HISTORY, hotspots: [{ id: 1, zoneId: 'C2', status: 'not_effective', issueKey: 'SAFE-2', machineCount: 17, humanCount: 3, actionText: 'Repainted', verdict: 'not_effective', verdictDetail: { reason: 'No drop' } }], config: {}, now: NOW });
  const b = buildSafetyBrief(d);
  assert.equal(b.topZones.length, 5);
  assert.ok(b.underReported.some((s) => s.startsWith('B7 ')));
  assert.deepEqual(b.hotspots[0], { workItem: 'SAFE-2', zone: 'C2', status: 'not_effective', machineLogged: 17, peopleReported: 3, action: 'Repainted', verdict: 'not_effective', reason: 'No drop' });
});

test('hotspotSummary prefers the live verdict', () => {
  const s = hotspotSummary({ issueKey: 'SAFE-9', zoneId: 'A1', status: 'verifying', verdict: 'monitoring', liveVerdict: { verdict: 'effective', reason: 'fell' } });
  assert.deepEqual([s.verdict, s.reason], ['effective', 'fell']);
});

test('findZone accepts ids in any case and parts of names', () => {
  assert.equal(findZone(DEMO_PLANT, 'b7').id, 'B7');
  assert.equal(findZone(DEMO_PLANT, 'canteen').id, 'C2');
  assert.equal(findZone(DEMO_PLANT, ''), null);
  assert.equal(findZone(DEMO_PLANT, 'roof'), null);
});

test('zone history clamps the window to 1-60 days and counts by type', () => {
  const zone = zoneById(DEMO_PLANT, 'B7');
  const h = buildZoneHistory({ plant: DEMO_PLANT, zone, events: HISTORY, days: 999, now: NOW });
  assert.equal(h.days, 60);
  assert.equal(buildZoneHistory({ plant: DEMO_PLANT, zone, events: HISTORY, days: 'x', now: NOW }).days, 30);
  assert.equal(Object.values(h.byType).reduce((a, b) => a + b, 0), h.total);
  assert.equal(h.machine + h.human, h.total);
  assert.ok(h.recentReports.length <= 3);
});

test('live simulation events land mostly on the B7 corner', () => {
  const zones = Array.from({ length: 200 }, (_, i) => liveEvent(DEMO_PLANT, NOW, i).zoneId);
  const b7 = zones.filter((z) => z === 'B7').length / zones.length;
  assert.ok(b7 > 0.55 && b7 < 0.85, String(b7));
});

test('the hotspot work item description states the evidence', () => {
  const s = zoneStats(HISTORY, DEMO_PLANT.zones, NOW).zones.find((z) => z.zoneId === 'B7');
  const doc = hotspotDescription(zoneById(DEMO_PLANT, 'B7'), s, 30);
  const text = JSON.stringify(doc);
  assert.equal(doc.type, 'doc');
  assert.match(text, /Machines logged 15 close calls; people reported 1\./);
  assert.match(text, /Person reports that match a machine event \(same spot, shortly before\): 1 of 1\./);
  assert.match(text, /4\.8x the site median/);
  const quiet = hotspotDescription(zoneById(DEMO_PLANT, 'D1'), { ...s, human: 0 }, 30);
  assert.doesNotMatch(JSON.stringify(quiet), /Person reports that match/);
});
