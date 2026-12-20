// Renders how-it-works.html to public/video/ with headless Chromium + ffmpeg.
//   node video/render.mjs [film]                 -> public/video/<film>.mp4 + <film>-poster.webp
//   node video/render.mjs [film] --stills 3,9,40 -> PNG stills to $OUT_DIR (default: video/out)
// film is how-it-works (default), install (Windows), install-mac or install-linux.
// Every frame is seek(t) then a screenshot, so the film is frame-exact.
// The render is silent: run video/voiceover.sh afterwards to add the voice.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const film = args[0] && !args[0].startsWith('--') ? args[0] : 'how-it-works';
// install-mac / install-linux are install.html?os=mac|linux (one source, three systems)
const variant = !existsSync(resolve(here, `${film}.html`)) && film.match(/^(.+)-(\w+)$/);
const src = variant
  ? `${pathToFileURL(resolve(here, `${variant[1]}.html`)).href}?os=${variant[2]}`
  : pathToFileURL(resolve(here, `${film}.html`)).href;
const outDir = resolve(here, '../public/video');
const FPS = 30;
const stills = args.includes('--stills') ? args[args.indexOf('--stills') + 1].split(',').map(Number) : null;
const browser = process.env.CHROME || 'chromium';

const port = 9400 + Math.floor(Math.random() * 400);
const profile = resolve(process.env.TMPDIR || '/tmp', `sm-film-${port}`);
const chrome = spawn(browser, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--allow-file-access-from-files', '--force-color-profile=srgb', `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws;
for (let i = 0; i < 60 && !ws; i++) {
  try {
    const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page');
    const s = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r, j) => { s.onopen = r; s.onerror = j; });
    ws = s;
  } catch { await sleep(200); }
}
let id = 0; const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await send('Page.enable');
await send('Page.navigate', { url: src });
await sleep(1500);
const [duration, posterT] = (await send('Runtime.evaluate', { expression: '[window.DURATION, window.POSTER_T ?? 44]', returnByValue: true })).result.result.value;

const shot = async (t, format = 'png') => {
  await send('Runtime.evaluate', { expression: `seek(${t})` });
  const r = await send('Page.captureScreenshot', { format, quality: format === 'jpeg' ? 95 : undefined });
  return Buffer.from(r.result.data, 'base64');
};

if (stills) {
  const dir = resolve(process.env.OUT_DIR || resolve(here, 'out'));
  mkdirSync(dir, { recursive: true });
  for (const t of stills) writeFileSync(resolve(dir, `${film}-${t}.png`), await shot(t));
  console.log(`stills -> ${dir}`);
} else {
  mkdirSync(outDir, { recursive: true });
  const mp4 = resolve(outDir, `${film}.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-tune', 'animation', '-movflags', '+faststart', mp4],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  const frames = Math.round(duration * FPS);
  for (let f = 0; f < frames; f++) {
    const buf = await shot(f / FPS, 'jpeg');
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 150 === 0) process.stdout.write(`frame ${f}/${frames}\n`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  writeFileSync(resolve(outDir, 'poster.png'), await shot(posterT));
  const run = (a) => new Promise((r, j) => spawn('ffmpeg', a, { stdio: 'inherit' }).on('close', (c) => (c ? j(new Error(a.join(' '))) : r())));
  await run(['-y', '-loglevel', 'error', '-i', resolve(outDir, 'poster.png'), '-vf', 'scale=1280:-1', '-quality', '82', resolve(outDir, `${film}-poster.webp`)]);
  rmSync(resolve(outDir, 'poster.png'));
  console.log(`film -> ${outDir}`);
}
ws.close(); chrome.kill();
process.exit(0);
