// Forge entry points. Manifest handlers point at the exports in this file.
import ResolverModule from '@forge/resolver';
import api, { route, webTrigger } from '@forge/api';

// @forge/resolver is CommonJS with an __esModule default; unwrap it for both bundled and plain Node ESM.
const Resolver = ResolverModule.default || ResolverModule;
import * as service from './service.js';
import { verify, header } from './domain/signing.js';

// ---------------- UI resolvers ----------------

const resolver = new Resolver();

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

function projectIdFrom(context) {
  const ext = (context && context.extension) || {};
  return (ext.project && ext.project.id) || null;
}

async function requireAdmin(context) {
  const projectId = projectIdFrom(context);
  if (!(await canAdminProject(projectId))) throw new Error('Only project administrators can do this.');
  return projectId;
}

resolver.define('getDashboard', async () => service.dashboard());

resolver.define('getSetup', async ({ context }) => {
  const projectId = projectIdFrom(context);
  const isAdmin = await canAdminProject(projectId);
  const config = await service.getConfig();
  if (!isAdmin) return { isAdmin, config };
  const secret = await service.readIngestSecret();
  const url = config ? await webTrigger.getUrl('ingest') : null;
  return { isAdmin, config, ingestUrl: url, ingestSecret: secret };
});

resolver.define('installDemo', async ({ context }) => {
  const projectId = await requireAdmin(context);
  return service.installDemo({ projectId });
});

resolver.define('rotateSecret', async ({ context }) => {
  await requireAdmin(context);
  await service.getIngestSecret({ rotate: true });
  return { ok: true };
});

resolver.define('runScan', async () => service.scan());

resolver.define('simulateLive', async ({ payload, context }) => {
  await requireAdmin(context);
  return service.simulateLive(payload && payload.counter);
});

resolver.define('reportNearMiss', async ({ payload }) => service.reportNearMiss(payload || {}));

resolver.define('getHotspotForIssue', async ({ context }) => {
  const issue = (context.extension && context.extension.issue) || {};
  return service.hotspotDetail({ issueKey: issue.key, issueId: issue.id });
});

resolver.define('recordAction', async ({ payload, context }) => {
  const issue = (context.extension && context.extension.issue) || {};
  // Only the work item the panel is rendered on; never a key from the payload.
  return service.recordAction({ issueKey: issue.key, actionText: payload && payload.actionText });
});

export const handler = resolver.getDefinitions();

// ---------------- Ingest web trigger (static responses) ----------------

export async function ingest(request) {
  try {
    if (request.method !== 'POST') return { outputKey: 'bad-request' };
    const secret = await service.readIngestSecret();
    const problem = verify(secret, request.headers, request.body);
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

// ---------------- Scheduled scan ----------------

export async function scheduledScan() {
  const r = await service.scan();
  console.log('scan', JSON.stringify(r));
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

export async function actionListHotspots() {
  return service.listHotspotSummaries();
}

export async function actionCheckEffectiveness(payload) {
  if (!(await userCanSee(payload.workItem))) return { error: `Work item ${payload.workItem} was not found or you cannot view it.` };
  const d = await service.hotspotDetail({ issueKey: payload.workItem });
  if (!d) return { error: `No Near-Miss Radar hotspot is linked to ${payload.workItem}.` };
  if (!d.live) return { workItem: payload.workItem, verdict: 'no_action_recorded', reason: 'No corrective action has been recorded yet.' };
  return { workItem: payload.workItem, zone: `${d.zone.id} ${d.zone.name}`, action: d.hotspot.actionText, ...d.live };
}

export async function actionRecordAction(payload) {
  if (!(await userCanSee(payload.workItem))) return { error: `Work item ${payload.workItem} was not found or you cannot view it.` };
  const h = await service.recordAction({ issueKey: payload.workItem, actionText: payload.action });
  return { workItem: h.issueKey, status: h.status, action: h.actionText, note: 'Verification window started (14 days).' };
}
