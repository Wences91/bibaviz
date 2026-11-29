// Combining records from several databases into one dataset.
//
//  · Duplicates are detected by DOI and, optionally, by normalised title (+ year ± 1 and
//    first author), because not every record has a DOI. A record that comes again from the
//    same database (the same file twice, a newer export of the same search) is recognised
//    by the identifier that database gives it.
//  · Descriptive fields (title, year, source, authors…) come from the priority database;
//    values from the other databases are kept in `alt` so the choice can be revisited.
//  · Database-specific fields (citations, identifiers, references) are all kept.
import { key, fold, uniqBy } from '../core/util.js';
import { PRIORITY_FIELDS, UNION_FIELDS, DB_ORDER } from './schema.js';

/** Priority fields whose alternative values are worth keeping (the rest only fill gaps). */
const ALT_FIELDS = new Set(['title', 'year', 'source', 'type', 'authors', 'institutions', 'countries', 'kwAuthor', 'lang', 'oa']);

const STOP = new Set(['a', 'an', 'the', 'el', 'la', 'los', 'las', 'un', 'una', 'le', 'les', 'o', 'os', 'as']);
/** Light text mining to compare titles: lowercase, no accents/punctuation, no leading article. */
export function titleKey(title) {
  const words = key(title).split(' ').filter(Boolean);
  while (words.length > 1 && STOP.has(words[0])) words.shift();
  const k = words.join(' ');
  return words.length >= 4 && k.length >= 20 ? k : '';
}
function firstSurname(r) {
  const a = r.authors?.[0]; if (!a) return '';
  return fold(a.split(',')[0]).replace(/[^a-z ]/g, ' ').trim();
}
function surnamesCompatible(a, b) {
  if (!a || !b) return true;
  if (a === b) return true;
  const ta = a.split(' '); const tb = b.split(' ');
  return ta.some((t) => t.length > 2 && tb.includes(t));
}
function yearsCompatible(a, b) { return a == null || b == null || Math.abs(a - b) <= 1; }

/**
 * Groups duplicate records. Returns { clusters: number[][], byId, byDoi, byTitle, conflicts }.
 *
 * A shared database identifier (WoS, Scopus or OpenAlex) is the same record, and a shared
 * DOI always means the same work. A shared title only does when the two records
 * come from different databases and agree on year (± 1), first author and either document
 * type or source: a conference paper and the journal article that followed it often have
 * the same title and must stay apart. Pairs that share a title but were not merged are
 * returned in `conflicts` (possible versions: preprint and article, proceedings and article…).
 */
export function findDuplicates(records, { useDoi = true, useTitle = true } = {}) {
  const n = records.length; const parent = Array.from({ length: n }, (_, i) => i);
  const dbs = records.map((r) => new Set(r.db));
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const union = (a, b) => {
    a = find(a); b = find(b); if (a === b) return false;
    const lo = Math.min(a, b); const hi = Math.max(a, b);
    parent[hi] = lo; for (const d of dbs[hi]) dbs[lo].add(d);
    return true;
  };
  let byId = 0; let byDoi = 0; let byTitle = 0; const conflicts = [];

  for (const f of ['idWos', 'idScopus', 'idOpenalex']) {
    const seen = new Map();
    for (let i = 0; i < n; i++) {
      const v = records[i][f]; if (!v) continue;
      if (seen.has(v)) { if (union(seen.get(v), i)) byId++; } else seen.set(v, i);
    }
  }
  if (useDoi) {
    const seen = new Map();
    for (let i = 0; i < n; i++) {
      const d = records[i].doi; if (!d) continue;
      if (seen.has(d)) { if (union(seen.get(d), i)) byDoi++; } else seen.set(d, i);
    }
  }
  if (useTitle) {
    const groups = new Map();
    for (let i = 0; i < n; i++) {
      const k = titleKey(records[i].title); if (!k) continue;
      let g = groups.get(k); if (!g) groups.set(k, g = []); g.push(i);
    }
    const sharesDb = (a, b) => { for (const d of dbs[find(a)]) if (dbs[find(b)].has(d)) return true; return false; };
    const sameKind = (a, b) => !a.type || !b.type || a.type === b.type || !a.source || !b.source || key(a.source) === key(b.source);
    for (const g of groups.values()) {
      if (g.length < 2) continue;
      const pairs = [];
      for (let x = 1; x < g.length; x++) for (let y = 0; y < x; y++) pairs.push([g[y], g[x]]);
      // Most similar pairs first, so a proceedings paper meets its own twin before the article.
      const score = ([i, j]) => (records[i].type === records[j].type ? 2 : 0) + (key(records[i].source) === key(records[j].source) ? 1 : 0);
      pairs.sort((p, q) => score(q) - score(p));
      for (const [i, j] of pairs) {
        if (find(i) === find(j)) continue;
        const a = records[i]; const b = records[j];
        if (!yearsCompatible(a.year, b.year) || !surnamesCompatible(firstSurname(a), firstSurname(b))) continue;
        if ((a.doi && b.doi && a.doi !== b.doi) || sharesDb(i, j) || !sameKind(a, b)) { conflicts.push([i, j]); continue; }
        if (union(i, j)) byTitle++;
      }
    }
  }
  const map = new Map();
  for (let i = 0; i < n; i++) { const r = find(i); let c = map.get(r); if (!c) map.set(r, c = []); c.push(i); }
  // One entry per pair of final clusters (several raw pairs can describe the same two works).
  const seenPairs = new Set(); const still = [];
  for (const [i, j] of conflicts) {
    const a = find(i); const b = find(j); if (a === b) continue;
    const k = a < b ? a + '|' + b : b + '|' + a;
    if (!seenPairs.has(k)) { seenPairs.add(k); still.push([i, j]); }
  }
  return { clusters: [...map.values()], byId, byDoi, byTitle, conflicts: still };
}

const isEmpty = (v) => v == null || v === '' || (Array.isArray(v) && v.length === 0);
const same = (a, b) => (Array.isArray(a) ? Array.isArray(b) && a.map(key).join('|') === b.map(key).join('|') : typeof a === 'number' || typeof b === 'number' ? a === b : key(a) === key(b));
const rank = (db, order) => { const i = order.indexOf(db); return i < 0 ? 99 : i; };

/** Every value a record holds for a priority field, by database of origin. */
function candidates(r, f) {
  const out = {};
  const main = r.prov?.[f] || r.db[0];
  if (!isEmpty(r[f])) out[main] = r[f];
  if (r.alt) for (const [db, vals] of Object.entries(r.alt)) if (!isEmpty(vals[f]) && !(db in out)) out[db] = vals[f];
  return out;
}

/** Merges the records of one duplicate cluster following the database priority. */
export function mergeCluster(recs, priority) {
  if (recs.length === 1 && recs[0].prov) return recs[0];
  const base = recs.find((r) => r.id) || recs[0];
  const out = { ...base, prov: {}, alt: {}, refs: {}, x: {} };
  out.db = DB_ORDER.filter((d) => recs.some((r) => r.db.includes(d)));

  for (const f of PRIORITY_FIELDS) {
    const edited = recs.find((r) => r.edited?.[f]);
    const cand = {};
    for (const r of recs) for (const [db, v] of Object.entries(candidates(r, f))) if (!(db in cand)) cand[db] = v;
    const dbs = Object.keys(cand).sort((a, b) => rank(a, priority) - rank(b, priority));
    if (edited) { out[f] = edited[f]; out.prov[f] = 'manual'; } else if (dbs.length) { out[f] = cand[dbs[0]]; out.prov[f] = dbs[0]; } else out[f] = base[f];
    for (const db of dbs) {
      if (db === out.prov[f]) continue;
      if (ALT_FIELDS.has(f) && !same(cand[db], out[f])) (out.alt[db] = out.alt[db] || {})[f] = cand[db];
    }
  }
  for (const f of UNION_FIELDS) out[f] = uniqBy(recs.flatMap((r) => r[f] || []), key);
  out.orcids = uniqBy(recs.flatMap((r) => r.orcids || []).filter(Boolean), (x) => x);
  const byRank = [...recs].sort((a, b) => Math.min(...a.db.map((d) => rank(d, priority))) - Math.min(...b.db.map((d) => rank(d, priority))));
  const firstOf = (f) => { for (const r of byRank) if (!isEmpty(r[f])) return r[f]; return base[f]; };
  const maxOf = (f) => { let m = null; for (const r of recs) if (r[f] != null && (m == null || r[f] > m)) m = r[f]; return m; };
  for (const f of ['doi', 'idWos', 'idScopus', 'idOpenalex', 'pmid', 'topic', 'subfield', 'field', 'domain', 'fwci', 'pctile']) out[f] = firstOf(f);
  for (const f of ['citesWos', 'citesScopus', 'citesOpenalex', 'nRefs']) out[f] = maxOf(f);
  for (const r of recs) {
    for (const [db, list] of Object.entries(r.refs || {})) if (!out.refs[db] || list.length > out.refs[db].length) out.refs[db] = list;
    Object.assign(out.x, r.x || {});
    if (r.edited) out.edited = { ...(out.edited || {}), ...r.edited };
  }
  // a source type given by a database wins over one that was only told from the record
  const given = byRank.find((r) => r.sourceType && !r.x?.stGuess);
  if (given) { if (!recs.some((r) => r.edited?.sourceType)) { out.sourceType = given.sourceType; out.prov.sourceType = given.prov?.sourceType || given.db[0]; } delete out.x.stGuess; }
  if (!Object.keys(out.alt).length) delete out.alt;
  return out;
}

/**
 * Adds `incoming` records to `existing`, merging duplicates.
 * Returns { records, stats: { incoming, added, mergedId, mergedDoi, mergedTitle, conflicts, noDoi } }.
 * incoming = added + mergedId + mergedDoi + mergedTitle, whatever was in the dataset before.
 */
export function mergeRecords(existing, incoming, { useDoi = true, useTitle = true, priority = DB_ORDER, nextId = 1 } = {}) {
  const all = [...existing, ...incoming];
  const dup = findDuplicates(all, { useDoi, useTitle });
  const records = []; let id = nextId; let touched = 0;
  for (const c of dup.clusters) {
    const recs = c.map((i) => all[i]);
    const hasNew = c.some((i) => i >= existing.length);
    const merged = hasNew || recs.length > 1 ? mergeCluster(recs, priority) : recs[0];
    if (hasNew && c.some((i) => i < existing.length)) touched++;
    if (!merged.id) merged.id = 'R' + (id++);
    if (!merged.prov) merged.prov = Object.fromEntries(PRIORITY_FIELDS.filter((f) => !isEmpty(merged[f])).map((f) => [f, merged.db[0]]));
    records.push(merged);
  }
  return {
    records, nextId: id,
    stats: {
      incoming: incoming.length, before: existing.length, after: records.length,
      added: records.length - existing.length, mergedId: dup.byId, mergedDoi: dup.byDoi, mergedTitle: dup.byTitle,
      conflicts: dup.conflicts.map(([a, b]) => [all[a], all[b]]), enriched: touched,
      noDoi: incoming.filter((r) => !r.doi).length,
    },
  };
}

/** Re-applies a new database priority to already merged records. */
export function reprioritize(records, priority) {
  let changed = 0;
  for (const r of records) {
    if (!r.alt) continue;
    for (const f of PRIORITY_FIELDS) {
      if (r.edited?.[f]) continue;
      const cand = candidates(r, f);
      const dbs = Object.keys(cand).sort((a, b) => rank(a, priority) - rank(b, priority));
      if (!dbs.length || dbs[0] === r.prov[f]) continue;
      const old = r.prov[f]; const oldVal = r[f];
      r[f] = cand[dbs[0]]; r.prov[f] = dbs[0];
      if (r.alt[dbs[0]]) delete r.alt[dbs[0]][f];
      if (old && !isEmpty(oldVal) && !same(oldVal, r[f])) (r.alt[old] = r.alt[old] || {})[f] = oldVal;
      changed++;
    }
  }
  return changed;
}

/** How the databases overlap in a merged dataset: { 'wos+scopus': 12, 'openalex': 120, … }. */
export function overlap(records) {
  const m = new Map();
  for (const r of records) { const k = r.db.join('+'); m.set(k, (m.get(k) || 0) + 1); }
  return [...m.entries()].map(([k, n]) => ({ dbs: k.split('+'), n })).sort((a, b) => b.n - a.n);
}
