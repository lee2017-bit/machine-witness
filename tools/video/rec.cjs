// Records demo scenes from the preview UI as webm clips (placeholders for the real Jira takes).
const { chromium } = require('playwright');
const fs = require('fs');
const URL = 'http://localhost:4173/';
const W = 1920, H = 1080;
const wait = (p, ms) => p.waitForTimeout(ms);
async function scene(b, name, opts, fn) {
  const ctx = await b.newContext({ viewport: opts.viewport || { width: W, height: H }, deviceScaleFactor: 1, recordVideo: { dir: 'clips/tmp-' + name, size: opts.viewport || { width: W, height: H } } });
  const p = await ctx.newPage();
  await fn(p);
  const v = p.video();
  await ctx.close();
  fs.renameSync(await v.path(), 'clips/' + name + '.webm');
  fs.rmSync('clips/tmp-' + name, { recursive: true, force: true });
  console.log('recorded', name);
}
async function openRadar(p, q = '?preview', zoom = '1.3') {
  await p.goto(URL + q, { waitUntil: 'networkidle' });
  await p.evaluate((z) => { document.documentElement.style.zoom = z; try { localStorage.setItem('nmr-how-dismissed', '1'); } catch {} }, zoom);
  const close = p.getByRole('button', { name: 'Hide how it works' });
  if (await close.count()) await close.click();
  await wait(p, 400);
}
(async () => {
  const b = await chromium.launch();
  const only = process.argv[2];
  const run = (n) => !only || only.split(',').includes(n);
  if (run('s2-live')) await scene(b, 's2-live', {}, async (p) => {
    await openRadar(p, '?preview', '1.6');
    await p.getByRole('button', { name: 'Simulate shift' }).click();
    // Bring the sensor floor and the witness log into view.
    await p.evaluate(() => document.querySelector('.console').scrollIntoView({ block: 'start' }));
    await wait(p, 24000);
  });
  if (run('s3-portal')) await scene(b, 's3-portal', { viewport: { width: 430, height: 900 } }, async (p) => {
    await p.goto(URL + '?preview=portal', { waitUntil: 'networkidle' });
    await wait(p, 1500);
    const svg = p.locator('svg').first();
    const box = await svg.boundingBox();
    // B7 zone is at x 32..40, y 14..22 of a 60x36 plant
    await p.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.8, { steps: 1 });
    await p.mouse.move(box.x + box.width * (36 / 60), box.y + box.height * (18 / 36), { steps: 25 });
    await wait(p, 300);
    await p.mouse.click(box.x + box.width * (36 / 60), box.y + box.height * (18 / 36));
    await wait(p, 1500);
    const btn = p.getByRole('button', { name: 'Very close' });
    if (await btn.count()) { await btn.hover(); await wait(p, 400); await btn.click(); }
    await wait(p, 9000);
  });
  if (run('s4-scan')) await scene(b, 's4-scan', {}, async (p) => {
    await openRadar(p);
    await wait(p, 2000);
    const btn = p.getByRole('button', { name: 'Run hotspot scan' });
    await btn.hover(); await wait(p, 600); await btn.click();
    await wait(p, 9000);
  });
  if (run('s4-panel')) await scene(b, 's4-panel', { viewport: { width: 480, height: 1080 } }, async (p) => {
    await p.goto(URL + '?preview=panel', { waitUntil: 'networkidle' });
    await wait(p, 6000);
    await p.mouse.wheel(0, 500); await wait(p, 8000);
    await p.mouse.wheel(0, 500); await wait(p, 6000);
  });
  if (run('s5-verify')) await scene(b, 's5-verify', {}, async (p) => {
    await openRadar(p);
    await p.getByRole('button', { name: 'Run hotspot scan' }).click();
    await wait(p, 800);
    await p.getByRole('tab', { name: /Hotspots/ }).click();
    await wait(p, 3000);
    await p.mouse.wheel(0, 420);
    await wait(p, 31000);
  });
  if (run('s6-record')) await scene(b, 's6-record', { viewport: { width: 480, height: 1080 } }, async (p) => {
    await p.goto(URL + '?preview=panel', { waitUntil: 'networkidle' });
    await wait(p, 1000);
    const ta = p.locator('textarea').first();
    await ta.scrollIntoViewIfNeeded(); await wait(p, 1200);
    await ta.click();
    await ta.pressSequentially('Installed a convex mirror and a stop line at the corner', { delay: 55 });
    await wait(p, 800);
    const rec = p.getByRole('button', { name: /Record/ });
    await rec.hover(); await wait(p, 400); await rec.click();
    await wait(p, 6000);
  });
  await b.close();
})();
