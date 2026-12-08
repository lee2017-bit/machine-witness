// Zone statistics and hotspot detection over a rolling window.
import { assessEffectiveness, DEFAULTS as STAT_DEFAULTS } from './stats.js';
import { matchReports } from './corroborate.js';

const DAY = 24 * 60 * 60 * 1000;

export const HOTSPOT_RULES = {
  windowDays: 30,
  minEvents: 8, // at least this many close calls in the window
  rateMultiple: 2, // and at least 2x the site's median zone rate
};

function median(xs) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * @param {Array} events rows with ts, zoneId, source, severity
 * @param {Array} zones plant zones
 * @param {number} now ms
 */
export function zoneStats(events, zones, now, rules = HOTSPOT_RULES) {
  const from = now - rules.windowDays * DAY;
  const byZone = new Map(zones.map((z) => [z.id, { machine: 0, human: 0, matched: 0, severe: 0, weekly: [0, 0, 0, 0] }]));
  // Machine events from a little before the window can still match a report inside it.
  const matches = matchReports(events.filter((e) => e.ts >= from - DAY && e.ts <= now));
  for (const e of events) {
    if (e.ts < from || e.ts > now) continue;
    const s = byZone.get(e.zoneId);
    if (!s) continue;
    if (e.source === 'machine') s.machine++;
    else {
      s.human++;
      if (matches.has(e.id)) s.matched++;
    }
    if (e.severity >= 3) s.severe++;
    const weeksAgo = Math.floor((now - e.ts) / (7 * DAY));
    if (weeksAgo < 4) s.weekly[3 - weeksAgo]++;
  }
  const rows = zones.map((z) => {
    const s = byZone.get(z.id);
    const total = s.machine + s.human;
    const hours = z.exposureHoursPerDay * rules.windowDays;
    return {
      zoneId: z.id,
      zoneName: z.name,
      machine: s.machine,
      human: s.human,
      // Person reports that match a machine event: the two sources agree.
      corroborated: s.matched,
      total,
      severe: s.severe,
      weekly: s.weekly,
      ratePer100h: Math.round((total / hours) * 10000) / 100,
      // "Robots saw 14, people reported 1": the under-reporting signal.
      reportingGap: s.machine > 0 ? Math.round((s.machine / Math.max(1, s.human)) * 10) / 10 : 0,
    };
  });
  const siteMedian = median(rows.map((r) => r.ratePer100h));
  for (const r of rows) {
    r.vsSite = siteMedian > 0 ? Math.round((r.ratePer100h / siteMedian) * 10) / 10 : null;
    r.isHotspot = r.total >= rules.minEvents && siteMedian > 0 && r.ratePer100h >= rules.rateMultiple * siteMedian;
  }
  rows.sort((a, b) => b.ratePer100h - a.ratePer100h);
  const humanReports = rows.reduce((n, r) => n + r.human, 0);
  const corroborated = rows.reduce((n, r) => n + r.corroborated, 0);
  return { siteMedianPer100h: Math.round(siteMedian * 100) / 100, zones: rows, windowDays: rules.windowDays, humanReports, corroborated };
}

/** Zones that qualify as hotspots and have no hotspot already open or being verified. */
export function newHotspotCandidates(stats, activeHotspotZoneIds) {
  const active = new Set(activeHotspotZoneIds);
  return stats.zones.filter((z) => z.isHotspot && !active.has(z.zoneId));
}

/**
 * Before/after evidence for a corrective action recorded at actionTs in a zone.
 * The day-14 decision is made on exactly 14 days of after-action data, whenever
 * the scan runs; only a promising-but-inconclusive result looks further, to day 28.
 */
export function effectivenessFor(events, zone, actionTs, now, opts = {}) {
  const o = { ...STAT_DEFAULTS, ...opts };
  const beforeFrom = actionTs - o.windowDays * DAY;
  const elapsedDays = Math.max(0, Math.floor((now - actionTs) / DAY));
  const assessUpTo = (days, extended) => {
    const afterTo = Math.min(now, actionTs + days * DAY);
    let beforeCount = 0;
    let afterCount = 0;
    for (const e of events) {
      if (e.zoneId !== zone.id) continue;
      if (e.ts >= beforeFrom && e.ts < actionTs) beforeCount++;
      else if (e.ts >= actionTs && e.ts < afterTo) afterCount++;
    }
    const afterDays = Math.min(days, elapsedDays);
    const result = assessEffectiveness(
      {
        beforeCount,
        beforeHours: zone.exposureHoursPerDay * o.windowDays,
        afterCount,
        afterHours: zone.exposureHoursPerDay * Math.max(afterDays, 0.0001),
        afterDays,
        extended,
      },
      o,
    );
    return { ...result, afterDays, windowDays: extended ? o.extendToDays : o.windowDays };
  };
  const first = assessUpTo(o.windowDays, false);
  if (elapsedDays <= o.windowDays || !first.extend) return first;
  return assessUpTo(o.extendToDays, true);
}

export { DAY };
