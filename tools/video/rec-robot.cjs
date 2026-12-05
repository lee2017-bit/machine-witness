const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: 'clips/tmp-robot', size: { width: 1920, height: 1080 } } });
  const p = await ctx.newPage();
  await p.goto('file://' + path.resolve('cards/robot-scene.html'));
  await p.waitForTimeout(15500);
  const v = p.video(); await ctx.close(); fs.renameSync(await v.path(), 'clips/s2-robot.webm'); fs.rmSync('clips/tmp-robot', { recursive: true, force: true });
  await b.close();
})();
