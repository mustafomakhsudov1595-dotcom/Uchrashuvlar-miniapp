const { chromium } = require('playwright');
const fs = require('node:fs');
const dir = '/tmp/claude-0/-home-user-Uchrashuvlar-miniapp/265575d5-758f-5ed9-aa05-72c6887c1e8c/scratchpad/rec';
(async () => {
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ args: ['--force-device-scale-factor=2.6667', '--hide-scrollbars'] });
  const ctx = await browser.newContext({ viewport: { width: 405, height: 877 }, recordVideo: { dir, size: { width: 1080, height: 2340 } } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERR', e.message));
  await page.goto('file:///home/user/Uchrashuvlar-miniapp/yuk/docs/qollanma/index.html');
  await page.waitForFunction(() => window.ready && window.ready(), null, { timeout: 400000, polling: 500 });
  await page.waitForTimeout(500);
  await page.close(); await ctx.close(); await browser.close();
  console.log(fs.readdirSync(dir));
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
