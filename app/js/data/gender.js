// Inferred gender from given names.
//
// What this is: a statistical guess of whether a given name is mostly used by women or
// by men, taken from the World Gender-Name Dictionary 2.0 (WIPO, CC0), optionally completed
// with genderize.io. What it is not: a person's gender identity. It is binary, it fails more
// often for some name origins than for others and it cannot say anything about authors
// who sign with initials. Bib-a-Viz therefore always calls it "inferred gender", keeps an
// explicit "undetermined" group and reports its size, and uses it for aggregates only.
//
// Procedure (in the line of WIPO's and of the CWTS Leiden Ranking's stepwise approach):
//   1. take the given name(s) of each author, ignoring initials;
//   2. look the name up together with the author's most frequent country;
//   3. if the dictionary has no data for that country, pool the countries where the name
//      is known;
//   4. assign a gender only when its weight reaches the threshold (0.90 by default);
//   5. optionally ask genderize.io about the names still unresolved.
import { fold } from '../core/util.js';
import { getJson } from '../core/platform.js';
import { asset } from '../core/asset.js';

export const GENDER = {
  F: { es: 'Mujeres', en: 'Women', one: { es: 'Mujer', en: 'Woman' } },
  M: { es: 'Hombres', en: 'Men', one: { es: 'Hombre', en: 'Man' } },
  U: { es: 'Sin determinar', en: 'Undetermined', one: { es: 'Sin determinar', en: 'Undetermined' } },
};
export const TEAM = {
  W: { es: 'Solo mujeres', en: 'Women only' },
  X: { es: 'Mixto', en: 'Mixed' },
  N: { es: 'Solo hombres', en: 'Men only' },
  U: { es: 'Sin determinar', en: 'Undetermined' },
};
export const GENDER_ORDER = ['F', 'W', 'X', 'M', 'N', 'U'];
/** How a value was obtained (stored with each author). */
export const SOURCES = {
  c: { es: 'WGND, nombre y país', en: 'WGND, name and country' },
  w: { es: 'WGND, nombre', en: 'WGND, name' },
  z: { es: 'genderize.io', en: 'genderize.io' },
  m: { es: 'Asignado a mano', en: 'Set by hand' },
  i: { es: 'Solo iniciales', en: 'Initials only' },
  n: { es: 'Nombre no encontrado', en: 'Name not found' },
  a: { es: 'Nombre ambiguo', en: 'Ambiguous name' },
};

export const nameKey = (s) => fold(s).replace(/[.]/g, ' ').replace(/[\s\-]+/g, ' ').trim();
const isInitial = (t) => t.length <= 1 || /^[A-ZÀ-Ý]{2,3}$/.test(t) || /^[A-ZÀ-Ý](-[A-ZÀ-Ý])+$/.test(t) || /^([A-Za-zÀ-ÿ]\.-?)+[A-Za-zÀ-ÿ]?$/.test(t);
/**
 * Given names of "Surname, Given Middle", without initials.
 * Returns { full, first } as dictionary keys, or null when only initials are available.
 */
export function givenOf(author) {
  const i = String(author).indexOf(','); if (i < 0) return null;
  const names = author.slice(i + 1).trim().split(/\s+/).map((t) => t.replace(/[.,]+$/, '')).filter((t) => t && !isInitial(t));
  if (!names.length) return null;
  const first = nameKey(names[0]); if (first.length < 2) return null;
  return { full: nameKey(names.slice(0, 2).join(' ')), first, display: names.join(' ') };
}
/** Composition of a team from the inferred gender of its authors. */
export function teamOf(g) {
  let f = 0; let m = 0; let u = 0;
  for (const x of g) { if (x === 'F') f++; else if (x === 'M') m++; else u++; }
  if (f && m) return 'X';
  if (u || (!f && !m)) return 'U';
  return f ? 'W' : 'N';
}

/* ---------- dictionary ---------- */
let loader = async (bucket) => {
  const res = await fetch(asset(`vendor/gender/${bucket}.dat`));
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).text();
};
/** Replaces the way dictionary buckets are read (used by the tests, which run in Node). */
export function setDictLoader(fn) { loader = fn; }
const bucketOf = (k) => (k[0] >= 'a' && k[0] <= 'z' ? k[0] : '_');
function parseValue(v) {
  if (v === 'F' || v === 'M') return { all: v };
  const by = {};
  for (const t of v.split(' ')) {
    const noCode = t[0] === '-'; const code = noCode ? '-' : t.slice(0, 2); const rest = t.slice(noCode ? 1 : 2);
    by[code] = rest[0] === '?' ? ['?', 0.5] : [rest[0], (+rest.slice(1) || 0) / 100];
  }
  return { by };
}
/** Looks a set of name keys up. Returns Map(key → { all } | { by: { ES: ['F', 0.99], … } }). */
export async function lookupNames(keys, onProgress) {
  const need = new Map();
  for (const k of keys) { if (!k) continue; const b = bucketOf(k); let s = need.get(b); if (!s) need.set(b, s = new Set()); s.add(k); }
  const out = new Map(); let done = 0;
  for (const [b, set] of need) {
    const text = await loader(b); let prev = ''; let pos = 0; const n = text.length;
    while (pos < n) {
      let end = text.indexOf('\n', pos); if (end < 0) end = n;
      const tab = text.indexOf('\t', pos);
      const k = prev.slice(0, text.charCodeAt(pos) - 48) + text.slice(pos + 1, tab);
      if (set.has(k)) out.set(k, parseValue(text.slice(tab + 1, end)));
      prev = k; pos = end + 1;
    }
    onProgress?.(++done, need.size);
  }
  return out;
}
/** Decision for one dictionary entry. Returns { g, p, s } or null when there is no entry. */
export function decide(entry, country, tau = 0.9) {
  if (!entry) return null;
  if (entry.all) return { g: entry.all, p: 1, s: country ? 'c' : 'w' };
  const local = country ? entry.by[country] : null;
  if (local) {
    if (local[0] === '?') return { g: 'U', p: 0.5, s: 'a' };
    return local[1] >= tau ? { g: local[0], p: local[1], s: 'c' } : { g: 'U', p: local[1], s: 'a' };
  }
  let f = 0; let m = 0;
  for (const [g, w] of Object.values(entry.by)) { if (g === 'F') { f += w; m += 1 - w; } else if (g === 'M') { m += w; f += 1 - w; } else { f += 0.5; m += 0.5; } }
  const p = Math.max(f, m) / (f + m || 1);
  return p >= tau ? { g: f > m ? 'F' : 'M', p, s: 'w' } : { g: 'U', p, s: 'a' };
}

/* ---------- genderize.io (optional fallback) ---------- */
/** Asks genderize.io about given names (up to 100 per request). Returns Map(name → { g, p, count }). */
export async function genderize(names, country, apiKey) {
  const out = new Map();
  for (let i = 0; i < names.length; i += 100) {
    const batch = names.slice(i, i + 100);
    const q = batch.map((n) => 'name[]=' + encodeURIComponent(n)).join('&') + (country ? '&country_id=' + country : '') + (apiKey ? '&apikey=' + encodeURIComponent(apiKey) : '');
    const res = await getJson('https://api.genderize.io?' + q);
    for (const r of Array.isArray(res) ? res : [res]) if (r?.name) out.set(nameKey(r.name), { g: r.gender === 'female' ? 'F' : r.gender === 'male' ? 'M' : 'U', p: r.probability || 0, count: r.count || 0 });
  }
  return out;
}

/* ---------- inference over a workspace ---------- */
/** Each author's most frequent country, preferring documents signed from a single country. */
export function authorCountries(records) {
  const tally = new Map();
  for (const r of records) {
    if (!r.countries?.length) continue; const w = r.countries.length === 1 ? 3 : 1;
    for (const a of r.authors) { let m = tally.get(a); if (!m) tally.set(a, m = new Map()); for (const c of r.countries) m.set(c, (m.get(c) || 0) + w); }
  }
  const out = new Map();
  for (const [a, m] of tally) { let best = ''; let n = 0; for (const [c, v] of m) if (v > n) { n = v; best = c; } out.set(a, best); }
  return out;
}
/**
 * Infers the gender of every author of the workspace. Values set by hand are kept.
 * opts: { tau, useCountry, fallback: 'none'|'genderize', apiKey, onProgress(stage, done, total) }
 * Returns { map, stats }.
 */
export async function inferGender(ws, { tau = 0.9, useCountry = true, fallback = 'none', apiKey = '', onProgress } = {}) {
  const authors = new Set(); for (const r of ws.records) for (const a of r.authors) authors.add(a);
  const country = useCountry ? authorCountries(ws.records) : new Map();
  const given = new Map(); const keys = new Set();
  for (const a of authors) { const g = givenOf(a); given.set(a, g); if (g) { keys.add(g.full); keys.add(g.first); } }
  const dict = await lookupNames(keys, (d, t) => onProgress?.('wgnd', d, t));
  const map = {}; const pending = [];
  for (const a of authors) {
    const prev = ws.gender?.[a]; if (prev?.s === 'm') { map[a] = prev; continue; }
    const g = given.get(a); if (!g) { map[a] = { g: 'U', p: 0, s: 'i' }; continue; }
    const cc = country.get(a) || '';
    const d = decide(dict.get(g.full), cc, tau) || (g.full !== g.first ? decide(dict.get(g.first), cc, tau) : null);
    if (d && d.g !== 'U') map[a] = { g: d.g, p: Math.round(d.p * 100) / 100, s: d.s };
    else { map[a] = { g: 'U', p: d ? Math.round(d.p * 100) / 100 : 0, s: d ? 'a' : 'n' }; pending.push([a, g.first, cc]); }
  }
  let asked = 0; let error = null;
  if (fallback === 'genderize' && pending.length) {
    const byCountry = new Map();
    for (const [, first, cc] of pending) { let s = byCountry.get(cc); if (!s) byCountry.set(cc, s = new Set()); s.add(first); }
    const found = new Map(); let done = 0; const total = [...byCountry.values()].reduce((s, x) => s + x.size, 0);
    try {
      for (const [cc, set] of byCountry) {
        const res = await genderize([...set], cc, apiKey);
        for (const [k, v] of res) found.set(cc + '|' + k, v);
        done += set.size; asked += set.size; onProgress?.('genderize', done, total);
      }
    } catch (e) { error = String(e.message || e); }
    for (const [a, first, cc] of pending) {
      const v = found.get(cc + '|' + first);
      if (v && v.g !== 'U' && v.p >= tau && v.count >= 10) map[a] = { g: v.g, p: Math.round(v.p * 100) / 100, s: 'z' };
    }
  }
  return { map, stats: genderStats(ws.records, map), asked, error };
}
/** Counts of authors and of authorships by inferred gender and by source. */
export function genderStats(records, map) {
  const authors = { F: 0, M: 0, U: 0 }; const by = {}; const ships = { F: 0, M: 0, U: 0 };
  for (const v of Object.values(map)) { authors[v.g]++; by[v.s] = (by[v.s] || 0) + 1; }
  for (const r of records) for (const a of r.authors) ships[map[a]?.g || 'U']++;
  return { authors, ships, by, total: Object.keys(map).length };
}
/** Writes the inferred gender of each author onto the records (`gAuthors`, aligned with `authors`). */
export function annotateGender(ws) {
  const map = ws.gender; const on = map && Object.keys(map).length > 0;
  for (const r of ws.records) { if (on) r.gAuthors = r.authors.map((a) => map[a]?.g || 'U'); else delete r.gAuthors; }
}
