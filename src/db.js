// Forge SQL persistence. Every call path runs ensureSchema() first; migrationRunner
// records applied migrations, so it is cheap after the first call in a container.
import { sql, migrationRunner } from '@forge/sql';
import { getAppContext } from '@forge/api';

const MIGRATIONS = [
  [
    'v001_events',
    `CREATE TABLE IF NOT EXISTS nmr_events (
      id VARCHAR(96) PRIMARY KEY,
      ts BIGINT NOT NULL,
      zone_id VARCHAR(16) NOT NULL,
      x DOUBLE NOT NULL,
      y DOUBLE NOT NULL,
      source VARCHAR(8) NOT NULL,
      type VARCHAR(24) NOT NULL,
      severity TINYINT NOT NULL,
      device_id VARCHAR(64) NULL,
      device_kind VARCHAR(16) NULL,
      min_distance_m DOUBLE NULL,
      note VARCHAR(500) NULL,
      received_ts BIGINT NOT NULL,
      KEY idx_events_ts (ts),
      KEY idx_events_zone_ts (zone_id, ts)
    )`,
  ],
  [
    'v002_hotspots',
    `CREATE TABLE IF NOT EXISTS nmr_hotspots (
      id INT PRIMARY KEY AUTO_INCREMENT,
      zone_id VARCHAR(16) NOT NULL,
      status VARCHAR(20) NOT NULL,
      created_ts BIGINT NOT NULL,
      issue_id VARCHAR(32) NULL,
      issue_key VARCHAR(32) NULL,
      machine_count INT NOT NULL,
      human_count INT NOT NULL,
      rate_per_100h DOUBLE NOT NULL,
      vs_site DOUBLE NULL,
      action_text VARCHAR(500) NULL,
      action_ts BIGINT NULL,
      verdict VARCHAR(20) NULL,
      verdict_json TEXT NULL,
      verdict_ts BIGINT NULL,
      KEY idx_hotspots_zone (zone_id),
      KEY idx_hotspots_issue (issue_key)
    )`,
  ],
  [
    // One row per corrective action that got a final verdict. A reopened hotspot gets a new action,
    // which overwrites the hotspot row, so the outcome of the earlier attempt is kept here.
    'v003_fix_outcomes',
    `CREATE TABLE IF NOT EXISTS nmr_fix_outcomes (
      id INT PRIMARY KEY AUTO_INCREMENT,
      hotspot_id INT NOT NULL,
      issue_key VARCHAR(32) NULL,
      zone_id VARCHAR(16) NOT NULL,
      action_text VARCHAR(500) NOT NULL,
      action_ts BIGINT NOT NULL,
      verdict VARCHAR(20) NOT NULL,
      verdict_json TEXT NULL,
      verdict_ts BIGINT NOT NULL,
      UNIQUE KEY uq_fix_outcome (hotspot_id, action_ts)
    )`,
  ],
];

for (const [name, stmt] of MIGRATIONS) migrationRunner.enqueue(name, stmt);

// A warm runtime can serve several installations, and each installation has its own database,
// so remember "schema applied" per installation, never globally.
const schemaByInstallation = new Map();

function installationKey() {
  try {
    const ari = getAppContext().installationAri;
    return (ari && (ari.installationId || ari.toString())) || "local";
  } catch {
    return 'local';
  }
}

export function ensureSchema() {
  const key = installationKey();
  let p = schemaByInstallation.get(key);
  if (!p) {
    p = migrationRunner.run().catch((err) => {
      schemaByInstallation.delete(key); // retry on the next call
      throw err;
    });
    schemaByInstallation.set(key, p);
  }
  return p;
}

const EVENT_COLS = 'id, ts, zone_id, x, y, source, type, severity, device_id, device_kind, min_distance_m, note, received_ts';

function eventParams(e, receivedTs) {
  return [e.id, e.ts, e.zoneId, e.x, e.y, e.source, e.type, e.severity, e.deviceId, e.deviceKind, e.minDistanceM, e.note, receivedTs];
}

/** Insert events, ignoring duplicates by id (idempotent re-delivery). Returns number inserted. */
export async function insertEvents(events, receivedTs = Date.now()) {
  let inserted = 0;
  for (let i = 0; i < events.length; i += 50) {
    const batch = events.slice(i, i + 50);
    const placeholders = batch.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
    const params = batch.flatMap((e) => eventParams(e, receivedTs));
    const res = await sql.prepare(`INSERT IGNORE INTO nmr_events (${EVENT_COLS}) VALUES ${placeholders}`).bindParams(...params).execute();
    inserted += (res.rows && res.rows.affectedRows) || 0;
  }
  return inserted;
}

function toEvent(r) {
  return {
    id: r.id,
    ts: Number(r.ts),
    zoneId: r.zone_id,
    x: Number(r.x),
    y: Number(r.y),
    source: r.source,
    type: r.type,
    severity: Number(r.severity),
    deviceId: r.device_id,
    deviceKind: r.device_kind,
    minDistanceM: r.min_distance_m == null ? null : Number(r.min_distance_m),
    note: r.note,
  };
}

export async function eventsSince(fromTs, zoneId = null) {
  const res = zoneId
    ? await sql.prepare(`SELECT ${EVENT_COLS} FROM nmr_events WHERE ts >= ? AND zone_id = ? ORDER BY ts`).bindParams(fromTs, zoneId).execute()
    : await sql.prepare(`SELECT ${EVENT_COLS} FROM nmr_events WHERE ts >= ? ORDER BY ts`).bindParams(fromTs).execute();
  return (res.rows || []).map(toEvent);
}

export async function latestEvents(limit = 20) {
  const n = Math.max(1, Math.min(100, Number(limit) || 20));
  const res = await sql.prepare(`SELECT ${EVENT_COLS} FROM nmr_events ORDER BY ts DESC LIMIT ${n}`).execute();
  return (res.rows || []).map(toEvent);
}

export async function deleteAllData() {
  await sql.prepare('DELETE FROM nmr_events').execute();
  await sql.prepare('DELETE FROM nmr_hotspots').execute();
  await sql.prepare('DELETE FROM nmr_fix_outcomes').execute();
}

/** Keep the outcome of a corrective action once its verdict is final (idempotent per hotspot and action). */
export async function insertFixOutcome(o) {
  await sql
    .prepare(
      'INSERT IGNORE INTO nmr_fix_outcomes (hotspot_id, issue_key, zone_id, action_text, action_ts, verdict, verdict_json, verdict_ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .bindParams(o.hotspotId, o.issueKey || null, o.zoneId, String(o.actionText).slice(0, 500), o.actionTs, o.verdict, o.verdictDetail ? JSON.stringify(o.verdictDetail) : null, o.verdictTs)
    .execute();
}

export async function listFixOutcomes() {
  const res = await sql.prepare('SELECT * FROM nmr_fix_outcomes ORDER BY verdict_ts DESC').execute();
  return (res.rows || []).map((r) => ({
    hotspotId: Number(r.hotspot_id),
    issueKey: r.issue_key,
    zoneId: r.zone_id,
    actionText: r.action_text,
    actionTs: Number(r.action_ts),
    verdict: r.verdict,
    verdictDetail: r.verdict_json ? JSON.parse(r.verdict_json) : null,
    verdictTs: Number(r.verdict_ts),
  }));
}

function toHotspot(r) {
  return {
    id: Number(r.id),
    zoneId: r.zone_id,
    status: r.status,
    createdTs: Number(r.created_ts),
    issueId: r.issue_id,
    issueKey: r.issue_key,
    machineCount: Number(r.machine_count),
    humanCount: Number(r.human_count),
    ratePer100h: Number(r.rate_per_100h),
    vsSite: r.vs_site == null ? null : Number(r.vs_site),
    actionText: r.action_text,
    actionTs: r.action_ts == null ? null : Number(r.action_ts),
    verdict: r.verdict,
    verdictDetail: r.verdict_json ? JSON.parse(r.verdict_json) : null,
    verdictTs: r.verdict_ts == null ? null : Number(r.verdict_ts),
  };
}

export async function insertHotspot(h) {
  const res = await sql
    .prepare(
      'INSERT INTO nmr_hotspots (zone_id, status, created_ts, machine_count, human_count, rate_per_100h, vs_site, action_text, action_ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .bindParams(h.zoneId, h.status, h.createdTs, h.machineCount, h.humanCount, h.ratePer100h, h.vsSite, h.actionText || null, h.actionTs || null)
    .execute();
  return Number(res.rows.insertId);
}

export async function updateHotspot(id, fields) {
  const map = {
    status: 'status',
    issueId: 'issue_id',
    issueKey: 'issue_key',
    actionText: 'action_text',
    actionTs: 'action_ts',
    verdict: 'verdict',
    verdictDetail: 'verdict_json',
    verdictTs: 'verdict_ts',
  };
  const sets = [];
  const params = [];
  for (const [k, v] of Object.entries(fields)) {
    if (!map[k]) continue;
    sets.push(`${map[k]} = ?`);
    params.push(k === 'verdictDetail' ? JSON.stringify(v) : v);
  }
  if (!sets.length) return;
  await sql.prepare(`UPDATE nmr_hotspots SET ${sets.join(', ')} WHERE id = ?`).bindParams(...params, id).execute();
}

export async function listHotspots() {
  const res = await sql.prepare('SELECT * FROM nmr_hotspots ORDER BY created_ts DESC').execute();
  return (res.rows || []).map(toHotspot);
}

export async function hotspotByIssue(issueKeyOrId) {
  const res = await sql
    .prepare('SELECT * FROM nmr_hotspots WHERE issue_key = ? OR issue_id = ? LIMIT 1')
    .bindParams(String(issueKeyOrId), String(issueKeyOrId))
    .execute();
  return res.rows && res.rows[0] ? toHotspot(res.rows[0]) : null;
}

export async function hotspotById(id) {
  const res = await sql.prepare('SELECT * FROM nmr_hotspots WHERE id = ?').bindParams(Number(id)).execute();
  return res.rows && res.rows[0] ? toHotspot(res.rows[0]) : null;
}
