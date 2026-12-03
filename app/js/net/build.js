// Bibliometric networks from records: collaboration, keyword co-occurrence, direct
// citation, co-citation and bibliographic coupling. Then normalisation of the links,
// community detection (cluster.js), layout (layout.js) and centrality (metrics.js).
import { fold, key } from '../core/util.js';
import { recordValues, displayName, LEVELS } from '../data/entities.js';
import { prefCites } from '../data/schema.js';
import { titleKey } from '../data/merge.js';
import { similarities, components, undirected } from './engine.js';
import { runLayout, LAYOUTS } from './layout.js';
import { detectCommunities, ALGORITHMS } from './cluster.js';
import { centralities, aggregateClusters, NODE_AGG, EDGE_AGG } from './metrics.js';
import { pathfinder, spanningTree, PRUNING } from './prune.js';

export const NET_LEVELS = {
  refs: { icon: 'quote', hue: 15, label: { es: 'Referencias citadas', en: 'Cited references' }, desc: { es: 'Cada trabajo citado en las bibliografías de tus documentos.', en: 'Each work cited in the reference lists of your documents.' } },
  refSources: { icon: 'book', hue: 250, label: { es: 'Fuentes citadas', en: 'Cited sources' }, desc: { es: 'Las revistas y fuentes de esos trabajos citados.', en: 'The journals and sources of those cited works.' } },
  refAuthors: { icon: 'user', hue: 40, label: { es: 'Autores citados', en: 'Cited authors' }, desc: { es: 'El primer autor de cada trabajo citado.', en: 'The first author of each cited work.' } },
};

/* ---------- cited references ---------- */
/** The database whose reference lists are used (they cannot be mixed reliably). */
export function pickRefDb(records, wanted) {
  const count = (db) => records.filter((r) => r.refs?.[db]?.length).length;
  if (wanted && count(wanted)) return wanted;
  const c = { wos: count('wos'), scopus: count('scopus'), openalex: count('openalex') };
  const best = Math.max(c.wos, c.scopus, c.openalex); if (!best) return null;
  // readable reference strings (WoS, Scopus) are preferred unless OpenAlex covers far more records
  for (const db of ['wos', 'scopus']) if (c[db] >= best * 0.6) return db;
  return c.openalex === best ? 'openalex' : c.wos >= c.scopus ? 'wos' : 'scopus';
}
const surnameOf = (s) => fold(s).replace(/[^a-z' -]/g, ' ').trim().split(/\s+/).filter((t) => t.length > 1 || /^[a-z]$/.test(t)).slice(0, 2).join(' ').replace(/ [a-z]{1,2}$/, '');
/** Parses one cited reference into { key, label, source, author, year, doi }. */
export function parseRef(raw, db) {
  if (db === 'openalex') return { key: raw, label: raw, source: '', author: '', year: null, doi: '' };
  if (db === 'wos') {
    const parts = raw.split(', '); const doi = (/DOI\s+\[?(10\.\S+?)[\],]?$/i.exec(raw) || /DOI\s+\[?(10\.[^\s,\]]+)/i.exec(raw) || [])[1] || '';
    const year = /^\d{4}$/.test(parts[1] || '') ? +parts[1] : null;
    const author = parts[0] || ''; const source = year ? (parts[2] || '') : (parts[1] || '');
    const vol = parts.find((p) => /^V\d+/.test(p)) || ''; const page = parts.find((p) => /^P[A-Z]?\d+/.test(p)) || '';
    return { key: doi ? 'doi:' + doi.toLowerCase() : key([author, year, source, vol, page].join(' ')), label: [author, year, source].filter(Boolean).join(', '), source: source.toUpperCase(), author: author.replace(/\.$/, ''), year, doi: doi.toLowerCase() };
  }
  // Scopus: "Author A.; Author B., Title, Source, vol, issue, pp. x-y, (year)"
  const year = +(/\((\d{4})\)\s*$/.exec(raw) || [])[1] || null;
  const firstComma = raw.indexOf(', '); const authors = firstComma > 0 ? raw.slice(0, firstComma) : '';
  const looksAuthor = /^[^,]{2,60}?\s[A-Z]\.?(-?[A-Z]\.?)*(;|$)/.test(authors + ';') || authors.includes(';');
  const rest = (looksAuthor ? raw.slice(firstComma + 2) : raw).replace(/,?\s*\(\d{4}\)\s*$/, '');
  const segs = rest.split(', '); const numIdx = segs.findIndex((s, i) => i > 0 && /^(\d+[\w-]*|pp\..*)$/.test(s.trim()));
  const source = numIdx > 1 ? segs[numIdx - 1] : segs.length > 1 ? segs[segs.length - 1] : '';
  const title = (numIdx > 1 ? segs.slice(0, numIdx - 1) : segs.slice(0, Math.max(1, segs.length - 1))).join(', ');
  const author = looksAuthor ? authors.split(';')[0].trim() : '';
  const tk = key(title).slice(0, 90);
  return { key: tk ? tk + '|' + (year || '') : '', label: `${author ? author.replace(/\s+[A-Z]\.?(-?[A-Z]\.?)*$/, '') : title.slice(0, 30)} (${year || 's. f.'})`, source: source.trim(), author, year, doi: '', title };
}

function finish(items, links, opts, extra = {}) {
  return { nodes: items, links, directed: false, ...extra, minOcc: opts.effMin ?? null };
}
/** Keeps the top `maxNodes` items with at least `minOcc` occurrences. Sets opts.effMin. */
function select(map, opts) {
  let list = [...map.values()].sort((a, b) => b.occ - a.occ || String(a.name).localeCompare(String(b.name)));
  let min = opts.minOcc;
  if (min == null) { min = list.length > opts.maxNodes ? Math.max(1, list[opts.maxNodes - 1].occ) : (list.length > 60 && list.filter((x) => x.occ >= 2).length >= 20 ? 2 : 1); }
  list = list.filter((x) => x.occ >= min).slice(0, opts.maxNodes);
  opts.effMin = min;
  list.forEach((x, i) => { x.i = i; });
  return list;
}
const nodeStats = (n, r, c) => { n.occ++; if (r.year != null) { n.ys += r.year; n.yn++; } if (c != null) { n.cs += c; n.cn++; } };
const newNode = (k, name) => ({ key: k, name, occ: 0, ys: 0, yn: 0, cs: 0, cn: 0 });

// A document signed by hundreds of people (a large consortium) would add tens of thousands of
// links of the same weight among them all and bury the rest of the network, so documents with
// more values than this are left out of it. How many is told with the figure.
export const MAX_PER_DOC = 200;
const TOO_MANY = Symbol('too many');
/** The values of a level in one record, as key → form written, without the excluded terms. Null when it has none, TOO_MANY when there are more than `cap`. */
function valuesIn(r, level, ex, cap = MAX_PER_DOC) {
  const L = LEVELS[level]; const seen = new Map();
  for (const v of recordValues(r, level)) { const k = L.fold ? fold(v) : v; if (!ex.has(fold(String(v))) && !seen.has(k)) seen.set(k, v); }
  return !seen.size ? null : seen.size > cap ? TOO_MANY : seen;
}
/** Co-occurrence of the values of a level within documents (co-authorship, keywords…). */
function cooccurrence(records, level, opts) {
  const L = LEVELS[level]; const ex = new Set((opts.exclude || []).map(fold)); const map = new Map(); const per = []; const cap = opts.maxPerDoc || MAX_PER_DOC; let skipped = 0;
  for (const r of records) {
    const seen = valuesIn(r, level, ex, cap);
    if (seen === TOO_MANY) skipped++;
    if (!seen || seen === TOO_MANY) { per.push(null); continue; }
    const c = prefCites(r, opts.citeOrder);
    for (const [k, v] of seen) { let n = map.get(k); if (!n) { map.set(k, n = newNode(k, v)); n.forms = new Map(); } n.forms.set(v, (n.forms.get(v) || 0) + 1); nodeStats(n, r, c); }
    per.push([...seen.keys()]);
  }
  const nodes = select(map, opts);
  for (const n of nodes) { n.name = L.fold ? [...n.forms.entries()].sort((a, b) => b[1] - a[1])[0][0] : displayName(level, n.key, opts.lang); delete n.forms; }
  const idx = new Map(nodes.map((n) => [n.key, n.i])); const lm = new Map(); const N = nodes.length;
  for (const keys of per) {
    if (!keys) continue;
    const ids = keys.map((k) => idx.get(k)).filter((i) => i != null); if (ids.length < 2) continue;
    const w = opts.counting === 'fractional' ? 1 / (keys.length - 1) : 1;
    for (let a = 1; a < ids.length; a++) for (let b = 0; b < a; b++) { const s = Math.min(ids[a], ids[b]); const t = Math.max(ids[a], ids[b]); const kk = s * N + t; lm.set(kk, (lm.get(kk) || 0) + w); }
  }
  return finish(nodes, [...lm.entries()].map(([kk, w]) => ({ s: Math.floor(kk / N), t: kk % N, w })), opts, { skipped, cap });
}

export const REF_DBS = ['wos', 'scopus', 'openalex'];
/** Does the view take clusters, not items, as its unit? (`aggregate` is how older views said it.) */
export const isClusterUnit = (o) => o?.unit === 'clusters' || (o?.unit == null && !!o?.aggregate);
/**
 * The databases whose reference lists a network uses, in the order of priority. With no
 * choice made, direct citation takes them all and the others the one that covers most.
 */
export function refDbsFor(records, type, opts = {}, order = REF_DBS) {
  const have = [...order.filter((d) => REF_DBS.includes(d)), ...REF_DBS.filter((d) => !order.includes(d))].filter((db) => records.some((r) => r.refs?.[db]?.length));
  const want = Array.isArray(opts.refDbs) ? opts.refDbs : opts.refDb ? [opts.refDb] : [];
  const chosen = have.filter((d) => want.includes(d));
  if (chosen.length) return chosen;
  if (type === 'netCitation') return have;
  const best = pickRefDb(records); return best ? [best] : [];
}
/** Surname of a cited author as Web of Science writes it ("Van Eck NJ" → "vaneck"). */
const wosSurname = (a) => fold(a.replace(/\.$/, '').replace(/\s+[A-Z][A-Z.-]{0,5}$/, '')).replace(/[^a-z]/g, '');
/**
 * Finds which document of the dataset a cited reference is: by its DOI or, failing that, by
 * what each database writes in its references, that is, the OpenAlex identifier; first
 * author, year, volume and first page in Web of Science; title and year (± 1) in Scopus.
 */
function resolver(records) {
  const byOa = new Map(); const byDoi = new Map(); const byTitle = new Map(); const byWosKey = new Map();
  const tKey = (title, year) => key(title).slice(0, 90) + '|' + year;
  records.forEach((r, i) => {
    if (r.idOpenalex) byOa.set(r.idOpenalex, i); if (r.doi) byDoi.set(r.doi, i);
    if (r.year && titleKey(r.title)) { const k = tKey(r.title, r.year); if (!byTitle.has(k)) byTitle.set(k, i); }
    if (r.authors[0] && r.year) byWosKey.set(`${fold(r.authors[0].split(',')[0]).replace(/[^a-z]/g, '')}|${r.year}|${String(r.volume || '').toLowerCase()}|${String(r.pages || '').split('-')[0].toLowerCase()}`, i);
  });
  return (raw, db, parsed) => {
    if (db === 'openalex') return byOa.get(raw);
    const p = parsed || parseRef(raw, db); let j = p.doi ? byDoi.get(p.doi) : undefined;
    if (j == null && db === 'scopus' && p.year && titleKey(p.title)) for (const y of [p.year, p.year - 1, p.year + 1]) { j = byTitle.get(tKey(p.title, y)); if (j != null) break; }
    if (j == null && db === 'wos' && p.year) {
      const vol = (/, V(\w+)/.exec(raw) || [])[1] || ''; const page = (/, P(\w+)/.exec(raw) || [])[1] || '';
      if (vol || page) j = byWosKey.get(`${wosSurname(p.author)}|${p.year}|${vol.toLowerCase()}|${page.toLowerCase()}`);
    }
    return j;
  };
}
// Every citation between two documents of a set of records, with the databases whose lists
// show it (one bit each, in the order of REF_DBS). Kept while the records are the same list
// at the same version of the data.
const pairCache = new WeakMap();
export function citationPairs(records, version = 0) {
  const hit = pairCache.get(records); if (hit && hit.version === version) return hit.pairs;
  const cited = resolver(records); const pairs = [];
  records.forEach((r, i) => {
    const seen = new Map();
    REF_DBS.forEach((db, b) => { for (const raw of r.refs?.[db] || []) { const j = cited(raw, db); if (j != null && j !== i) seen.set(j, (seen.get(j) || 0) | (1 << b)); } });
    for (const [j, mask] of seen) pairs.push([i, j, mask]);
  });
  pairCache.set(records, { version, pairs });
  return pairs;
}
const maskOf = (dbs) => dbs.reduce((m, d) => m | (1 << REF_DBS.indexOf(d)), 0);
/**
 * What the reference lists of each database cover, to decide which ones a network uses:
 * { total, dbs: { wos: { docs, only, refs } … }, withRefs, several, single, repeated } and,
 * for direct citation, links: { all, by: { wos … }, shared, single }. `several` are the
 * documents with lists from more than one database and `repeated` the references that
 * would be counted twice if those lists were simply put together.
 */
export function refOverlap(records, type, version = 0) {
  const dbs = Object.fromEntries(REF_DBS.map((d) => [d, { docs: 0, only: 0, refs: 0 }])); let withRefs = 0; let several = 0; let repeated = 0;
  for (const r of records) {
    let n = 0; let sum = 0; let max = 0;
    for (const d of REF_DBS) { const len = r.refs?.[d]?.length || 0; if (!len) continue; n++; sum += len; if (len > max) max = len; dbs[d].docs++; dbs[d].refs += len; }
    if (!n) continue; withRefs++;
    if (n === 1) { for (const d of REF_DBS) if (r.refs?.[d]?.length) dbs[d].only++; } else { several++; repeated += sum - max; }
  }
  const out = { total: records.length, dbs, withRefs, several, single: withRefs - several, repeated };
  if (type === 'netCitation') {
    const by = Object.fromEntries(REF_DBS.map((d) => [d, 0])); let shared = 0; const pairs = citationPairs(records, version);
    for (const p of pairs) { let bits = 0; REF_DBS.forEach((d, b) => { if (p[2] & (1 << b)) { by[d]++; bits++; } }); if (bits > 1) shared++; }
    out.links = { all: pairs.length, by, shared, single: pairs.length - shared };
  }
  return out;
}
/** What a choice of databases gives: documents that bring a reference list and, in direct citation, links. */
export function refChoice(records, type, chosen, version = 0) {
  let docs = 0; for (const r of records) if (chosen.some((d) => r.refs?.[d]?.length)) docs++;
  const m = maskOf(chosen); let links = null;
  if (type === 'netCitation') { links = 0; for (const p of citationPairs(records, version)) if (p[2] & m) links++; }
  return { docs, links };
}
/**
 * In co-citation and coupling each document gives one reference list, that of the first of
 * the chosen databases in which it has one, so no reference is counted twice for it. With
 * several databases a reference is known across their formats by its DOI or by being a
 * document of the dataset; otherwise each format keeps its own key and the same work written
 * in two ways counts as two.
 */
function refReader(records, dbs) {
  const multi = dbs.length > 1; const cited = multi ? resolver(records) : null;
  const listOf = (r) => { for (const db of dbs) if (r.refs?.[db]?.length) return [db, r.refs[db]]; return null; };
  const keyOf = (raw, db, parsed) => {
    if (!multi) return db === 'openalex' ? raw : (parsed || parseRef(raw, db)).key;
    const p = db === 'openalex' ? null : (parsed || parseRef(raw, db));
    if (p?.doi) return 'doi:' + p.doi;
    const j = cited(raw, db, p);
    if (j != null) return records[j].doi ? 'doi:' + records[j].doi : 'rec:' + records[j].id;
    return db === 'openalex' ? raw : p.key;
  };
  return { listOf, keyOf };
}

/**
 * Direct citation between the documents of the dataset. Every match is a document of the
 * dataset, so the lists of several databases can be used together here without counting
 * anything twice.
 */
function citation(records, opts) {
  const dbs = refDbsFor(records, 'netCitation', opts, opts.citeOrder);
  if (!dbs.length) return finish([], [], opts, { refDb: null });
  const m = maskOf(dbs); const pairs = citationPairs(records, opts.version).filter((p) => p[2] & m);
  const indeg = new Int32Array(records.length); const outdeg = new Int32Array(records.length);
  for (const [i, j] of pairs) { indeg[j]++; outdeg[i]++; }
  let cand = records.map((r, i) => i).filter((i) => indeg[i] + outdeg[i] > 0).sort((a, b) => indeg[b] - indeg[a] || outdeg[b] - outdeg[a]);
  const min = opts.minOcc ?? 0; cand = cand.filter((i) => indeg[i] >= min).slice(0, opts.maxNodes); opts.effMin = min;
  const idx = new Map(cand.map((ri, i) => [ri, i]));
  const nodes = cand.map((ri, i) => { const r = records[ri]; const c = prefCites(r, opts.citeOrder);
    return { i, key: r.id, name: `${r.authors[0] ? r.authors[0].split(',')[0] : (r.title || '').slice(0, 20)}${r.authors.length > 1 ? ' et al.' : ''} (${r.year ?? '—'})`, title: r.title, occ: indeg[ri], local: indeg[ri], out: outdeg[ri], ys: r.year || 0, yn: r.year ? 1 : 0, cs: c || 0, cn: c != null ? 1 : 0 }; });
  // s is the document that cites, t the one cited
  const links = pairs.filter(([a, b]) => idx.has(a) && idx.has(b)).map(([a, b]) => ({ s: idx.get(a), t: idx.get(b), w: 1 }));
  return { nodes, links, directed: true, refDb: dbs.length === 1 ? dbs[0] : 'several', refDbs: dbs, minOcc: min, sizeLabel: { es: 'Citas locales', en: 'Local citations' } };
}

/**
 * What a record cites at a level of the cited references (the references themselves, their
 * sources or their first authors), as key → name. Returns the function that reads one record.
 */
function citedIn(records, level, { listOf, keyOf }) {
  const own = new Map(records.filter((r) => r.idOpenalex).map((r) => [r.idOpenalex, r]));
  return (r) => {
    const seen = new Map();
    const [db, list] = listOf(r) || ['', []];
    for (const raw of list) {
      const p = parseRef(raw, db); let k; let name;
      if (/^\[?anon/i.test(p.author) && level === 'refAuthors') continue;
      if (level === 'refSources') { if (!p.source) continue; k = key(p.source); name = p.source; } else if (level === 'refAuthors') { if (!p.author) continue; k = surnameOf(p.author) + '|' + (fold(p.author).match(/\b[a-z]\b|\s([a-z])[a-z.]*$/) || [''])[0].trim().slice(0, 1); name = p.author; } else {
        k = keyOf(raw, db, p); name = p.label;
        if (db === 'openalex' && own.has(raw)) { const o = own.get(raw); name = `${o.authors[0] ? o.authors[0].split(',')[0] : ''} (${o.year ?? ''})`; }
      }
      if (k && !seen.has(k)) seen.set(k, name);
    }
    return seen;
  };
}
/** Co-citation of references, cited sources or cited first authors. */
function cocitation(records, level, opts) {
  const dbs = refDbsFor(records, 'netCocit', opts, opts.citeOrder); if (!dbs.length) return finish([], [], opts, { refDb: null });
  const { listOf, keyOf } = refReader(records, dbs);
  const map = new Map(); const per = [];
  const cited = citedIn(records, level, { listOf, keyOf });
  for (const r of records) {
    const seen = cited(r);
    if (seen.size > 2000) { per.push(null); continue; }
    for (const [k, name] of seen) { let n = map.get(k); if (!n) map.set(k, n = newNode(k, name)); n.occ++; }
    per.push([...seen.keys()]);
  }
  const nodes = select(map, opts); const idx = new Map(nodes.map((n) => [n.key, n.i])); const N = nodes.length; const lm = new Map();
  for (const keys of per) {
    if (!keys) continue;
    const ids = keys.map((k) => idx.get(k)).filter((i) => i != null); if (ids.length < 2) continue;
    const w = opts.counting === 'fractional' ? 1 / (keys.length - 1) : 1;
    for (let a = 1; a < ids.length; a++) for (let b = 0; b < a; b++) { const s = Math.min(ids[a], ids[b]); const t = Math.max(ids[a], ids[b]); const kk = s * N + t; lm.set(kk, (lm.get(kk) || 0) + w); }
  }
  return finish(nodes, [...lm.entries()].map(([kk, w]) => ({ s: Math.floor(kk / N), t: kk % N, w })), opts, { refDb: dbs.length === 1 ? dbs[0] : 'several', refDbs: dbs, sizeLabel: { es: 'Citas recibidas en el conjunto', en: 'Citations within the dataset' } });
}

/** Bibliographic coupling of documents or of the units of a level. */
function coupling(records, level, opts) {
  const dbs = refDbsFor(records, 'netCoupling', opts, opts.citeOrder); if (!dbs.length) return finish([], [], opts, { refDb: null });
  const { listOf, keyOf } = refReader(records, dbs); const lists = records.map(listOf);
  const map = new Map(); const unitsOf = []; const L = LEVELS[level];
  records.forEach((r, ri) => {
    if (!lists[ri]) { unitsOf.push(null); return; }
    const c = prefCites(r, opts.citeOrder); let keys;
    if (level === 'documents') { keys = [r.id]; if (!map.has(r.id)) { const n = newNode(r.id, `${r.authors[0] ? r.authors[0].split(',')[0] : (r.title || '').slice(0, 20)}${r.authors.length > 1 ? ' et al.' : ''} (${r.year ?? '—'})`); n.title = r.title; map.set(r.id, n); } const n = map.get(r.id); nodeStats(n, r, c); n.occ = (c || 0) + 1; } else {
      keys = [...new Set(recordValues(r, level).map((v) => (L.fold ? fold(v) : v)))];
      for (const k of keys) { let n = map.get(k); if (!n) map.set(k, n = newNode(k, displayName(level, k, opts.lang))); nodeStats(n, r, c); }
    }
    unitsOf.push(keys);
  });
  const sel = { ...opts, minOcc: level === 'documents' ? (opts.minOcc ?? 0) + 1 : opts.minOcc };
  const nodes = select(map, sel); opts.effMin = level === 'documents' ? sel.effMin - 1 : sel.effMin;
  if (level === 'documents') for (const n of nodes) n.occ -= 1;
  const idx = new Map(nodes.map((n) => [n.key, n.i])); const N = nodes.length;
  // inverted index: reference → units that cite it, with how many of their documents do
  const inv = new Map(); const shared = [];
  records.forEach((r, ri) => {
    const units = (unitsOf[ri] || []).map((k) => idx.get(k)).filter((i) => i != null); if (!units.length) return;
    const [db, list] = lists[ri]; const refs = new Set(); for (const raw of list) { const k = keyOf(raw, db); if (k) refs.add(k); }
    for (const k of refs) { let m = inv.get(k); if (!m) inv.set(k, m = new Map()); for (const u of units) m.set(u, (m.get(u) || 0) + 1); }
    if (units.length > 1) shared.push([units, refs.size]);
  });
  // Strength of a pair of units: for every reference, the documents of one that cite it times
  // those of the other. A full table of pairs is filled, as there are 1000 units at most.
  const W = new Float64Array(N * N);
  for (const m of inv.values()) {
    if (m.size < 2) continue;
    const arr = [...m.entries()];
    for (let a = 1; a < arr.length; a++) for (let b = 0; b < a; b++) { const p = arr[a][0]; const q = arr[b][0]; W[p < q ? p * N + q : q * N + p] += arr[a][1] * arr[b][1]; }
  }
  // A document is not coupled with itself: when two units share a document (two authors of
  // the same paper), what its own reference list adds to their strength is taken out.
  for (const [units, nRefs] of shared) for (let a = 1; a < units.length; a++) for (let b = 0; b < a; b++) { const p = units[a]; const q = units[b]; W[p < q ? p * N + q : q * N + p] -= nRefs; }
  const links = [];
  for (let p = 0; p < N; p++) for (let q = p + 1; q < N; q++) { const w = W[p * N + q]; if (w > 1e-9) links.push({ s: p, t: q, w }); }
  return finish(nodes, links, opts, { refDb: dbs.length === 1 ? dbs[0] : 'several', refDbs: dbs, sizeLabel: level === 'documents' ? { es: 'Citas', en: 'Citations' } : null });
}

/* ---------- pipeline with cache ---------- */
// Three things are cached separately, because options change them independently: the
// network itself (what the records say), its communities and its layout.
const baseCache = new Map(); const outCache = new Map();
const memo = (map, key, fn) => { if (!map.has(key)) map.set(key, fn()); return map.get(key); };
const trim = (map, max) => { while (map.size > max) map.delete(map.keys().next().value); };

function buildBase(view, ctx) {
  const o = view.opts;
  const sig = JSON.stringify([view.type, view.level, o.minOcc ?? null, o.maxNodes, o.counting, o.exclude || [], o.refDb || null, o.refDbs || null, !!o.giant, o.maxPerDoc || null, view.filters || {}, ctx.ws.dataVersion, ctx.lang]);
  return memo(baseCache, sig, () => {
    const opts = { minOcc: o.minOcc ?? null, maxNodes: o.maxNodes || 150, counting: o.counting || 'full', exclude: o.exclude, maxPerDoc: o.maxPerDoc || MAX_PER_DOC, citeOrder: ctx.citeOrder, lang: ctx.lang, refDb: o.refDb, refDbs: o.refDbs, version: ctx.ws.dataVersion };
    let net;
    if (view.type === 'netCitation') net = citation(ctx.records, opts);
    else if (view.type === 'netCocit') net = cocitation(ctx.records, view.level || 'refs', opts);
    else if (view.type === 'netCoupling') net = coupling(ctx.records, view.level || 'documents', opts);
    else net = cooccurrence(ctx.records, view.level, opts);
    // Layout, clusters and centrality take the network as undirected. `components` says in how
    // many pieces it comes; with `giant` only the largest piece is kept.
    let und = undirected(net.nodes.length, net.links); const cc = components(net.nodes.length, und.src, und.dst);
    net.components = cc.count; net.dropped = 0; net.giant = !!o.giant;
    if (o.giant && cc.count > 1) {
      const keep = new Int32Array(net.nodes.length).fill(-1); const nodes = [];
      net.nodes.forEach((nd, i) => { if (cc.comp[i] === 0) { keep[i] = nodes.length; nodes.push({ ...nd, i: nodes.length }); } });
      net.dropped = net.nodes.length - nodes.length;
      net.links = net.links.filter((l) => keep[l.s] >= 0).map((l) => ({ ...l, s: keep[l.s], t: keep[l.t] })); net.nodes = nodes;
      und = undirected(nodes.length, net.links);
    }
    trim(baseCache, 4);
    return { sig, net, n: net.nodes.length, src: und.src, dst: und.dst, w: und.w, of: und.of, parts: new Map() };
  });
}
/** Layout options that change the result, as plain data. */
function layoutOptions(o) {
  const id = LAYOUTS[o.layout] ? o.layout : 'vos';
  return { layout: id, seed: o.seed || 1, ...(id === 'fa2' ? { gravity: o.faGravity ?? 1, scaling: o.faScaling ?? null, linLog: !!o.faLinLog, strongGravity: !!o.faStrong } : {}) };
}
/**
 * Builds the network of a view, detects its communities, lays it out and computes node
 * centrality. With `opts.aggregate` each community becomes a single node. Returns
 * { nodes: [{ key, name, occ, x, y, cluster, degree, strength, betweenness, closeness,
 *   eigenvector, meanYear, cpd }], links, clusters, modularity, algorithm, layout,
 *   aggregated, base: { nodes, links }, directed, refDb, minOcc, components, dropped, giant }.
 * In a directed network (direct citation) a link goes from `s`, which cites, to `t`.
 */
export function computeNetwork(view, ctx) {
  const o = view.opts; const base = buildBase(view, ctx);
  const method = view.type === 'netCitation' ? 'none' : (o.normalize || 'association');
  // Pruning changes the network itself. What is left of it is what gets clustered, laid out and
  // measured, so the map changes with it. In direct citation every link weighs the same and
  // there is nothing to prune.
  const prune = !base.net.directed && PRUNING[o.prune] && o.prune !== 'none' ? o.prune : null; const pk = prune || '';
  const { net, n, src, dst, w, of } = prune ? memo(base.parts, 'p' + prune + method, () => prunedBase(base, prune, method)) : base;
  const algorithm = ALGORITHMS[o.algorithm] ? o.algorithm : 'leiden';
  const minSize = Math.max(1, o.minCluster ?? (n > 30 ? 2 : 1));
  const clOpts = { algorithm, method, resolution: o.resolution ?? 1, seed: o.seed || 1, starts: Math.max(1, Math.min(50, o.starts || 10)), minSize };
  const lyOpts = layoutOptions(o);
  const agg = isClusterUnit(o) ? { nodeAgg: NODE_AGG[o.aggNodes] ? o.aggNodes : 'sum', edgeAgg: EDGE_AGG[o.aggEdges] ? o.aggEdges : 'sum' } : null;
  const outSig = JSON.stringify([base.sig, prune, clOpts, lyOpts, agg]);
  if (outCache.has(outSig)) return outCache.get(outSig);

  const cl = memo(base.parts, 'c' + pk + JSON.stringify(clOpts), () => detectCommunities(n, src, dst, w, clOpts));
  let nodes; let links; let g;
  if (agg) {
    const a = aggregateClusters(net.nodes, net.links, cl.membership, cl.nClusters, { ...agg, directed: !!net.directed });
    nodes = a.nodes; links = a.links;
    g = { n: nodes.length, ...undirected(nodes.length, links) };
  } else { nodes = net.nodes.map((nd, i) => ({ ...nd, cluster: cl.membership[i] })); links = net.links.map((l) => ({ ...l })); g = { n, src, dst, w, of }; }
  const gKey = pk + (agg ? 'a' + JSON.stringify([clOpts, agg]) : 'n');
  const { s } = similarities(g.n, g.src, g.dst, g.w, method);
  const pos = memo(base.parts, 'l' + gKey + JSON.stringify([lyOpts, method]), () => runLayout(g.n, g.src, g.dst, s, lyOpts));
  const cen = memo(base.parts, 'm' + gKey, () => centralities(g.n, g.src, g.dst, g.w));
  trim(base.parts, 24);
  nodes.forEach((nd, i) => {
    nd.i = i; nd.x = pos.x[i]; nd.y = pos.y[i]; nd.meanYear = nd.yn ? nd.ys / nd.yn : null; nd.cpd = nd.cn ? nd.cs / nd.cn : null;
    nd.degree = cen.degree[i]; nd.strength = cen.strength[i]; nd.betweenness = cen.betweenness[i]; nd.closeness = cen.closeness[i]; nd.eigenvector = cen.eigenvector[i];
  });
  links.forEach((l, i) => { l.sim = s[g.of[i]]; });
  // Centrality and density of each cluster (Callon, Courtial & Laville, 1991), on the links as
  // they are normalised in the network: what joins its members to those of other clusters,
  // and what joins them to one another, per member.
  const sBase = agg ? memo(base.parts, 's' + pk + method, () => similarities(n, src, dst, w, method).s) : s;
  const ext = new Float64Array(cl.nClusters); const inside = new Float64Array(cl.nClusters);
  for (let e = 0; e < src.length; e++) { const a = cl.membership[src[e]]; const b = cl.membership[dst[e]]; if (a === b) inside[a] += sBase[e]; else { ext[a] += sBase[e]; ext[b] += sBase[e]; } }
  // communities are named after their two most prominent members, and known by the first
  const clusters = Array.from({ length: cl.nClusters }, (_, c) => {
    const members = net.nodes.filter((_, i) => cl.membership[i] === c).sort((p, q) => q.occ - p.occ || String(p.name).localeCompare(String(q.name)));
    return { id: c, key: members[0]?.key ?? String(c), size: members.length, name: members.slice(0, 2).map((m) => m.name).join(' | '), ext: ext[c], dens: members.length ? inside[c] / members.length : 0 };
  });
  if (agg) for (const nd of nodes) { nd.ext = clusters[nd.cluster].ext; nd.dens = clusters[nd.cluster].dens; }
  const out = { ...net, nodes, links, clusters, modularity: cl.modularity, merged: cl.merged, algorithm, minCluster: minSize, layout: lyOpts.layout, method, aggregated: !!agg, agg, base: { nodes: n, links: base.net.links.length },
    // with pruning, which one and how many links of the network it leaves
    pruned: prune ? { kind: prune, kept: net.links.length, of: base.net.links.length } : null };
  // the items a network of clusters is made of, to tell what a link between two clusters holds
  if (agg) out.items = { nodes: net.nodes, links: net.links, membership: cl.membership };
  trim(outCache, 8); outCache.set(outSig, out);
  return out;
}
/**
 * The network with only the links a pruning leaves, judged on the strengths the network works
 * with (normalised or not). The nodes are the same, and none is cut off.
 */
function prunedBase(base, kind, method) {
  const { net, n, src, dst, w, of } = base; const s = similarities(n, src, dst, w, method).s;
  const keep = kind === 'mst' ? spanningTree(n, src, dst, s, w) : pathfinder(n, src, dst, s);
  const links = net.links.filter((l, i) => keep[of[i]]); const und = undirected(n, links);
  return { net: { ...net, links }, n, src: und.src, dst: und.dst, w: und.w, of: und.of };
}

/* ---------- what is behind a link ---------- */
const brief = (r, citeOrder) => ({ id: r.id, title: r.title || r.id, by: r.authors[0] ? r.authors[0].split(',')[0] + (r.authors.length > 1 ? ' et al.' : '') : '', year: r.year ?? null, source: r.source || '', cites: prefCites(r, citeOrder), doi: r.doi || '' });
const newest = (a, b) => (b.year || 0) - (a.year || 0) || (b.cites || 0) - (a.cites || 0);
/**
 * What a link of a network stands for, read again from the records: the documents two authors
 * sign together or two keywords share, the document that cites and the one cited, the documents
 * that cite two references together, or the references two documents (or the documents of two
 * units) have in common. Between two clusters, the links of their items.
 * `net` is what computeNetwork returned for the view and `link` one of its links. Returns
 * { kind: 'docs' | 'citation' | 'refs' | 'pairs', a, b, weight, sim, rows, total }, with a and b
 * the names of the two ends and rows the documents, references or pairs of items.
 */
export function linkEvidence(view, ctx, net, link) {
  const A = net.nodes[link.s]; const B = net.nodes[link.t]; const o = view.opts || {}; const records = ctx.records; const order = ctx.citeOrder;
  const out = { a: A.name, b: B.name, aTitle: A.title || '', bTitle: B.title || '', weight: link.w, sim: link.sim ?? null, type: view.type, level: view.level, directed: !!net.directed, clusters: !!net.aggregated };
  const done = (kind, rows) => ({ ...out, kind, rows, total: rows.length });
  if (net.aggregated && net.items) {
    const { nodes, links, membership } = net.items; const p = A.cluster; const q = B.cluster;
    const rows = links.filter((l) => (membership[l.s] === p && membership[l.t] === q) || (!net.directed && membership[l.s] === q && membership[l.t] === p))
      .map((l) => (membership[l.s] === p ? { a: nodes[l.s].name, b: nodes[l.t].name, w: l.w } : { a: nodes[l.t].name, b: nodes[l.s].name, w: l.w })).sort((x, y) => y.w - x.w);
    return done('pairs', rows);
  }
  if (view.type === 'netCitation') {
    const citing = records.find((r) => r.id === A.key); const cited = records.find((r) => r.id === B.key);
    return done('citation', [citing, cited].filter(Boolean).map((r) => brief(r, order)));
  }
  const dbs = view.type === 'netCocit' || view.type === 'netCoupling' ? refDbsFor(records, view.type, { refDb: o.refDb, refDbs: o.refDbs }, order) : [];
  if (view.type === 'netCocit') {
    const cited = citedIn(records, view.level || 'refs', refReader(records, dbs)); const rows = [];
    for (const r of records) { const seen = cited(r); if (seen.size <= 2000 && seen.has(A.key) && seen.has(B.key)) rows.push(brief(r, order)); }
    return done('docs', rows.sort(newest));
  }
  if (view.type === 'netCoupling') {
    const { listOf, keyOf } = refReader(records, dbs); const level = view.level || 'documents'; const L = LEVELS[level];
    const own = new Map(records.filter((r) => r.idOpenalex).map((r) => [r.idOpenalex, r]));
    // for each end, reference → the documents of that end that cite it
    const side = (node) => { const m = new Map(); const names = new Map();
      records.forEach((r, ri) => {
        const mine = level === 'documents' ? r.id === node.key : recordValues(r, level).some((v) => (L.fold ? fold(v) : v) === node.key); if (!mine) return;
        const got = listOf(r); if (!got) return; const [db, list] = got; const seen = new Set();
        for (const raw of list) {
          const pr = db === 'openalex' ? null : parseRef(raw, db); const k = keyOf(raw, db, pr); if (!k || seen.has(k)) continue; seen.add(k);
          let set = m.get(k); if (!set) m.set(k, set = new Set()); set.add(ri);
          if (!names.has(k)) { const mineRec = db === 'openalex' ? own.get(raw) : null; names.set(k, mineRec ? `${mineRec.authors[0] ? mineRec.authors[0].split(',')[0] : ''} (${mineRec.year ?? ''}). ${mineRec.title || ''}`.trim() : pr ? pr.label : raw); }
        }
      });
      return { m, names }; };
    const sa = side(A); const sb = side(B); const rows = [];
    for (const [k, da] of sa.m) {
      const db2 = sb.m.get(k); if (!db2) continue;
      let both = 0; for (const ri of da) if (db2.has(ri)) both++;          // a document is not coupled with itself
      const n = da.size * db2.size - both; if (n > 0) rows.push({ label: sa.names.get(k) || k, n });
    }
    return done('refs', rows.sort((x, y) => y.n - x.n || String(x.label).localeCompare(String(y.label))));
  }
  // co-occurrence: co-authorship, keywords
  const ex = new Set((o.exclude || []).map(fold)); const rows = [];
  for (const r of records) { const seen = valuesIn(r, view.level, ex, view.opts.maxPerDoc || MAX_PER_DOC); if (seen && seen !== TOO_MANY && seen.has(A.key) && seen.has(B.key)) rows.push(brief(r, order)); }
  return done('docs', rows.sort(newest));
}
