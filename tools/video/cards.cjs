// Renders still cards (1920x1080) for the rough cut: opening radar, placeholders and the architecture card.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const css = `<style>*{box-sizing:border-box;margin:0}body{width:1920px;height:1080px;font-family:Inter,"DejaVu Sans",sans-serif;color:#172B4D;background:#ECF1F8;overflow:hidden}
.ph{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:28px;text-align:center;padding:80px}
.tag{font:600 22px Inter;letter-spacing:.12em;color:#AE2E24;border:2px dashed #AE2E24;padding:8px 18px;border-radius:8px}
.big{font:700 64px/1.1 'Inter Display',Inter;letter-spacing:-.02em}
.sub{font:400 30px/1.5 Inter;color:#44546F;max-width:1300px}
.dg text{font-family:Inter}.box{fill:#fff;stroke:#C1C7D0;stroke-width:1.5}.hub{fill:#FFF4D1;stroke:#E2A400;stroke-width:2}
.ln{stroke:#172B4D;stroke-width:1.6;fill:none}.t{fill:#172B4D;font-size:14px;font-weight:600}.s{fill:#44546F;font-size:12px}.bl{fill:#855700;font-size:13px;font-weight:700;letter-spacing:.04em}.bound{fill:none;stroke:#E2A400;stroke-width:1.6;stroke-dasharray:8 6}</style>`;
const arrow = `<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#172B4D"/></marker></defs>`;
const box = (x, y, w, h, t, s, cls = 'box') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" class="${cls}"/><text x="${x + w / 2}" y="${y + (s ? h / 2 - 3 : h / 2 + 5)}" class="t" text-anchor="middle">${t}</text>${s ? `<text x="${x + w / 2}" y="${y + h / 2 + 15}" class="s" text-anchor="middle">${s}</text>` : ''}`;
const ln = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="ln" marker-end="url(#ah)"/>`;
const archSvg = `<svg class="dg" viewBox="0 0 960 470" style="width:1720px">${arrow}
 ${box(10, 70, 160, 56, 'Robots & forklifts', 'protective stops, proximity')}
 ${box(10, 300, 160, 56, 'Workers', 'phone, zone QR poster')}
 <rect x="250" y="14" width="700" height="446" rx="14" class="bound"/><text x="270" y="40" class="bl">RUNS ON ATLASSIAN · NO EGRESS</text>
 ${box(280, 70, 170, 56, 'Web trigger', 'HMAC signed, 5 min')}
 ${box(280, 300, 170, 56, 'JSM portal panel', 'anonymous, tap to locate')}
 ${box(280, 390, 170, 56, 'Issue-created trigger', '')}
 ${box(510, 220, 170, 64, 'Forge SQL', 'close calls, hotspots', 'hub')}
 ${box(510, 70, 170, 56, 'Hourly scan', 'hotspots + verdicts')}
 ${box(740, 70, 190, 56, 'Jira work items', 'create, comment, close, reopen')}
 ${box(740, 190, 190, 56, 'Radar page', 'Forge Realtime')}
 ${box(740, 270, 190, 56, 'Evidence panel', 'next to the work item')}
 ${box(740, 390, 190, 56, 'Rovo agent + MCP', '4 read actions, 1 write')}
 ${ln(170, 98, 276, 98)}${ln(170, 328, 276, 328)}${ln(365, 356, 365, 386)}
 ${ln(450, 112, 536, 216)}${ln(450, 412, 536, 288)}${ln(595, 220, 595, 130)}${ln(680, 98, 736, 98)}
 ${ln(680, 240, 736, 220)}${ln(680, 266, 736, 296)}${ln(760, 390, 650, 288)}
</svg>`;
const cards = {
  'stat.png': `<div style="position:absolute;inset:0;background:#0C2D5E;color:#fff;display:flex;flex-direction:column;justify-content:center;padding:0 180px;gap:36px"><div style="font:700 88px/1.15 'Inter Display',Inter;letter-spacing:-.02em">73 U.S. workers died in<br>forklift incidents in 2022.</div><div style="font:400 30px Inter;color:#9DBDF0">U.S. Bureau of Labor Statistics, Census of Fatal Occupational Injuries</div></div>`,
  'robot-placeholder.png': `<div class="ph" style="background:#fff;width:960px"><span class="tag">PLACEHOLDER · ROBOT TAKE</span><div class="big" style="font-size:48px">TurtleBot3 at the<br>cardboard rack corner</div><div class="sub" style="font-size:26px">A person steps out, the LiDAR front arc trips, the robot stops. Film in December with the bridge running (observe-only).</div></div>`,
  'rovo-placeholder.png': `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center"><div style="width:1180px;background:#fff;border-radius:16px;box-shadow:0 12px 40px rgba(9,30,66,.16);padding:44px 52px;display:flex;flex-direction:column;gap:20px">
     <span class="tag" style="align-self:flex-start">PLACEHOLDER · RECORD ROVO IN JIRA</span>
     <div style="font:600 24px Inter;color:#44546F">You: Prepare Monday's toolbox talk from the last 30 days of near misses.</div>
     <div style="font:700 30px Inter">Toolbox Talk: Near-Miss Safety Brief</div>
     <div style="font:400 24px/1.55 Inter"><b>Top risk areas.</b> C2 Canteen walkway crossing: 8.4x the site median; repainting the crossing did not lower it. B7 Rack aisle 7 blind corner: machines logged far more close calls than people reported.</div>
     <div style="font:400 24px/1.55 Inter"><b>What changed.</b> Dock-door traffic lights at A1 cut the near-miss rate by 89%.</div>
     <div style="font:italic 400 24px/1.55 Inter;border-left:4px solid #E2A400;padding-left:16px">"At the B7 blind corner, what do the sensors see that we aren't talking about?"</div></div></div>`,
  'arch.png': `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;background:#fff">${archSvg}</div>`,
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  for (const [name, html] of Object.entries(cards)) {
    const w = name === 'robot-placeholder.png' ? 960 : 1920;
    await p.setViewportSize({ width: w, height: 1080 });
    fs.writeFileSync('card-tmp.html', css + html);
    await p.goto('file://' + path.resolve('card-tmp.html'));
    await p.waitForTimeout(150);
    await p.screenshot({ path: 'cards/' + name });
  }
  // opening shot: radar before scan
  const q = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await q.goto('http://localhost:4173/?preview', { waitUntil: 'networkidle' });
  await q.evaluate(() => { document.documentElement.style.zoom = '1.3'; });
  const close = q.getByRole('button', { name: 'Hide how it works' });
  if (await close.count()) await close.click();
  await q.waitForTimeout(500);
  await q.screenshot({ path: 'cards/radar-open.png' });
  await b.close();
})();
