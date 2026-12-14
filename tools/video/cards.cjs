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
 ${box(740, 40, 190, 56, 'Jira work items', 'create, comment, close, reopen')}
 ${box(740, 120, 190, 56, 'Witness board', 'Forge Realtime')}
 ${box(740, 200, 190, 56, 'Evidence panel', 'next to the work item')}
 ${box(740, 280, 190, 56, 'Rovo agent + MCP', '4 read actions, 1 write')}
 ${box(740, 360, 190, 56, 'Teamwork Graph', 'connector: zone logs for Rovo')}
 ${ln(170, 98, 276, 98)}${ln(170, 328, 276, 328)}${ln(365, 356, 365, 386)}
 ${ln(450, 112, 536, 216)}${ln(450, 412, 536, 288)}${ln(595, 220, 595, 130)}${ln(680, 90, 736, 70)}
 ${ln(680, 236, 736, 150)}${ln(680, 250, 736, 228)}${ln(680, 264, 736, 306)}${ln(680, 278, 736, 386)}
</svg>`;
const studyBlock = (title, sub, max, rows) => `<div style="display:flex;flex-direction:column;gap:12px">
  <div style="font:600 27px Inter">${title} <span style="font-weight:400;font-size:22px;color:#626F86">· ${sub}</span></div>
  ${rows.map(([name, v], i) => `<div style="display:grid;grid-template-columns:200px 1fr 110px;align-items:center;gap:18px">
    <div style="font:${i ? 700 : 500} 24px Inter;color:${i ? '#172B4D' : '#626F86'}">${name}</div>
    <div style="height:26px;background:#F1F2F4;border-radius:5px"><div style="height:100%;width:${(v / max) * 100}%;background:${i ? '#1D7AFC' : '#8590A2'};border-radius:5px"></div></div>
    <div style="font:700 30px Inter;color:${i ? '#0055CC' : '#626F86'};text-align:right">${v}%</div></div>`).join('')}</div>`;
const hasGraph = fs.existsSync('cards/graph-doc.json') && fs.existsSync('cards/admin-connected.png');
const graphDoc = hasGraph ? JSON.parse(fs.readFileSync('cards/graph-doc.json', 'utf8')) : { title: '', text: '' };
const cards = {
  'heinrich.png': `<div style="position:absolute;inset:0;background:#0C2D5E;color:#fff;display:flex;align-items:center;gap:40px;padding:0 120px">
     <svg viewBox="0 0 500 340" style="width:900px;flex:none"><polygon points="183.7,110.4 316.3,110.4 470,320 30,320" fill="#3D2F00" stroke="#F2BE2E" stroke-width="3"/>
       <polygon points="237.9,36.5 262.1,36.5 316.3,110.4 183.7,110.4" fill="#5C1F1A" stroke="#FF8F73" stroke-width="2"/><polygon points="250,20 262.1,36.5 237.9,36.5" fill="#FF8F73"/>
       <text x="250" y="102" fill="#FF8F73" font-family="Inter" font-weight="700" font-size="20" text-anchor="middle">29</text>
       <text x="250" y="240" fill="#F2BE2E" font-family="Inter" font-weight="700" font-size="64" text-anchor="middle">300</text>
       <text x="250" y="272" fill="#fff" font-family="Inter" font-size="18" text-anchor="middle">incidents, nobody hurt</text></svg>
     <div style="display:flex;flex-direction:column;gap:28px">
       <div style="font:600 34px Inter;color:#FF8F73">1 serious injury</div><div style="font:600 34px Inter;color:#FFB8A8">29 minor injuries</div>
       <div style="font:700 44px/1.2 Inter;color:#F2BE2E">300 no-injury incidents<br><span style="font-weight:500;font-size:32px;color:#fff">that nobody counts</span></div>
       <div style="font:400 22px/1.4 Inter;color:#9DBDF0;margin-top:24px">H. W. Heinrich, Industrial Accident Prevention (1931).<br>A rule of thumb, not a law. Areas drawn to scale.</div></div></div>`,
  'stat.png': `<div style="position:absolute;inset:0;background:#0C2D5E;color:#fff;display:flex;flex-direction:column;justify-content:center;padding:0 180px;gap:36px"><div style="font:700 88px/1.15 'Inter Display',Inter;letter-spacing:-.02em">73 U.S. workers died in<br>forklift incidents in 2022.</div><div style="font:400 30px Inter;color:#9DBDF0">U.S. Bureau of Labor Statistics, Census of Fatal Occupational Injuries</div></div>`,
  'robot-placeholder.png': `<div class="ph" style="background:#fff;width:960px"><span class="tag">PLACEHOLDER · ROBOT TAKE</span><div class="big" style="font-size:48px">TurtleBot3 at the<br>cardboard rack corner</div><div class="sub" style="font-size:26px">A person steps out, the LiDAR front arc trips, the robot stops. Film in December with the bridge running (observe-only).</div></div>`,
  'rovo-placeholder.png': `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center"><div style="width:1240px;background:#fff;border-radius:16px;box-shadow:0 12px 40px rgba(9,30,66,.16);padding:40px 52px;display:flex;flex-direction:column;gap:16px">
     <div style="font:600 20px Inter;color:#626F86;letter-spacing:.04em">ROVO · SAFETY BRIEF AGENT · real answer on the demo site (excerpt, Nov 2026, before the app was renamed)</div>
     <div style="font:600 23px Inter;color:#44546F">Prepare Monday's toolbox talk from the last 30 days of near misses.</div>
     <div style="font:700 28px Inter">Toolbox Talk: Near-Miss Safety Brief</div>
     <div style="font:400 22px/1.5 Inter"><b>C2 Canteen Walkway Crossing:</b> This is our highest-risk zone with 16 close calls (8.89 per 100h), which is 8.4x the site median. Despite repainting the crossing, the risk remains high.</div>
     <div style="font:400 22px/1.5 Inter"><b>B7 Rack Aisle 7 Blind Corner:</b> This zone is severely under-reported: machines logged 16 incidents, but only 2 were reported by people.</div>
     <div style="font:400 22px/1.5 Inter"><b>What Changed.</b> We installed dock-door traffic lights and a pedestrian hold line at A1 Receiving Dock. This action was effective, reducing the near-miss rate by 89%.</div>
     <div style="font:italic 400 22px/1.5 Inter;border-left:4px solid #E2A400;padding-left:16px">"At the B7 blind corner, machines are logging 8x more close calls than you are reporting—what is happening at that corner that the sensors see but we aren't talking about?"</div></div></div>`,
  'study.png': `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center"><div style="width:1500px;background:#fff;border-radius:16px;box-shadow:0 12px 40px rgba(9,30,66,.16);padding:52px 64px;display:flex;flex-direction:column;gap:30px">
     <div style="font:600 20px Inter;color:#626F86;letter-spacing:.08em">MEASURED, NOT CLAIMED</div>
     <div style="font:700 52px/1.15 Inter;letter-spacing:-.01em">We tested the fix check itself.</div>
     <div style="font:400 26px/1.4 Inter;color:#44546F">300,000 simulated fixes with a known true effect, run through the app's own decision code, looking every day like the hourly scan.</div>
     ${studyBlock('A fix that changed nothing, closed as "worked"', 'worst case over all rates', 10, [['First rule', 7.8], ['Current rule', 3.5]])}
     ${studyBlock('A fix that cut close calls by 90%, confirmed', 'worst case, zones with 0.6 or more close calls a day', 100, [['First rule', 78.1], ['Current rule', 83.6]])}
     <div style="font:400 21px/1.45 Inter;color:#626F86">Current rule: early looks need p &lt; 0.005, day 14 and day 28 decide at p &lt; 0.03, and a promising drop gets 14 more days instead of a reopen. Reproduce: <code style="font:500 20px 'DejaVu Sans Mono',monospace;color:#172B4D">node tools/study/verification-study.mjs</code></div></div></div>`,
  'graph.png': `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center"><div style="width:1700px;display:flex;flex-direction:column;gap:26px">
     <div style="display:flex;align-items:baseline;gap:20px"><div style="font:700 48px Inter">Teamwork Graph connector</div><div style="font:400 28px Inter;color:#44546F">machine testimony becomes company knowledge</div></div>
     <div style="background:#fff;border-radius:14px;box-shadow:0 8px 30px rgba(9,30,66,.14);padding:22px 26px;display:flex;flex-direction:column;gap:12px">
       <div style="font:600 18px Inter;color:#626F86;letter-spacing:.06em">ATLASSIAN ADMINISTRATION · DEMO SITE · REAL SCREENSHOT</div>
       <img src="cards/admin-connected.png" style="width:100%;border:1px solid #DCDFE4;border-radius:8px">
       <div style="font:400 23px/1.4 Inter;color:#44546F">First sync on 8 Dec 2026: <b style="color:#172B4D">10 of 10 zone logs accepted</b> (Forge log). The logs refresh after every scan. Person-report notes are never sent.</div></div>
     <div style="background:#101214;color:#DEE4EA;border-radius:14px;padding:22px 28px;display:flex;flex-direction:column;gap:10px">
       <div style="display:flex;justify-content:space-between;align-items:baseline"><div style="font:700 25px Inter;color:#fff">${graphDoc.title}</div><div style="font:600 17px Inter;color:#9FADBC;letter-spacing:.06em">ONE DOCUMENT PER ZONE · FOR ROVO SEARCH AND CHAT</div></div>
       <pre style="margin:0;white-space:pre-wrap;font:400 18px/1.45 'DejaVu Sans Mono',monospace;color:#B6C2CF">${graphDoc.text}</pre></div></div></div>`,
  'arch.png': `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;background:#fff">${archSvg}<div style="position:absolute;right:48px;bottom:28px;font:400 20px Inter;color:#626F86">Machine Witness · Forge app for Jira · Narration: AI-generated voice</div></div>`,
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  if (!hasGraph) delete cards['graph.png']; // build.py falls back to docs/media/gallery-teamwork-graph.png
  for (const [name, html] of Object.entries(cards)) {
    const w = name === 'robot-placeholder.png' ? 960 : 1920;
    await p.setViewportSize({ width: w, height: 1080 });
    fs.writeFileSync('card-tmp.html', css + html);
    await p.goto('file://' + path.resolve('card-tmp.html'));
    await p.waitForTimeout(150);
    await p.screenshot({ path: 'cards/' + name });
  }
  // CARDS_ONLY=1 skips the preview-UI screenshots (the real-Jira cut does not use them).
  if (process.env.CARDS_ONLY) { await b.close(); return; }
  // Screenshot cards from the preview UI, with focus points for the zoom in build.py.
  const focus = {};
  const center = (bx) => ({ x: Math.round(bx.x + bx.width / 2), y: Math.round(bx.y + bx.height / 2) });
  const q = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await q.goto('http://localhost:4173/?preview', { waitUntil: 'networkidle' });
  await q.evaluate(() => { document.documentElement.style.zoom = '1.3'; });
  const close = q.getByRole('button', { name: 'Hide how it works' });
  if (await close.count()) await close.click();
  await q.waitForTimeout(500);
  await q.evaluate(() => window.scrollTo(0, 0));
  await q.screenshot({ path: 'cards/radar-open.png' });
  focus['radar-open'] = center(await q.locator('.console-plan .fp-zone').nth(3).boundingBox()); // B7
  // matched report in the witness log, with the sensor floor beside it
  await q.evaluate(() => document.querySelector('.console').scrollIntoView({ block: 'start' }));
  await q.waitForTimeout(300);
  await q.screenshot({ path: 'cards/match.png' });
  focus['match'] = center(await q.locator('.log li.human:has(.log-match)').first().boundingBox());
  fs.writeFileSync('cards/focus.json', JSON.stringify(focus, null, 2));
  await b.close();
})();
