// Vendor-neutral near-miss event (schema "nmr.event.v1") plus adapters for
// two common machine feeds. No person identifiers, images or injury data are
// accepted: this app measures exposure to close calls, it is not an injury register.
import { zoneAt, zoneById } from './plant.js';

export const SCHEMA = 'nmr.event.v1';
export const MACHINE_TYPES = ['protective_stop', 'proximity_alert', 'hard_brake'];
export const HUMAN_TYPES = ['human_report'];
export const DEVICE_KINDS = ['amr', 'agv', 'forklift', 'robot', 'other'];

export class EventError extends Error {}

function num(v, field) {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new EventError(`${field} must be a number`);
  return n;
}

function cleanText(s, max) {
  if (s == null) return null;
  const t = String(s).replace(/[\u0000-\u001f]/g, ' ').trim();
  return t ? t.slice(0, max) : null;
}

/**
 * Validate and normalise an event against a plant. Returns a flat row ready to store.
 */
export function normalizeEvent(raw, plant, nowMs = Date.now()) {
  if (!raw || typeof raw !== 'object') throw new EventError('event must be an object');
  if (raw.schema && raw.schema !== SCHEMA) throw new EventError(`unsupported schema ${raw.schema}`);
  const source = raw.source;
  if (source !== 'machine' && source !== 'human') throw new EventError('source must be "machine" or "human"');
  const allowed = source === 'machine' ? MACHINE_TYPES : HUMAN_TYPES;
  const type = raw.type || (source === 'human' ? 'human_report' : null);
  if (!allowed.includes(type)) throw new EventError(`type must be one of ${allowed.join(', ')}`);

  const id = cleanText(raw.id, 64);
  if (!id || !/^[A-Za-z0-9._:-]+$/.test(id)) throw new EventError('id is required (letters, digits, . _ : -)');

  const ts = raw.occurredAt ? Date.parse(raw.occurredAt) : nowMs;
  if (!Number.isFinite(ts)) throw new EventError('occurredAt must be an ISO 8601 timestamp');
  if (ts > nowMs + 5 * 60 * 1000) throw new EventError('occurredAt is in the future');

  const loc = raw.location || {};
  let x = null;
  let y = null;
  let zone = null;
  if (loc.x != null && loc.y != null) {
    x = num(loc.x, 'location.x');
    y = num(loc.y, 'location.y');
    zone = zoneAt(plant, x, y);
  }
  if (!zone && loc.zoneId) zone = zoneById(plant, String(loc.zoneId));
  if (!zone) throw new EventError('location must be inside a known zone (x/y in metres or zoneId)');
  if (x == null) {
    x = zone.x + zone.w / 2;
    y = zone.y + zone.h / 2;
  }

  let deviceId = null;
  let deviceKind = null;
  if (source === 'machine') {
    deviceId = cleanText(raw.device && raw.device.id, 64);
    deviceKind = (raw.device && raw.device.kind) || 'other';
    if (!deviceId) throw new EventError('device.id is required for machine events');
    if (!DEVICE_KINDS.includes(deviceKind)) throw new EventError(`device.kind must be one of ${DEVICE_KINDS.join(', ')}`);
  }

  const severity = raw.severity == null ? 2 : Math.round(num(raw.severity, 'severity'));
  if (severity < 1 || severity > 3) throw new EventError('severity must be 1, 2 or 3');

  return {
    id,
    ts,
    zoneId: zone.id,
    x: round(x),
    y: round(y),
    source,
    type,
    severity,
    deviceId,
    deviceKind,
    minDistanceM: raw.minDistanceM == null ? null : round(num(raw.minDistanceM, 'minDistanceM')),
    note: source === 'human' ? cleanText(raw.note, 500) : null,
  };
}

function round(v) {
  return Math.round(v * 100) / 100;
}

// ---- Adapters: map vendor payloads to nmr.event.v1 ----

/** Generic AMR fleet manager webhook, e.g. a safety-field (protective) stop. */
export function fromFleetWebhook(p) {
  const kinds = { SAFETY_FIELD_STOP: 'protective_stop', PROTECTIVE_STOP: 'protective_stop', EMERGENCY_BRAKE: 'hard_brake' };
  const type = kinds[p.event];
  if (!type) throw new EventError(`unsupported fleet event ${p.event}`);
  return {
    schema: SCHEMA,
    id: `${p.robotId}:${p.sequence ?? p.timestamp}`,
    occurredAt: p.timestamp,
    source: 'machine',
    type,
    device: { id: p.robotId, kind: p.robotKind === 'agv' ? 'agv' : 'amr' },
    location: { x: p.pose && p.pose.x, y: p.pose && p.pose.y },
    severity: p.fieldLevel === 'protective' ? 3 : 2,
    minDistanceM: p.minDistanceM,
  };
}

/** Forklift pedestrian-proximity tag system (UWB/RFID style). */
export function fromProximityTag(p) {
  if (p.alert !== 'PEDESTRIAN_PROXIMITY') throw new EventError(`unsupported proximity alert ${p.alert}`);
  const d = p.distance_cm == null ? null : p.distance_cm / 100;
  return {
    schema: SCHEMA,
    id: `${p.truck}:${p.alert_id}`,
    occurredAt: p.ts,
    source: 'machine',
    type: 'proximity_alert',
    device: { id: p.truck, kind: 'forklift' },
    location: p.x != null ? { x: p.x, y: p.y } : { zoneId: p.zone },
    severity: d != null && d < 1 ? 3 : 2,
    minDistanceM: d,
  };
}

export function adapt(format, payload) {
  if (!format || format === SCHEMA) return payload;
  if (format === 'fleet-webhook') return fromFleetWebhook(payload);
  if (format === 'proximity-tag') return fromProximityTag(payload);
  throw new EventError(`unknown format ${format}`);
}

/**
 * The JSM portal panel saves its form as an issue property. Accept either
 * {fields:[{key,value}]} or a plain {key:value} object and return a raw human event.
 */
export function portalPropertyToEvent(issue, property) {
  if (!property || typeof property !== 'object') return null;
  const values = {};
  if (Array.isArray(property.fields)) for (const f of property.fields) values[f.key] = f.value;
  else Object.assign(values, property);
  if (!values.zoneId && (values.x == null || values.y == null)) return null;
  const summary = issue && issue.fields && issue.fields.summary;
  return {
    schema: SCHEMA,
    id: `jsm-${issue.id}`,
    source: 'human',
    type: 'human_report',
    location: values.x != null && values.y != null ? { x: values.x, y: values.y } : { zoneId: values.zoneId },
    severity: values.severity,
    note: [summary, values.note].filter(Boolean).join(' - ') || null,
  };
}
