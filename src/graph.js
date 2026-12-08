// Teamwork Graph connector: sends one close-call log per zone so the data is
// searchable in Rovo Search and Rovo Chat. Nothing is sent until a site admin
// connects the connector in Atlassian Administration (Apps > Connected apps).
import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { graph } from '@forge/teamwork-graph';
import * as db from './db.js';
import { DEMO_PLANT } from './domain/plant.js';
import { DAY } from './domain/hotspots.js';
import { buildZoneDocuments, toGraphObject } from './domain/graphdocs.js';

const CONNECTION_KEY = 'graph-connection';

async function siteBaseUrl() {
  try {
    const res = await api.asApp().requestJira(route`/rest/api/3/serverInfo`);
    if (!res.ok) return null;
    const info = await res.json();
    return info.baseUrl || null;
  } catch {
    return null;
  }
}

/** graph:connector datasource.onConnectionChange (request is passed directly). */
export async function onConnectionChange(request) {
  const { action, connectionId } = request || {};
  if (!connectionId) return { success: false, message: 'No connection id.' };
  const current = await kvs.get(CONNECTION_KEY);
  if (action === 'DELETED') {
    // Atlassian removes the ingested objects itself; only forget the connection.
    if (current && current.connectionId === connectionId) await kvs.delete(CONNECTION_KEY);
    console.log('graph connector disconnected');
    return { success: true };
  }
  await kvs.set(CONNECTION_KEY, { connectionId, connectedTs: (current && current.connectedTs) || Date.now() });
  const r = await syncGraph();
  console.log('graph connector', action, JSON.stringify(r));
  return { success: true };
}

/** Push the current zone logs. Safe to call often: 10 objects, each replaced in place. */
export async function syncGraph(now = Date.now()) {
  const conn = await kvs.get(CONNECTION_KEY);
  if (!conn) return { skipped: 'not connected' };
  const [events, hotspots, config, siteUrl] = await Promise.all([db.eventsSince(now - 32 * DAY), db.listHotspots(), kvs.get('config'), siteBaseUrl()]);
  const docs = buildZoneDocuments({ plant: DEMO_PLANT, events, hotspots, now, siteUrl, projectKey: config && config.projectKey, createdTs: conn.connectedTs });
  const res = await graph.setObjects({ connectionId: conn.connectionId, objects: docs.map(toGraphObject) });
  const accepted = (res.results && res.results.accepted && res.results.accepted.length) || 0;
  const rejected = (res.results && res.results.rejected) || [];
  if (!res.success || rejected.length) {
    // Rejections carry ids and error codes only; no close-call text is logged.
    console.error('graph setObjects problem', JSON.stringify({ success: res.success, accepted, rejected: rejected.slice(0, 5), error: res.error }));
  }
  return { sent: docs.length, accepted, rejected: rejected.length, success: Boolean(res.success) };
}

export async function graphStatus() {
  const conn = await kvs.get(CONNECTION_KEY);
  return { connected: Boolean(conn), connectedTs: conn ? conn.connectedTs : null };
}
