// Platform adapter. In the desktop app the preload script exposes `window.bibavizDesktop`
// (native dialogs + file system). In a plain browser the same API is backed by file
// inputs and an IndexedDB "virtual folder", which is what the development preview uses.

const D = typeof window !== 'undefined' ? window.bibavizDesktop : null;
export const isDesktop = !!D;
export const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform || navigator.userAgent);

/* ---------- virtual file system for the browser ---------- */
const DB_NAME = 'bibaviz-vfs';
let dbPromise = null;
function idb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('files');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}
async function idbOp(mode, fn) {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', mode);
    const req = fn(tx.objectStore('files'));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
  });
}
const vfs = {
  readText: (p) => idbOp('readonly', (s) => s.get(p)).then((v) => { if (v == null) throw new Error('ENOENT ' + p); return v; }),
  writeText: (p, text) => idbOp('readwrite', (s) => s.put(text, p)),
  exists: (p) => idbOp('readonly', (s) => s.getAllKeys()).then((keys) => keys.some((k) => k === p || k.startsWith(p + '/'))),
  list: (p) => idbOp('readonly', (s) => s.getAllKeys()).then((keys) => {
    const pre = p.replace(/\/$/, '') + '/'; const out = new Set();
    for (const k of keys) if (k.startsWith(pre)) out.add(k.slice(pre.length).split('/')[0]);
    return [...out];
  }),
  mkdirp: async () => {},
  remove: (p) => idbOp('readwrite', (s) => s.delete(p)),
  appendText: async (p, text) => { const prev = await idbOp('readonly', (s) => s.get(p)); return idbOp('readwrite', (s) => s.put((prev || '') + text, p)); },
  rename: async (p, to) => { const v = await idbOp('readonly', (s) => s.get(p)); await idbOp('readwrite', (s) => s.put(v, to)); return idbOp('readwrite', (s) => s.delete(p)); },
  size: (p) => idbOp('readonly', (s) => s.get(p)).then((v) => { if (v == null) throw new Error('ENOENT ' + p); return new TextEncoder().encode(v).length; }),
  readBytes: (p, { pos, len }) => idbOp('readonly', (s) => s.get(p)).then((v) => new TextEncoder().encode(v || '').subarray(pos, pos + len)),
};
/** Writes a text of any size: in pieces to a side file that replaces the target at the end. */
export async function writeLarge(path, pieces) {
  const part = path + '.part'; let first = true;
  for await (const piece of pieces) { if (first) await fs.writeText(part, piece); else await fs.appendText(part, piece); first = false; }
  if (first) await fs.writeText(part, '');
  await fs.rename(part, path);
}
/** Reads a text file of any size line by line (empty lines are skipped). */
export async function readLines(path, onLine) {
  const size = await fs.size(path); const dec = new TextDecoder('utf-8'); const STEP = 16 * 1024 * 1024; let rest = '';
  for (let pos = 0; pos < size; pos += STEP) {
    const bytes = await fs.readBytes(path, { pos, len: Math.min(STEP, size - pos) });
    const lines = (rest + dec.decode(bytes, { stream: true })).split('\n'); rest = lines.pop();
    for (const l of lines) if (l) onLine(l);
  }
  rest += dec.decode(); if (rest.trim()) onLine(rest);
}

export const fs = D ? D.fs : vfs;
export const joinPath = (...parts) => parts.filter(Boolean).join('/').replace(/\/{2,}/g, '/');
export const baseName = (p) => String(p).replace(/[\\/]+$/, '').split(/[\\/]/).pop();

/* ---------- dialogs ---------- */
function browserPick({ multiple = true, accept = '' } = {}) {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file'; input.multiple = multiple; input.accept = accept; input.style.display = 'none';
    input.addEventListener('change', async () => {
      const files = await Promise.all([...input.files].map(async (f) => ({ name: f.name, path: null, bytes: new Uint8Array(await f.arrayBuffer()) })));
      input.remove(); resolve(files);
    });
    input.addEventListener('cancel', () => { input.remove(); resolve([]); });
    document.body.appendChild(input); input.click();
  });
}

/** Lets the user choose data files. Resolves to [{ name, path, bytes }]. */
export async function pickFiles(opts = {}) {
  if (D) return D.pickFiles(opts);
  return browserPick(opts);
}
/** Reads files dropped on the window. */
export async function readDropped(fileList) {
  return Promise.all([...fileList].map(async (f) => ({ name: f.name, path: null, bytes: new Uint8Array(await f.arrayBuffer()) })));
}
/** Asks for a folder to create a project in (desktop) or a project name (browser). */
export async function pickProjectFolder({ create = false, suggested = '' } = {}) {
  if (D) return D.pickFolder({ create, suggested });
  if (create) return suggested ? `/projects/${suggested}` : null;
  return null;
}
export async function listBrowserProjects() {
  if (D) return [];
  return vfs.list('/projects');
}

/**
 * Saves a generated file (figure, table). Desktop: native save dialog. Browser: download.
 * `also` ({ suffix, data }) is a text file saved next to it under the same name, with no second
 * question: the method note of a figure.
 */
export async function saveFile({ name, mime, data, dir = null, also = null }) {
  if (D) return D.saveFile({ name, data: typeof data === 'string' ? data : await blobToBase64(data), binary: typeof data !== 'string', dir, also });
  const download = (blob, as) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = as; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  };
  download(data instanceof Blob ? data : new Blob([data], { type: mime }), name);
  if (also) download(new Blob([also.data], { type: 'text/markdown' }), name.replace(/\.[^.]+$/, '') + also.suffix);
  return name;
}
function blobToBase64(blob) {
  return new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1]); r.readAsDataURL(blob); });
}

/* ---------- preferences & recents ---------- */
export const prefs = {
  get(k, fallback = null) { try { const v = localStorage.getItem('bibaviz.' + k); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(k, v) { try { localStorage.setItem('bibaviz.' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};
export function recentProjects() { return prefs.get('recent', []); }
export function rememberProject(dir, name) {
  const list = recentProjects().filter((r) => r.dir !== dir);
  list.unshift({ dir, name, at: Date.now() });
  prefs.set('recent', list.slice(0, 8));
}
export function forgetProject(dir) { prefs.set('recent', recentProjects().filter((r) => r.dir !== dir)); }

/** HTTP JSON for the enrichment APIs. The desktop app routes it through the main process
 *  so requests carry a proper application User-Agent (Nominatim's usage policy asks for it). */
export async function getJson(url) {
  if (D?.getJson) return D.getJson(url);
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}${await errorDetail(res)}`);
  return res.json();
}
/** Short reason given by the service, when it sends one. */
async function errorDetail(res) {
  try { const j = await res.json(); const m = j.error || j.message; return m ? ': ' + String(m).slice(0, 140) : ''; } catch { return ''; }
}
export function openExternal(url) {
  if (D?.openExternal) D.openExternal(url); else window.open(url, '_blank', 'noopener');
}
export const appVersion = D?.version || '0.3.1';
/**
 * Memory in use, in bytes. `app` is what the whole desktop application holds and `heap` the
 * data the interface keeps, out of the `limit` it may reach. Any of them may be missing.
 */
export async function memoryInfo() {
  const out = {}; const pm = typeof performance !== 'undefined' ? performance.memory : null;
  if (pm) { out.heap = pm.usedJSHeapSize; out.limit = pm.jsHeapSizeLimit; }
  if (D?.memory) { try { out.app = (await D.memory()).app; } catch { /* older shell */ } }
  return out;
}
