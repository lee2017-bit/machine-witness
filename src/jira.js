// Jira REST calls made as the app (scheduled scans have no user).
import api, { route } from '@forge/api';

const PROPERTY_KEY = 'near-miss-radar';

async function jiraAsUser(path, init = {}) {
  const res = await api.asUser().requestJira(path, {
    ...init,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Jira ${res.status}: ${text.slice(0, 300)}`);
  }
  return res.status === 204 ? null : res.json();
}

async function jira(path, init = {}) {
  const res = await api.asApp().requestJira(path, {
    ...init,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Jira ${res.status}: ${text.slice(0, 300)}`);
  }
  return res.status === 204 ? null : res.json();
}

export async function getProject(projectIdOrKey) {
  return jira(route`/rest/api/3/project/${projectIdOrKey}`);
}

/** Prefer an issue type called Task, else any standard (non-subtask) type. */
export function pickIssueType(project) {
  const types = (project.issueTypes || []).filter((t) => !t.subtask);
  return types.find((t) => /^task$/i.test(t.name)) || types.find((t) => /^(bug|story)$/i.test(t.name)) || types[0] || null;
}

const text = (t, marks) => ({ type: 'text', text: t, ...(marks ? { marks } : {}) });
const para = (...content) => ({ type: 'paragraph', content });
const bullets = (items) => ({
  type: 'bulletList',
  content: items.map((i) => ({ type: 'listItem', content: [para(text(i))] })),
});

export function hotspotDescription(zone, stats, windowDays) {
  return {
    type: 'doc',
    version: 1,
    content: [
      para(
        text('Machine Witness flagged '),
        text(`${zone.id} ${zone.name}`, [{ type: 'strong' }]),
        text(` as a near-miss hotspot over the last ${windowDays} days.`),
      ),
      bullets([
        `Machines logged ${stats.machine} close calls; people reported ${stats.human}.`,
        ...(stats.human ? [`Person reports that match a machine event (same spot, shortly before): ${stats.corroborated || 0} of ${stats.human}.`] : []),
        `Rate: ${stats.ratePer100h} per 100 exposure hours (${stats.vsSite}x the site median).`,
        `Severe (under 0.8 m or protective stop): ${stats.severe}.`,
      ]),
      para(
        text('Next step: record a corrective action in the Machine Witness panel on this work item. The app compares the 14 days before and after it and reports whether the fix measurably worked.'),
      ),
    ],
  };
}

export async function createHotspotIssue({ projectId, issueTypeId, zone, stats, windowDays, hotspotId }) {
  const body = {
    fields: {
      project: { id: String(projectId) },
      issuetype: { id: String(issueTypeId) },
      summary: `Near-miss hotspot: ${zone.id} ${zone.name} (${stats.machine} machine / ${stats.human} reported, ${windowDays}d)`,
      description: hotspotDescription(zone, stats, windowDays),
      labels: ['near-miss-hotspot', `nmr-zone-${zone.id}`],
    },
    properties: [{ key: PROPERTY_KEY, value: { hotspotId, zoneId: zone.id } }],
  };
  return jira(route`/rest/api/3/issue`, { method: 'POST', body: JSON.stringify(body) });
}

export async function addComment(issueKey, paragraphs) {
  const body = { body: { type: 'doc', version: 1, content: paragraphs.map((p) => para(text(p))) } };
  return jira(route`/rest/api/3/issue/${issueKey}/comment`, { method: 'POST', body: JSON.stringify(body) });
}

export async function addLabels(issueKey, labels) {
  const body = { update: { labels: labels.map((l) => ({ add: l })) } };
  return jira(route`/rest/api/3/issue/${issueKey}`, { method: 'PUT', body: JSON.stringify(body) });
}

/** Move the issue to the first transition whose target is in the given status category ("new", "indeterminate", "done"). */
export async function transitionToCategory(issueKey, categoryKey) {
  const data = await jira(route`/rest/api/3/issue/${issueKey}/transitions`);
  const t = (data.transitions || []).find((x) => x.to && x.to.statusCategory && x.to.statusCategory.key === categoryKey);
  if (!t) return false;
  await jira(route`/rest/api/3/issue/${issueKey}/transitions`, { method: 'POST', body: JSON.stringify({ transition: { id: t.id } }) });
  return true;
}

export async function getIssueProperty(issueIdOrKey, key) {
  const res = await api.asApp().requestJira(route`/rest/api/3/issue/${issueIdOrKey}/properties/${key}`, { headers: { Accept: 'application/json' } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Jira ${res.status} reading issue property`);
  const data = await res.json();
  return data.value;
}

/** Service desks and their request types the current admin can see. */
export async function listServiceDesks() {
  const desks = await jiraAsUser(route`/rest/servicedeskapi/servicedesk?limit=50`);
  const out = [];
  for (const d of desks.values || []) {
    const types = await jiraAsUser(route`/rest/servicedeskapi/servicedesk/${d.id}/requesttype?limit=100`);
    out.push({
      id: d.id,
      projectKey: d.projectKey,
      projectName: d.projectName,
      requestTypes: (types.values || []).map((t) => ({ id: t.id, name: t.name, issueTypeId: t.issueTypeId, portalId: t.portalId })),
    });
  }
  return out;
}

export async function createReportRequestType(serviceDeskId, issueTypeId) {
  return jiraAsUser(route`/rest/servicedeskapi/servicedesk/${serviceDeskId}/requesttype`, {
    method: 'POST',
    headers: { 'X-ExperimentalApi': 'opt-in' },
    body: JSON.stringify({
      issueTypeId: String(issueTypeId),
      name: 'Report a near miss',
      description: 'Tell us about a close call between people, forklifts or robots. Anonymous is fine.',
      helpText: 'Tap where it happened on the floor plan. Do not include names. For an injury or immediate danger, follow the site emergency procedure.',
    }),
  });
}
