// Self-citations, estimated on the total citations of each document.
//
// Every document has a total number of citations, the one its database gives. Some of them
// come from other documents of this same dataset, and those can be seen, because the dataset
// holds their reference lists. Of the citations that come from within, the ones that meet a
// criterion count as self-citations, and they are read against the total:
//
//   self-citation share = self-citations seen / total citations
//
// The criterion says who "self" is, so the same count serves different cases:
//   authors       the citing and the cited document share an author (author self-citation,
//                 Aksnes, 2003; Glänzel, Thijs and Schlemmer, 2004). The default.
//   set           any citation from within the dataset, when the dataset is itself the unit,
//                 that is, the output of one person, one group, one institution or one journal.
//   institutions  both documents share an institution.
//   countries     both share a country.
//   source        both sit in the same source (journal self-citation).
//
// It is a minimum. Self-citations from documents that are not in the dataset cannot be seen,
// so the more complete the output of the unit in the dataset, the closer the estimate.
//
// Aksnes, D. W. (2003). A macro study of self-citation. Scientometrics, 56(2), 235–246.
//   https://doi.org/10.1023/A:1021919228368
// Glänzel, W., Thijs, B. and Schlemmer, B. (2004). A bibliometric approach to the role of
//   author self-citations in scientific communication. Scientometrics, 59(1), 63–77.
//   https://doi.org/10.1023/B:SCIE.0000013299.38210.74
import { fold } from '../core/util.js';
import { prefCites } from './schema.js';
import { citationPairs } from '../net/build.js';
import { touchData, logAction } from './workspace.js';

/** What makes a citation from within the dataset a self-citation. `keys` gives what two documents must share. */
export const SELF_BY = {
  authors: { keys: (r) => r.authors, label: { es: 'comparte algún autor con el documento citado', en: 'shares an author with the cited document' }, name: { es: 'autores en común', en: 'shared authors' } },
  set: { keys: null, label: { es: 'llega desde este conjunto, sin más condición', en: 'comes from this dataset, with no other condition' }, name: { es: 'todo el conjunto como unidad', en: 'the whole dataset as the unit' } },
  institutions: { keys: (r) => r.institutions, label: { es: 'comparte alguna institución con el documento citado', en: 'shares an institution with the cited document' }, name: { es: 'instituciones en común', en: 'shared institutions' } },
  countries: { keys: (r) => r.countries, label: { es: 'comparte algún país con el documento citado', en: 'shares a country with the cited document' }, name: { es: 'países en común', en: 'shared countries' } },
  source: { keys: (r) => (r.source ? [r.source] : []), label: { es: 'sale en la misma fuente que el documento citado', en: 'sits in the same source as the cited document' }, name: { es: 'misma fuente', en: 'same source' } },
};
/** Total citations of a document: what its database says, or what is seen from the dataset when that is more. */
export const totalCites = (r, order) => { const c = prefCites(r, order); return c == null ? null : Math.max(c, r.citesIn || 0); };

/**
 * Counts, for every record, the citations it receives from the dataset (citesIn) and how many
 * of them are self-citations by the criterion `by` (selfIn). Returns { pairs, self, cited,
 * citesIn, selfIn }. Names are compared as written (case and accents aside), so variants
 * should be unified first.
 */
export function selfCitations(records, version = 0, by = 'authors') {
  const n = records.length; const pairs = citationPairs(records, version); const crit = SELF_BY[by] || SELF_BY.authors;
  const keys = crit.keys ? records.map((r) => new Set((crit.keys(r) || []).map((a) => fold(a)).filter(Boolean))) : null;
  const citesIn = new Int32Array(n); const selfIn = new Int32Array(n); let self = 0;
  for (const [i, j] of pairs) {
    citesIn[j]++;
    let shared = !keys;
    if (keys) { const a = keys[i].size <= keys[j].size ? keys[i] : keys[j]; const b = a === keys[i] ? keys[j] : keys[i]; for (const k of a) if (b.has(k)) { shared = true; break; } }
    if (shared) { selfIn[j]++; self++; }
  }
  let cited = 0; for (let i = 0; i < n; i++) if (citesIn[i] > 0) cited++;
  return { pairs: pairs.length, self, citesIn, selfIn, cited };
}

function write(ws, by) {
  const res = selfCitations(ws.records, ws.dataVersion, by); const order = ws.settings.priority;
  let total = 0; let counted = 0; let inCounted = 0; let selfCounted = 0;
  ws.records.forEach((r, i) => {
    r.citesIn = res.citesIn[i]; r.selfIn = res.selfIn[i];
    const t = totalCites(r, order); if (t != null) { total += t; counted++; inCounted += r.citesIn; selfCounted += r.selfIn; }
  });
  // total, inside and self refer to the documents that have a citation count; pairs and all are every link seen
  return { at: new Date().toISOString(), by, records: ws.records.length, pairs: res.pairs, all: res.self, cited: res.cited, counted, total, inside: inCounted, self: selfCounted, stale: false };
}
/** Counts the self-citations with a criterion and writes them on the records (citesIn, selfIn). Logged. */
export function annotateSelfCitations(ws, by = ws.selfInfo?.by || 'authors') {
  if (!SELF_BY[by]) by = 'authors';
  const info = write(ws, by); const pc = info.total ? Math.round((info.self / info.total) * 1000) / 10 : 0;
  logAction(ws, `Autocitas calculadas con el criterio «${SELF_BY[by].name.es}», ${info.self} de ${info.total} citas (${pc} %). Desde el propio conjunto llegan ${info.inside}.`,
    `Self-citations counted with the criterion "${SELF_BY[by].name.en}", ${info.self} of ${info.total} citations (${pc}%). ${info.inside} come from the dataset itself.`);
  touchData(ws); ws.selfInfo = info; // touchData marks any earlier count as out of date: this one is fresh
  return info;
}
/** Brings the counts up to date after the data changed, without a new entry in the log. */
export function refreshSelfCitations(ws) {
  if (!ws.selfInfo?.stale) return;
  ws.selfInfo = write(ws, SELF_BY[ws.selfInfo.by] ? ws.selfInfo.by : 'authors'); ws.dirty.data = true; ws.dirty.meta = true;
}
export function clearSelfCitations(ws) {
  for (const r of ws.records) { delete r.citesIn; delete r.selfIn; }
  logAction(ws, 'Autocitas eliminadas del conjunto.', 'Self-citations removed from the dataset.');
  touchData(ws); ws.selfInfo = null;
}
/** Indicators that depend on the self-citation count. */
export const SELF_MEASURES = ['citesIn', 'selfIn', 'selfShare'];
