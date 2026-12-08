import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Floorplan, { Legend } from './Floorplan.jsx';
import { call, subscribeFeed, openIssue, openRovo } from './api.js';
import { VerdictLozenge, StatusLozenge, timeAgo, Button, Empty, Banner } from './ui.jsx';

const TABS = [
  ['radar', 'Radar'],
  ['hotspots', 'Hotspots'],
  ['report', 'Report a near miss'],
  ['setup', 'Setup'],
];

export default function RadarPage({ context }) {
  const [tab, setTab] = useState('radar');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [freshIds, setFreshIds] = useState(() => new Set());
  const [notice, setNotice] = useState(null);
  const knownIds = useRef(new Set());

  const load = useCallback(async () => {
    try {
      const d = await call('getDashboard');
      const fresh = new Set();
      if (knownIds.current.size) for (const e of d.events) if (!knownIds.current.has(e.id)) fresh.add(e.id);
      knownIds.current = new Set(d.events.map((e) => e.id));
      if (fresh.size) {
        setFreshIds(fresh);
        setTimeout(() => setFreshIds(new Set()), 6000);
      }
      setData(d);
      setError(null);
    } catch (e) {
      setError(e.message || String(e));
    }
  }, []);

  useEffect(() => {
    load();
    let unsub = null;
    let timer = null;
    const debounced = () => {
      clearTimeout(timer);
      timer = setTimeout(load, 300);
    };
    subscribeFeed(debounced)
      .then((u) => (unsub = u))
      .catch(() => {
        // Realtime unavailable: fall back to polling.
        const id = setInterval(load, 10000);
        unsub = () => clearInterval(id);
      });
    return () => {
      clearTimeout(timer);
      if (unsub) unsub();
    };
  }, [load]);

  if (error && !data) return <Banner tone="danger" title="Machine Witness could not load">{error}</Banner>;
  if (!data) return <Skeleton />;
  if (data.elsewhere) {
    return (
      <div className="page">
        <Empty title="Machine Witness lives in another project">
          This site's Machine Witness radar is set up in project {data.elsewhere.projectKey}. Open it there
          {data.viewer && data.viewer.isAdmin ? ', or reinstall the demo site from this project to move it here.' : '.'}
        </Empty>
        {data.viewer && data.viewer.isAdmin ? <SetupTab siteUrl={context && context.siteUrl} zones={[]} onInstalled={() => load()} /> : null}
      </div>
    );
  }

  const configured = Boolean(data.config);

  return (
    <div className="page">
      <Header data={data} onNotice={setNotice} reload={load} configured={configured} />
      {notice ? (
        <Banner tone={notice.tone} title={notice.title} onClose={() => setNotice(null)}>
          {notice.body}
        </Banner>
      ) : null}
      {configured ? <HowItWorks /> : null}
      <nav className="tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>
            {label}
            {k === 'hotspots' && data.hotspots.length ? <span className="count">{data.hotspots.length}</span> : null}
          </button>
        ))}
      </nav>
      {!configured && tab !== 'setup' ? (
        <Empty title="No site data yet" action={<Button appearance="primary" onClick={() => setTab('setup')}>Open setup</Button>}>
          Install the demo site to explore Machine Witness with 45 days of realistic data, or connect your own AMR fleet and forklift sensors.
        </Empty>
      ) : null}
      {configured && tab === 'radar' ? <RadarTab data={data} freshIds={freshIds} /> : null}
      {configured && tab === 'hotspots' ? <HotspotsTab data={data} /> : null}
      {configured && tab === 'report' ? <ReportTab data={data} onDone={(n) => { setNotice(n); load(); }} /> : null}
      {tab === 'setup' ? <SetupTab siteUrl={context && context.siteUrl} zones={data.plant.zones} onInstalled={(n) => { setNotice(n); load(); setTab('radar'); }} /> : null}
    </div>
  );
}

function Header({ data, onNotice, reload, configured }) {
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState(false);
  const counter = useRef(0);
  const zones = data.stats.zones;
  const total = zones.reduce((s, z) => s + z.total, 0);
  const machine = zones.reduce((s, z) => s + z.machine, 0);
  const human = total - machine;
  const open = data.hotspots.filter((h) => h.status === 'open' || h.status === 'not_effective').length;
  const verified = data.hotspots.filter((h) => h.status === 'effective').length;

  useEffect(() => {
    if (!live) return undefined;
    let stopped = false;
    const tick = async () => {
      if (stopped) return;
      try {
        await call('simulateLive', { counter: ++counter.current });
      } catch (e) {
        setLive(false);
        onNotice({ tone: 'warning', title: 'Simulation stopped', body: e.message });
        return;
      }
      if (counter.current % 20 === 0) setLive(false);
      else setTimeout(tick, 1600);
    };
    tick();
    return () => {
      stopped = true;
    };
  }, [live, onNotice]);

  async function scan() {
    setBusy(true);
    try {
      const r = await call('runScan');
      const parts = [];
      for (const x of r.raised || []) parts.push(`New hotspot ${x.zoneId} → ${x.issueKey}`);
      for (const x of r.verified || []) parts.push(`${x.issueKey} (${x.zoneId}): ${x.verdict === 'effective' ? 'verified effective, closed' : 'not effective, reopened'}`);
      onNotice({ tone: parts.length ? 'success' : 'info', title: parts.length ? 'Scan complete' : 'Scan complete: nothing new', body: parts.length ? <ul>{parts.map((p) => <li key={p}>{p}</li>)}</ul> : 'No zone crossed the hotspot threshold and no action has a final verdict yet.' });
      await reload();
    } catch (e) {
      onNotice({ tone: 'danger', title: 'Scan failed', body: e.message });
    } finally {
      setBusy(false);
    }
  }

  async function ask() {
    const ok = await openRovo('Prepare Monday\'s toolbox talk from the last 30 days of near misses.');
    if (!ok) onNotice({ tone: 'info', title: 'Rovo is not enabled on this site', body: 'The same facts are available on the Hotspots tab and through the Machine Witness MCP tools.' });
  }

  return (
    <header className="header">
      <div className="title">
        <h1>Machine Witness</h1>
        <p>{data.plant.name} · last {data.stats.windowDays} days</p>
      </div>
      {configured ? (
        <div className="actions">
          <Button onClick={ask}>Ask Safety Brief</Button>
          {data.viewer && data.viewer.isAdmin ? (
            <>
              <Button onClick={() => setLive((v) => !v)} appearance={live ? 'warning' : 'default'}>
                {live ? 'Stop shift simulation' : 'Simulate shift'}
              </Button>
              <Button appearance="primary" onClick={scan} disabled={busy}>
                {busy ? 'Scanning…' : 'Run hotspot scan'}
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
      {configured ? (
        <div className="kpis">
          <Kpi label="Close calls" value={total} sub={`${data.stats.siteMedianPer100h} per 100 h median`} />
          <Kpi label="Logged by machines" value={machine} sub={`people reported ${human}`} emphasis={machine > human * 3} />
          <Kpi label="Open hotspots" value={open} sub="need an action" />
          <Kpi label="Fixes verified" value={verified} sub="by before/after rate test" />
        </div>
      ) : null}
    </header>
  );
}

function Skeleton() {
  return (
    <div className="page" aria-busy="true" aria-label="Loading Machine Witness">
      <div className="sk sk-title" />
      <div className="kpis">{[0, 1, 2, 3].map((i) => <div key={i} className="sk sk-kpi" />)}</div>
      <div className="radar-grid" style={{ marginTop: 16 }}>
        <div className="sk sk-plan" />
        <div className="sk sk-side" />
      </div>
    </div>
  );
}

const HOW_KEY = 'nmr-how-dismissed';
function HowItWorks() {
  const [hidden, setHidden] = useState(() => {
    try {
      return window.localStorage.getItem(HOW_KEY) === '1';
    } catch {
      return false;
    }
  });
  if (hidden) return null;
  const close = () => {
    setHidden(true);
    try {
      window.localStorage.setItem(HOW_KEY, '1');
    } catch {
      /* private mode */
    }
  };
  return (
    <section className="how" aria-label="How Machine Witness works">
      <ol>
        <li><b>Collect</b><span>Robots and forklifts log close calls automatically. People report the rest in a few taps, anonymously.</span></li>
        <li><b>Find</b><span>Zones with 8+ close calls at twice the site rate become hotspot work items, with the evidence attached.</span></li>
        <li><b>Fix and verify</b><span>Record the fix. After 14 days an exact rate test closes the work item or reopens it.</span></li>
      </ol>
      <button className="banner-close" aria-label="Hide how it works" onClick={close}>×</button>
    </section>
  );
}

function Kpi({ label, value, sub, emphasis }) {
  return (
    <div className={`kpi${emphasis ? ' emphasis' : ''}`}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-sub">{sub}</div>
    </div>
  );
}

function RadarTab({ data, freshIds }) {
  const [focus, setFocus] = useState(null);
  const zones = data.stats.zones;
  return (
    <div className="radar-grid">
      <section className="card plan-card">
        <div className="card-head">
          <h2>Floor plan</h2>
          <Legend />
        </div>
        <Floorplan plant={data.plant} zoneStats={zones} events={data.events} freshIds={freshIds} highlightZone={focus} />
      </section>
      <section className="card">
        <div className="card-head">
          <h2>Zones by risk</h2>
          <span className="muted">per 100 exposure hours</span>
        </div>
        <table className="zones">
          <thead>
            <tr>
              <th>Zone</th>
              <th className="num">Machines</th>
              <th className="num">People</th>
              <th className="num">Rate</th>
              <th className="num">vs site</th>
            </tr>
          </thead>
          <tbody>
            {zones.map((z) => (
              <tr key={z.zoneId} className={`${z.isHotspot ? 'hot' : ''}${focus === z.zoneId ? ' sel' : ''}`} onMouseEnter={() => setFocus(z.zoneId)} onMouseLeave={() => setFocus(null)}>
                <td>
                  <b>{z.zoneId}</b> <span className="zname">{z.zoneName}</span>
                </td>
                <td className="num">{z.machine}</td>
                <td className={`num${z.machine >= 5 && z.reportingGap >= 5 ? ' gap' : ''}`}>{z.human}</td>
                <td className="num">{z.ratePer100h}</td>
                <td className="num">{z.vsSite != null ? `${z.vsSite}x` : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="card-head feed-head">
          <h2>Latest close calls</h2>
        </div>
        <ul className="feed">
          {data.latest.map((e) => (
            <li key={e.id} className={freshIds.has(e.id) ? 'fresh' : ''}>
              <span className={`dot ${e.source}`} />
              <span className="feed-main">
                <b>{e.zoneId}</b> {label(e)}
                {e.note ? <span className="note">“{e.note}”</span> : null}
              </span>
              <span className="muted">{timeAgo(e.ts, data.now)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function label(e) {
  if (e.source === 'human') return 'reported by a person';
  const who = e.deviceId || (e.type === 'proximity_alert' ? 'forklift' : 'robot');
  const what = e.type === 'protective_stop' ? 'protective stop' : e.type === 'proximity_alert' ? 'pedestrian proximity' : 'hard brake';
  return `${what} · ${who}${e.minDistanceM != null ? ` · ${e.minDistanceM} m` : ''}`;
}

function HotspotsTab({ data }) {
  if (!data.hotspots.length) return <Empty title="No hotspots yet">Run a hotspot scan once a zone has 8+ close calls at twice the site rate.</Empty>;
  const zoneName = (id) => (data.plant.zones.find((z) => z.id === id) || {}).name;
  return (
    <div className="hotspot-list">
      {data.hotspots.map((h) => {
        const v = h.liveVerdict || h.verdictDetail;
        return (
          <article key={h.id} className="card hotspot">
            <div className="hs-head">
              <button className="link" onClick={() => openIssue(h.issueKey)}>{h.issueKey}</button>
              <h3>
                {h.zoneId} {zoneName(h.zoneId)}
              </h3>
              <StatusLozenge status={h.status} />
            </div>
            <p className="hs-facts">
              Raised {timeAgo(h.createdTs, data.now)} · machines logged <b>{h.machineCount}</b>, people reported <b>{h.humanCount}</b> · {h.ratePer100h} per 100 h ({h.vsSite}x site)
            </p>
            {h.actionText ? (
              <div className="hs-action">
                <div className="muted">Corrective action · {timeAgo(h.actionTs, data.now)}</div>
                <div>{h.actionText}</div>
              </div>
            ) : (
              <div className="hs-action muted">No corrective action recorded yet. Open the work item to record one.</div>
            )}
            {v ? (
              <div className="hs-verdict">
                <VerdictLozenge verdict={v.verdict} />
                <span>{v.reason}</span>
                <BeforeAfter v={v} />
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}

export function BeforeAfter({ v }) {
  // Before a week of after-action data there is no meaningful "after" rate or p-value yet.
  const early = v.afterDays != null && v.afterDays < 7;
  const max = Math.max(v.beforeRatePer100h, early ? 0 : v.afterRatePer100h, 0.01);
  return (
    <div className="ba" aria-label={`Before ${v.beforeRatePer100h}, after ${v.afterRatePer100h} per 100 hours`}>
      <div className="ba-row">
        <span>Before</span>
        <div className="ba-bar"><i style={{ width: `${(v.beforeRatePer100h / max) * 100}%` }} className="before" /></div>
        <span className="num">{v.beforeRatePer100h}</span>
      </div>
      <div className="ba-row">
        <span>After</span>
        <div className="ba-bar"><i style={{ width: early ? '0%' : `${(v.afterRatePer100h / max) * 100}%` }} className="after" /></div>
        <span className="num">{early ? '–' : v.afterRatePer100h}</span>
      </div>
      <div className="muted small">
        close calls per 100 exposure hours · {early ? `day ${v.afterDays} of ${v.windowDays || 14}, verdict from day 7` : v.pValue < 0.001 ? 'p < 0.001' : `p = ${v.pValue}`}
      </div>
    </div>
  );
}

function ReportTab({ data, onDone }) {
  const [pick, setPick] = useState(null);
  const [note, setNote] = useState('');
  const [severity, setSeverity] = useState(2);
  const [busy, setBusy] = useState(false);
  const zone = useMemo(() => {
    if (!pick) return null;
    return [...data.plant.zones].filter((z) => pick.x >= z.x && pick.x <= z.x + z.w && pick.y >= z.y && pick.y <= z.y + z.h).sort((a, b) => a.w * a.h - b.w * b.h)[0] || null;
  }, [pick, data.plant]);

  async function submit(e) {
    e.preventDefault();
    if (!zone) return;
    setBusy(true);
    try {
      await call('reportNearMiss', { x: pick.x, y: pick.y, note, severity });
      onDone({ tone: 'success', title: 'Thank you. Your report is on the radar.', body: `Logged anonymously in ${zone.id} ${zone.name}.` });
      setPick(null);
      setNote('');
    } catch (err) {
      onDone({ tone: 'danger', title: 'Report not saved', body: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="report-grid">
      <section className="card">
        <div className="card-head">
          <h2>1. Tap where it happened</h2>
        </div>
        <Floorplan plant={data.plant} zoneStats={data.stats.zones} events={[]} onPick={setPick} pick={pick} />
      </section>
      <form className="card report-form" onSubmit={submit}>
        <div className="card-head">
          <h2>2. What happened?</h2>
        </div>
        <div className="field">
          <span className="label">Location</span>
          <div className={zone ? '' : 'muted'}>{zone ? `${zone.id} ${zone.name}` : 'Tap the floor plan'}</div>
        </div>
        <label className="field">
          <span className="label">How close was it?</span>
          <select value={severity} onChange={(e) => setSeverity(Number(e.target.value))}>
            <option value={1}>Uncomfortable</option>
            <option value={2}>Close call</option>
            <option value={3}>Very close: had to jump or stop</option>
          </select>
        </label>
        <label className="field">
          <span className="label">Short description (optional)</span>
          <textarea rows={4} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Forklift came round the corner fast…" />
        </label>
        <p className="muted small">Reports are anonymous. Do not include names. For an injury or immediate danger, follow your site emergency procedure.</p>
        <Button appearance="primary" type="submit" disabled={!zone || busy}>
          {busy ? 'Sending…' : 'Send report'}
        </Button>
      </form>
    </div>
  );
}

function SetupTab({ onInstalled, siteUrl, zones }) {
  const [setup, setSetup] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [err, setErr] = useState(null);

  const load = useCallback(() => call('getSetup').then(setSetup).catch((e) => setErr(e.message)), []);
  useEffect(() => {
    load();
  }, [load]);

  async function install() {
    setBusy(true);
    setErr(null);
    try {
      const r = await call('installDemo');
      onInstalled({ tone: 'success', title: 'Demo site installed', body: `${r.events} close calls over 45 days, and hotspot work items ${r.hotspotIssues.join(', ')} in ${r.project}. Next: press Run hotspot scan.` });
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (!setup) return <div className="loading">{err || 'Loading setup…'}</div>;
  if (!setup.isAdmin)
    return (
      <Empty title="Setup is for project administrators">
        {setup.config ? `Hotspot work items are created in ${setup.config.projectKey}.` : 'Ask a project administrator to install the demo site or connect sensors.'}
      </Empty>
    );

  const sample = setup.ingestUrl
    ? `BODY='{"schema":"nmr.event.v1","id":"AMR-01:1001","source":"machine","type":"protective_stop","device":{"id":"AMR-01","kind":"amr"},"location":{"x":33.2,"y":15.1},"severity":3,"minDistanceM":0.45}'
TS=$(date +%s)
SIG="sha256=$(printf '%s.%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$NMR_SECRET" -hex | sed 's/^.* //')"
curl -X POST "${setup.ingestUrl}" -H "Content-Type: application/json" \\
  -H "X-NMR-Timestamp: $TS" -H "X-NMR-Signature: $SIG" -d "$BODY"`
    : '';

  return (
    <div className="setup-grid">
      <section className="card">
        <h2>Demo site</h2>
        <p>
          Loads a fictional assembly and distribution site with 45 days of close calls: an emerging blind-corner hotspot (B7), a fix that worked (A1)
          and a fix that did not (C2). Hotspot work items are created in this project. Existing Machine Witness data is replaced.
        </p>
        {setup.config ? <p className="muted">Installed {new Date(setup.config.installedTs).toLocaleString()} · project {setup.config.projectKey}</p> : null}
        {err ? <Banner tone="danger" title="Install failed">{err}</Banner> : null}
        <Button appearance="primary" onClick={install} disabled={busy}>
          {busy ? 'Installing… (about 20 s)' : setup.config ? 'Reinstall demo site' : 'Install demo site'}
        </Button>
      </section>
      <section className="card">
        <h2>Connect machines</h2>
        {setup.ingestUrl ? (
          <>
            <p>AMR fleet managers, forklift proximity systems and robot bridges post signed events to this web trigger.</p>
            <div className="field">
              <span className="label">Ingest URL</span>
              <code className="copy">{setup.ingestUrl}</code>
            </div>
            <div className="field">
              <span className="label">Signing secret (HMAC-SHA256)</span>
              <code className="copy">{reveal ? setup.ingestSecret : '•'.repeat(24)}</code>
              <div className="row">
                <Button onClick={() => setReveal((v) => !v)}>{reveal ? 'Hide' : 'Reveal'}</Button>
                <Button onClick={() => call('rotateSecret').then(load)}>Rotate secret</Button>
              </div>
            </div>
            <details>
              <summary>Example request</summary>
              <pre>{sample}</pre>
            </details>
            <p className="muted small">Formats: nmr.event.v1 (default), fleet-webhook, proximity-tag (set the X-NMR-Format header). No names, images or injury data are accepted.</p>
          </>
        ) : (
          <p className="muted">Install the demo site first; the ingest URL and secret appear here.</p>
        )}
      </section>
      {setup.config ? <PortalSetup siteUrl={siteUrl} zones={zones} /> : null}
    </div>
  );
}

// Workers without a Jira licence report through a Jira Service Management portal request type.
function PortalSetup({ siteUrl, zones }) {
  const [state, setState] = useState(null);
  const [desk, setDesk] = useState('');
  const [type, setType] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const load = useCallback(
    () =>
      call('listPortals')
        .then((r) => {
          setState(r);
          if (r.portal) {
            setDesk(String(r.portal.serviceDeskId));
            setType(String(r.portal.requestTypeId));
          } else if (r.desks[0]) setDesk(String(r.desks[0].id));
        })
        .catch((e) => setErr(e.message)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  if (err && !state) return <section className="card"><h2>Worker reports (JSM portal)</h2><p className="muted">Jira Service Management is not available here ({err}). The in-app report tab still works.</p></section>;
  if (!state) return <section className="card"><h2>Worker reports (JSM portal)</h2><p className="muted">Loading service desks…</p></section>;

  const current = state.desks.find((d) => String(d.id) === desk);
  async function enable(create) {
    setBusy(true);
    setErr(null);
    try {
      await call('enablePortal', { serviceDeskId: desk, requestTypeId: create ? null : type, create });
      await load();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  const p = state.portal;
  const formUrl = p && siteUrl ? `${siteUrl}/servicedesk/customer/portal/${p.portalId}/create/${p.requestTypeId}` : null;

  return (
    <section className="card">
      <h2>Worker reports (JSM portal)</h2>
      <p>Shop-floor staff without a Jira licence report near misses on your service portal. Anonymous reporting works if the portal allows it. Each report lands on the floor plan.</p>
      {!state.desks.length ? <p className="muted">No Jira Service Management projects found on this site.</p> : (
        <>
          <label className="field">
            <span className="label">Service project</span>
            <select className="wide" value={desk} onChange={(e) => { setDesk(e.target.value); setType(''); }}>
              {state.desks.map((d) => <option key={d.id} value={d.id}>{d.projectName} ({d.projectKey})</option>)}
            </select>
          </label>
          <label className="field">
            <span className="label">Request type that shows the floor plan</span>
            <select className="wide" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">Choose…</option>
              {(current ? current.requestTypes : []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          {err ? <Banner tone="danger">{err}</Banner> : null}
          <div className="row">
            <Button appearance="primary" disabled={busy || !type} onClick={() => enable(false)}>Use this request type</Button>
            <Button disabled={busy || !desk} onClick={() => enable(true)}>Create “Report a near miss”</Button>
          </div>
        </>
      )}
      {p ? (
        <div className="field" style={{ marginTop: 12 }}>
          <span className="label">Enabled: {p.requestTypeName} in {p.projectKey}</span>
          <p className="muted small">New request types start hidden from the portal. In {p.projectKey}, open Space settings → Request types and add “{p.requestTypeName}” to a portal group, and check Customer permissions allow the people who should report.</p>
          {formUrl ? <code className="copy">{formUrl}</code> : null}
          {formUrl ? (
            <>
              <span className="label" style={{ marginTop: 8 }}>Zone poster links (print as QR codes at each zone)</span>
              <div className="poster-list">
                {zones.map((z) => <a key={z.id} href={`${formUrl}?zone=${z.id}`} target="_blank" rel="noreferrer">{z.id} {z.name}</a>)}
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
