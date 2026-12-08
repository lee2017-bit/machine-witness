// Teamwork Graph documents: one close-call log per zone, so Rovo Search and Rovo
// Chat can answer "how many protective stops at the dock last month?" without
// opening the app. Pure functions; the Forge side (src/graph.js) sends them.
//
// Privacy: person reports are counted and matched, but their note text stays in
// the app. Machine lines carry equipment IDs (AMR-01, FL-12), never people.
import { zoneStats, DAY } from './hotspots.js';
import { matchReports, describeMatch } from './corroborate.js';

export const GRAPH_OBJECT_TYPE = 'atlassian:document';
const MAX_LOG_LINES = 60;

const TYPE_TEXT = { protective_stop: 'protective stop', proximity_alert: 'pedestrian proximity alert', hard_brake: 'hard brake' };
const STATUS_TEXT = { open: 'needs action', verifying: 'fix being verified', effective: 'closed, fix verified', not_effective: 'reopened, no measurable drop' };

export function zoneDocId(plant, zoneId) {
  return `${plant.id}:zone:${zoneId}`;
}

function iso(ts) {
  return new Date(ts).toISOString();
}

function stamp(ts) {
  return iso(ts).slice(0, 16).replace('T', ' ') + ' UTC';
}

/**
 * @param {{plant, events, hotspots, now, siteUrl?, projectKey?, createdTs?}} input
 * events: at least the last 31 days, all zones (so cross-zone matches are found)
 */
export function buildZoneDocuments({ plant, events, hotspots = [], now, siteUrl = null, projectKey = null, createdTs = null }) {
  const stats = zoneStats(events, plant.zones, now);
  const windowFrom = now - stats.windowDays * DAY;
  const matches = matchReports(events.filter((e) => e.ts >= windowFrom - DAY && e.ts <= now));
  const base = siteUrl ? siteUrl.replace(/\/+$/, '') : 'https://atlassian.net';

  return stats.zones.map((z) => {
    const zone = plant.zones.find((x) => x.id === z.zoneId);
    const inWindow = events.filter((e) => e.zoneId === z.zoneId && e.ts >= windowFrom && e.ts <= now).sort((a, b) => b.ts - a.ts);
    const machine = inWindow.filter((e) => e.source === 'machine');
    const people = inWindow.filter((e) => e.source === 'human');
    const zoneHotspots = hotspots.filter((h) => h.zoneId === z.zoneId && h.issueKey);
    const byType = {};
    for (const e of machine) byType[e.type] = (byType[e.type] || 0) + 1;
    const devices = [...new Set(machine.map((e) => e.deviceId).filter(Boolean))].sort();
    const lastTs = inWindow.length ? inWindow[0].ts : null;

    const summary =
      `${z.total} close calls in the last ${stats.windowDays} days: ${z.machine} logged by machines, ${z.human} reported by people` +
      (z.human ? ` (${z.corroborated} of them ${z.corroborated === 1 ? 'matches' : 'match'} a machine event)` : '') +
      `. Rate ${z.ratePer100h} per 100 exposure hours, ${z.vsSite != null ? `${z.vsSite}x` : 'no'} site median${z.isHotspot ? '; a near-miss hotspot' : ''}.`;

    const lines = [
      `Machine Witness close-call log for zone ${z.zoneId} ${z.zoneName}, ${plant.name}.`,
      summary,
      Object.keys(byType).length ? `Machine events by type: ${Object.entries(byType).map(([t, n]) => `${TYPE_TEXT[t] || t} ${n}`).join(', ')}.` : 'No machine events in this period.',
      devices.length ? `Equipment that logged close calls here: ${devices.join(', ')}.` : '',
      ...zoneHotspots.map((h) => `Hotspot work item ${h.issueKey}: ${STATUS_TEXT[h.status] || h.status}${h.actionText ? `; corrective action: ${h.actionText}` : ''}.`),
      'Log, newest first:',
      ...inWindow.slice(0, MAX_LOG_LINES).map((e) => {
        if (e.source === 'human') {
          const m = matches.get(e.id);
          return `${stamp(e.ts)} person report (note kept in the app)${m ? `; ${describeMatch(m).replace(/^Matches/, 'matches')}` : ''}`;
        }
        return `${stamp(e.ts)} ${e.deviceId || 'machine'} ${TYPE_TEXT[e.type] || e.type}${e.minDistanceM != null ? `, ${e.minDistanceM} m` : ''}`;
      }),
      inWindow.length > MAX_LOG_LINES ? `(${inWindow.length - MAX_LOG_LINES} older entries not listed)` : '',
    ].filter(Boolean);

    const jql = encodeURIComponent(`labels = nmr-zone-${z.zoneId}${projectKey ? ` AND project = ${projectKey}` : ''} ORDER BY created DESC`);
    return {
      schemaVersion: '1.0',
      id: zoneDocId(plant, z.zoneId),
      updateSequenceNumber: now,
      displayName: `Close calls: ${z.zoneId} ${z.zoneName} (Machine Witness)`,
      description: summary,
      url: `${base}/issues/?jql=${jql}`,
      createdAt: iso(createdTs || now),
      lastUpdatedAt: iso(now),
      // Everyone on this Atlassian site, as documented for ATLASSIAN_WORKSPACE. No note text is sent.
      permissions: [{ accessControls: [{ principals: [{ type: 'ATLASSIAN_WORKSPACE' }] }] }],
      'atlassian:document': {
        type: { category: 'DOCUMENT', mimeType: 'text/plain' },
        content: { mimeType: 'text/plain', text: lines.join('\n') },
        labels: ['near-miss', 'machine-witness', `zone-${z.zoneId}`, ...(z.isHotspot ? ['hotspot'] : [])],
      },
      // Not sent: kept for logging and tests.
      _meta: { zoneId: z.zoneId, entries: inWindow.length, lastTs, exposureHoursPerDay: zone.exposureHoursPerDay },
    };
  });
}

/** Strip local-only fields before sending. */
export function toGraphObject(doc) {
  const { _meta, ...rest } = doc;
  return rest;
}
