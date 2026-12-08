import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_PLANT, zoneAt, zoneById, zoneCenter } from '../src/domain/plant.js';
import { normalizeEvent, EventError, adapt, fromFleetWebhook, fromProximityTag, portalPropertyToEvent, SCHEMA } from '../src/domain/events.js';
import { sign, verify, verifyAny, header, newSecret, MAX_SKEW_SECONDS } from '../src/domain/signing.js';

const NOW = Date.parse('2026-12-01T12:00:00Z');
const base = { id: 'AMR-01:1', source: 'machine', type: 'protective_stop', device: { id: 'AMR-01', kind: 'amr' }, location: { x: 33, y: 15 } };
const bad = (patch, re) => assert.throws(() => normalizeEvent({ ...base, ...patch }, DEMO_PLANT, NOW), (e) => e instanceof EventError && re.test(e.message));

// ---- plant ----

test('every demo zone lies inside the plant and has positive exposure', () => {
  for (const z of DEMO_PLANT.zones) {
    assert.ok(z.x >= 0 && z.y >= 0 && z.x + z.w <= DEMO_PLANT.width && z.y + z.h <= DEMO_PLANT.height, z.id);
    assert.ok(z.exposureHoursPerDay > 0, z.id);
  }
  assert.equal(new Set(DEMO_PLANT.zones.map((z) => z.id)).size, DEMO_PLANT.zones.length, 'zone ids are unique');
});

test('every point of the floor is in a zone, except the high racking and the canteen', () => {
  // Neither block has shared people-and-vehicle traffic, so events there are rejected.
  const racking = (x, y) => x > 32 && x < 40 && y < 14;
  const canteen = (x, y) => x > 26 && x < 40 && y > 28;
  for (let x = 0.5; x < DEMO_PLANT.width; x += 1) {
    for (let y = 0.5; y < DEMO_PLANT.height; y += 1) {
      assert.equal(Boolean(zoneAt(DEMO_PLANT, x, y)), !racking(x, y) && !canteen(x, y), `${x},${y}`);
    }
  }
});

test('zone lookups', () => {
  assert.equal(zoneById(DEMO_PLANT, 'C2').name, 'Canteen walkway crossing');
  assert.equal(zoneById(DEMO_PLANT, 'ZZ'), null);
  assert.deepEqual(zoneCenter(zoneById(DEMO_PLANT, 'B7')), { x: 36, y: 18 });
});

// ---- event validation ----

test('missing or wrong source, type and schema are rejected', () => {
  bad({ source: 'robot' }, /source must be/);
  bad({ type: 'collision' }, /type must be one of/);
  bad({ schema: 'other.v2' }, /unsupported schema/);
  assert.throws(() => normalizeEvent(null, DEMO_PLANT, NOW), EventError);
});

test('ids must be present and safe', () => {
  bad({ id: '' }, /id is required/);
  bad({ id: 'a b' }, /id is required/);
  bad({ id: '<script>' }, /id is required/);
  assert.equal(normalizeEvent({ ...base, id: 'x'.repeat(200) }, DEMO_PLANT, NOW).id.length, 64);
});

test('timestamps: ISO only, a little clock skew allowed, no future events', () => {
  bad({ occurredAt: 'yesterday' }, /ISO 8601/);
  bad({ occurredAt: new Date(NOW + 10 * 60e3).toISOString() }, /in the future/);
  assert.equal(normalizeEvent({ ...base, occurredAt: new Date(NOW + 2 * 60e3).toISOString() }, DEMO_PLANT, NOW).ts, NOW + 2 * 60e3);
  assert.equal(normalizeEvent(base, DEMO_PLANT, NOW).ts, NOW, 'no timestamp means now');
});

test('location must resolve to a zone; a zone id alone uses the zone centre', () => {
  bad({ location: { x: 500, y: 500 } }, /inside a known zone/);
  bad({ location: { zoneId: 'NOPE' } }, /inside a known zone/);
  bad({ location: { x: 'left', y: 3 } }, /location.x must be a number/);
  const e = normalizeEvent({ ...base, location: { zoneId: 'A2' } }, DEMO_PLANT, NOW);
  assert.deepEqual([e.zoneId, e.x, e.y], ['A2', 20, 5]);
});

test('machine events need a device; device kinds are checked', () => {
  bad({ device: {} }, /device.id is required/);
  bad({ device: { id: 'X', kind: 'drone' } }, /device.kind must be/);
  assert.equal(normalizeEvent({ ...base, device: { id: 'X' } }, DEMO_PLANT, NOW).deviceKind, 'other');
});

test('severity defaults to 2 and must be 1 to 3', () => {
  assert.equal(normalizeEvent(base, DEMO_PLANT, NOW).severity, 2);
  bad({ severity: 0 }, /severity must be/);
  bad({ severity: 4 }, /severity must be/);
  assert.equal(normalizeEvent({ ...base, severity: 2.6 }, DEMO_PLANT, NOW).severity, 3);
});

test('person reports keep a cleaned, capped note; machine events never keep one', () => {
  const h = normalizeEvent({ id: 'r1', source: 'human', location: { x: 5, y: 15 }, note: ' Forklift\u0007 too fast\n' + 'x'.repeat(600) }, DEMO_PLANT, NOW);
  assert.equal(h.type, 'human_report');
  assert.ok(!/[\u0000-\u001f]/.test(h.note));
  assert.equal(h.note.length, 500);
  assert.equal(h.deviceId, null);
  assert.equal(normalizeEvent({ ...base, note: 'secret' }, DEMO_PLANT, NOW).note, null);
});

test('person reports cannot claim a machine event type', () => {
  assert.throws(() => normalizeEvent({ id: 'r2', source: 'human', type: 'protective_stop', location: { x: 5, y: 15 } }, DEMO_PLANT, NOW), /type must be one of human_report/);
});

// ---- adapters ----

test('fleet webhook adapter maps events, kinds and severity', () => {
  const p = { event: 'EMERGENCY_BRAKE', robotId: 'AGV-7', robotKind: 'agv', sequence: 9, timestamp: '2026-12-01T11:00:00Z', pose: { x: 33, y: 15 }, fieldLevel: 'warning', minDistanceM: 1.2 };
  const raw = fromFleetWebhook(p);
  assert.deepEqual([raw.type, raw.device.kind, raw.severity, raw.id], ['hard_brake', 'agv', 2, 'AGV-7:9']);
  assert.equal(normalizeEvent(raw, DEMO_PLANT, NOW).zoneId, 'B7');
  assert.equal(fromFleetWebhook({ ...p, event: 'SAFETY_FIELD_STOP', fieldLevel: 'protective' }).severity, 3);
  assert.throws(() => fromFleetWebhook({ ...p, event: 'BATTERY_LOW' }), /unsupported fleet event/);
});

test('proximity tag adapter converts centimetres and falls back to the zone', () => {
  const raw = fromProximityTag({ alert: 'PEDESTRIAN_PROXIMITY', truck: 'FL-12', alert_id: 'a1', ts: '2026-12-01T11:30:00Z', distance_cm: 64, zone: 'C2' });
  assert.deepEqual([raw.minDistanceM, raw.severity, raw.location.zoneId], [0.64, 3, 'C2']);
  assert.equal(fromProximityTag({ alert: 'PEDESTRIAN_PROXIMITY', truck: 'FL-1', alert_id: 'b', distance_cm: 150, x: 5, y: 15 }).severity, 2);
  assert.throws(() => fromProximityTag({ alert: 'SPEEDING' }), /unsupported proximity alert/);
});

test('adapt passes native events through and rejects unknown formats', () => {
  assert.equal(adapt(null, base), base);
  assert.equal(adapt(SCHEMA, base), base);
  assert.throws(() => adapt('csv', {}), /unknown format/);
});

test('portal property without a location is ignored', () => {
  assert.equal(portalPropertyToEvent({ id: '1', fields: { summary: 'x' } }, { note: 'hi' }), null);
  assert.equal(portalPropertyToEvent({ id: '1' }, null), null);
  const e = portalPropertyToEvent({ id: '42', fields: {} }, { zoneId: 'B7', severity: 3 });
  assert.deepEqual([e.id, e.location.zoneId, e.note], ['jsm-42', 'B7', null]);
});

// ---- signing ----

test('header lookup is case-insensitive and takes the first of repeated values', () => {
  assert.equal(header({ 'X-NMR-Timestamp': ['1', '2'] }, 'x-nmr-timestamp'), '1');
  assert.equal(header(null, 'a'), null);
  assert.equal(header({ a: '1' }, 'b'), null);
});

test('signatures: bad timestamps, skew limits and wrong secrets', () => {
  const secret = newSecret();
  assert.equal(secret.length, 64);
  const now = 1_800_000_000;
  const body = '{"events":[]}';
  const h = (ts, s = secret) => ({ 'x-nmr-timestamp': String(ts), 'x-nmr-signature': sign(s, String(ts), body) });
  assert.equal(verify(secret, h(now), body, now), null);
  assert.equal(verify(secret, h(now - MAX_SKEW_SECONDS), body, now), null, 'edge of the window is accepted');
  assert.match(verify(secret, h(now - MAX_SKEW_SECONDS - 1), body, now), /outside allowed window/);
  assert.match(verify(secret, { 'x-nmr-timestamp': 'abc', 'x-nmr-signature': 'sha256=00' }, body, now), /bad timestamp/);
  assert.match(verify(secret, h(now, newSecret()), body, now), /signature mismatch/);
  assert.match(verify(null, h(now), body, now), /not configured/);
  assert.match(verifyAny([], h(now), body, now), /not configured/);
  assert.equal(verifyAny([null, 'old', secret], h(now), body, now), null);
});
