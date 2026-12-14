import React, { useCallback, useEffect, useState } from 'react';
import Floorplan from './Floorplan.jsx';
import { call, subscribeFeed } from './api.js';
import { BeforeAfter } from './RadarPage.jsx';
import { VerdictLozenge, StatusLozenge, Button, Banner, timeAgo } from './ui.jsx';

// Issue context panel on a hotspot work item: where, how often, who saw it, and did the fix work.
export default function HotspotPanel() {
  const [d, setD] = useState(undefined);
  const [error, setError] = useState(null);

  const load = useCallback(() => call('getHotspotForIssue').then(setD).catch((e) => setError(e.message)), []);
  useEffect(() => {
    load();
    let unsub = null;
    subscribeFeed((m) => m && m.kind !== 'events' && load())
      .then((u) => (unsub = u))
      .catch(() => {});
    return () => unsub && unsub();
  }, [load]);

  if (error) return <Banner tone="danger" title="Could not load evidence">{error}</Banner>;
  if (d === undefined) return <div className="loading">Loading evidence…</div>;
  if (d === null) return <p className="muted">This work item is not linked to a Machine Witness hotspot.</p>;

  const { hotspot: h, zone, stats, days, live, now } = d;
  return (
    <div className="panel">
      <div className="panel-head">
        <StatusLozenge status={h.status} />
        <span className="muted">
          {zone.id} {zone.name}
        </span>
      </div>
      <div className="panel-ratio">
        <div>
          <div className="big">{stats.machine}</div>
          <div className="muted small">logged by machines</div>
        </div>
        <div className="vs">vs</div>
        <div>
          <div className="big">{stats.human}</div>
          <div className="muted small">reported by people</div>
        </div>
        <div className="panel-rate">
          <div className="big">{stats.vsSite != null ? `${stats.vsSite}x` : '–'}</div>
          <div className="muted small">site rate</div>
        </div>
      </div>
      <div className="muted small">Last 30 days · {stats.ratePer100h} close calls per 100 exposure hours</div>
      <Floorplan plant={d.plant} zoneStats={[{ ...stats, isHotspot: true }]} events={d.events} highlightZone={zone.id} compact />
      <Trend days={days} actionTs={h.actionTs} now={now} />
      {live ? (
        <div className="panel-verdict">
          <VerdictLozenge verdict={live.verdict} />
          <p>{live.reason}</p>
          <BeforeAfter v={live} />
        </div>
      ) : null}
      {(h.status === 'open' || h.status === 'not_effective') && d.fixes && d.fixes.length ? <FixRecord fixes={d.fixes} /> : null}
      <ActionForm h={h} onSaved={load} now={now} />
      {d.reports.length ? (
        <div className="panel-notes">
          <div className="label">What people said</div>
          <ul>
            {d.reports.map((r) => (
              <li key={r.id}>
                “{r.note}” <span className="muted small">{timeAgo(r.ts, now)}</span>
                {r.matchText ? <span className="match small">✓ {r.matchText}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

// Before choosing a fix: corrective actions on this site that already have a before/after verdict.
function FixRecord({ fixes }) {
  return (
    <div className="panel-fixes">
      <div className="label">Measured on this site</div>
      <p className="muted small">Fixes with a final before/after verdict. What worked elsewhere is a candidate, not a guarantee.</p>
      <ul>
        {fixes.slice(0, 4).map((f, i) => (
          <li key={`${f.workItem}-${i}`} className={f.worked ? 'fx-worked' : 'fx-failed'}>
            <span className={`lozenge lz-${f.worked ? 'success' : 'removed'}`}>
              {f.worked ? 'Worked' : 'No drop'}
              {f.changePct != null ? ` ${f.changePct > 0 ? '+' : '−'}${Math.abs(f.changePct)}%` : ''}
            </span>
            <span className="fx-text">
              {f.action}
              <span className="muted small">
                {' '}
                · {f.zone}
                {f.workItem ? ` · ${f.workItem}` : ''}
                {f.sameZone ? ' · tried here' : f.sameKind ? ' · same kind of zone' : ''}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Trend({ days, actionTs, now }) {
  const max = Math.max(1, ...days.map((x) => x.machine + x.human));
  const W = 300;
  const H = 70;
  const bw = W / days.length;
  const actionDay = actionTs ? Math.floor((now - actionTs) / 86400000) : null;
  return (
    <figure className="trend">
      <figcaption className="label">Close calls per day, last 45 days</figcaption>
      <svg viewBox={`0 0 ${W} ${H + 14}`} role="img" aria-label="Daily close calls, machine and human">
        {days.map((x, i) => {
          const hm = (x.machine / max) * H;
          const hh = (x.human / max) * H;
          return (
            <g key={i}>
              <rect x={i * bw + 0.5} y={H - hm} width={bw - 1} height={hm} className="bar-machine" />
              <rect x={i * bw + 0.5} y={H - hm - hh} width={bw - 1} height={hh} className="bar-human" />
            </g>
          );
        })}
        {actionDay != null && actionDay < days.length ? (
          <g className="action-mark">
            <line x1={(days.length - 1 - actionDay) * bw} x2={(days.length - 1 - actionDay) * bw} y1="0" y2={H} />
            <text x={(days.length - 1 - actionDay) * bw + 3} y="9">fix</text>
          </g>
        ) : null}
        <text x="0" y={H + 12} className="axis">45 d ago</text>
        <text x={W} y={H + 12} className="axis" textAnchor="end">today</text>
      </svg>
    </figure>
  );
}

function ActionForm({ h, onSaved, now }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const canRecord = h.status === 'open' || h.status === 'not_effective';
  if (!canRecord) {
    return h.actionText ? (
      <div className="panel-action">
        <div className="label">Corrective action · {timeAgo(h.actionTs, now)}</div>
        <div>{h.actionText}</div>
      </div>
    ) : null;
  }
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await call('recordAction', { actionText: text });
      setText('');
      await onSaved();
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="panel-action" onSubmit={save}>
      <label className="field">
        <span className="label">{h.status === 'not_effective' ? 'The last fix did not work. What will you change instead?' : 'Record the corrective action'}</span>
        <textarea rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder="Installed a convex mirror and a stop line at the corner" />
      </label>
      {err ? <Banner tone="danger">{err}</Banner> : null}
      <Button appearance="primary" type="submit" disabled={busy || !text.trim()}>
        {busy ? 'Saving…' : 'Record and start 14-day check'}
      </Button>
    </form>
  );
}
