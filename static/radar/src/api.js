// Bridge to the Forge backend. Outside Jira (plain browser, ?preview), an in-memory
// preview backend built on the same domain engine answers instead, so the UI can be
// developed and screenshotted without a site.
import { DEMO_PLANT, zoneAt } from '@domain/plant.js';
import { buildHistory, DEMO_ACTIONS, liveEvent } from '@domain/simulate.js';
import { planScan, buildDashboard, buildHotspotDetail } from '@domain/engine.js';
import { zoneStats, DAY } from '@domain/hotspots.js';

export const inForge = typeof window !== 'undefined' && window.self !== window.top && !new URLSearchParams(window.location.search).has('preview');

let bridgePromise = null;
function bridge() {
  if (!bridgePromise) bridgePromise = import('@forge/bridge');
  return bridgePromise;
}

export async function call(name, payload) {
  if (!inForge) return preview[name](payload || {});
  const { invoke } = await bridge();
  return invoke(name, payload);
}

export async function getContext() {
  if (!inForge) {
    const mode = new URLSearchParams(window.location.search).get('preview');
    if (mode === 'panel') return { moduleKey: 'nmr-hotspot-context', extension: { issue: { key: 'SAFE-3' } } };
    if (mode === 'portal') return { moduleKey: 'nmr-portal-report', extension: { request: { typeId: '99' }, location: window.location.href } };
    return { moduleKey: 'nmr-radar-page', siteUrl: 'https://example.atlassian.net', extension: { project: { id: '10000', key: 'SAFE' } } };
  }
  const { view } = await bridge();
  try {
    await view.theme.enable();
  } catch {
    /* theming is optional */
  }
  return view.getContext();
}

export async function subscribeFeed(onMessage) {
  if (!inForge) {
    previewListeners.add(onMessage);
    return () => previewListeners.delete(onMessage);
  }
  const { realtime } = await bridge();
  const sub = await realtime.subscribeGlobal('nmr-feed', (payload) => onMessage(typeof payload === 'string' ? JSON.parse(payload) : payload));
  return () => sub.unsubscribe();
}

export async function submitPortalForm(data) {
  if (!inForge) {
    window.__portalForm = data;
    return;
  }
  const { view } = await bridge();
  return view.submit(data);
}

export async function openIssue(key) {
  if (!inForge) return;
  const { router } = await bridge();
  return router.open(`/browse/${key}`);
}

export async function openRovo(prompt) {
  if (!inForge) {
    window.alert(`Rovo would open the Machine Witness Safety Brief agent with:\n\n${prompt}`);
    return true;
  }
  const { rovo } = await bridge();
  if (!(await rovo.isEnabled())) return false;
  await rovo.open({ type: 'forge', agentKey: 'safety-brief-agent', agentName: 'Machine Witness Safety Brief', prompt });
  return true;
}

// ---------------- in-memory preview backend ----------------

const previewListeners = new Set();
const emit = (m) => previewListeners.forEach((fn) => fn(m));

const state = { events: [], hotspots: [], outcomes: [], config: null, nextKey: 1, nextId: 1 };

function previewInstall() {
  const now = Date.now();
  state.events = buildHistory(DEMO_PLANT, now);
  state.hotspots = [];
  state.outcomes = [];
  state.nextKey = 1;
  state.config = { projectId: '10000', projectKey: 'SAFE', issueTypeId: '10001', installedTs: now };
  for (const a of DEMO_ACTIONS) {
    const raisedTs = now - (a.daysAgo + 2) * DAY;
    const s = zoneStats(state.events, DEMO_PLANT.zones, raisedTs).zones.find((z) => z.zoneId === a.zoneId);
    state.hotspots.push({
      id: state.nextId++,
      zoneId: a.zoneId,
      status: 'verifying',
      createdTs: raisedTs,
      issueKey: `SAFE-${state.nextKey++}`,
      machineCount: s.machine,
      humanCount: s.human,
      ratePer100h: s.ratePer100h,
      vsSite: s.vsSite,
      actionText: a.action,
      actionTs: now - a.daysAgo * DAY,
      verdict: null,
      verdictDetail: null,
    });
  }
  return { events: state.events.length, hotspotIssues: state.hotspots.map((h) => h.issueKey), project: 'SAFE' };
}

const preview = {
  getDashboard() {
    return { ...buildDashboard({ plant: DEMO_PLANT, events: state.events, hotspots: state.hotspots, config: state.config, now: Date.now(), outcomes: state.outcomes }), viewer: { isAdmin: true } };
  },
  getSetup() {
    return {
      isAdmin: true,
      config: state.config,
      ingestUrl: state.config ? 'https://example.atlassian-dev.net/x1/preview-webtrigger' : null,
      ingestSecret: state.config ? 'preview-secret-not-real-0123456789abcdef' : null,
    };
  },
  installDemo() {
    const r = previewInstall();
    emit({ kind: 'reset' });
    return r;
  },
  rotateSecret() {
    return { ok: true };
  },
  runScan() {
    const now = Date.now();
    const plan = planScan({ plant: DEMO_PLANT, events: state.events, hotspots: state.hotspots, now });
    const raised = plan.raise.map((z) => {
      const h = { id: state.nextId++, zoneId: z.zoneId, status: 'open', createdTs: now, issueKey: `SAFE-${state.nextKey++}`, machineCount: z.machine, humanCount: z.human, ratePer100h: z.ratePer100h, vsSite: z.vsSite, actionText: null, actionTs: null, verdict: null, verdictDetail: null };
      state.hotspots.push(h);
      return { zoneId: z.zoneId, issueKey: h.issueKey };
    });
    const verified = [];
    for (const v of plan.verdicts) {
      v.hotspot.verdict = v.result.verdict;
      v.hotspot.verdictDetail = v.result;
      if (v.final) {
        v.hotspot.status = v.result.verdict;
        state.outcomes.push({ hotspotId: v.hotspot.id, issueKey: v.hotspot.issueKey, zoneId: v.hotspot.zoneId, actionText: v.hotspot.actionText, actionTs: v.hotspot.actionTs, verdict: v.result.verdict, verdictDetail: v.result, verdictTs: now });
        verified.push({ zoneId: v.hotspot.zoneId, issueKey: v.hotspot.issueKey, verdict: v.result.verdict });
      }
    }
    emit({ kind: 'hotspots' });
    return { raised, verified };
  },
  simulateLive({ counter }) {
    const e = liveEvent(DEMO_PLANT, Date.now(), Number(counter) || 0);
    state.events.push(e);
    emit({ kind: 'events', zones: [e.zoneId] });
    return e;
  },
  reportNearMiss({ zoneId, x, y, note, severity }) {
    const zone = x != null ? zoneAt(DEMO_PLANT, x, y) : DEMO_PLANT.zones.find((z) => z.id === zoneId);
    if (!zone) throw new Error('Pick a point inside the floor plan.');
    const e = { id: `report-${Date.now()}`, ts: Date.now(), zoneId: zone.id, x: x ?? zone.x + zone.w / 2, y: y ?? zone.y + zone.h / 2, source: 'human', type: 'human_report', severity: severity || 2, note: note || null };
    state.events.push(e);
    emit({ kind: 'events', zones: [zone.id] });
    return { accepted: 1, inserted: 1, rejected: [] };
  },
  getPortalConfig() {
    const { id, name, width, height, zones } = DEMO_PLANT;
    return { enabled: true, plant: { id, name, width, height, zones } };
  },
  listPortals() {
    return {
      portal: state.portal || null,
      desks: [
        { id: '3', projectKey: 'FAC', projectName: 'Facilities', requestTypes: [{ id: '31', name: 'Report a hazard', issueTypeId: '10010', portalId: '3' }] },
        { id: '4', projectKey: 'HR', projectName: 'Human Resources', requestTypes: [{ id: '41', name: 'Ask a question', issueTypeId: '10011', portalId: '4' }] },
      ],
    };
  },
  enablePortal({ serviceDeskId, requestTypeId, create }) {
    state.portal = { serviceDeskId, projectKey: 'FAC', requestTypeId: create ? '99' : requestTypeId, requestTypeName: create ? 'Report a near miss' : 'Report a hazard', portalId: '3' };
    return state.portal;
  },
  getHotspotForIssue() {
    if (!state.config) previewInstall();
    let h = state.hotspots.find((x) => x.issueKey === 'SAFE-3');
    if (!h) {
      preview.runScan();
      h = state.hotspots.find((x) => x.issueKey === 'SAFE-3') || state.hotspots[0];
    }
    return buildHotspotDetail({ plant: DEMO_PLANT, hotspot: h, events: state.events, now: Date.now(), outcomes: state.outcomes, hotspots: state.hotspots });
  },
  recordAction({ actionText }) {
    const h = state.hotspots.find((x) => x.issueKey === 'SAFE-3') || state.hotspots[0];
    Object.assign(h, { status: 'verifying', actionText, actionTs: Date.now(), verdict: 'monitoring', verdictDetail: null });
    emit({ kind: 'hotspots' });
    return h;
  },
};

// Preview starts with the demo site installed unless ?empty is given.
if (typeof window !== 'undefined' && !inForge && !new URLSearchParams(window.location.search).has('empty')) previewInstall();
