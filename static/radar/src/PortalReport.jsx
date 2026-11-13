import React, { useEffect, useMemo, useState } from 'react';
import Floorplan from './Floorplan.jsx';
import { call, getContext, submitPortalForm } from './api.js';

// Shown inside the JSM customer portal "Report a near miss" form, including to anonymous users.
// The worker taps where it happened; the location is saved with the request and the app puts it
// on the Near-Miss Radar map when the request is created.
const SEVERITY = [
  [1, 'Uncomfortable'],
  [2, 'Close call'],
  [3, 'Very close'],
];

function zoneFor(plant, p) {
  if (!plant || !p) return null;
  return [...plant.zones].filter((z) => p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h).sort((a, b) => a.w * a.h - b.w * b.h)[0] || null;
}

export default function PortalReport() {
  const [cfg, setCfg] = useState(null);
  const [pick, setPick] = useState(null);
  const [severity, setSeverity] = useState(2);

  useEffect(() => {
    (async () => {
      const ctx = await getContext();
      const r = await call('getPortalConfig');
      if (!r.enabled) {
        // Not our request type: stay invisible and never block the form.
        await submitPortalForm({ fields: [], isValid: true });
        setCfg(r);
        return;
      }
      // A zone poster QR code links here with ?zone=B7 so the location is pre-filled.
      let zoneParam = null;
      try {
        zoneParam = new URL(ctx.extension.location).searchParams.get('zone');
      } catch {
        /* no location */
      }
      const z = zoneParam && r.plant.zones.find((x) => x.id === zoneParam.toUpperCase());
      if (z) setPick({ x: Math.round((z.x + z.w / 2) * 10) / 10, y: Math.round((z.y + z.h / 2) * 10) / 10 });
      setCfg(r);
    })().catch(() => setCfg({ enabled: false }));
  }, []);

  const zone = useMemo(() => zoneFor(cfg && cfg.plant, pick), [cfg, pick]);

  useEffect(() => {
    if (!cfg || !cfg.enabled) return;
    const fields = zone
      ? [
          { key: 'x', value: pick.x },
          { key: 'y', value: pick.y },
          { key: 'zoneId', value: zone.id },
          { key: 'severity', value: severity },
        ]
      : [];
    submitPortalForm({ fields, isValid: Boolean(zone) }).catch(() => {});
  }, [cfg, zone, pick, severity]);

  if (!cfg || !cfg.enabled) return null;

  return (
    <div className="portal">
      <div className="label">Where did it happen? Tap the floor plan.</div>
      <Floorplan plant={cfg.plant} zoneStats={[]} events={[]} onPick={setPick} pick={pick} />
      <div className={`portal-zone${zone ? '' : ' muted'}`}>{zone ? `${zone.id} ${zone.name}` : 'No location yet'}</div>
      <div className="label">How close was it?</div>
      <div className="seg" role="radiogroup" aria-label="How close was it?">
        {SEVERITY.map(([v, text]) => (
          <button key={v} type="button" role="radio" aria-checked={severity === v} className={severity === v ? 'on' : ''} onClick={() => setSeverity(v)}>
            {text}
          </button>
        ))}
      </div>
      <p className="muted small">Anonymous reports are welcome. Do not include names. For an injury or immediate danger, follow your site emergency procedure.</p>
    </div>
  );
}
