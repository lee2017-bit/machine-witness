// Application logic shared by the UI resolvers, the ingest web trigger, the
// scheduled scan and the Rovo actions.
import { kvs } from '@forge/kvs';
import { publishGlobal } from '@forge/realtime';
import { randomUUID } from 'node:crypto';
import * as db from './db.js';
import * as jira from './jira.js';
import { DEMO_PLANT, zoneById } from './domain/plant.js';
import { normalizeEvent, adapt, portalPropertyToEvent } from './domain/events.js';
import { zoneStats, HOTSPOT_RULES, DAY } from './domain/hotspots.js';
import { VERDICT } from './domain/stats.js';
import { planScan, buildDashboard, buildHotspotDetail, buildSafetyBrief, hotspotSummary, findZone, buildZoneHistory, buildFixRecord, fixSummary } from './domain/engine.js';
import { buildHistory, DEMO_ACTIONS, liveEvent } from './domain/simulate.js';
import { newSecret } from './domain/signing.js';
import { syncGraph } from './graph.js';

// The Teamwork Graph copy is a convenience: a failure there must never break a scan.
async function syncGraphQuietly(now) {
  try {
    return await syncGraph(now);
  } catch (err) {
    console.warn('graph sync failed', err && err.message);
    return { error: 'graph sync failed' };
  }
}

export const FEED_CHANNEL = 'nmr-feed';
const CONFIG_KEY = 'config';
const SECRET_KEY = 'ingest-secret';

export async function getConfig() {
  return (await kvs.get(CONFIG_KEY)) || null;
}

export function getPlant() {
  return DEMO_PLANT;
}

export async function getIngestSecret({ rotate = false } = {}) {
  let s = rotate ? null : await kvs.getSecret(SECRET_KEY);
  if (!s) {
    s = newSecret();
    await kvs.setSecret(SECRET_KEY, s);
  }
  return s;
}

export async function readIngestSecret() {
  return (await kvs.getSecret(SECRET_KEY)) || null;
}

async function notify(payload) {
  try {
    await publishGlobal(FEED_CHANNEL, payload);
  } catch (err) {
    console.warn('realtime publish failed', err && err.message);
  }
}

// ---------- events ----------

export async function ingest(rawEvents, format, now = Date.now()) {
  await db.ensureSchema();
  const plant = getPlant();
  const accepted = [];
  const rejected = [];
  rawEvents.slice(0, 100).forEach((raw, i) => {
    try {
      accepted.push(normalizeEvent(adapt(format, raw), plant, now));
    } catch (err) {
      rejected.push({ index: i, error: err.message });
    }
  });
  const inserted = accepted.length ? await db.insertEvents(accepted, now) : 0;
  if (inserted) await notify({ kind: 'events', zones: [...new Set(accepted.map((e) => e.zoneId))] });
  return { accepted: accepted.length, inserted, rejected, zones: accepted.map((e) => e.zoneId) };
}

export async function reportNearMiss({ zoneId, x, y, note, severity }, now = Date.now()) {
  const raw = {
    id: `report-${randomUUID()}`,
    source: 'human',
    type: 'human_report',
    location: x != null && y != null ? { x, y } : { zoneId },
    note,
    severity,
  };
  return ingest([raw], null, now);
}

export async function simulateLive(counter, now = Date.now()) {
  await db.ensureSchema();
  const e = liveEvent(getPlant(), now, Number(counter) || 0);
  await db.insertEvents([e], now);
  await notify({ kind: 'events', zones: [e.zoneId] });
  return e;
}

// ---------- demo install ----------

export async function installDemo({ projectId }, now = Date.now()) {
  await db.ensureSchema();
  const project = await jira.getProject(projectId);
  const issueType = jira.pickIssueType(project);
  if (!issueType) throw new Error('This project has no standard issue type to create hotspots with.');
  // Pause the hourly scan for 2 hours so the first scan after a demo install is the one people see.
  // Keep the worker portal link: reinstalling the demo replaces data, not the site's portal setup.
  const previous = await getConfig();
  const config = {
    projectId: project.id,
    projectKey: project.key,
    issueTypeId: issueType.id,
    installedTs: now,
    autoScanPausedUntil: now + 2 * 60 * 60 * 1000,
    ...(previous && previous.portal ? { portal: previous.portal } : {}),
  };
  await kvs.set(CONFIG_KEY, config);
  await getIngestSecret();

  await db.deleteAllData();
  const plant = getPlant();
  const history = buildHistory(plant, now);
  await db.insertEvents(history, now);

  // Two hotspots that were raised and acted on before "today".
  const created = [];
  for (const a of DEMO_ACTIONS) {
    const zone = zoneById(plant, a.zoneId);
    const raisedTs = now - (a.daysAgo + 2) * DAY;
    const stats = zoneStats(history, plant.zones, raisedTs).zones.find((z) => z.zoneId === zone.id);
    const id = await db.insertHotspot({
      zoneId: zone.id,
      status: 'verifying',
      createdTs: raisedTs,
      machineCount: stats.machine,
      humanCount: stats.human,
      ratePer100h: stats.ratePer100h,
      vsSite: stats.vsSite,
      actionText: a.action,
      actionTs: now - a.daysAgo * DAY,
    });
    const issue = await jira.createHotspotIssue({ ...config, zone, stats, windowDays: HOTSPOT_RULES.windowDays, hotspotId: id });
    await db.updateHotspot(id, { issueId: issue.id, issueKey: issue.key });
    await jira.addComment(issue.key, [`Corrective action recorded ${a.daysAgo} days ago: ${a.action}. Machine Witness is verifying its effect.`]);
    created.push(issue.key);
  }
  await notify({ kind: 'reset' });
  await syncGraphQuietly(now);
  return { events: history.length, hotspotIssues: created, project: project.key };
}

// ---------- scan: detect hotspots, verify actions ----------

export async function scan(now = Date.now(), { scheduled = false } = {}) {
  await db.ensureSchema();
  const config = await getConfig();
  if (!config) return { skipped: 'not configured' };
  if (scheduled && config.autoScanPausedUntil && now < config.autoScanPausedUntil) return { skipped: 'paused after demo install' };
  const plant = getPlant();
  const events = await db.eventsSince(now - 60 * DAY);
  const hotspots = await db.listHotspots();
  const plan = planScan({ plant, events, hotspots, now });

  const raised = [];
  for (const z of plan.raise) {
    const zone = zoneById(plant, z.zoneId);
    const id = await db.insertHotspot({
      zoneId: zone.id,
      status: 'open',
      createdTs: now,
      machineCount: z.machine,
      humanCount: z.human,
      ratePer100h: z.ratePer100h,
      vsSite: z.vsSite,
    });
    const issue = await jira.createHotspotIssue({ ...config, zone, stats: z, windowDays: plan.stats.windowDays, hotspotId: id });
    await db.updateHotspot(id, { issueId: issue.id, issueKey: issue.key });
    raised.push({ zoneId: zone.id, issueKey: issue.key });
  }

  const verified = [];
  for (const { hotspot: h, result: r, final } of plan.verdicts) {
    if (!final) {
      const wasExtended = Boolean(h.verdictDetail && (h.verdictDetail.extend || h.verdictDetail.extended));
      await db.updateHotspot(h.id, { verdict: r.verdict, verdictDetail: r, verdictTs: now });
      // Say once, on the work item, that a promising fix gets 14 more days instead of a reopen.
      if ((r.extend || r.extended) && !wasExtended && h.issueKey) {
        await jira.addComment(h.issueKey, [`Check extended. ${r.reason}`]).catch((e) => console.warn('extend comment failed', e.message));
      }
      continue;
    }
    await db.updateHotspot(h.id, { status: r.verdict, verdict: r.verdict, verdictDetail: r, verdictTs: now });
    // Keep this attempt's outcome: a reopened hotspot's next action overwrites the hotspot row.
    await db.insertFixOutcome({ hotspotId: h.id, issueKey: h.issueKey, zoneId: h.zoneId, actionText: h.actionText, actionTs: h.actionTs, verdict: r.verdict, verdictDetail: r, verdictTs: now });
    if (h.issueKey) {
      if (r.verdict === VERDICT.EFFECTIVE) {
        await jira.addComment(h.issueKey, [`Verified effective. ${r.reason}`, `Before: ${r.beforeCount} close calls (${r.beforeRatePer100h}/100h). After: ${r.afterCount} (${r.afterRatePer100h}/100h).`]);
        await jira.addLabels(h.issueKey, ['nmr-verified-effective']);
        await jira.transitionToCategory(h.issueKey, 'done').catch((e) => console.warn('close failed', e.message));
      } else {
        await jira.addComment(h.issueKey, [`No measurable drop. ${r.reason}`, 'Reopened: record a different corrective action in the Machine Witness panel.']);
        await jira.addLabels(h.issueKey, ['nmr-not-effective']);
        await jira.transitionToCategory(h.issueKey, 'new').catch((e) => console.warn('reopen failed', e.message));
      }
    }
    verified.push({ zoneId: h.zoneId, issueKey: h.issueKey, verdict: r.verdict });
  }
  if (raised.length || verified.length) await notify({ kind: 'hotspots' });
  const graphSync = await syncGraphQuietly(now);
  return { raised, verified, graph: graphSync };
}

export async function recordAction({ hotspotId, issueKey, actionText }, now = Date.now()) {
  await db.ensureSchema();
  const h = hotspotId ? await db.hotspotById(hotspotId) : await db.hotspotByIssue(issueKey);
  if (!h) throw new Error('No Machine Witness hotspot is linked to that work item.');
  const textValue = String(actionText || '').trim().slice(0, 500);
  if (!textValue) throw new Error('Describe the corrective action.');
  await db.updateHotspot(h.id, { status: 'verifying', actionText: textValue, actionTs: now, verdict: VERDICT.MONITORING, verdictDetail: null, verdictTs: now });
  if (h.issueKey) {
    await jira.addComment(h.issueKey, [`Corrective action recorded: ${textValue}`, 'Machine Witness will compare the 14 days before and after this action and post the verdict here.']);
  }
  await notify({ kind: 'hotspots' });
  return { ...h, status: 'verifying', actionText: textValue, actionTs: now };
}

// ---------- read models ----------

export async function dashboard(now = Date.now()) {
  await db.ensureSchema();
  const [config, events, hotspots, outcomes] = await Promise.all([getConfig(), db.eventsSince(now - 60 * DAY), db.listHotspots(), db.listFixOutcomes()]);
  return buildDashboard({ plant: getPlant(), events, hotspots, config, now, outcomes });
}

export async function hotspotDetail({ issueKey, issueId }, now = Date.now()) {
  await db.ensureSchema();
  const hotspot = (issueKey && (await db.hotspotByIssue(issueKey))) || (issueId && (await db.hotspotByIssue(issueId)));
  if (!hotspot) return null;
  const [events, hotspots, outcomes] = await Promise.all([db.eventsSince(now - 60 * DAY), db.listHotspots(), db.listFixOutcomes()]);
  return buildHotspotDetail({ plant: getPlant(), hotspot, events, now, outcomes, hotspots });
}

/** What measurably worked on this site (and what did not), optionally flagged for one zone. */
export async function fixRecord({ zone: zoneQuery } = {}) {
  await db.ensureSchema();
  const plant = getPlant();
  const zone = zoneQuery ? findZone(plant, zoneQuery) : null;
  if (zoneQuery && !zone) return { error: `Unknown zone ${zoneQuery}. Zones: ${plant.zones.map((z) => `${z.id} ${z.name}`).join('; ')}` };
  const [hotspots, outcomes] = await Promise.all([db.listHotspots(), db.listFixOutcomes()]);
  const fixes = buildFixRecord({ plant, outcomes, hotspots, forZoneId: zone ? zone.id : null, limit: 20 });
  return {
    site: plant.name,
    ...(zone ? { forZone: `${zone.id} ${zone.name}` } : {}),
    method: 'Each fix was judged by an exact before/after rate test on the zone (14 days each side, per exposure hour).',
    measuredFixes: fixes.map(fixSummary),
    ...(fixes.length ? {} : { note: 'No corrective action has a final verdict yet.' }),
  };
}

/** Compact facts for the Rovo "Safety Brief" agent and MCP clients. */
export async function safetyBrief(now = Date.now()) {
  return buildSafetyBrief(await dashboard(now));
}

export async function listHotspotSummaries(now = Date.now()) {
  const d = await dashboard(now);
  return d.hotspots.map(hotspotSummary);
}

export async function zoneHistory({ zoneId, days = 30 }, now = Date.now()) {
  await db.ensureSchema();
  const plant = getPlant();
  const zone = findZone(plant, zoneId);
  if (!zone) return { error: `Unknown zone ${zoneId}. Zones: ${plant.zones.map((z) => `${z.id} ${z.name}`).join('; ')}` };
  const events = await db.eventsSince(now - 62 * DAY);
  return buildZoneHistory({ plant, zone, events, days, now });
}

// ---------- worker reports from the JSM customer portal ----------

export async function setPortal(portal) {
  const config = (await getConfig()) || {};
  await kvs.set(CONFIG_KEY, { ...config, portal });
  return portal;
}

/** What the portal panel needs; safe to return to anonymous users (no site data beyond the floor plan). */
export async function portalPanelConfig(requestTypeId) {
  const config = await getConfig();
  const portal = config && config.portal;
  const enabled = Boolean(portal && String(portal.requestTypeId) === String(requestTypeId));
  if (!enabled) return { enabled: false };
  const plant = getPlant();
  return { enabled: true, plant: { name: plant.name, width: plant.width, height: plant.height, zones: plant.zones.map(({ id, name, x, y, w, h }) => ({ id, name, x, y, w, h })) } };
}

/** Trigger: a portal request was created. If it carries our panel's property, put it on the map. */
export async function handleIssueCreated(event, appUuid) {
  const issue = event && event.issue;
  if (!issue || event.selfGenerated) return { skipped: 'no issue' };
  const config = await getConfig();
  if (!config || !config.portal) return { skipped: 'portal reporting not enabled' };
  // Cheap filter first: only requests in the enabled service project can carry our panel's data.
  const projectKey = issue.fields && issue.fields.project && issue.fields.project.key;
  if (projectKey && config.portal.projectKey && projectKey !== config.portal.projectKey) return { skipped: 'other project' };
  const property = await jira.getIssueProperty(issue.id, appUuid);
  const raw = portalPropertyToEvent(issue, property);
  if (!raw) return { skipped: 'no near-miss location on this request' };
  const result = await ingest([raw], null);
  if (result.accepted) {
    const zone = zoneById(getPlant(), result.zones[0]);
    await jira.addComment(issue.key, [`Thank you. This near miss is now on the Machine Witness floor plan${zone ? ` in ${zone.id} ${zone.name}` : ''}. Reports like this are how hotspots get fixed.`]).catch((e) => console.warn('portal comment failed', e.message));
    await jira.addLabels(issue.key, ['nmr-worker-report']).catch((e) => console.warn('portal label failed', e.message));
  }
  return { issue: issue.key, ...result };
}
