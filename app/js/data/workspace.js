// The workspace: one dataset, its sources, cleaning rules, decisions log and the
// visualisations linked to it. Projects, quick visualisations and guided analyses all
// work on a workspace; only projects are stored in a folder.
import { uid, clean, toNum, key } from '../core/util.js';
import { mergeRecords, reprioritize, mergeCluster } from './merge.js';
import { DB_ORDER, FIELD, normDoi, normType, normSourceType } from './schema.js';
import { countryCode } from './countries.js';
import { annotateGender, genderStats } from './gender.js';

export function newWorkspace(kind = 'project', name = '') {
  return {
    kind, name, dir: null,
    created: new Date().toISOString(), modified: new Date().toISOString(),
    sources: [],                 // [{ id, name, db, format, records, at, added, merged }]
    settings: { priority: [...DB_ORDER], useDoi: true, useTitle: true, columns: null },
    records: [], nextId: 1,
    rules: {},                   // { field: { variant: canonical } }
    views: [],                   // visualisations (see viz/catalog.js)
    boards: [],                  // dashboards: figures and blocks of text laid out on a sheet (see ui/board.js)
    log: [],                     // [{ at, es, en }]
    flags: { linkWarned: false, keptPairs: [] },
    gender: {},                  // { author: { g: F|M|U, p, s } } inferred gender (see data/gender.js)
    genderInfo: null,            // { at, tau, useCountry, fallback, stats }
    geo: {},                     // { institution: { lat, lng, cc, src, label } } from enrichment
    selfInfo: null,              // { at, records, pairs, self, cited, stale } self-citations (see data/selfcite.js)
    question: '',                // research question (guided mode)
    use: '',                     // what the analysis is for: study | report | assess (see data/responsible.js)
    dataVersion: 0, undo: [], dirty: { meta: true, data: true, removed: false, views: new Set(), boards: new Set() },
  };
}

export function touchData(ws) {
  if (ws.gender && Object.keys(ws.gender).length) annotateGender(ws);
  ws.dataVersion++; ws.modified = new Date().toISOString();
  ws.dirty.data = true; ws.dirty.meta = true; ws._byId = null;
  if (ws.selfInfo) ws.selfInfo.stale = true; // counted on the data as they were (see data/selfcite.js)
}
export function touchMeta(ws) { ws.modified = new Date().toISOString(); ws.dirty.meta = true; }
export function touchView(ws, view) { view.rev = (view.rev || 0) + 1; ws.dirty.views.add(view.id); ws.dirty.meta = true; }
/** Adds a line to the decisions log, with how many records the dataset holds once it is done. */
export function logAction(ws, es, en) { ws.log.push({ at: new Date().toISOString(), es, en, n: ws.records.length }); ws.dirty.meta = true; }
export function recordById(ws, id) {
  if (!ws._byId) ws._byId = new Map(ws.records.map((r) => [r.id, r]));
  return ws._byId.get(id);
}
export const dbsPresent = (ws) => DB_ORDER.filter((d) => ws.records.some((r) => r.db.includes(d)));

/**
 * Adds parsed files to the dataset. files: [{ name, db, format, records }].
 * dryRun returns the statistics without changing the workspace.
 */
export function importBatch(ws, files, { useDoi = ws.settings.useDoi, useTitle = ws.settings.useTitle, priority = ws.settings.priority, dryRun = false } = {}) {
  const incoming = files.flatMap((f) => f.records.map((r) => ({ ...r, db: [...r.db], refs: { ...r.refs } })));
  const res = mergeRecords(dryRun ? ws.records.map((r) => r) : ws.records, incoming, { useDoi, useTitle, priority, nextId: ws.nextId });
  if (dryRun) return res.stats;
  ws.records = res.records; ws.nextId = res.nextId;
  Object.assign(ws.settings, { useDoi, useTitle, priority: [...priority] });
  for (const f of files) ws.sources.push({ id: uid('s'), name: f.name, db: f.db, format: f.format, records: f.records.length, at: new Date().toISOString(), raw: f.raw || null });
  applyAllRules(ws);
  const s = res.stats;
  // a file retrieved from an API brings the exact query, which is kept with the decision
  const asked = files.filter((f) => f.note).map((f) => f.note);
  logAction(ws,
    `Importación de ${files.map((f) => `${f.name} (${f.records.length})`).join(', ')}, con ${s.added} registros nuevos, ${s.mergedDoi} duplicados por DOI${useTitle ? `, ${s.mergedTitle} por título` : ' (sin comparar títulos)'}${s.mergedId ? ` y ${s.mergedId} que ya estaban, con el mismo identificador de su base de datos` : ''}. En total, ${s.after}.${asked.length ? ` ${asked.length > 1 ? 'Consultas enviadas' : 'Consulta enviada'} a OpenAlex, ${asked.join(' | ')}` : ''}`,
    `Imported ${files.map((f) => `${f.name} (${f.records.length})`).join(', ')}, with ${s.added} new records, ${s.mergedDoi} duplicates by DOI${useTitle ? `, ${s.mergedTitle} by title` : ' (titles not compared)'}${s.mergedId ? ` and ${s.mergedId} already there, with the same identifier of their database` : ''}. ${s.after} in total.${asked.length ? ` ${asked.length > 1 ? 'Queries sent' : 'Query sent'} to OpenAlex, ${asked.join(' | ')}` : ''}`);
  touchData(ws);
  return s;
}

export function setPriority(ws, priority) {
  ws.settings.priority = [...priority];
  const changed = reprioritize(ws.records, priority);
  applyAllRules(ws);
  logAction(ws, `Prioridad de bases de datos ${priority.join(' > ')} (${changed} valores actualizados).`, `Database priority ${priority.join(' > ')} (${changed} values updated).`);
  touchData(ws);
  return changed;
}

/* ---------- editing ---------- */
export function parseCell(field, text) {
  const f = FIELD[field]; const s = clean(text);
  if (!f) return s;
  if (f.type === 'num') return s === '' ? null : toNum(s);
  if (f.type === 'list') {
    const items = s.split(/\s*;\s*/).map(clean).filter(Boolean);
    return field === 'countries' ? items.map((x) => countryCode(x) || x.toUpperCase()) : items;
  }
  if (field === 'doi') return normDoi(s) || s.toLowerCase();
  if (field === 'type') return normType(s) || s;
  if (field === 'sourceType') return normSourceType(s) || s;
  return s;
}
export function formatCell(field, value) {
  if (value == null) return '';
  return Array.isArray(value) ? value.join('; ') : String(value);
}
export function editCell(ws, id, field, text) {
  const r = recordById(ws, id); if (!r || FIELD[field]?.readonly) return false;
  const value = parseCell(field, text);
  if (formatCell(field, r[field]) === formatCell(field, value)) return false;
  const old = r[field];
  r[field] = value; r.edited = { ...(r.edited || {}), [field]: true };
  if (r.prov && field in r.prov) r.prov[field] = 'manual';
  ws.undo.push({ label: { es: 'Edición de celda', en: 'Cell edit' }, run: () => { r[field] = old; } });
  touchData(ws);
  return true;
}

/* ---------- normalisation rules (thesaurus) ---------- */
function applyMap(r, field, map) {
  const v = r[field]; let changed = false;
  if (Array.isArray(v)) {
    const seen = new Set(); const out = [];
    for (const x of v) { const y = map[x] ?? x; if (y !== x) changed = true; const k = key(y); if (y && !seen.has(k)) { seen.add(k); out.push(y); } else if (y) changed = true; }
    if (changed) r[field] = out;
  } else if (v != null && map[v] != null && map[v] !== v) { r[field] = map[v]; changed = true; }
  return changed;
}
/** Replaces variants by a canonical form in every record and remembers the rule. */
export function addRules(ws, field, pairs, note) {
  const map = Object.fromEntries(pairs.filter(([a, b]) => a !== b));
  if (!Object.keys(map).length) return 0;
  const before = [];
  let n = 0;
  for (const r of ws.records) { const old = r[field]; if (applyMap(r, field, map)) { n++; before.push([r, old]); } }
  ws.rules[field] = { ...(ws.rules[field] || {}), ...map };
  // unified author names inherit the inferred gender of the variant that had one
  if (field === 'authors' && ws.gender) for (const [from, to] of Object.entries(map)) if (ws.gender[from] && (!ws.gender[to] || ws.gender[to].g === 'U')) ws.gender[to] = ws.gender[from];
  ws.undo.push({ label: note || { es: 'Normalización', en: 'Normalisation' }, run: () => { for (const [r, old] of before) r[field] = old; for (const k of Object.keys(map)) delete ws.rules[field][k]; } });
  touchData(ws);
  return n;
}
export function applyAllRules(ws) {
  for (const [field, map] of Object.entries(ws.rules)) if (Object.keys(map).length) for (const r of ws.records) applyMap(r, field, map);
}

/** Puts removed records back, skipping any that are in the dataset again. */
function putBack(ws, recs) { const have = new Set(ws.records.map((r) => r.id)); ws.records = ws.records.concat(recs.filter((r) => !have.has(r.id))); }
/**
 * Removes records (after a cleaning decision). Undoable. Each removal stays listed in
 * ws.flags.cleaning as an active filter: { id, kind, es, en, n, at }, where kind is
 * types | sources | period | junk | version | records. The records themselves are kept aside
 * (ws._removed, saved with the project in data/removed.jsonl), so that the filter can be taken
 * away again at any time (see restoreRemoved).
 */
export function removeRecords(ws, ids, es, en, kind = 'records') {
  const set = new Set(ids); const removed = ws.records.filter((r) => set.has(r.id));
  if (!removed.length) return 0;
  const snapshot = ws.records; const after = ws.records.filter((r) => !set.has(r.id));
  ws.records = after;
  logAction(ws, `${es} (${removed.length} registros fuera del conjunto).`, `${en} (${removed.length} records out of the dataset).`);
  const entry = { id: 'f' + Date.now().toString(36) + (ws.flags.cleaning?.length || 0), kind, es, en, n: removed.length, at: new Date().toISOString() };
  ws.flags.cleaning = [...(ws.flags.cleaning || []), entry];
  (ws._removed || (ws._removed = new Map())).set(entry.id, removed); ws.dirty.removed = true;
  const forget = () => { ws.flags.cleaning = (ws.flags.cleaning || []).filter((x) => x.id !== entry.id); ws._removed?.delete(entry.id); ws.dirty.removed = true; };
  ws.undo.push({ label: { es, en }, filter: entry.id, run: () => { if (ws.records === after) ws.records = snapshot; else putBack(ws, removed); forget(); } });
  touchData(ws);
  return removed.length;
}
/** Can the records a filter removed be brought back? Yes whenever they were kept aside, which is always since they are saved with the project. */
export const canRestore = (ws, id) => !!ws._removed?.has(id);
/** Takes an active filter away: its records return to the dataset. Returns how many came back. */
export function restoreRemoved(ws, id) {
  const recs = ws._removed?.get(id); const entry = (ws.flags.cleaning || []).find((x) => x.id === id);
  if (!recs || !entry) return 0;
  const before = ws.records.length; putBack(ws, recs); const n = ws.records.length - before;
  ws.flags.cleaning = ws.flags.cleaning.filter((x) => x.id !== id); ws._removed.delete(id); ws.dirty.removed = true;
  ws.undo = ws.undo.filter((u) => u.filter !== id); // its own undo step would now bring nothing back
  applyAllRules(ws);
  logAction(ws, `Filtro retirado («${entry.es}»), ${n} registros recuperados.`, `Filter taken away ("${entry.en}"), ${n} records back.`);
  touchData(ws);
  return n;
}
/**
 * What cleaning is in force on the dataset: the filters that removed records and the
 * unification rules per field. [{ id, kind: 'filter' | 'rules', label, n, at?, field?, sub? }]
 */
export function activeCleaning(ws) {
  const out = (ws.flags.cleaning || []).map((e) => ({ id: e.id, kind: 'filter', sub: e.kind, label: { es: e.es, en: e.en }, n: e.n, at: e.at }));
  for (const [field, map] of Object.entries(ws.rules || {})) { const n = Object.keys(map).length; if (n) out.push({ id: 'rules:' + field, kind: 'rules', field, n }); }
  return out;
}
/**
 * Takes the dataset back to what was imported: the files, read again (`files` is
 * [{ name, records }] in the order of ws.sources), are combined with the current rules for
 * duplicates and priority, and everything done afterwards is dropped, that is, cleaning
 * rules, edited cells, manual merges, removed records, enrichment and inferred gender.
 * Sources, visualisations and the decisions log stay. Undoable while the project is open.
 */
export function resetToImported(ws, files) {
  const before = { records: ws.records, nextId: ws.nextId, rules: ws.rules, gender: ws.gender, genderInfo: ws.genderInfo, geo: ws.geo, kept: ws.flags.keptPairs, cleaning: ws.flags.cleaning || [] };
  let records = []; let nextId = 1;
  for (const f of files) {
    const res = mergeRecords(records, f.records.map((r) => ({ ...r, db: [...r.db], refs: { ...r.refs } })), { useDoi: ws.settings.useDoi, useTitle: ws.settings.useTitle, priority: ws.settings.priority, nextId });
    records = res.records; nextId = res.nextId;
  }
  Object.assign(ws, { records, nextId, rules: {}, gender: {}, genderInfo: null, geo: {} }); ws.flags.keptPairs = []; ws.flags.cleaning = []; const selfBefore = ws.selfInfo; ws.selfInfo = null; const removedBefore = ws._removed; ws._removed = new Map(); ws.dirty.removed = true;
  logAction(ws, `Proyecto restablecido a lo importado, de ${before.records.length} a ${records.length} registros. Se descartan la limpieza, las celdas editadas, las fusiones a mano, los registros eliminados, el enriquecimiento y el género inferido.`,
    `Project reset to what was imported, from ${before.records.length} to ${records.length} records. Cleaning, edited cells, manual merges, removed records, enrichment and inferred gender are dropped.`);
  ws.undo.push({ label: { es: 'Restablecer el proyecto', en: 'Project reset' }, run: () => { Object.assign(ws, { records: before.records, nextId: before.nextId, rules: before.rules, gender: before.gender, genderInfo: before.genderInfo, geo: before.geo }); ws.flags.keptPairs = before.kept; ws.flags.cleaning = before.cleaning; ws.selfInfo = selfBefore; ws._removed = removedBefore; ws.dirty.removed = true; } });
  touchData(ws);
  return records.length;
}
export function undoLast(ws) {
  const u = ws.undo.pop(); if (!u) return null;
  u.run(); touchData(ws);
  return u.label;
}

/* ---------- filters used by visualisations ---------- */
export function applyFilters(records, f) {
  if (!f) return records;
  const types = f.types?.length ? new Set(f.types) : null; const dbs = f.dbs?.length ? new Set(f.dbs) : null;
  const oa = f.oa?.length ? new Set(f.oa) : null; const langs = f.langs?.length ? new Set(f.langs) : null;
  if (!types && !dbs && !oa && !langs && f.yearFrom == null && f.yearTo == null && !f.text) return records;
  const q = f.text ? key(f.text) : '';
  return records.filter((r) => {
    if (f.yearFrom != null && (r.year == null || r.year < f.yearFrom)) return false;
    if (f.yearTo != null && (r.year == null || r.year > f.yearTo)) return false;
    if (types && !types.has(r.type)) return false;
    if (oa && !oa.has(r.oa)) return false;
    if (langs && !langs.has(r.lang)) return false;
    if (dbs && !r.db.some((d) => dbs.has(d))) return false;
    if (q && !key(r.title + ' ' + r.kwAuthor.join(' ') + ' ' + r.source).includes(q)) return false;
    return true;
  });
}
export function filterCount(f) {
  if (!f) return 0;
  return (f.yearFrom != null || f.yearTo != null ? 1 : 0) + (f.types?.length ? 1 : 0) + (f.dbs?.length ? 1 : 0) + (f.oa?.length ? 1 : 0) + (f.langs?.length ? 1 : 0) + (f.text ? 1 : 0);
}

/* ---------- summary ---------- */
export function yearRange(records) {
  let a = Infinity; let b = -Infinity;
  for (const r of records) if (r.year != null) { if (r.year < a) a = r.year; if (r.year > b) b = r.year; }
  return a === Infinity ? null : [a, b];
}

/* ---------- versions and enrichment ---------- */
/** Merges two records the user judged to be the same work. Undoable. */
export function mergeTwo(ws, idA, idB) {
  const a = recordById(ws, idA); const b = recordById(ws, idB); if (!a || !b) return false;
  const snapshot = ws.records;
  const merged = mergeCluster([a, b], ws.settings.priority);
  ws.records = ws.records.filter((r) => r !== b).map((r) => (r === a ? merged : r));
  logAction(ws, `Fusión manual de dos versiones de «${(a.title || '').slice(0, 70)}».`, `Manual merge of two versions of "${(a.title || '').slice(0, 70)}".`);
  ws.undo.push({ label: { es: 'Fusión de versiones', en: 'Merge of versions' }, run: () => { ws.records = snapshot; } });
  touchData(ws);
  return true;
}
const isBlank = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
/**
 * Adds OpenAlex data to existing records. `found` is Map(doi → unified OpenAlex record).
 * what: { topics, impact, gaps, refs }. Returns the number of records enriched.
 */
export function enrichFromOpenAlex(ws, found, what) {
  let n = 0;
  for (const r of ws.records) {
    const o = r.doi ? found.get(r.doi) : null; if (!o) continue;
    if (what.topics) for (const f of ['topic', 'subfield', 'field', 'domain']) if (o[f]) r[f] = o[f];
    if (what.impact) { if (o.fwci != null) r.fwci = o.fwci; if (o.pctile != null) r.pctile = o.pctile; if (o.citesOpenalex != null) r.citesOpenalex = o.citesOpenalex; }
    if (what.gaps) {
      for (const f of ['abstract', 'institutions', 'countries', 'oa', 'lang', 'year', 'source', 'type', 'funders', 'kwIndex']) if (isBlank(r[f]) && !isBlank(o[f])) { r[f] = o[f]; if (r.prov) r.prov[f] = 'openalex'; }
    }
    if (what.gaps && o.sourceType && !o.x?.stGuess && (isBlank(r.sourceType) || r.x?.stGuess)) { r.sourceType = o.sourceType; if (r.prov) r.prov.sourceType = 'openalex'; if (r.x?.stGuess) { r.x = { ...r.x }; delete r.x.stGuess; } }
    if (what.refs && o.refs?.openalex?.length && !r.refs?.openalex?.length) { r.refs = { ...(r.refs || {}), openalex: o.refs.openalex }; if (r.nRefs == null) r.nRefs = o.nRefs; }
    if (!r.idOpenalex) r.idOpenalex = o.idOpenalex;
    r.x = { ...(r.x || {}), enriched: 'openalex' };
    n++;
  }
  if (n) {
    logAction(ws, `Enriquecimiento con OpenAlex por DOI de ${n} registros (${Object.entries(what).filter(([, v]) => v).map(([k]) => k).join(', ')}).`, `Enrichment from OpenAlex by DOI of ${n} records (${Object.entries(what).filter(([, v]) => v).map(([k]) => k).join(', ')}).`);
    applyAllRules(ws); touchData(ws);
  }
  return n;
}
export function setGeo(ws, entries) {
  ws.geo = { ...(ws.geo || {}), ...entries };
  const n = Object.values(entries).filter(Boolean).length;
  logAction(ws, `Geolocalización de instituciones, con ${n} ubicadas.`, `Institution geocoding, with ${n} located.`);
  touchData(ws);
}

/* ---------- inferred gender ---------- */
/** Stores the result of an inference run (see data/gender.js) and notes it in the log. */
export function setGender(ws, map, info) {
  ws.gender = map; const stats = genderStats(ws.records, map);
  ws.genderInfo = { ...info, at: new Date().toISOString(), stats };
  const a = stats.authors; const known = a.F + a.M; const pc = (x, t) => (t ? Math.round((x / t) * 100) : 0);
  logAction(ws,
    `Género inferido por nombre (WGND 2.0${info.fallback === 'genderize' ? ' + genderize.io' : ''}; umbral ${info.tau}${info.useCountry ? ', con país' : ''}) para ${stats.total} autores, ${pc(known, stats.total)} % determinados (${a.F} mujeres, ${a.M} hombres), ${a.U} sin determinar.`,
    `Gender inferred from names (WGND 2.0${info.fallback === 'genderize' ? ' + genderize.io' : ''}; threshold ${info.tau}${info.useCountry ? ', with country' : ''}) for ${stats.total} authors, ${pc(known, stats.total)}% determined (${a.F} women, ${a.M} men), ${a.U} undetermined.`);
  touchData(ws);
  return stats;
}
/** Sets one author's gender by hand (kept when the inference is run again). */
export function setAuthorGender(ws, author, g) {
  ws.gender = { ...(ws.gender || {}), [author]: { g, p: g === 'U' ? 0 : 1, s: 'm' } };
  if (ws.genderInfo) ws.genderInfo.stats = genderStats(ws.records, ws.gender);
  touchData(ws);
}
export function clearGender(ws) {
  ws.gender = {}; ws.genderInfo = null; annotateGender(ws);
  logAction(ws, 'Género inferido eliminado del conjunto.', 'Inferred gender removed from the dataset.');
  touchData(ws);
}
