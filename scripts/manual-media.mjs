// The pictures and the clips of the manual, taken from the interface itself.
//
//   electron scripts/manual-media.mjs [es] [en] [ca] [--stills] [--clips]
//
// In a synced folder, where node_modules lives elsewhere (see scripts/desktop.sh):
//
//   ~/.bibaviz-dev/shell/node_modules/.bin/electron scripts/manual-media.mjs
//
// For each language it opens the interface in a hidden window, in light mode and with a
// profile of its own in the temporary folder, opens the example project and walks through the
// screens the manual talks about. It writes the stills to app/manual/img/<language>/ as WebP
// and the clips to app/manual/clips/<language>/ as WebM, each clip with its captions.
//
// Nothing else is needed: the pictures are packed and the clips are encoded by the browser
// engine of Electron (canvas and WebCodecs), and the WebM file is put together here.
// No still and no clip shows people: no data sheet, no authors, no co-authorship.
//
// The screens are reached by what they are and not by what they say (classes, data-help and
// data-level), so the same steps work in the three languages. If a screen changes its
// structure, the steps below have to follow.
import { app, BrowserWindow } from 'electron';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { mkdtempSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2).filter((a) => !/manual-media\.mjs$/.test(a));
const LANGS = ['es', 'en', 'ca'].filter((l) => !args.some((a) => /^(es|en|ca)$/.test(a)) || args.includes(l));
const only = args.includes('--stills') ? 'stills' : args.includes('--clips') ? 'clips' : null;
const OUT = path.join(ROOT, 'app', 'manual');
const W = 1280; const H = 800;            // the window, in CSS pixels
const STILL_W = 1600;                      // width of the stills
const CLIP_W = 1120; const CLIP_H = 700;   // size of the clips
const QUANTIZER = 44;                      // how much a clip is compressed, 0 (best) to 63

const work = mkdtempSync(path.join(os.tmpdir(), 'bibaviz-manual-'));
app.setPath('userData', path.join(work, 'profile'));
app.commandLine.appendSwitch('force-device-scale-factor', '2');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- what the captions say ---------- */
const CAPTIONS = {
  example: [
    { es: 'El proyecto de ejemplo se abre desde la pantalla de inicio', en: 'The example project opens from the start screen', ca: "El projecte d'exemple s'obre des de la pantalla d'inici" },
    { es: 'Son datos reales de OpenAlex, y la tarjeta de la esquina es el recorrido', en: 'These are real data from OpenAlex, and the card in the corner is the walk', ca: 'Són dades reals d’OpenAlex, i la targeta de la cantonada és el recorregut' },
    { es: 'Cada paso dice qué mirar y lleva a esa parte de la aplicación', en: 'Each step says what to look at and takes you to that part of the application', ca: "Cada pas diu què cal mirar i porta a aquella part de l'aplicació" },
    { es: 'Antes de dibujar nada, los problemas dicen qué limita el análisis', en: 'Before drawing anything, the problems say what limits the analysis', ca: "Abans de dibuixar res, els problemes diuen què limita l'anàlisi" },
    { es: 'En los pasos de las figuras, el recorrido puede construirla por ti', en: 'In the steps about figures, the walk can build the figure for you', ca: 'En els passos de les figures, el recorregut la pot construir per tu' },
    { es: 'La figura queda en su pestaña, lista para cambiarla o exportarla', en: 'The figure stays in its own tab, ready to be changed or exported', ca: 'La figura queda a la seva pestanya, a punt per canviar-la o exportar-la' },
  ],
  clean: [
    { es: 'En Limpieza, un filtro decide qué tipos de documento entran en el análisis', en: 'In Cleaning, a filter decides which document types enter the analysis', ca: "A Neteja, un filtre decideix quins tipus de document entren a l'anàlisi" },
    { es: 'Se marca lo que sobra, aquí las revisiones', en: 'What is not wanted is ticked, here the reviews', ca: 'Es marca el que sobra, aquí les revisions' },
    { es: 'Un filtro no borra nada. Aparta los registros y lo anota', en: 'A filter deletes nothing. It sets the records aside and writes it down', ca: 'Un filtre no esborra res. Aparta els registres i ho anota' },
    { es: 'Queda arriba, en la lista de lo que está activo, con lo que ha apartado', en: 'It stays at the top, in the list of what is active, with what it set aside', ca: 'Queda a dalt, a la llista del que està actiu, amb el que ha apartat' },
    { es: 'Y se quita cuando quieras. Los registros vuelven al conjunto', en: 'And it is taken away whenever you like. The records come back to the dataset', ca: 'I es treu quan vulguis. Els registres tornen al conjunt' },
  ],
  figure: [
    { es: 'Una figura empieza por elegir qué quieres mostrar', en: 'A figure starts by choosing what you want to show', ca: 'Una figura comença per triar què vols mostrar' },
    { es: 'Dentro de cada familia se elige el gráfico', en: 'Within each family you choose the chart', ca: 'Dins de cada família es tria el gràfic' },
    { es: 'Nace vacía. Primero se elige el nivel de análisis, en la pila de capas', en: 'It starts empty. The level of analysis comes first, on the stack of layers', ca: "Neix buida. Primer es tria el nivell d'anàlisi, a la pila de capes" },
    { es: 'Después, cada indicador se arrastra a su espacio', en: 'Then each indicator is dragged to its space', ca: 'Després, cada indicador s’arrossega al seu espai' },
    { es: 'La figura se dibuja en cuanto tiene lo que necesita', en: 'The figure is drawn as soon as it has what it needs', ca: 'La figura es dibuixa tan bon punt té el que necessita' },
    { es: 'Y se exporta con su ficha de método', en: 'And it is exported with its method note', ca: 'I s’exporta amb la seva fitxa de mètode' },
  ],
  network: [
    { es: 'Las redes son una familia más de gráficos', en: 'Networks are one more family of charts', ca: 'Les xarxes són una família més de gràfics' },
    { es: 'Un mapa temático une las palabras clave que aparecen en los mismos documentos', en: 'A thematic map joins the keywords that appear in the same documents', ca: 'Un mapa temàtic uneix les paraules clau que apareixen en els mateixos documents' },
    { es: 'El nivel dice qué palabras clave se usan', en: 'The level says which keywords are used', ca: 'El nivell diu quines paraules clau es fan servir' },
    { es: 'Cada color es un clúster, un grupo de palabras que suelen ir juntas', en: 'Each colour is a cluster, a group of words that tend to go together', ca: 'Cada color és un clúster, un grup de paraules que solen anar juntes' },
    { es: 'Un clic en un enlace enseña los documentos que hay detrás', en: 'A click on a link shows the documents behind it', ca: 'Un clic en un enllaç ensenya els documents que hi ha al darrere' },
  ],
  dashboard: [
    { es: 'Un dashboard es una hoja para reunir figuras y texto', en: 'A dashboard is a sheet to bring figures and text together', ca: 'Un tauler és un full per reunir figures i text' },
    { es: 'Las figuras del proyecto se añaden con un clic, o arrastrándolas', en: 'The figures of the project are added with a click, or by dragging them', ca: 'Les figures del projecte s’afegeixen amb un clic, o arrossegant-les' },
    { es: 'Un bloque de texto se escribe en Markdown', en: 'A block of text is written in Markdown', ca: 'Un bloc de text s’escriu en Markdown' },
    { es: 'La hoja se imprime o se guarda como PDF', en: 'The sheet is printed or saved as a PDF', ca: 'El full s’imprimeix o es desa com a PDF' },
  ],
};
const BOARD_TEXT = {
  es: '# Altmetrics, 2012 a 2025\n\nCuánto se publica y **dónde**.',
  en: '# Altmetrics, 2012 to 2025\n\nHow much is published and **where**.',
  ca: '# Altmetrics, 2012 a 2025\n\nQuant es publica i **on**.',
};
const TOPIC = 'Altmetrics and social media attention to research';

/* ---------- the interface, the frames and the page that encodes, served to the windows ---------- */
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webm': 'video/webm', '.woff2': 'font/woff2', '.md': 'text/markdown; charset=utf-8', '.dat': 'application/octet-stream' };
function serve() {
  const server = http.createServer(async (req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (url === '/encoder') { res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><meta charset="utf-8"><body></body>'); return; }
    const file = url.startsWith('/frames/') ? path.join(work, path.normalize(url.slice(8))) : path.join(ROOT, path.normalize(url));
    if (!file.startsWith(work) && !file.startsWith(path.join(ROOT, 'app'))) { res.writeHead(403).end(); return; }
    try { const data = await fs.readFile(file); res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data); } catch { res.writeHead(404).end(); }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/* ---------- helpers that run inside the interface ---------- */
function installHelpers(W, H) {
  if (window.S) return;
  const S = window.S = {};
  S.pause = (ms) => new Promise((r) => setTimeout(r, ms));
  S.all = (sel) => [...document.querySelectorAll(sel)].filter((x) => x.getClientRects().length);
  S.one = (sel, i = 0) => { const x = S.all(sel)[i]; if (!x) throw new Error('not found: ' + sel + ' #' + i); return x; };
  S.until = async (test, ms = 15000) => { const t0 = performance.now(); for (;;) { let v = null; try { v = test(); } catch { /* not there yet */ } if (v) return v; if (performance.now() - t0 > ms) throw new Error('timed out: ' + test); await S.pause(80); } };
  S.state = () => window.__bibaviz.state; S.set = (patch) => window.__bibaviz.setState(patch);
  S.type = (el, text) => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, text); el.dispatchEvent(new Event('input', { bubbles: true })); };
  // A captured page has no pointer, so one is drawn.
  let cur = null; let pos = [W * 0.6, H * 0.62];
  S.pointer = () => {
    if (cur && cur.isConnected) return cur;
    cur = document.createElement('div');
    cur.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" style="display:block;filter:drop-shadow(0 1px 2px rgba(15,20,25,.35))"><path d="M5 2.5v17l4.6-4.3 3.1 6.6 2.7-1.2-3.1-6.5h6.2z" fill="#0f1419" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    cur.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;will-change:transform;transform:translate(' + pos[0] + 'px,' + pos[1] + 'px)';
    document.body.appendChild(cur); return cur;
  };
  S.hidePointer = () => { if (cur) cur.style.display = 'none'; };
  S.moveToPoint = async (x, y, ms = 620) => {
    const c = S.pointer(); c.style.display = ''; pos = [x, y];
    c.style.transition = 'transform ' + ms + 'ms cubic-bezier(.45,.05,.25,1)'; c.style.transform = 'translate(' + (x - 4) + 'px,' + (y - 2) + 'px)';
    await S.pause(ms + 120);
  };
  S.moveTo = async (el, ms = 620, at = [0.5, 0.5]) => { el.scrollIntoView?.({ block: 'nearest' }); const r = el.getBoundingClientRect(); await S.moveToPoint(r.left + r.width * at[0], r.top + r.height * at[1], ms); };
  S.click = async (el, wait = 500, at) => { await S.moveTo(el, 620, at); el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); await S.pause(wait); };
  // Drags a field onto a zone with the events a real drag sends, carrying a copy of the field.
  S.drag = async (chip, zone) => {
    chip.scrollIntoView({ block: 'center' }); await S.pause(300);
    await S.moveTo(chip, 620, [0.35, 0.5]); await S.pause(200);
    const dt = new DataTransfer(); const ev = (type) => new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt });
    const ghost = chip.cloneNode(true); const w = chip.getBoundingClientRect().width;
    ghost.style.cssText = 'position:absolute;left:10px;top:14px;width:' + Math.min(w, 190) + 'px;background:var(--panel,#fff);border:1px solid var(--line,#d8dae2);box-shadow:0 6px 18px rgba(15,20,25,.16);opacity:.94';
    chip.dispatchEvent(ev('dragstart')); S.pointer().appendChild(ghost); await S.pause(300);
    await S.moveTo(zone, 820); zone.dispatchEvent(ev('dragover')); await S.pause(400);
    zone.dispatchEvent(ev('drop')); chip.dispatchEvent(ev('dragend')); ghost.remove(); await S.pause(200);
  };
  // The caption of a clip, at the foot of the window.
  let cap = null;
  S.caption = async (text, hold = 0) => {
    if (!cap || !cap.isConnected) {
      cap = document.createElement('div');
      cap.style.cssText = 'position:fixed;left:50%;bottom:54px;transform:translateX(-50%);z-index:2147483646;pointer-events:none;max-width:78%;padding:11px 20px;background:rgba(15,20,25,.93);color:#fff;font:500 17px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;letter-spacing:-.005em;text-align:center;box-shadow:0 6px 24px rgba(15,20,25,.28);opacity:0;transition:opacity .22s ease';
      document.body.appendChild(cap);
    }
    if (!text) { cap.style.opacity = '0'; await S.pause(240); return; }
    if (cap.style.opacity === '1') { cap.style.opacity = '0'; await S.pause(200); }
    cap.textContent = text; cap.style.opacity = '1'; await S.pause(260 + hold);
  };
  // How long a caption stays for it to be read: by its length, within reason.
  S.read = (text) => Math.max(1700, Math.min(4200, 900 + text.length * 42));
  // Toasts are left out of what is captured, because they cover the foot, where the captions go. So is the
  // version number, so that a picture does not grow old with each version, and the line under each document
  // of a link, which carries its first author: no clip shows people.
  S.quiet = () => { if (!document.getElementById('s-quiet')) { const st = document.createElement('style'); st.id = 's-quiet'; st.textContent = '.toasts{display:none!important}.statusbar .it:first-child{visibility:hidden}.link-panel .lp-sub{display:none!important}'; document.head.appendChild(st); } };
}

/* ---------- what runs in the page that encodes ---------- */
async function packStill(url, width, quality) {
  const bmp = await createImageBitmap(await (await fetch(url)).blob());
  const w = Math.min(width, bmp.width); const h = Math.round((bmp.height * w) / bmp.width);
  const canvas = new OffscreenCanvas(w, h); const c = canvas.getContext('2d'); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(bmp, 0, 0, w, h);
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality });
  const bytes = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
/**
 * Encodes numbered frames as VP9 and puts them in a WebM file, with its duration and its cues
 * so that the player knows how long it is and can move through it. Resolves to the file in
 * base 64 and to what a <video> says of it.
 */
async function encodeClip(urls, times, width, height, quantizer) {
  const chunks = []; let failed = null;
  const enc = new VideoEncoder({ output: (c) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); chunks.push({ key: c.type === 'key', t: Math.round(c.timestamp / 1000), data: b }); }, error: (e) => { failed = e; } });
  let cfg = { codec: 'vp09.00.31.08', width, height, framerate: 12, bitrateMode: 'quantizer', latencyMode: 'quality' }; let byQuality = true;
  if (!(await VideoEncoder.isConfigSupported(cfg)).supported) { cfg = { codec: 'vp09.00.31.08', width, height, framerate: 12, bitrate: 600000, latencyMode: 'quality' }; byQuality = false; }
  enc.configure(cfg);
  const canvas = new OffscreenCanvas(width, height); const c2 = canvas.getContext('2d'); c2.imageSmoothingQuality = 'high';
  let lastKey = -1e9;
  for (let i = 0; i < urls.length; i++) {
    const bmp = await createImageBitmap(await (await fetch(urls[i])).blob());
    c2.drawImage(bmp, 0, 0, width, height); bmp.close();
    const frame = new VideoFrame(canvas, { timestamp: times[i] * 1000 });
    // few key frames: on a screen that hardly moves they are most of what a clip weighs
    const keyFrame = times[i] - lastKey >= 12000; if (keyFrame) lastKey = times[i];
    enc.encode(frame, byQuality ? { keyFrame, vp9: { quantizer } } : { keyFrame }); frame.close();
    while (enc.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 8));
    if (failed) throw failed;
  }
  await enc.flush(); enc.close(); if (failed) throw failed;

  /* --- WebM --- */
  const cat = (parts) => { let n = 0; for (const p of parts) n += p.length; const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
  const size = (n) => { for (let l = 1; l <= 8; l++) if (n < 2 ** (7 * l) - 1) { const b = new Uint8Array(l); let v = n; for (let i = l - 1; i >= 0; i--) { b[i] = v % 256; v = Math.floor(v / 256); } b[0] |= 1 << (8 - l); return b; } throw new Error('too large'); };
  const el = (id, ...parts) => { const body = cat(parts); return cat([new Uint8Array(id), size(body.length), body]); };
  const uint = (n, width0 = 0) => { const out = []; let v = n; do { out.unshift(v % 256); v = Math.floor(v / 256); } while (v > 0); while (out.length < width0) out.unshift(0); return new Uint8Array(out); };
  const f64 = (x) => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, x); return b; };
  const str = (s) => new TextEncoder().encode(s);
  const duration = (chunks.length ? chunks[chunks.length - 1].t : 0) + 400;
  const header = el([0x1A, 0x45, 0xDF, 0xA3], el([0x42, 0x86], uint(1)), el([0x42, 0xF7], uint(1)), el([0x42, 0xF2], uint(4)), el([0x42, 0xF3], uint(8)), el([0x42, 0x82], str('webm')), el([0x42, 0x87], uint(2)), el([0x42, 0x85], uint(2)));
  const info = el([0x15, 0x49, 0xA9, 0x66], el([0x2A, 0xD7, 0xB1], uint(1000000)), el([0x4D, 0x80], str('Bib-a-Viz')), el([0x57, 0x41], str('Bib-a-Viz')), el([0x44, 0x89], f64(duration)));
  const tracks = el([0x16, 0x54, 0xAE, 0x6B], el([0xAE], el([0xD7], uint(1)), el([0x73, 0xC5], uint(1)), el([0x9C], uint(0)), el([0x22, 0xB5, 0x9C], str('und')), el([0x86], str('V_VP9')), el([0x83], uint(1)),
    el([0xE0], el([0xB0], uint(width)), el([0xBA], uint(height)))));
  // a cluster starts at each key frame, so every cue leads to a frame that stands on its own
  const groups = []; for (const ch of chunks) { if (ch.key || !groups.length || ch.t - groups[groups.length - 1].t > 30000) groups.push({ t: ch.t, blocks: [] }); groups[groups.length - 1].blocks.push(ch); }
  const clusters = groups.map((g) => el([0x1F, 0x43, 0xB6, 0x75], el([0xE7], uint(g.t)), ...g.blocks.map((b) => { const rel = b.t - g.t; return el([0xA3], new Uint8Array([0x81, (rel >> 8) & 0xff, rel & 0xff, b.key ? 0x80 : 0x00]), b.data); })));
  const cuesOf = (positions) => el([0x1C, 0x53, 0xBB, 0x6B], ...groups.map((g, i) => el([0xBB], el([0xB3], uint(g.t, 4)), el([0xB7], el([0xF7], uint(1)), el([0xF1], uint(positions[i], 4))))));
  const cuesLen = cuesOf(groups.map(() => 0)).length;
  const positions = []; let at = info.length + tracks.length + cuesLen; for (const c of clusters) { positions.push(at); at += c.length; }
  const body = cat([info, tracks, cuesOf(positions), ...clusters]);
  const file = cat([header, new Uint8Array([0x18, 0x53, 0x80, 0x67]), size(body.length), body]);

  // what a player makes of it
  const url = URL.createObjectURL(new Blob([file], { type: 'video/webm' }));
  const v = document.createElement('video'); v.muted = true; v.src = url;
  const said = await new Promise((resolve) => {
    const out = { error: null };
    v.onerror = () => { out.error = v.error?.message || 'error'; resolve(out); };
    v.onloadedmetadata = () => { out.duration = v.duration; out.w = v.videoWidth; out.h = v.videoHeight; v.currentTime = v.duration * 0.6; };
    v.onseeked = () => { out.seeked = v.currentTime; resolve(out); };
    setTimeout(() => resolve(out), 6000);
  });
  URL.revokeObjectURL(url);
  let s = ''; for (let i = 0; i < file.length; i += 0x8000) s += String.fromCharCode.apply(null, file.subarray(i, i + 0x8000));
  return { base64: btoa(s), bytes: file.length, frames: chunks.length, keys: groups.length, byQuality, said };
}

/* ---------- capture ---------- */
let win = null; let encoder = null; let base = '';
const call = (w, fn, ...a) => w.webContents.executeJavaScript(`(${fn.toString()})(...${JSON.stringify(a)})`, true);
/** Runs steps written as a function inside the interface, with what it is given. */
const run = (fn, ...a) => call(win, fn, ...a);
async function still(lang, name) {
  if (only === 'clips') return;
  await sleep(350);
  const file = path.join(work, `still-${lang}-${name}.png`);
  await fs.writeFile(file, (await win.webContents.capturePage()).toPNG());
  const b64 = await call(encoder, packStill, `${base}/frames/${path.basename(file)}`, STILL_W, 0.86);
  const out = path.join(OUT, 'img', lang); await fs.mkdir(out, { recursive: true });
  await fs.writeFile(path.join(out, name + '.webp'), Buffer.from(b64, 'base64'));
  console.log(`still ${lang}/${name}.webp ${Math.round(b64.length * 0.75 / 1024)} KB`);
}
/** Records the window while `action` runs and writes the clip. */
async function clip(lang, name, action) {
  if (only === 'stills') { await action(false); return; }
  const dir = path.join(work, `clip-${lang}-${name}`); await fs.mkdir(dir, { recursive: true });
  const times = []; const writes = []; const state = { done: false }; const t0 = performance.now();
  const loop = (async () => {
    while (!state.done) {
      const at = performance.now();
      const img = await win.webContents.capturePage().catch(() => null);
      if (img && !img.isEmpty()) { const i = times.length; times.push(Math.round(at - t0)); writes.push(fs.writeFile(path.join(dir, String(i).padStart(4, '0') + '.jpg'), img.resize({ width: CLIP_W, quality: 'good' }).toJPEG(94))); }
      const spent = performance.now() - at; if (spent < 80) await sleep(80 - spent);
    }
  })();
  try { await action(true); } finally { state.done = true; await loop; await Promise.all(writes); }
  const urls = times.map((t, i) => `${base}/frames/${path.basename(dir)}/${String(i).padStart(4, '0')}.jpg`);
  const res = await call(encoder, encodeClip, urls, times, CLIP_W, CLIP_H, QUANTIZER);
  if (res.said.error || !(res.said.duration > 1) || res.said.w !== CLIP_W || !(res.said.seeked > 0)) throw new Error(`the clip ${name} does not play as it should: ${JSON.stringify(res.said)}`);
  const out = path.join(OUT, 'clips', lang); await fs.mkdir(out, { recursive: true });
  await fs.writeFile(path.join(out, name + '.webm'), Buffer.from(res.base64, 'base64'));
  console.log(`clip ${lang}/${name}.webm ${Math.round(res.bytes / 1024)} KB, ${res.frames} frames, ${Math.round(res.said.duration * 10) / 10} s${res.byQuality ? '' : ' (by bitrate)'}`);
  await fs.rm(dir, { recursive: true, force: true });
}

/* ---------- the walk through the interface, for one language ---------- */
async function shoot(lang) {
  const cap = (id) => CAPTIONS[id].map((c) => c[lang]);
  // preferences first, on a page of the same origin, so that the interface opens as wanted
  await win.loadURL(base + '/app/favicon.svg');
  await win.webContents.executeJavaScript(`localStorage.clear(); localStorage.setItem('bibaviz.lang', '"${lang}"'); localStorage.setItem('bibaviz.theme', '"light"'); localStorage.setItem('bibaviz.tourAsked', 'true');`);
  await win.loadURL(base + '/app/index.html'); await sleep(6400);
  await run(installHelpers, W, H); await run(() => S.quiet());

  // 1. the start screen
  await still(lang, 'start');

  // 2. the example project and its walk
  await run(async () => { S.one('.learn a', 2).click(); await S.until(() => S.state().ws?.records.length && document.querySelector('.walk')); await S.pause(600); });
  await still(lang, 'walk');

  // 3. clip: the example is opened from the start screen and its walk is followed up to a figure
  await run(async () => { S.set({ screen: 'home', ws: null, guide: null }); await S.pause(600); S.pointer(); });
  await clip(lang, 'example', (rec) => run(async (T, rec) => {
    const say = async (i) => { if (rec) await S.caption(T[i], 0); };
    await say(0); await S.pause(S.read(T[0]) - 900); await S.click(S.one('.learn a', 2), 600);
    await S.until(() => S.state().ws?.records.length && document.querySelector('.walk')); await S.pause(500);
    await say(1); await S.moveTo(S.one('.walk h3'), 800); await S.pause(S.read(T[1]));
    await say(2); await S.click(S.one('.walk [data-walk="next"]'), 1200); await S.pause(S.read(T[2]) - 1000);
    await say(3); await S.click(S.one('.walk [data-walk="next"]'), 1200); await S.pause(S.read(T[3]) - 600);
    await say(''); await S.click(S.one('.walk [data-walk="next"]'), 1100); await S.click(S.one('.walk [data-walk="next"]'), 1100);
    await say(4); await S.pause(900); await S.click(S.one('.walk [data-walk="build"]'), 600);
    await S.until(() => document.querySelectorAll('.b-canvas svg path').length >= 8); await S.pause(S.read(T[4]) - 600);
    await say(5); await S.moveToPoint(innerWidth * 0.42, innerHeight * 0.45, 800); await S.pause(S.read(T[5])); await say(''); await S.pause(300);
  }, cap('example'), rec));
  await run(async () => { S.set({ guide: null, tab: 'data', section: 'sources' }); await S.pause(500); S.hidePointer(); });
  await still(lang, 'sources');
  for (const [name, section, wait] of [['summary', 'summary', 900], ['problems', 'issues', 900], ['clean', 'clean', 700], ['enrich', 'enrich', 700]]) {
    await run(async (sec, ms) => { S.set({ tab: 'data', section: sec, cleanTool: null }); await S.pause(ms); document.querySelector('.main')?.scrollTo?.(0, 0); }, section, wait);
    await still(lang, name);
  }

  // 3b. clip: a filter is set and taken away
  await run(async () => { S.set({ tab: 'data', section: 'summary' }); await S.pause(400); S.pointer(); });
  await clip(lang, 'clean', (rec) => run(async (T, rec) => {
    const say = async (i) => { if (rec) await S.caption(T[i], 0); };
    await say(0); await S.click(S.one('[data-help="nav-clean"]'), 700); await S.pause(S.read(T[0]) - 1400);
    await S.click(S.one('.main button.choice', 4), 900);
    await say(1); const boxes = S.all('.main input[type=checkbox]'); await S.click(boxes[1], 500); await S.pause(S.read(T[1]) - 900);
    await say(2); await S.click(S.one('.main button.btn.danger.sm'), 900);
    if (document.querySelector('.modal')) { const b = document.querySelector('.modal .btn.primary') || document.querySelector('.modal .btn'); if (b) await S.click(b, 500); S.set({ modal: null }); }
    await S.pause(S.read(T[2]) - 800);
    S.set({ cleanTool: null }); await S.pause(500); document.querySelector('.main')?.scrollTo?.(0, 0);
    await say(3); await S.moveTo(S.one('.active-clean'), 700, [0.4, 0.6]); await S.pause(S.read(T[3]));
    await say(4); await S.click(S.one('.active-clean button.btn.sm'), 900);
    if (document.querySelector('.modal')) { const b = document.querySelector('.modal .btn.primary') || document.querySelector('.modal .btn'); if (b) await S.click(b, 400); S.set({ modal: null }); }
    await S.pause(S.read(T[4])); await say(''); await S.pause(300);
  }, cap('clean'), rec));
  await run(async () => { S.set({ modal: null, cleanTool: null }); if (S.state().ws.records.length !== 982) throw new Error('the filter of the clip was not taken away'); });

  // 4. a figure that starts empty, with the stack of levels
  await run(async () => {
    const cat = await import('./js/viz/catalog.js'); const { state, setState } = window.__bibaviz; const ws = state.ws;
    window.addView = (type, patch, blank) => { let v = cat.newView(type, cat.profile(ws.records, ws.geo)); if (patch) patch(v); if (blank) v = cat.blankView(v); ws.views.push(v); ws.dirty.views.add(v.id); setState({ tab: v.id }); return v; };
    window.dropView = (v) => { ws.views = ws.views.filter((x) => x !== v); setState({ tab: 'data' }); };
    S.hidePointer(); window.blank = addView('timeBars', null, true); await S.until(() => document.querySelector('.lv')); await S.pause(700);
  });
  await still(lang, 'levels');
  await run(async () => { dropView(window.blank); S.set({ tab: 'data', section: 'summary' }); await S.pause(500); S.pointer().style.display = ''; });

  // 5. clip: a figure, from the family to the export
  await clip(lang, 'figure', (rec) => run(async (T, rec) => {
    const say = async (i) => { if (rec) await S.caption(T[i], 0); };
    await say(0); await S.click(S.one('[data-help="tabs-new"]'), 900); await S.pause(S.read(T[0]) - 1500);
    await S.click(S.one('.choice', 0), 900);
    await say(1); await S.pause(S.read(T[1]) - 900); await S.click(S.one('.choice', 0), 1000);
    await S.until(() => document.querySelector('.lv'));
    await say(2); await S.pause(S.read(T[2]) - 600);
    const layer = S.one('.lv[data-level="__all"]'); await S.moveTo(layer.querySelector('.lv-name'), 700); layer.dispatchEvent(new MouseEvent('click', { bubbles: true })); await S.pause(1100);
    await say(3); await S.click(S.one('.b-fields .dimrow[data-dim="output"]'), 800);
    await S.drag(S.one('.b-fields .chip[data-id="docs"]'), S.one('.shelf.space.need'));
    await say(4); await S.until(() => document.querySelectorAll('.b-canvas svg path').length >= 8); await S.pause(S.read(T[4]));
    await say(5); await S.click(S.one('[data-help="b-export"]'), 600); await S.pause(S.read(T[5])); await say(''); await S.pause(300);
  }, cap('figure'), rec));
  // the figure of the clip is the same the walk built, so it is not kept
  await run(async () => { const { state } = window.__bibaviz; S.set({ menu: null }); await S.pause(200); dropView(state.ws.views[state.ws.views.length - 1]); await S.pause(200); });

  // 6. a finished figure with its options, a map and a network
  await run(async (name) => { S.hidePointer(); addView('barRank', (v) => { v.level = 'sources'; v.opts.topN = 12; v.name = name; v.example = 'sources'; }); await S.until(() => document.querySelectorAll('.b-canvas svg path').length >= 8); if (!document.querySelector('.b-opts')) S.one('[data-help="b-opts"]').click(); await S.pause(900); },
    { es: 'Dónde se publica', en: 'Where it is published', ca: 'On es publica' }[lang]);
  await still(lang, 'figure');
  await run(async (name) => { S.one('[data-help="b-opts"]').click(); addView('mapChoro', (v) => { v.name = name; }); await S.until(() => document.querySelectorAll('.b-canvas svg path').length > 100); await S.pause(1500); }, { es: 'Países', en: 'Countries', ca: 'Països' }[lang]);
  await still(lang, 'map');

  // 7. clip: a thematic map and what is behind a link
  await run(async () => { S.set({ tab: 'data', section: 'summary' }); await S.pause(400); S.pointer().style.display = ''; });
  await clip(lang, 'network', (rec) => run(async (T, rec) => {
    const say = async (i) => { if (rec) await S.caption(T[i], 0); };
    await say(0); await S.click(S.one('[data-help="tabs-new"]'), 900); await S.pause(S.read(T[0]) - 1500);
    await S.click(S.one('.choice', 3), 900);
    await say(1); await S.pause(S.read(T[1]) - 900); await S.click(S.one('.choice', 1), 1000);
    await S.until(() => document.querySelector('.lv'));
    await say(2); await S.pause(900);
    const layer = S.one('.lv[data-level="keywords"]'); await S.moveTo(layer.querySelector('.lv-name'), 700); layer.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await S.until(() => document.querySelectorAll('.b-canvas svg circle').length > 30, 30000); await S.pause(2600);
    await say(3); await S.moveToPoint(innerWidth * 0.45, innerHeight * 0.5, 900); await S.pause(S.read(T[3]));
    await say(4);
    // the thickest link whose middle is clear of the nodes
    const svg = S.one('.b-canvas svg'); const paths = [...svg.querySelectorAll('g[fill="none"] path')].filter((p) => p.getTotalLength?.() > 60);
    paths.sort((a, b) => parseFloat(b.getAttribute('stroke-width') || 0) - parseFloat(a.getAttribute('stroke-width') || 0));
    let spot = null;
    for (const p of paths.slice(0, 60)) { const m = p.getPointAtLength(p.getTotalLength() / 2); const ctm = p.getScreenCTM(); const x = m.x * ctm.a + m.y * ctm.c + ctm.e; const y = m.x * ctm.b + m.y * ctm.d + ctm.f; const hit = document.elementFromPoint(x, y); if (hit && svg.contains(hit) && hit.tagName !== 'circle' && hit.tagName !== 'text' && y < innerHeight - 150) { spot = [x, y]; break; } }
    if (!spot) throw new Error('no link is clear of the nodes');
    await S.moveToPoint(spot[0], spot[1], 900);
    const ev = (type) => new MouseEvent(type, { bubbles: true, cancelable: true, view: window, clientX: spot[0], clientY: spot[1] });
    svg.dispatchEvent(ev('mousemove')); await S.pause(500); svg.dispatchEvent(ev('click'));
    await S.until(() => document.querySelector('.link-panel'), 6000); await S.pause(S.read(T[4]) + 900); await say(''); await S.pause(300);
  }, cap('network'), rec));
  await run(async (name) => {
    S.hidePointer(); const { state, setState } = window.__bibaviz; const v = state.ws.views[state.ws.views.length - 1]; v.name = name; v.example = 'keywords'; setState({ menu: null });
    document.querySelector('.link-panel button')?.click(); document.querySelector('.tip')?.remove(); await S.pause(900);
  }, { es: 'Mapa de palabras clave', en: 'Keyword map', ca: 'Mapa de paraules clau' }[lang]);
  await still(lang, 'network');

  // 8. clip: a dashboard with two figures and a text
  await run(async () => { S.pointer().style.display = ''; });
  await clip(lang, 'dashboard', (rec) => run(async (T, rec, text) => {
    const say = async (i) => { if (rec) await S.caption(T[i], 0); };
    await say(0); await S.click(S.one('[data-help="tabs-board"]'), 1000); await S.until(() => document.querySelector('.board-side')); await S.pause(S.read(T[0]) - 1200);
    await say(1); const picks = () => S.all('.board-side .board-pick'); await S.click(picks()[0], 1300); await S.click(picks()[1], 1500); await S.pause(S.read(T[1]) - 2200);
    await say(2); const all = picks(); await S.click(all[all.length - 1], 900);
    const block = await S.until(() => { const b = S.all('.board-item'); return b.length >= 3 ? b[b.length - 1] : null; });
    block.scrollIntoView({ block: 'center' }); await S.pause(400); await S.moveTo(block, 600);
    // a new block of text opens ready to be written
    const area = await S.until(() => document.querySelector('.board-item textarea')); area.focus();
    for (let i = 1; i <= text.length; i += 3) { S.type(area, text.slice(0, i)); await S.pause(34); } S.type(area, text); await S.pause(500);
    // the window is hidden and has no focus, so leaving the block is told to it
    area.dispatchEvent(new FocusEvent('blur')); await S.until(() => !document.querySelector('.board-item textarea') && document.querySelector('.board-item .board-md h2')); await S.pause(S.read(T[2]) - 600);
    await say(3); document.querySelector('.board-canvas, .board-main')?.scrollTo?.(0, 0); await S.moveTo(S.one('.board-bar .btn'), 700); await S.pause(S.read(T[3])); await say(''); await S.pause(300);
  }, cap('dashboard'), rec, BOARD_TEXT[lang]));

  // 9. the dashboard the walk builds
  await run(async () => {
    S.hidePointer(); const { state, setState } = window.__bibaviz; const ws = state.ws;
    const X = await import('./js/ui/example.js'); X.walkTo(9); await S.pause(200); S.one('.walk [data-walk="go"]').click(); await S.pause(300); setState({ guide: null });
    await S.until(() => document.querySelectorAll('.board-item svg circle').length > 30, 30000); await S.pause(4200);
  });
  await still(lang, 'dashboard');

  // 10. guided analysis, with a topic turned into concepts and a search strategy
  await run(async (topic) => {
    window.__bibaviz.setState({ screen: 'home', ws: null, guide: null }); await S.pause(500);
    S.one('.home .choice', 0).click(); await S.pause(600);
    const go = await S.until(() => { const b = document.querySelector('.modal .btn.primary'); return b && !b.disabled ? b : null; }, 9000); await S.pause(400); go.click();
    await S.until(() => !document.querySelector('.modal')); await S.pause(400);
    S.one('.choice', 0).click(); await S.pause(700);
    const area = await S.until(() => document.querySelector('textarea.ask-input')); S.type(area, topic); await S.pause(600); area.blur();
    const h = S.one('h1.stage-q'); const page = h.closest('.page'); page.scrollTop += h.getBoundingClientRect().top - page.getBoundingClientRect().top - 12; await S.pause(900);
  }, TOPIC);
  await still(lang, 'guided');
}

async function main() {
  const server = await serve(); base = `http://127.0.0.1:${server.address().port}`;
  const prefs = { backgroundThrottling: false, contextIsolation: true, sandbox: true };
  win = new BrowserWindow({ width: W, height: H, useContentSize: true, show: false, backgroundColor: '#ffffff', webPreferences: prefs });
  encoder = new BrowserWindow({ width: 320, height: 240, show: false, webPreferences: prefs });
  win.webContents.on('console-message', (e) => { if (e.level === 'error') console.log('page error: ' + e.message); });
  await encoder.loadURL(base + '/encoder');
  for (const lang of LANGS) { console.log('--- ' + lang); await shoot(lang); }
  server.close();
  await fs.rm(work, { recursive: true, force: true });
}

app.whenReady().then(main).then(() => app.quit(), (e) => { console.error(e); app.exit(1); });
