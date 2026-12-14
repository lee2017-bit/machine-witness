// Forge entry points. Manifest handlers point at the exports in this file.
import ResolverModule from '@forge/resolver';
import api, { route, webTrigger, getAppContext } from '@forge/api';

// @forge/resolver is CommonJS with an __esModule default; unwrap it for both bundled and plain Node ESM.
const Resolver = ResolverModule.default || ResolverModule;
import * as service from './service.js';
import * as jira from './jira.js';
import { onConnectionChange, syncGraph, graphStatus } from './graph.js';
import { verify, verifyAny, header } from './domain/signing.js';

// ---------------- UI resolvers ----------------

const resolver = new Resolver();

// The project page and issue panel are licensed-only surfaces; refuse anything else.
function requireLicensed(context) {
  const t = context && context.accountType;
  if (t && t !== 'licensed') throw new Error('Not available.');
}

function define(name, fn) {
  resolver.define(name, async (req) => {
    requireLicensed(req.context);
    return fn(req);
  });
}

async function canAdminProject(projectId) {
  if (!projectId) return false;
  const res = await api
    .asUser()
    .requestJira(route`/rest/api/3/mypermissions?projectId=${projectId}&permissions=ADMINISTER_PROJECTS,ADMINISTER`);
  if (!res.ok) return false;
  const data = await res.json();
  const p = data.permissions || {};
  return Boolean((p.ADMINISTER_PROJECTS && p.ADMINISTER_PROJECTS.havePermission) || (p.ADMINISTER && p.ADMINISTER.havePermission));
}

// The app writes comments as itself, so the person asking must be allowed to comment on that work item.
async function canComment(issueKey) {
  if (!issueKey || !/^[A-Z][A-Z0-9_]+-\d+$/.test(String(issueKey))) return false;
  const res = await api.asUser().requestJira(route`/rest/api/3/mypermissions?issueKey=${issueKey}&permissions=ADD_COMMENTS`);
  if (!res.ok) return false;
  const data = await res.json();
  return Boolean(data.permissions && data.permissions.ADD_COMMENTS && data.permissions.ADD_COMMENTS.havePermission);
}

function projectIdFrom(context) {
  const ext = (context && context.extension) || {};
  return (ext.project && ext.project.id) || null;
}

async function requireAdmin(context) {
  const projectId = projectIdFrom(context);
  if (!(await canAdminProject(projectId))) throw new Error('Only project administrators can do this.');
  return projectId;
}

define('getDashboard', async ({ context }) => {
  const projectId = projectIdFrom(context);
  const [config, isAdmin] = await Promise.all([service.getConfig(), canAdminProject(projectId)]);
  // Near-miss data belongs to the project it was set up in; other projects only see where it lives.
  if (config && projectId && String(config.projectId) !== String(projectId)) {
    return { elsewhere: { projectKey: config.projectKey }, viewer: { isAdmin } };
  }
  const d = await service.dashboard();
  return { ...d, viewer: { isAdmin } };
});

define('getSetup', async ({ context }) => {
  const projectId = projectIdFrom(context);
  const isAdmin = await canAdminProject(projectId);
  const config = await service.getConfig();
  if (!isAdmin) return { isAdmin, config };
  const secret = await service.readIngestSecret();
  const url = config ? await webTrigger.getUrl('ingest') : null;
  return { isAdmin, config, ingestUrl: url, ingestSecret: secret };
});

define('installDemo', async ({ context }) => {
  const projectId = await requireAdmin(context);
  return service.installDemo({ projectId });
});

define('rotateSecret', async ({ context }) => {
  await requireAdmin(context);
  await service.getIngestSecret({ rotate: true });
  return { ok: true };
});

define('runScan', async ({ context }) => {
  await requireAdmin(context);
  return service.scan();
});

define('simulateLive', async ({ payload, context }) => {
  await requireAdmin(context);
  return service.simulateLive(payload && payload.counter);
});

define('reportNearMiss', async ({ payload }) => service.reportNearMiss(payload || {}));

define('getHotspotForIssue', async ({ context }) => {
  const issue = (context.extension && context.extension.issue) || {};
  return service.hotspotDetail({ issueKey: issue.key, issueId: issue.id });
});

define('recordAction', async ({ payload, context }) => {
  const issue = (context.extension && context.extension.issue) || {};
  // Only the work item the panel is rendered on; never a key from the payload.
  if (!(await canComment(issue.key))) throw new Error('You need permission to comment on this work item.');
  return service.recordAction({ issueKey: issue.key, actionText: payload && payload.actionText });
});

// ----- worker reporting through the JSM customer portal (admin side) -----

define('listPortals', async ({ context }) => {
  await requireAdmin(context);
  const [desks, config] = await Promise.all([jira.listServiceDesks(), service.getConfig()]);
  return { desks, portal: (config && config.portal) || null };
});

define('enablePortal', async ({ payload, context }) => {
  await requireAdmin(context);
  const desks = await jira.listServiceDesks();
  const desk = desks.find((d) => String(d.id) === String(payload.serviceDeskId));
  if (!desk) throw new Error('Service desk not found or not visible to you.');
  let type = desk.requestTypes.find((t) => String(t.id) === String(payload.requestTypeId));
  if (!type && payload.create) {
    const base = desk.requestTypes[0];
    if (!base) throw new Error('This service desk has no request types to copy an issue type from.');
    const created = await jira.createReportRequestType(desk.id, base.issueTypeId);
    type = { id: created.id, name: created.name, portalId: created.portalId || base.portalId };
  }
  if (!type) throw new Error('Pick a request type.');
  return service.setPortal({ serviceDeskId: desk.id, projectKey: desk.projectKey, requestTypeId: type.id, requestTypeName: type.name, portalId: type.portalId });
});

export const handler = resolver.getDefinitions();

// ---------------- Portal resolver (anonymous-capable) ----------------
// The portal panel allows anonymous, customer and unlicensed users, so it gets its own resolver
// function that exposes exactly one read: the floor plan, and only for the enabled request type.
// None of the site's events, hotspots or settings are reachable from it.

const portalResolver = new Resolver();
portalResolver.define('getPortalConfig', async ({ context }) => {
  const req = (context.extension && context.extension.request) || {};
  return service.portalPanelConfig(req.typeId);
});
export const portalHandler = portalResolver.getDefinitions();

// ---------------- Trigger: issue created (portal reports) ----------------

// The portal panel's view.submit() data is stored under an issue property named after the UUID
// part of this app's id. Read it at runtime so a copy of the app (for example a Marketplace
// listing and a separate judge-install app) works without code changes.
function appUuid() {
  const id = getAppContext().appAri.appId;
  return String(id).split('/').pop();
}

export async function onIssueCreated(event) {
  try {
    const r = await service.handleIssueCreated(event, appUuid());
    if (!r.skipped) console.log('portal-report', JSON.stringify(r));
  } catch (err) {
    console.error('portal report failed', err && err.message);
  }
}

// ---------------- Ingest web trigger (static responses) ----------------

export async function ingest(request) {
  try {
    if (request.method !== 'POST') return { outputKey: 'bad-request' };
    // The per-site secret from the Setup tab; in development also the operator secret.
    const secrets = [await service.readIngestSecret(), process.env.NMR_OPS_SECRET];
    const problem = verifyAny(secrets, request.headers, request.body);
    if (problem) {
      console.warn('ingest rejected:', problem);
      return { outputKey: 'unauthorized' };
    }
    let body;
    try {
      body = JSON.parse(request.body || '{}');
    } catch {
      return { outputKey: 'bad-request' };
    }
    const events = Array.isArray(body.events) ? body.events : [body];
    const format = header(request.headers, 'x-nmr-format') || (request.queryParameters && request.queryParameters.format && request.queryParameters.format[0]) || null;
    const result = await service.ingest(events, format);
    if (result.rejected.length) console.warn('ingest rejected events', JSON.stringify(result.rejected.slice(0, 5)));
    return { outputKey: result.accepted ? 'accepted' : 'bad-request' };
  } catch (err) {
    console.error('ingest failed', err && err.message);
    return { outputKey: 'error' };
  }
}

// ---------------- Teamwork Graph connector ----------------

export async function graphConnectionChange(request) {
  return onConnectionChange(request);
}

// ---------------- Scheduled scan ----------------

export async function scheduledScan() {
  const r = await service.scan(Date.now(), { scheduled: true });
  console.log('scan', JSON.stringify(r));
}

// ---------------- Operator web trigger (development only) ----------------
// Lets the developer run the same operations as the UI buttons from a terminal, signed with
// NMR_OPS_SECRET (an encrypted Forge variable set only in the development environment).
// Without that variable every request is refused, so production installs are unaffected.
// Responses are static (no egress); results are written to the app logs.

const OPS = {
  status: async () => {
    const d = await service.dashboard();
    return { config: d.config, events30d: d.events.length, hotspots: d.hotspots.map((h) => [h.issueKey, h.zoneId, h.status]) };
  },
  'install-demo': (b) => service.installDemo({ projectId: b.project }),
  scan: () => service.scan(),
  'graph-sync': () => syncGraph(),
  'graph-status': () => graphStatus(),
  'record-action': (b) => service.recordAction({ issueKey: b.issueKey, actionText: b.actionText }),
  brief: () => service.safetyBrief(),
  hotspots: () => service.listHotspotSummaries(),
  zone: (b) => service.zoneHistory({ zoneId: b.zone, days: b.days }),
  'set-portal': (b) => service.setPortal(b.portal),
  check: async (b) => {
    const d = await service.hotspotDetail({ issueKey: b.issueKey });
    return d && { hotspot: d.hotspot, live: d.live, stats: d.stats };
  },
};

export async function ops(request) {
  try {
    const secret = process.env.NMR_OPS_SECRET;
    if (!secret) return { outputKey: 'unauthorized' };
    const problem = verify(secret, request.headers, request.body);
    if (problem) {
      console.warn('ops rejected:', problem);
      return { outputKey: 'unauthorized' };
    }
    const body = JSON.parse(request.body || '{}');
    const fn = OPS[body.op];
    if (!fn) return { outputKey: 'bad-request' };
    const result = await fn(body);
    console.log('ops-result', body.op, JSON.stringify(result).slice(0, 6000));
    return { outputKey: 'ok' };
  } catch (err) {
    console.error('ops failed', err && err.message);
    return { outputKey: 'error' };
  }
}

// ---------------- Rovo actions (also exposed as MCP tools) ----------------

// Actions run for a signed-in user; refuse work items that user cannot see.
async function userCanSee(issueKey) {
  if (!issueKey || !/^[A-Z][A-Z0-9_]+-\d+$/.test(String(issueKey))) return false;
  const res = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary`);
  return res.ok;
}

export async function actionSafetyBrief() {
  return service.safetyBrief();
}

export async function actionZoneHistory(payload) {
  return service.zoneHistory({ zoneId: payload.zone, days: payload.days });
}

export async function actionFixRecord(payload) {
  return service.fixRecord({ zone: payload && payload.zone ? String(payload.zone) : null });
}

export async function actionListHotspots() {
  return service.listHotspotSummaries();
}

export async function actionCheckEffectiveness(payload) {
  if (!(await userCanSee(payload.workItem))) return { error: `Work item ${payload.workItem} was not found or you cannot view it.` };
  const d = await service.hotspotDetail({ issueKey: payload.workItem });
  if (!d) return { error: `No Machine Witness hotspot is linked to ${payload.workItem}.` };
  if (!d.live) return { workItem: payload.workItem, verdict: 'no_action_recorded', reason: 'No corrective action has been recorded yet.' };
  return { workItem: payload.workItem, zone: `${d.zone.id} ${d.zone.name}`, action: d.hotspot.actionText, ...d.live };
}

export async function actionRecordAction(payload) {
  if (!(await canComment(payload.workItem))) return { error: `Work item ${payload.workItem} was not found, or you cannot comment on it.` };
  const h = await service.recordAction({ issueKey: payload.workItem, actionText: payload.action });
  return { workItem: h.issueKey, status: h.status, action: h.actionText, note: 'Verification window started (14 days).' };
}
