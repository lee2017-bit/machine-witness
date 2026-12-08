// Pure read models and scan planning. The Forge service (SQL + Jira) and the
// browser preview (in-memory) both use these, so the demo preview cannot drift
// from what the deployed app computes.
import { zoneById } from './plant.js';
import { zoneStats, newHotspotCandidates, effectivenessFor, HOTSPOT_RULES, DAY } from './hotspots.js';
import { VERDICT } from './stats.js';
import { matchReports, describeMatch } from './corroborate.js';

function withMatch(e, matches) {
  if (e.source !== 'human') return e;
  const m = matches.get(e.id);
  return m ? { ...e, match: m, matchText: describeMatch(m) } : e;
}

export function isFinalVerdict(v) {
  return v === VERDICT.EFFECTIVE || v === VERDICT.NOT_EFFECTIVE;
}

/** Which zones need a new hotspot, and which verifying hotspots now have a verdict. */
export function planScan({ plant, events, hotspots, now }) {
  const stats = zoneStats(events, plant.zones, now);
  const covered = hotspots
    .filter((h) => h.status === 'open' || h.status === 'verifying' || now - h.createdTs < HOTSPOT_RULES.windowDays * DAY)
    .map((h) => h.zoneId);
  const raise = newHotspotCandidates(stats, covered);
  const verdicts = hotspots
    .filter((h) => h.status === 'verifying' && h.actionTs)
    .map((h) => {
      const result = effectivenessFor(events, zoneById(plant, h.zoneId), h.actionTs, now);
      return { hotspot: h, result, final: isFinalVerdict(result.verdict) };
    });
  return { stats, raise, verdicts };
}

export function withLiveVerdict(h, events, plant, now) {
  if (h.status !== 'verifying' || !h.actionTs) return h;
  return { ...h, liveVerdict: effectivenessFor(events, zoneById(plant, h.zoneId), h.actionTs, now) };
}

export function buildDashboard({ plant, events, hotspots, config, now }) {
  const stats = zoneStats(events, plant.zones, now);
  const recent = events.filter((e) => e.ts >= now - stats.windowDays * DAY && e.ts <= now);
  const matches = matchReports(events.filter((e) => e.ts >= now - (stats.windowDays + 1) * DAY && e.ts <= now));
  return {
    now,
    config,
    plant,
    stats,
    events: recent.map((e) => {
      const m = e.source === 'human' ? matches.get(e.id) : null;
      return { id: e.id, ts: e.ts, zoneId: e.zoneId, x: e.x, y: e.y, source: e.source, type: e.type, severity: e.severity, ...(m ? { matchId: m.eventId } : {}) };
    }),
    latest: [...recent].sort((a, b) => b.ts - a.ts).slice(0, 12).map((e) => withMatch(e, matches)),
    hotspots: hotspots.map((h) => withLiveVerdict(h, events, plant, now)).sort((a, b) => b.createdTs - a.createdTs),
  };
}

export function buildHotspotDetail({ plant, hotspot, events, now }) {
  // events: all zones, so the zone can be compared with the site median.
  const zone = zoneById(plant, hotspot.zoneId);
  const zoneEvents = events.filter((e) => e.zoneId === zone.id);
  const stats = zoneStats(events, plant.zones, now).zones.find((z) => z.zoneId === zone.id);
  const days = [];
  for (let d = 44; d >= 0; d--) {
    const from = now - (d + 1) * DAY;
    const to = now - d * DAY;
    let machine = 0;
    let human = 0;
    for (const e of zoneEvents) {
      if (e.ts >= from && e.ts < to) {
        if (e.source === 'machine') machine++;
        else human++;
      }
    }
    days.push({ day: 0 - d, machine, human }); // 0 - d avoids -0 for today
  }
  const live = hotspot.actionTs ? effectivenessFor(zoneEvents, zone, hotspot.actionTs, now) : null;
  const matches = matchReports(events.filter((e) => e.ts >= now - 46 * DAY && e.ts <= now));
  const reports = zoneEvents
    .filter((e) => e.source === 'human' && e.note)
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 5)
    .map((e) => withMatch(e, matches));
  const recent = zoneEvents
    .filter((e) => e.ts >= now - 30 * DAY && e.ts <= now)
    .map((e) => ({ id: e.id, ts: e.ts, zoneId: e.zoneId, x: e.x, y: e.y, source: e.source, severity: e.severity }));
  return { hotspot, zone, plant, stats, days, live, now, reports, events: recent };
}

export function buildSafetyBrief(d) {
  const topZones = d.stats.zones.slice(0, 5).map((z) => ({
    zone: `${z.zoneId} ${z.zoneName}`,
    closeCalls30d: z.total,
    machineLogged: z.machine,
    peopleReported: z.human,
    ratePer100h: z.ratePer100h,
    vsSiteMedian: z.vsSite,
    hotspot: z.isHotspot,
    personReportsMatchingAMachineEvent: z.corroborated,
  }));
  const underReported = d.stats.zones
    .filter((z) => z.machine >= 5 && z.reportingGap >= 5)
    .map((z) => `${z.zoneId} ${z.zoneName}: machines logged ${z.machine}, people reported ${z.human}`);
  const hotspots = d.hotspots.map(hotspotSummary);
  const corroboration = `${d.stats.corroborated} of ${d.stats.humanReports} person reports match a machine event (same spot, shortly before the report)`;
  return { site: d.plant.name, windowDays: d.stats.windowDays, siteMedianPer100h: d.stats.siteMedianPer100h, topZones, underReported, corroboration, hotspots };
}

export function hotspotSummary(h) {
  return {
    workItem: h.issueKey,
    zone: h.zoneId,
    status: h.status,
    machineLogged: h.machineCount,
    peopleReported: h.humanCount,
    action: h.actionText,
    verdict: (h.liveVerdict && h.liveVerdict.verdict) || h.verdict,
    reason: (h.liveVerdict && h.liveVerdict.reason) || (h.verdictDetail && h.verdictDetail.reason) || null,
  };
}

export function findZone(plant, query) {
  const q = String(query || '').trim();
  return zoneById(plant, q.toUpperCase()) || plant.zones.find((z) => q && z.name.toLowerCase().includes(q.toLowerCase())) || null;
}

export function buildZoneHistory({ plant, zone, events, days, now }) {
  // events: all zones, because a machine just across a zone boundary can match a report.
  const n = Math.max(1, Math.min(60, Number(days) || 30));
  const matches = matchReports(events.filter((e) => e.ts >= now - (n + 1) * DAY && e.ts <= now));
  const inWindow = events.filter((e) => e.zoneId === zone.id && e.ts >= now - n * DAY && e.ts <= now);
  const byType = {};
  for (const e of inWindow) byType[e.type] = (byType[e.type] || 0) + 1;
  const human = inWindow.filter((e) => e.source === 'human');
  return {
    zone: `${zone.id} ${zone.name}`,
    days: n,
    total: inWindow.length,
    machine: inWindow.length - human.length,
    human: human.length,
    personReportsMatchingAMachineEvent: human.filter((e) => matches.has(e.id)).length,
    severe: inWindow.filter((e) => e.severity >= 3).length,
    byType,
    recentReports: human
      .filter((e) => e.note)
      .slice(-3)
      .map((e) => (matches.has(e.id) ? `${e.note} (${describeMatch(matches.get(e.id))})` : e.note)),
  };
}
