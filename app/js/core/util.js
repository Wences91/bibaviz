// Small, dependency-free helpers shared by the data, analysis and UI layers.

let uidCounter = 0;
export const uid = (prefix = 'id') => `${prefix}${Date.now().toString(36)}${(uidCounter++).toString(36)}`;

/** Unifies exotic hyphens, quotes and whitespace that bibliographic exports are full of. */
export function clean(s) {
  if (s == null) return '';
  return String(s)
    .replace(/[‐‑‒–−﹣－]/g, '-')
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[  -​ 　]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Lowercase, accent-free, punctuation-free key used to compare names and titles. */
export function fold(s) {
  return clean(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
export function key(s) {
  return fold(s).replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
}

const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'de', 'del', 'di', 'do', 'da', 'e', 'el', 'en', 'et', 'for', 'in', 'la', 'las', 'le', 'los', 'of', 'on', 'or', 'the', 'to', 'und', 'van', 'von', 'y']);
/** "JOURNAL OF INFORMETRICS" → "Journal of Informetrics". Leaves mixed-case strings untouched. */
export function smartCase(s) {
  s = clean(s);
  if (!s) return s;
  const letters = s.replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (!letters || letters !== letters.toUpperCase()) return s;
  return s.toLowerCase().split(' ').map((w, i) => {
    if (i > 0 && SMALL.has(w)) return w;
    return w.replace(/(^|[-/(])([a-zà-ÿ])/g, (m, p, c) => p + c.toUpperCase());
  }).join(' ');
}

export const uniq = (arr) => [...new Set(arr)];
export function uniqBy(arr, fn) {
  const seen = new Set(); const out = [];
  for (const x of arr) { const k = fn(x); if (!seen.has(k)) { seen.add(k); out.push(x); } }
  return out;
}
export function groupBy(arr, fn) {
  const m = new Map();
  for (const x of arr) { const k = fn(x); let g = m.get(k); if (!g) m.set(k, g = []); g.push(x); }
  return m;
}
export function countBy(arr, fn = (x) => x) {
  const m = new Map();
  for (const x of arr) { const k = fn(x); m.set(k, (m.get(k) || 0) + 1); }
  return m;
}
export const sum = (a) => { let s = 0; for (const x of a) s += x || 0; return s; };
export const mean = (a) => (a.length ? sum(a) / a.length : NaN);
export function quantile(sorted, p) {
  if (!sorted.length) return NaN;
  const i = (sorted.length - 1) * p; const lo = Math.floor(i); const hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}
export const median = (a) => quantile([...a].sort((x, y) => x - y), 0.5);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
/** A publication year out of whatever a file holds ("2021", "2021-03-01", "c2019"); null if there is none. */
export function toYear(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isInteger(v) && v >= 1500 && v <= 2199 ? v : null;
  const m = /(?<!\d)(1[5-9]\d{2}|2[01]\d{2})(?!\d)/.exec(String(v));
  return m ? +m[1] : null;
}
export function toNum(v) {
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(/[^\d.eE+-]/g, ''));
  return Number.isFinite(n) ? n : null;
}

export function debounce(fn, ms = 200) {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Yields to the event loop so long computations can repaint progress. */
export const tick = () => new Promise((r) => setTimeout(r, 0));

let locale = 'es-ES';
export const setLocale = (l) => { locale = l; };
export function fmt(n, digits) {
  if (n == null || Number.isNaN(n)) return '—';
  if (typeof n !== 'number') return String(n);
  const d = digits ?? (Number.isInteger(n) ? 0 : Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 10 ? 1 : 2);
  return n.toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: d });
}
export function fmtCompact(n) {
  if (n == null || Number.isNaN(n)) return '—';
  const a = Math.abs(n);
  if (a >= 1e6) return fmt(n / 1e6, 1) + 'M';
  if (a >= 1e4) return fmt(n / 1e3, a >= 1e5 ? 0 : 1) + 'K';
  return fmt(n);
}
export const pct = (x, digits = 0) => (x == null || Number.isNaN(x) ? '—' : fmt(x * 100, digits) + ' %');

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function truncate(s, n = 40) {
  s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
}
export function slug(s) {
  return key(s).replace(/ /g, '-').slice(0, 60) || 'bibaviz';
}

/** Decodes bytes from a bibliographic export, honouring UTF-8/UTF-16 byte-order marks. */
export function decodeBytes(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (b.length >= 2 && b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b.subarray(2));
  if (b.length >= 2 && b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b.subarray(2));
  let text = new TextDecoder('utf-8').decode(b);
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  // Old exports saved as Latin-1 show up as replacement characters when read as UTF-8.
  if ((text.match(/�/g) || []).length > 5) text = new TextDecoder('windows-1252').decode(b);
  return text;
}

export function csvEscape(v) {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export const toCsv = (rows) => rows.map((r) => r.map(csvEscape).join(',')).join('\r\n');
