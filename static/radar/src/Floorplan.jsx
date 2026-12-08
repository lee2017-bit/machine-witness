import React, { useMemo, useRef } from 'react';

// Floor plan in metres. Zones are tinted by close-call rate relative to the site
// median; dots are individual close calls (circle = machine-logged, diamond = reported by a person).

function zoneTone(z) {
  if (!z || z.vsSite == null) return 'calm';
  if (z.isHotspot) return 'hot';
  if (z.vsSite >= 1.5) return 'warm';
  return 'calm';
}

// Label text at 1.05 m font is roughly 0.56 m per character; trim to the zone width.
function fit(name, widthM) {
  const max = Math.floor(widthM / 0.56);
  if (max < 4) return '';
  return name.length <= max ? name : `${name.slice(0, max - 1).trimEnd()}…`;
}

// Decorative rack rows so the plan reads as a real floor.
const RACKS = [
  [27, 1.5, 1.2, 19],
  [30, 1.5, 1.2, 12],
  [33, 1.5, 1.2, 11],
  [36.5, 1.5, 1.2, 11],
  [42, 16, 16, 1.2],
  [42, 20, 16, 1.2],
  [42, 24, 16, 1.2],
  [42, 28, 16, 1.2],
];

export default function Floorplan({ plant, zoneStats, events, freshIds, highlightZone, onPick, pick, compact, variant }) {
  const sensor = variant === 'sensor';
  const svgRef = useRef(null);
  const statsById = useMemo(() => new Map((zoneStats || []).map((z) => [z.zoneId, z])), [zoneStats]);

  function handleClick(evt) {
    if (!onPick || !svgRef.current) return;
    const pt = svgRef.current.createSVGPoint();
    pt.x = evt.clientX;
    pt.y = evt.clientY;
    const p = pt.matrixTransform(svgRef.current.getScreenCTM().inverse());
    onPick({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 });
  }

  return (
    <svg
      ref={svgRef}
      className={`floorplan${onPick ? ' pickable' : ''}${compact ? ' compact' : ''}${sensor ? ' sensor' : ''}`}
      viewBox={`-1 -1 ${plant.width + 2} ${plant.height + 2}`}
      role="img"
      aria-label={`Floor plan of ${plant.name} with near-miss locations`}
      onClick={handleClick}
    >
      {sensor ? (
        <defs>
          <pattern id="fp-grid-1m" width="1" height="1" patternUnits="userSpaceOnUse">
            <path d="M 1 0 L 0 0 0 1" className="fp-grid-minor" />
          </pattern>
          <pattern id="fp-grid-5m" width="5" height="5" patternUnits="userSpaceOnUse">
            <rect width="5" height="5" fill="url(#fp-grid-1m)" />
            <path d="M 5 0 L 0 0 0 5" className="fp-grid-major" />
          </pattern>
        </defs>
      ) : null}
      <rect x="0" y="0" width={plant.width} height={plant.height} className="fp-floor" rx="0.6" />
      {sensor ? <rect x="0" y="0" width={plant.width} height={plant.height} fill="url(#fp-grid-5m)" className="fp-grid" /> : null}
      {plant.zones.map((z) => {
        const s = statsById.get(z.id);
        const tone = zoneTone(s);
        const dim = highlightZone && highlightZone !== z.id;
        return (
          <g key={z.id} className={`fp-zone tone-${tone}${dim ? ' dim' : ''}${highlightZone === z.id ? ' focus' : ''}`}>
            <rect x={z.x + 0.15} y={z.y + 0.15} width={z.w - 0.3} height={z.h - 0.3} rx="0.4" />
            {tone === 'hot' && !dim ? <rect x={z.x + 0.15} y={z.y + 0.15} width={z.w - 0.3} height={z.h - 0.3} rx="0.4" className="fp-hot-ring" /> : null}
          </g>
        );
      })}
      {RACKS.map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} className="fp-rack" />
      ))}
      {sensor ? <MatchLinks events={events} highlightZone={highlightZone} /> : null}
      {(events || []).map((e) => {
        const fresh = freshIds && freshIds.has(e.id);
        const r = e.severity >= 3 ? 0.42 : 0.3;
        const dim = highlightZone && highlightZone !== e.zoneId;
        if (dim) return null;
        return (
          <g key={e.id} className={`fp-ev ${e.source}${fresh ? ' fresh' : ''}`} transform={`translate(${e.x} ${e.y})`}>
            {fresh ? <circle r="1.6" className="fp-pulse" /> : null}
            {sensor && e.source !== 'human' ? <circle r={r * 2.4} className="fp-halo" /> : null}
            {e.source === 'human' ? <rect x={-r} y={-r} width={r * 2} height={r * 2} transform="rotate(45)" /> : <circle r={r} />}
          </g>
        );
      })}
      {/* Labels last so close-call dots never hide them. */}
      {plant.zones.map((z) =>
        !compact || highlightZone === z.id ? (
          <text key={`l-${z.id}`} x={z.x + 0.7} y={z.y + 1.7} className={`fp-label${highlightZone && highlightZone !== z.id ? ' dim' : ''}`}>
            <tspan className="fp-id">{z.id}</tspan>
            {!compact ? <tspan dx="0.6">{fit(z.name, z.w - 2.6)}</tspan> : null}
          </text>
        ) : null,
      )}
      {sensor ? (
        <g className="fp-scale" transform={`translate(${plant.width - 11} ${plant.height - 1.2})`} aria-hidden="true">
          <path d="M 0 -0.5 L 0 0 10 0 10 -0.5" />
          <text x="5" y="-0.7">10 m</text>
        </g>
      ) : null}
      {pick ? (
        <g className="fp-pick" transform={`translate(${pick.x} ${pick.y})`}>
          <circle r="1.1" />
          <circle r="0.25" className="dot" />
        </g>
      ) : null}
    </svg>
  );
}

// Dotted line from a person's report to the machine event it matches.
function MatchLinks({ events, highlightZone }) {
  const byId = new Map((events || []).map((e) => [e.id, e]));
  return (
    <g className="fp-links" aria-hidden="true">
      {(events || []).map((e) => {
        const m = e.matchId && byId.get(e.matchId);
        if (!m || (highlightZone && highlightZone !== e.zoneId)) return null;
        return <line key={`k-${e.id}`} x1={e.x} y1={e.y} x2={m.x} y2={m.y} />;
      })}
    </g>
  );
}

export function Legend({ dark }) {
  return (
    <div className={`legend${dark ? ' legend-dark' : ''}`} aria-hidden="true">
      <span><svg viewBox="-1 -1 2 2"><circle r="0.6" className="lg-machine" /></svg>Machine-logged</span>
      <span><svg viewBox="-1 -1 2 2"><rect x="-0.5" y="-0.5" width="1" height="1" transform="rotate(45)" className="lg-human" /></svg>Reported by a person</span>
      {dark ? <span><svg viewBox="-1 -1 2 2"><line x1="-0.9" y1="0.6" x2="0.9" y2="-0.6" className="lg-link" /></svg>Report matches a machine</span> : null}
      <span><i className="sw tone-warm" />1.5x site rate</span>
      <span><i className="sw tone-hot" />Hotspot (2x and 8+)</span>
    </div>
  );
}
