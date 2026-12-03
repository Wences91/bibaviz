// The screenshots and animations of the README, taken from the interface itself.
//
//   electron scripts/screenshots.mjs <folder with wos.txt, scopus.csv and openalex.csv> [output folder]
//
// In a synced folder, where node_modules lives elsewhere (see scripts/desktop.sh):
//
//   ~/.bibaviz-dev/shell/node_modules/.bin/electron scripts/screenshots.mjs samples
//
// It opens the interface in a hidden window, in English and light mode and with a profile of its
// own in the temporary folder, so it never touches real projects or preferences. It imports the
// three files, walks through the screens and writes to docs/img (or the output folder) the
// stills as PNG and, with scripts/screenshots_gif.py (Python with Pillow), the animations as GIF.
// The stills show no person: no data sheet and no co-authorship network.
import { app, BrowserWindow } from 'electron';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2).filter((a) => !a.startsWith('-') && !/screenshots\.mjs$/.test(a));
const SAMPLES = path.resolve(args[0] || path.join(ROOT, 'samples'));
const OUT = path.resolve(args[1] || path.join(ROOT, 'docs', 'img'));
const FILES = ['wos.txt', 'scopus.csv', 'openalex.csv'];
const W = 1280; const H = 800;             // the window, in CSS pixels. Stills come out at twice that
const GIF_W = 1100;                        // width of the animations
const PROJECT = 'Altmetrics and science communication';
const TOPIC = 'Citizen science and biodiversity monitoring';

const work = mkdtempSync(path.join(os.tmpdir(), 'bibaviz-shots-'));
app.setPath('userData', path.join(work, 'profile'));
app.commandLine.appendSwitch('force-device-scale-factor', '2');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- the interface and the sample files, served to the window ---------- */
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.dat': 'application/octet-stream' };
function serve() {
  const server = http.createServer(async (req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = url.startsWith('/samples/') ? path.join(SAMPLES, path.basename(url)) : path.join(ROOT, path.normalize(url));
    if (!file.startsWith(SAMPLES) && !file.startsWith(path.join(ROOT, 'app'))) { res.writeHead(403).end(); return; }
    try { const data = await fs.readFile(file); res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data); } catch { res.writeHead(404).end(); }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/* ---------- helpers that run inside the page ---------- */
const HELPERS = `(() => {
  if (window.S) return;
  const S = window.S = {};
  S.pause = (ms) => new Promise((r) => setTimeout(r, ms));
  S.all = (sel, re) => [...document.querySelectorAll(sel)].filter((x) => x.getClientRects().length && (!re || re.test(x.textContent.trim())));
  S.one = (sel, re) => { const x = S.all(sel, re)[0]; if (!x) throw new Error('not found: ' + sel + ' ' + (re || '')); return x; };
  S.until = async (test, ms = 10000) => { const t0 = performance.now(); for (;;) { let v = null; try { v = test(); } catch { /* not there yet */ } if (v) return v; if (performance.now() - t0 > ms) throw new Error('timed out: ' + test); await S.pause(80); } };
  S.press = async (sel, re, wait = 450) => { S.one(sel, re).click(); await S.pause(wait); };
  S.type = (el, text) => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, text); el.dispatchEvent(new Event('input', { bubbles: true })); };
  // A captured page has no pointer, so one is drawn.
  let cur = null; let pos = [${W} * 0.62, ${H} * 0.7];
  S.pointer = () => {
    if (cur) return cur;
    cur = document.createElement('div');
    cur.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" style="display:block;filter:drop-shadow(0 1px 2px rgba(15,20,25,.35))"><path d="M5 2.5v17l4.6-4.3 3.1 6.6 2.7-1.2-3.1-6.5h6.2z" fill="#0f1419" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    cur.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;will-change:transform;transform:translate(' + pos[0] + 'px,' + pos[1] + 'px)';
    document.body.appendChild(cur); return cur;
  };
  S.moveTo = async (el, ms = 620, at = [0.5, 0.5]) => {
    const c = S.pointer(); const r = el.getBoundingClientRect();
    pos = [r.left + r.width * at[0], r.top + r.height * at[1]];
    c.style.transition = 'transform ' + ms + 'ms cubic-bezier(.45,.05,.25,1)'; c.style.transform = 'translate(' + (pos[0] - 4) + 'px,' + (pos[1] - 2) + 'px)';
    await S.pause(ms + 120);
  };
  S.click = async (el, wait = 500) => { await S.moveTo(el); el.click(); await S.pause(wait); };
  // Drags a field onto a zone with the events a real drag sends, carrying a copy of the field.
  S.drag = async (chip, zone) => {
    chip.scrollIntoView({ block: 'center', behavior: 'smooth' }); await S.pause(500);
    await S.moveTo(chip, 620, [0.35, 0.5]); await S.pause(200);
    const dt = new DataTransfer(); const ev = (type) => new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt });
    const ghost = chip.cloneNode(true); const w = chip.getBoundingClientRect().width;
    ghost.style.cssText = 'position:absolute;left:10px;top:14px;width:' + Math.min(w, 190) + 'px;background:var(--panel,#fff);border:1px solid var(--line,#d8dae2);box-shadow:0 6px 18px rgba(15,20,25,.16);opacity:.94';
    chip.dispatchEvent(ev('dragstart')); S.pointer().appendChild(ghost); await S.pause(300);
    await S.moveTo(zone, 820); zone.dispatchEvent(ev('dragover')); await S.pause(400);
    zone.dispatchEvent(ev('drop')); chip.dispatchEvent(ev('dragend')); ghost.remove(); await S.pause(200);
  };
  S.shelf = (re) => S.all('.shelf').find((s) => re.test(s.querySelector('.lab')?.textContent || ''));
})()`;

/* ---------- capture ---------- */
let win = null;
const run = (code) => win.webContents.executeJavaScript(`(async () => { ${code} })()`, true);
const stills = [];
async function still(name) {
  await sleep(350);
  const file = path.join(work, name + '.png');
  await fs.writeFile(file, (await win.webContents.capturePage()).toPNG());
  stills.push(name); console.log('still ' + name);
}
/** Records the window while `action` runs, as numbered frames with the moment of each. */
async function record(name, action, { tail = 0 } = {}) {
  const dir = path.join(work, name); await fs.mkdir(dir, { recursive: true });
  const frames = []; const state = { done: false }; const t0 = performance.now();
  const loop = (async () => {
    while (!state.done) {
      const at = performance.now();
      const img = await win.webContents.capturePage().catch(() => null); // nothing to capture while a page is being replaced
      if (img && !img.isEmpty()) frames.push({ t: Math.round(at - t0), img: img.resize({ width: GIF_W, quality: 'best' }) });
      const spent = performance.now() - at; if (spent < 70) await sleep(70 - spent);
    }
  })();
  try { await action(); if (tail) await sleep(tail); } finally { state.done = true; await loop; }
  for (let i = 0; i < frames.length; i++) await fs.writeFile(path.join(dir, String(i).padStart(4, '0') + '.png'), frames[i].img.toPNG());
  await fs.writeFile(path.join(dir, 'times.json'), JSON.stringify(frames.map((f) => f.t)));
  console.log(`animation ${name}, ${frames.length} frames in ${Math.round((performance.now() - t0) / 100) / 10} s`);
}

async function main() {
  for (const f of FILES) await fs.access(path.join(SAMPLES, f)).catch(() => { throw new Error(`Missing ${f} in ${SAMPLES}`); });
  const server = await serve(); const base = `http://127.0.0.1:${server.address().port}`;
  win = new BrowserWindow({ width: W, height: H, useContentSize: true, show: false, backgroundColor: '#ffffff', webPreferences: { backgroundThrottling: false, contextIsolation: true, sandbox: true } });
  win.webContents.on('console-message', (e) => { if (e.level === 'error') console.log('page error: ' + e.message); });

  // preferences first, on a page of the same origin, so that the interface opens as wanted
  await win.loadURL(base + '/app/favicon.svg');
  await win.webContents.executeJavaScript(`localStorage.setItem('bibaviz.lang', '"en"'); localStorage.setItem('bibaviz.theme', '"light"'); localStorage.setItem('bibaviz.tourAsked', 'true');`);
  await win.loadURL('data:text/html,<body style="background:%23fff"></body>'); // a blank page, which the animation drops

  // 1. the welcome: the mark blinks, smiles and settles, and the three ways of working appear
  await record('welcome', async () => { await win.loadURL(base + '/app/index.html'); await sleep(6400); });
  await run(HELPERS);

  // 2. guided analysis: the notice it opens with, and a topic turned into concepts and a search strategy
  await run(`await S.press('.choice', /Guided analysis/, 700);`);
  await still('notice');
  // the notice cannot be closed for three seconds, and its button answers a moment after it changes
  await run(`await S.until(() => S.all('.modal button', /^Understood/)[0]); await S.pause(400); await S.press('.modal button', /^Understood/, 600);
    await S.until(() => !document.querySelector('.modal'));
    await S.press('.choice', /What it is about/, 700);
    S.type(S.one('textarea.ask-input'), ${JSON.stringify(TOPIC)}); await S.pause(500);
    S.one('textarea.ask-input').blur(); const h = S.one('h1.stage-q'); const page = h.closest('.page');
    page.scrollTop += h.getBoundingClientRect().top - page.getBoundingClientRect().top - 12; await S.pause(900);`);
  await still('guided');

  // 3. a project with the three databases: the assistant asks what it cannot decide
  await run(`const sess = await import('./js/ui/session.js'); window.__bibaviz.setState({ screen: 'home', ws: null }); await S.pause(300);
    await sess.createProject(${JSON.stringify(PROJECT)}, ''); const ws = window.__bibaviz.state.ws;
    const picked = await Promise.all(${JSON.stringify(FILES)}.map(async (n) => ({ name: n, path: null, bytes: new Uint8Array(await (await fetch('/samples/' + n)).arrayBuffer()) })));
    await window.__bibaviz.importPicked(ws, picked);
    // the files are read in pieces: the assistant goes on once it has read them all
    await S.until(() => { const b = S.all('.modal button', /^Continue/)[0]; return b && !b.disabled && !document.querySelector('.modal .drop.busy'); }); await S.pause(500);
    await S.press('.modal button', /^Continue/, 800);`);
  await still('duplicates');
  await run(`await S.press('.modal button', /^Continue/, 600); await S.press('.modal button', /^Import/, 1200); await S.until(() => S.all('.modal h3', /Overlap between databases/)[0]);`);
  // the toasts of the import go away before the next still
  await run(`await S.press('.modal button', /^Continue/, 600); window.__bibaviz.setState({ tab: 'data', section: 'issues' }); await S.pause(3600);`);
  await still('problems');
  await run(`window.__bibaviz.setState({ tab: 'data', section: 'summary' }); await S.pause(900);`);
  await still('summary');

  // 4. figures: a thematic map with its clusters and the collaboration between countries
  await run(`const cat = await import('./js/viz/catalog.js'); const { state, setState } = window.__bibaviz; const ws = state.ws;
    window.addView = (type, patch, blank) => { let v = cat.newView(type, cat.profile(ws.records, ws.geo)); if (patch) patch(v); if (blank) v = cat.blankView(v); ws.views.push(v); ws.dirty.views.add(v.id); setState({ tab: v.id }); return v; };
    addView('netCooc', (v) => { v.level = 'keywords'; v.name = 'Thematic map'; }); await S.pause(5200);`);
  await still('network');
  await run(`addView('mapFlows', (v) => { v.name = 'Collaboration'; }); await S.pause(3000);`);
  await still('map');

  // 5. building a figure: it starts empty, its level is chosen on the stack of layers and an indicator is dragged to its space
  await run(`addView('timeBars', (v) => { v.name = 'Output by type'; }, true); await S.pause(900); S.pointer(); await S.pause(200);`);
  await record('builder', () => run(`
    await S.pause(800);
    await S.click(S.one('.ptab', /Document characteristics/), 1000);
    const layer = S.all('.lv').find((g) => /^Document types/.test(g.querySelector('.lv-name').textContent)); await S.moveTo(layer.querySelector('.lv-name'), 700);
    layer.dispatchEvent(new MouseEvent('click', { bubbles: true })); await S.pause(1100);
    await S.click(S.one('.b-fields .dimrow', /Scientific output/), 800);
    await S.drag(S.one('.b-fields .chip', /^#?\\s*Documents/), S.one('.shelf.space.need')); await S.pause(1400);
    await S.click(S.one('.b-bar button', /^Export$/), 400); await S.pause(400);`), { tail: 200 });

  // 6. a dashboard: figures of the project laid out on a sheet, with a block of text
  await run(`const { state, setState } = window.__bibaviz; const ws = state.ws; setState({ menu: null }); await S.pause(200);
    const B = await import('./js/ui/board.js'); const b = B.newBoard(ws); b.name = 'Overview';
    const bars = ws.views.find((v) => v.type === 'timeBars'); const map = ws.views.find((v) => v.type === 'mapFlows'); const net = ws.views.find((v) => v.type === 'netCooc');
    b.items = [{ id: 'i1', kind: 'text', x: 0, y: 0, w: 12, h: 3, md: '# ' + ${JSON.stringify(PROJECT)} + '\\n\\nWhat the dataset holds, **by document type** and *by country*, with the thematic map of its keywords.' },
      { id: 'i2', kind: 'view', view: bars.id, x: 0, y: 3, w: 5, h: 9 }, { id: 'i3', kind: 'view', view: map.id, x: 5, y: 3, w: 7, h: 9 }, { id: 'i4', kind: 'view', view: net.id, x: 0, y: 12, w: 12, h: 9 }];
    ws.boards.push(b); B.touchBoard(ws, b); S.pointer().style.display = 'none'; setState({ tab: b.id }); await S.pause(5200);`);
  await still('dashboard');

  server.close();
  await fs.mkdir(OUT, { recursive: true });
  const py = spawnSync(process.platform === 'win32' ? 'python' : 'python3', [path.join(ROOT, 'scripts', 'screenshots_gif.py'), work, OUT, ...stills], { stdio: 'inherit' });
  if (py.status !== 0) throw new Error('scripts/screenshots_gif.py failed. It needs Python with Pillow. The frames are in ' + work);
  await fs.rm(work, { recursive: true, force: true });
}

app.whenReady().then(main).then(() => app.quit(), (e) => { console.error(e); app.exit(1); });
