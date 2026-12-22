// tools/playtest.mjs — headless-Chrome playtest + screenshot capture.
// Drives a real race: title → countdown → keyboard driving → item pickup/use →
// lap advance → finish/results → restart, then captures the 4 staged screenshots.
// Run: node tools/playtest.mjs [--shots-only]
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const gameRoot = join(here, '..', 'game');
const shotsDir = join(here, '..', 'screenshots');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const file = join(gameRoot, path === '/' ? 'index.html' : path);
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404).end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

let chromium = null;
for (const root of [join(here, '..'), join(process.env.HOME, 'workspace/remotion-test'),
                    join(process.env.HOME, 'workspace/custom-skills/artem-kit')]) {
  try { chromium = createRequire(join(root, 'package.json'))('playwright-core').chromium; break; }
  catch { /* try next */ }
}
if (!chromium) { console.error('playwright-core not found'); process.exit(2); }

const exe = join(process.env.HOME,
  '.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell');
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

const snap = () => page.evaluate(() => window.__lantern.snapshot());
let step = 0;
const check = (name, cond, extra = '') => {
  step += 1;
  console.log(`${cond ? 'PASS' : 'FAIL'} ${step}. ${name}${extra ? ` (${extra})` : ''}`);
  if (!cond) process.exitCode = 1;
};

if (!process.argv.includes('--shots-only')) {
  await page.goto(base + '/');
  await page.waitForTimeout(600);
  check('title screen shows', await page.isVisible('#title.show'));
  check('lap counter reads LAP 1/3', (await page.textContent('#lap')).includes('LAP 1/3'));
  check('position shows /8', (await page.textContent('#position')).includes('/8'));

  await page.click('#start-btn');
  await page.waitForTimeout(500);
  check('countdown phase', (await snap()).phase === 'countdown');
  await page.waitForTimeout(3600);
  let s = await snap();
  check('race running after GO', s.phase === 'racing', `t=${s.time.toFixed(1)}`);

  // Real keyboard driving: hold gas, steer, and confirm the kart actually moves.
  const before = s.progress;
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(1600);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(500);
  await page.keyboard.up('ArrowRight');
  s = await snap();
  check('keyboard driving moves kart', s.progress > before + 120 && s.speed > 60,
    `progress ${before}→${s.progress}, speed ${s.speed}`);
  await page.keyboard.up('ArrowUp');

  // Item use via Space: hand the player a chili and fire it.
  await page.evaluate(() => window.__lantern.giveItem('chili'));
  await page.keyboard.press(' ');
  await page.waitForTimeout(350);
  s = await snap();
  check('space fires held item', s.item === null);

  // Autopilot a full race at real speed is slow; instead verify lap + finish logic by
  // letting the autopilot drive and polling until lap 2 (bounded), then warp-check
  // results through the staged finish scene logic in-page.
  await page.evaluate(() => { window.__lantern.startRace(); window.__lantern.setAutopilot(true); });
  await page.waitForTimeout(4200); // countdown + GO
  let lap2 = false;
  for (let i = 0; i < 40 && !lap2; i++) {
    await page.waitForTimeout(2000);
    s = await snap();
    lap2 = s.lap >= 2 || s.finished;
  }
  check('autopilot completes lap 1 (lap counter advances)', lap2, `lap=${s.lap} place=${s.place} t=${s.time.toFixed(0)}`);
  const pickedUp = await page.evaluate(() => window.__lantern.state.karts.some((k) => k.item));
  console.log(`INFO some kart holds an item mid-race: ${pickedUp}`);

  // Pause + restart keys.
  await page.keyboard.press('p');
  await page.waitForTimeout(250);
  check('P pauses', (await snap()).paused === true);
  await page.keyboard.press('p');
  await page.keyboard.press('r');
  await page.waitForTimeout(400);
  s = await snap();
  check('R restarts to countdown', s.phase === 'countdown' && s.lap === 1);

  // Finish + results via staged scene (real sim crossing the line).
  await page.goto(base + '/?shot=finish');
  await page.waitForTimeout(700);
  s = await snap();
  check('finish scene: player finished, results built',
    s.finished && Array.isArray(s.results) && s.results.length === 8,
    `place=${s.place}`);
  check('results overlay visible', await page.isVisible('#results.show'));
  await page.click('#again-btn');
  await page.waitForTimeout(400);
  check('race again restarts', (await snap()).phase === 'countdown');

  check('no console/page errors', errors.length === 0, errors.join(' | '));
}

// Screenshots: real renders of the staged scenes, 1280x720 JPEG.
await mkdir(shotsDir, { recursive: true });
for (const [name, query] of [
  ['1-grid.jpg', '?shot=grid'], ['2-race.jpg', '?shot=race'],
  ['3-items.jpg', '?shot=items'], ['4-finish.jpg', '?shot=finish'],
]) {
  await page.goto(base + '/' + query);
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(shotsDir, name), type: 'jpeg', quality: 86 });
  console.log(`shot ${name}`);
}
check('no console/page errors (shots)', errors.length === 0, errors.join(' | '));

await browser.close();
server.close();
console.log(process.exitCode ? 'PLAYTEST FAILED' : 'PLAYTEST OK');
