// Author self-citations among the documents of the dataset.
//
// A citation from document A to document B counts as a self-citation when A and B share at
// least one author. It is the author self-citation of the literature, taken at the level of
// co-authors (Aksnes, 2003; Glänzel, Thijs and Schlemmer, 2004). Only citations between
// documents that are both in the dataset can be seen: the figures describe the dataset, not
// the whole citation record of a work, and they are read against the citations received from
// within the dataset, never against the totals each database reports.
//
// Aksnes, D. W. (2003). A macro study of self-citation. Scientometrics, 56(2), 235–246.
//   https://doi.org/10.1023/A:1021919228368
// Glänzel, W., Thijs, B. and Schlemmer, B. (2004). A bibliometric approach to the role of
//   author self-citations in scientific communication. Scientometrics, 59(1), 63–77.
//   https://doi.org/10.1023/B:SCIE.0000013299.38210.74
import { fold } from '../core/util.js';
import { citationPairs } from '../net/build.js';
import { touchData, logAction } from './workspace.js';

/**
 * Counts, for every record, the citations it receives from the dataset and how many of them
 * are self-citations. Returns { pairs, self, citesIn: Int32Array, selfIn: Int32Array, cited }.
 * Authors are compared by their name as written (case and accents aside), so name variants
 * should be unified first.
 */
export function selfCitations(records, version = 0) {
  const n = records.length; const pairs = citationPairs(records, version);
  const names = records.map((r) => new Set(r.authors.map((a) => fold(a)).filter(Boolean)));
  const citesIn = new Int32Array(n); const selfIn = new Int32Array(n); let self = 0;
  for (const [i, j] of pairs) {
    citesIn[j]++;
    const a = names[i].size <= names[j].size ? names[i] : names[j]; const b = a === names[i] ? names[j] : names[i];
    let shared = false; for (const k of a) if (b.has(k)) { shared = true; break; }
    if (shared) { selfIn[j]++; self++; }
  }
  let cited = 0; for (let i = 0; i < n; i++) if (citesIn[i] > 0) cited++;
  return { pairs: pairs.length, self, citesIn, selfIn, cited };
}

function write(ws) {
  const res = selfCitations(ws.records, ws.dataVersion);
  ws.records.forEach((r, i) => { r.citesIn = res.citesIn[i]; r.selfIn = res.selfIn[i]; });
  return { at: new Date().toISOString(), records: ws.records.length, pairs: res.pairs, self: res.self, cited: res.cited, stale: false };
}
/** Computes the self-citations and writes them on the records (citesIn, selfIn). Logged. */
export function annotateSelfCitations(ws) {
  const info = write(ws);
  const pc = info.pairs ? Math.round((info.self / info.pairs) * 100) : 0;
  logAction(ws, `Autocitas calculadas dentro del conjunto, ${info.self} de ${info.pairs} citas entre sus documentos (${pc} %) comparten algún autor.`,
    `Self-citations computed within the dataset, ${info.self} of ${info.pairs} citations among its documents (${pc}%) share an author.`);
  touchData(ws); ws.selfInfo = info; // touchData marks any earlier count as out of date: this one is fresh
  return info;
}
/** Brings the counts up to date after the data changed, without a new entry in the log. */
export function refreshSelfCitations(ws) {
  if (!ws.selfInfo?.stale) return;
  ws.selfInfo = write(ws); ws.dirty.data = true; ws.dirty.meta = true;
}
export function clearSelfCitations(ws) {
  for (const r of ws.records) { delete r.citesIn; delete r.selfIn; }
  logAction(ws, 'Autocitas eliminadas del conjunto.', 'Self-citations removed from the dataset.');
  touchData(ws); ws.selfInfo = null;
}
/** Does a view use any indicator that depends on the self-citation count? */
export const SELF_MEASURES = ['citesIn', 'selfIn', 'selfShare'];
