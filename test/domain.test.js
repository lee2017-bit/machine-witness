import test from 'node:test';
import assert from 'node:assert/strict';
import { binomialCdf, assessEffectiveness, VERDICT } from '../src/domain/stats.js';
import { DEMO_PLANT, zoneAt } from '../src/domain/plant.js';
import { normalizeEvent, EventError, adapt } from '../src/domain/events.js';
import { zoneStats, newHotspotCandidates, effectivenessFor, DAY } from '../src/domain/hotspots.js';
import { buildHistory, DEMO_ACTIONS, liveEvent } from '../src/domain/simulate.js';

const NOW = Date.parse('2026-12-01T12:00:00Z');

test('binomial CDF matches known values', () => {
  assert.ok(Math.abs(binomialCdf(0, 1, 0.5) - 0.5) < 1e-12);
  assert.ok(Math.abs(binomialCdf(2, 10, 0.5) - 56 / 1024) < 1e-9);
  assert.equal(binomialCdf(10, 10, 0.3), 1);
  assert.equal(binomialCdf(-1, 10, 0.3), 0);
});

test('effectiveness verdicts', () => {
  const effective = assessEffectiveness({ beforeCount: 16, beforeHours: 196, afterCount: 2, afterHours: 196, afterDays: 14 });
  assert.equal(effective.verdict, VERDICT.EFFECTIVE);
  const same = assessEffectiveness({ beforeCount: 11, beforeHours: 84, afterCount: 10, afterHours: 84, afterDays: 14 });
  assert.equal(same.verdict, VERDICT.NOT_EFFECTIVE);
  const early = assessEffectiveness({ beforeCount: 11, beforeHours: 84, afterCount: 0, afterHours: 24, afterDays: 4 });
  assert.equal(early.verdict, VERDICT.MONITORING);
  const thin = assessEffectiveness({ beforeCount: 2, beforeHours: 84, afterCount: 1, afterHours: 84, afterDays: 14 });
  assert.equal(thin.verdict, VERDICT.INSUFFICIENT);
  const smallDrop = assessEffectiveness({ beforeCount: 200, beforeHours: 100, afterCount: 170, afterHours: 100, afterDays: 14 });
  assert.notEqual(smallDrop.verdict, VERDICT.EFFECTIVE, 'a 15% drop is not called fixed even if significant');
});

test('zoneAt prefers the smallest containing zone', () => {
  assert.equal(zoneAt(DEMO_PLANT, 33, 15).id, 'B7');
  assert.equal(zoneAt(DEMO_PLANT, 5, 15).id, 'F1');
  assert.equal(zoneAt(DEMO_PLANT, 100, 100), null);
});

test('normalizeEvent validates and maps location to a zone', () => {
  const e = normalizeEvent(
    { schema: 'nmr.event.v1', id: 'AMR-01:42', occurredAt: '2026-12-01T11:59:00Z', source: 'machine', type: 'protective_stop', device: { id: 'AMR-01', kind: 'amr' }, location: { x: 33.2, y: 15.1 }, severity: 3, minDistanceM: 0.42 },
    DEMO_PLANT,
    NOW,
  );
  assert.equal(e.zoneId, 'B7');
  assert.equal(e.source, 'machine');
  assert.equal(e.note, null);
  const h = normalizeEvent({ id: 'web-1', source: 'human', location: { zoneId: 'C2' }, note: 'close call\u0007 at crossing' }, DEMO_PLANT, NOW);
  assert.equal(h.type, 'human_report');
  assert.equal(h.note, 'close call  at crossing');
  assert.throws(() => normalizeEvent({ id: 'x', source: 'machine', type: 'protective_stop', location: { x: 1, y: 1 } }, DEMO_PLANT, NOW), EventError);
  assert.throws(() => normalizeEvent({ id: 'x', source: 'human', location: { x: 999, y: 1 } }, DEMO_PLANT, NOW), EventError);
  assert.throws(() => normalizeEvent({ id: 'x y', source: 'human', location: { zoneId: 'A1' } }, DEMO_PLANT, NOW), EventError);
  assert.throws(() => normalizeEvent({ id: 'x', source: 'human', occurredAt: '2027-01-01T00:00:00Z', location: { zoneId: 'A1' } }, DEMO_PLANT, NOW), EventError);
});

test('adapters map vendor payloads', () => {
  const fleet = normalizeEvent(adapt('fleet-webhook', { robotId: 'AMR-03', sequence: 9, event: 'SAFETY_FIELD_STOP', timestamp: '2026-12-01T11:00:00Z', pose: { x: 34, y: 16 }, fieldLevel: 'protective', minDistanceM: 0.5 }), DEMO_PLANT, NOW);
  assert.equal(fleet.type, 'protective_stop');
  assert.equal(fleet.severity, 3);
  const tag = normalizeEvent(adapt('proximity-tag', { truck: 'FL-12', alert_id: 'a1', alert: 'PEDESTRIAN_PROXIMITY', distance_cm: 120, zone: 'C2', ts: '2026-12-01T10:00:00Z' }), DEMO_PLANT, NOW);
  assert.equal(tag.deviceKind, 'forklift');
  assert.equal(tag.zoneId, 'C2');
  assert.equal(tag.severity, 2);
});

test('demo history produces the three demo stories', () => {
  const events = buildHistory(DEMO_PLANT, NOW);
  assert.ok(events.length > 100);
  const stats = zoneStats(events, DEMO_PLANT.zones, NOW);
  const b7 = stats.zones.find((z) => z.zoneId === 'B7');
  assert.ok(b7.isHotspot, 'B7 should be a hotspot');
  assert.ok(b7.machine >= 10 && b7.human <= 2, `B7 machine ${b7.machine} human ${b7.human}`);
  const candidates = newHotspotCandidates(stats, ['A1', 'C2']);
  assert.deepEqual(candidates.map((c) => c.zoneId), ['B7']);

  for (const a of DEMO_ACTIONS) {
    const zone = DEMO_PLANT.zones.find((z) => z.id === a.zoneId);
    const r = effectivenessFor(events, zone, NOW - a.daysAgo * DAY, NOW);
    assert.equal(r.verdict, a.expected, `${a.zoneId}: ${JSON.stringify(r)}`);
  }
});

test('live events are unique and inside the plant', () => {
  const a = liveEvent(DEMO_PLANT, NOW, 1);
  const b = liveEvent(DEMO_PLANT, NOW, 2);
  assert.notEqual(a.id, b.id);
  assert.ok(zoneAt(DEMO_PLANT, a.x, a.y));
});

test('planScan on demo data raises B7 and gives A1/C2 their verdicts', async () => {
  const { planScan, buildHotspotDetail } = await import('../src/domain/engine.js');
  const events = buildHistory(DEMO_PLANT, NOW);
  const hotspots = DEMO_ACTIONS.map((a, i) => ({ id: i + 1, zoneId: a.zoneId, status: 'verifying', createdTs: NOW - (a.daysAgo + 2) * DAY, actionTs: NOW - a.daysAgo * DAY, issueKey: `SAFE-${i + 1}` }));
  const plan = planScan({ plant: DEMO_PLANT, events, hotspots, now: NOW });
  assert.deepEqual(plan.raise.map((z) => z.zoneId), ['B7']);
  assert.deepEqual(plan.verdicts.map((v) => [v.hotspot.zoneId, v.result.verdict, v.final]), [['A1', 'effective', true], ['C2', 'not_effective', true]]);
  const detail = buildHotspotDetail({ plant: DEMO_PLANT, hotspot: { ...hotspots[0], zoneId: 'B7', actionTs: null }, events, now: NOW });
  assert.ok(detail.stats.vsSite >= 2, `B7 vs site ${detail.stats.vsSite}`);
  assert.equal(detail.days.length, 45);
  assert.ok(detail.events.every((e) => e.zoneId === 'B7'));
});

test('signing verifies, rejects tampering, skew and missing headers', async () => {
  const { sign, verify } = await import('../src/domain/signing.js');
  const body = '{"events":[]}';
  const ts = '1700000000';
  const headers = { 'X-NMR-Timestamp': [ts], 'X-NMR-Signature': [sign('k', ts, body)] };
  assert.equal(verify('k', headers, body, 1700000010), null);
  assert.equal(verify('k', headers, body + ' ', 1700000010), 'signature mismatch');
  assert.equal(verify('other', headers, body, 1700000010), 'signature mismatch');
  assert.equal(verify('k', headers, body, 1700001000), 'timestamp outside allowed window');
  assert.equal(verify('k', {}, body, 1700000010), 'missing signature headers');
  assert.equal(verify(null, headers, body, 1700000010), 'ingest secret not configured');
});

test('verifyAny accepts any configured secret', async () => {
  const { sign, verifyAny } = await import('../src/domain/signing.js');
  const body = '{}';
  const ts = '1700000000';
  const h = { 'x-nmr-timestamp': ts, 'x-nmr-signature': sign('ops', ts, body) };
  assert.equal(verifyAny([null, 'ops'], h, body, 1700000001), null);
  assert.equal(verifyAny(['site', 'ops'], h, body, 1700000001), null);
  assert.equal(verifyAny(['site'], h, body, 1700000001), 'signature mismatch');
  assert.equal(verifyAny([null, undefined], h, body, 1700000001), 'ingest secret not configured');
});

test('portal property becomes a human event in both stored shapes', async () => {
  const { portalPropertyToEvent } = await import('../src/domain/events.js');
  const issue = { id: '10500', key: 'FAC-9', fields: { summary: 'Forklift too fast at the corner' } };
  const a = portalPropertyToEvent(issue, { fields: [{ key: 'x', value: 33.5 }, { key: 'y', value: 15.5 }, { key: 'zoneId', value: 'B7' }, { key: 'severity', value: 3 }] });
  const e = normalizeEvent(a, DEMO_PLANT, NOW);
  assert.equal(e.id, 'jsm-10500');
  assert.equal(e.zoneId, 'B7');
  assert.equal(e.source, 'human');
  assert.equal(e.severity, 3);
  assert.equal(e.note, 'Forklift too fast at the corner');
  const b = portalPropertyToEvent(issue, { zoneId: 'C2', severity: 2 });
  assert.equal(normalizeEvent(b, DEMO_PLANT, NOW).zoneId, 'C2');
  assert.equal(portalPropertyToEvent(issue, null), null);
  assert.equal(portalPropertyToEvent(issue, { fields: [] }), null);
});
