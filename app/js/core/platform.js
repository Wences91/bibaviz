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
// A value is a text, a Blob (the copy of an imported file, which the browser keeps as the file
// it was) or, for what the application writes and may be large (the dataset), a file in parts:
// a small record at the path, { gen, size, sizes }, and each part as a value of its own, of a
// few megabytes, under a key outside the tree of paths. Nothing large is ever one value built
// in memory: a Blob put together in the page from hundreds of megabytes can be stored and
// still not be readable later, and a single text of that size cannot even be written.
const asBlob = (v) => (v instanceof Blob ? v : new Blob([v ?? '']));
const missing = (p) => new Error('ENOENT ' + p);
const isParted = (v) => !!v && typeof v === 'object' && !(v instanceof Blob) && Array.isArray(v.sizes);
const partKey = (gen, i) => `\u0001parts/${gen}/${String(i).padStart(6, '0')}`;
const get = (p) => idbOp('readonly', (s) => s.get(p));
const put = (p, v) => idbOp('readwrite', (s) => s.put(v, p));
const dropParts = (v) => (isParted(v) ? idbOp('readwrite', (s) => s.delete(IDBKeyRange.bound(`\u0001parts/${v.gen}/`, `\u0001parts/${v.gen}/￿`))) : null);
/** The bytes of a range of a file kept in parts. */
async function partBytes(v, pos, len) {
  const out = new Uint8Array(Math.max(0, Math.min(len, v.size - pos))); let at = 0; let o = 0;
  for (let i = 0; i < v.sizes.length && o < out.length; i++) {
    const n = v.sizes[i];
    if (pos < at + n) { const part = new Uint8Array(await get(partKey(v.gen, i))); const from = Math.max(0, pos - at); const take = Math.min(n - from, out.length - o); out.set(part.subarray(from, from + take), o); o += take; }
    at += n;
  }
  return out;
}
const vfs = {
  raw: get,
  readText: (p) => get(p).then(async (v) => { if (v == null) throw missing(p); return isParted(v) ? new TextDecoder('utf-8').decode(await partBytes(v, 0, v.size)) : v instanceof Blob ? v.text() : v; }),
  // whatever replaces a file in parts takes its parts away
  writeText: async (p, text) => { const prev = await get(p); await put(p, text); await dropParts(prev); },
  writeBlob: async (p, blob) => { const prev = await get(p); await put(p, blob); await dropParts(prev); },
  /** Writes a file from pieces of bytes, each kept as a part, and only then puts it in place of what was there. */
  writeParts: async (p, pieces) => {
    const gen = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); const sizes = []; let size = 0;
    try {
      for await (const bytes of pieces) { if (!bytes.length) continue; await put(partKey(gen, sizes.length), bytes.buffer.byteLength === bytes.length ? bytes.buffer : bytes.slice().buffer); sizes.push(bytes.length); size += bytes.length; }
      const prev = await get(p); await put(p, { gen, size, sizes }); await dropParts(prev);
    } catch (e) { await dropParts({ gen, sizes }); throw e; }
  },
  exists: (p) => idbOp('readonly', (s) => s.getAllKeys()).then((keys) => keys.some((k) => k === p || k.startsWith(p + '/'))),
  list: (p) => idbOp('readonly', (s) => s.getAllKeys()).then((keys) => {
    const pre = p.replace(/\/$/, '') + '/'; const out = new Set();
    for (const k of keys) if (k.startsWith(pre)) out.add(k.slice(pre.length).split('/')[0]);
    return [...out];
  }),
  mkdirp: async () => {},
  remove: async (p) => { const prev = await get(p); await idbOp('readwrite', (s) => s.delete(p)); await dropParts(prev); },
  appendText: async (p, text) => { const prev = await get(p); return put(p, prev == null ? text : new Blob([prev, text])); },
  rename: async (p, to) => { const v = await get(p); const prev = await get(to); await put(to, v); await idbOp('readwrite', (s) => s.delete(p)); if (prev?.gen !== v?.gen) await dropParts(prev); },
  size: (p) => get(p).then((v) => { if (v == null) throw missing(p); return isParted(v) ? v.size : asBlob(v).size; }),
  readBytes: (p, { pos, len }) => get(p).then(async (v) => (isParted(v) ? partBytes(v, pos, len) : new Uint8Array(await asBlob(v).slice(pos, pos + len).arrayBuffer()))),
};
/** Writes a text of any size: in pieces to a side file that replaces the target at the end. */
export async function writeLarge(path, pieces) {
  if (!D) {
    // in the browser each piece is a part of the file, written as it comes
    const enc = new TextEncoder();
    await vfs.writeParts(path, (async function* bytes() { for await (const piece of pieces) yield enc.encode(piece); })()); return;
  }
  const part = path + '.part'; let first = true;
  for await (const piece of pieces) { if (first) await fs.writeText(part, piece); else await fs.appendText(part, piece); first = false; }
  if (first) await fs.writeText(part, '');
  await fs.rename(part, path);
}
/** Reads a text file of any size line by line (empty lines are skipped). */
export async function readLines(path, onLine) {
  if (!D) {
    // a dataset saved by an earlier version is one text: its lines are taken from it as it is
    const v = await vfs.raw(path);
    if (typeof v === 'string') { let i = 0; while (i < v.length) { let j = v.indexOf('\n', i); if (j < 0) j = v.length; if (j > i) onLine(v.slice(i, j)); i = j + 1; } return; }
  }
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

/* ---------- files to import ---------- */
// A file to import is never loaded whole. It is handed over as a source, { name, size,
// read(pos, len) }, that gives the bytes of a range, and the readers ask for it piece by piece
// (see parseSource in data/parsers.js). `blob` or `path` say where it is, to keep a copy of it.
const blobSource = (name, blob) => ({ name, size: blob.size, blob, read: async (pos, len) => new Uint8Array(await blob.slice(pos, pos + len).arrayBuffer()) });
const pathSource = (f) => ({ name: f.name, size: f.size, path: f.path, read: (pos, len) => D.readPicked(f.path, pos, len) });
/** Whatever stands for a file ({ name, bytes }, a File, what the desktop dialog returns) as a source. */
export function asSource(f) {
  if (typeof f.read === 'function') return f;
  // a File comes first: browsers give every Blob a method called `bytes`
  if (typeof Blob !== 'undefined' && f instanceof Blob) return blobSource(f.name, f);
  if (f.bytes && typeof f.bytes !== 'function') return blobSource(f.name, new Blob([f.bytes]));
  return pathSource(f);
}
/** A file already stored in a project, as a source. */
export async function storedSource(path, name) {
  return { name, size: await fs.size(path), read: (pos, len) => fs.readBytes(path, { pos, len }) };
}
/** Keeps a copy of an imported file inside a project. */
export async function storeSource(path, src) {
  if (!D) { await vfs.writeBlob(path, src.blob || new Blob([await src.read(0, src.size)])); return; }
  if (src.path) { await D.fs.copyPicked(path, src.path); return; }
  const STEP = 8 * 1024 * 1024; const part = path + '.part';
  await D.fs.writeText(part, '');
  for (let pos = 0; pos < src.size; pos += STEP) await D.fs.appendBytes(part, await src.read(pos, Math.min(STEP, src.size - pos)));
  await D.fs.rename(part, path);
}

/* ---------- dialogs ---------- */
function browserPick({ multiple = true, accept = '' } = {}) {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file'; input.multiple = multiple; input.accept = accept; input.style.display = 'none';
    input.addEventListener('change', () => { const files = [...input.files].map((f) => blobSource(f.name, f)); input.remove(); resolve(files); });
    input.addEventListener('cancel', () => { input.remove(); resolve([]); });
    document.body.appendChild(input); input.click();
  });
}

/** Lets the user choose data files. Resolves to sources, [{ name, size, read }]. */
export async function pickFiles(opts = {}) {
  if (D) return (await D.pickFiles(opts)).map(asSource);
  return browserPick(opts);
}
/** The files dropped on the window, as sources. */
export async function readDropped(fileList) {
  return [...fileList].map((f) => blobSource(f.name, f));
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
/** Deletes a project kept in this browser, with everything it holds. It cannot be undone. */
export async function removeBrowserProject(name) {
  if (D || !name) return;
  const pre = `/projects/${name}/`; const keys = await idbOp('readonly', (s) => s.getAllKeys());
  for (const k of keys) if (k.startsWith(pre)) await vfs.remove(k);
}
/** Where the application and its installers are, for whoever is using the web version. */
export const REPO_URL = 'https://github.com/Wences91/bibaviz';
/** Where the installers of the desktop app are downloaded, the latest version published. */
export const desktopUrl = () => `${REPO_URL}/releases/latest`;
/**
 * In the browser, how much of its storage this site uses and may use, in bytes, and whether
 * the browser has agreed not to clear it on its own. Null in the desktop app, where projects
 * are folders.
 */
export async function storageInfo() {
  if (D || typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try { const e = await navigator.storage.estimate(); return { usage: e.usage || 0, quota: e.quota || 0, persisted: !!(await navigator.storage.persisted?.()) }; } catch { return null; }
}
/** Asks the browser to keep what is stored here until the user removes it. */
export async function keepStorage() {
  if (D || typeof navigator === 'undefined') return false;
  try { return !!(await navigator.storage?.persist?.()); } catch { return false; }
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
export const appVersion = D?.version || '0.5.1';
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
