// Deterministic demo data: 45 days of near-miss history for the demo site, built
// so the three stories in the demo are reproducible on any installation:
//   B7  an emerging blind-corner hotspot that machines see and people do not report
//   A1  a corrective action 20 days ago that worked
//   C2  a corrective action 18 days ago that did not
import { DAY } from './hotspots.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function poisson(rand, lambda) {
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rand();
  } while (p > L);
  return k - 1;
}

export const DEMO_ACTIONS = [
  { zoneId: 'A1', daysAgo: 20, action: 'Installed dock-door traffic lights and a pedestrian hold line', expected: 'effective' },
  { zoneId: 'C2', daysAgo: 18, action: 'Repainted the pedestrian crossing at the canteen walkway', expected: 'not_effective' },
];

// Expected near misses per day, by zone and period (days ago ranges).
function lambdaFor(zoneId, daysAgo) {
  switch (zoneId) {
    case 'A1':
      return daysAgo > 20 ? 1.2 : 0.3;
    case 'C2':
      return daysAgo > 18 ? 0.8 : 0.75;
    case 'B7':
      return daysAgo > 21 ? 0.08 : 0.75;
    case 'F1':
      return 0.4;
    case 'C1':
      return 0.25;
    case 'F2':
      return 0.2;
    default:
      return 0.15;
  }
}

// Probability that a given close call is reported by a person rather than (only) logged by a machine.
function humanShare(zoneId) {
  if (zoneId === 'B7') return 0.06; // blind corner, nobody stops to file
  if (zoneId === 'C2') return 0.3; // canteen crossing, many witnesses
  return 0.15;
}

const DEVICES = {
  amr: ['AMR-01', 'AMR-02', 'AMR-03', 'AMR-04'],
  forklift: ['FL-11', 'FL-12', 'FL-14'],
};

const HUMAN_NOTES = {
  B7: ['Robot came round the rack end, could not see it coming', 'Forklift and AMR met at the corner, I was between them'],
  C2: ['Pallet overhang blocked the view at the crossing', 'Crowd leaving the canteen stepped straight into the lane', 'Forklift did not slow down at the painted crossing'],
  A1: ['Reversing truck at dock 3, no spotter', 'Dock door opened while a forklift was coming through'],
  default: ['Forklift passed very close while I was picking', 'Had to step back for an AMR', 'Walked into the lane while reading a pick list'],
};

function pick(list, rand) {
  return list[Math.floor(rand() * list.length)];
}

function pointIn(zone, rand, focus) {
  if (focus && rand() < 0.7) {
    // Cluster around the focus point (e.g. the blind corner itself).
    return {
      x: clamp(focus.x + (rand() - 0.5) * 2.5, zone.x, zone.x + zone.w),
      y: clamp(focus.y + (rand() - 0.5) * 2.5, zone.y, zone.y + zone.h),
    };
  }
  return { x: zone.x + rand() * zone.w, y: zone.y + rand() * zone.h };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, Math.round(v * 100) / 100));
}

const FOCUS = { B7: { x: 33, y: 15 }, C2: { x: 33, y: 25 }, A1: { x: 10, y: 8 } };

/** Build 45 days of history ending at `now`. Returns nmr.event.v1-shaped rows. */
export function buildHistory(plant, now, seed = 7, days = 45) {
  const rand = mulberry32(seed);
  const rows = [];
  for (const zone of plant.zones) {
    for (let d = days; d >= 1; d--) {
      const n = poisson(rand, lambdaFor(zone.id, d));
      for (let i = 0; i < n; i++) {
        // Two shifts, 06:00-22:00 local-ish; exact clock time is irrelevant to the stats.
        const ts = now - d * DAY + Math.floor((0.25 + rand() * 0.66) * DAY);
        if (ts >= now) continue;
        rows.push(makeEvent(zone, ts, rand, `seed-${zone.id}-${d}-${i}`));
      }
    }
  }
  echoReports(rows, plant, now, seed);
  rows.sort((a, b) => a.ts - b.ts);
  return rows;
}

// Share of person reports that describe a close call a machine also logged.
function echoShare(zoneId) {
  if (zoneId === 'B7') return 0.9; // the robot sees every one; the rare report confirms it
  if (zoneId === 'A1') return 0.6;
  return 0.4;
}

// Days-ago boundaries of every window the demo reports on: the 30-day window, the
// before/after windows of both demo actions, and the windows used when the two demo
// hotspots were raised. A report never moves across one of these.
const ECHO_BOUNDARIES = [4, 6, 18, 20, 22, 30, 32, 34, 50, 52];
const segmentOf = (daysAgo) => ECHO_BOUNDARIES.filter((b) => daysAgo > b).length;

// Make some person reports describe a close call a machine logged: same spot, filed
// 4 to 40 minutes after it. A report only moves within one window segment, so every
// count, rate and before/after verdict the demo shows is unchanged.
function echoReports(rows, plant, now, seed) {
  const rand = mulberry32(seed + 1000);
  const dayOf = (e) => Math.ceil((now - e.ts) / DAY);
  const machineBySegment = new Map();
  for (const e of rows) {
    if (e.source !== 'machine') continue;
    const k = `${e.zoneId}:${segmentOf(dayOf(e))}`;
    if (!machineBySegment.has(k)) machineBySegment.set(k, []);
    machineBySegment.get(k).push(e);
  }
  for (const e of rows) {
    if (e.source !== 'human') continue;
    const candidates = machineBySegment.get(`${e.zoneId}:${segmentOf(dayOf(e))}`);
    if (!candidates || rand() >= echoShare(e.zoneId)) continue;
    const m = candidates[Math.floor(rand() * candidates.length)];
    const zone = plant.zones.find((z) => z.id === e.zoneId);
    const ts = m.ts + Math.round((4 + rand() * 36) * 60 * 1000);
    if (dayOf({ ts }) !== dayOf(m)) continue;
    e.ts = ts;
    e.x = clamp(m.x + (rand() - 0.5) * 3, zone.x + 0.2, zone.x + zone.w - 0.2);
    e.y = clamp(m.y + (rand() - 0.5) * 3, zone.y + 0.2, zone.y + zone.h - 0.2);
  }
}

function makeEvent(zone, ts, rand, id) {
  const p = pointIn(zone, rand, FOCUS[zone.id]);
  if (rand() < humanShare(zone.id)) {
    return {
      id,
      ts,
      zoneId: zone.id,
      x: p.x,
      y: p.y,
      source: 'human',
      type: 'human_report',
      severity: rand() < 0.3 ? 3 : 2,
      deviceId: null,
      deviceKind: null,
      minDistanceM: null,
      note: pick(HUMAN_NOTES[zone.id] || HUMAN_NOTES.default, rand),
    };
  }
  const forklift = zone.kind === 'lane' || zone.kind === 'dock' || rand() < 0.4;
  const pool = forklift ? DEVICES.forklift : DEVICES.amr;
  const dist = Math.round((0.3 + rand() * 1.5) * 100) / 100;
  return {
    id,
    ts,
    zoneId: zone.id,
    x: p.x,
    y: p.y,
    source: 'machine',
    type: forklift ? 'proximity_alert' : 'protective_stop',
    severity: dist < 0.8 ? 3 : 2,
    deviceId: pool[Math.floor(rand() * pool.length)],
    deviceKind: forklift ? 'forklift' : 'amr',
    minDistanceM: dist,
    note: null,
  };
}

/** One live event for the "Simulate shift" button: mostly the B7 corner, sometimes elsewhere. */
export function liveEvent(plant, now, counter, seed = 99) {
  const rand = mulberry32(seed + counter * 7919);
  const zone = rand() < 0.65 ? plant.zones.find((z) => z.id === 'B7') : plant.zones[Math.floor(rand() * plant.zones.length)];
  return makeEvent(zone, now, rand, `live-${now}-${counter}`);
}
