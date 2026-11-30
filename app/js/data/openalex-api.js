// OpenAlex API client: retrieving works for a search and looking records up by DOI.
// The API works without a key (small daily allowance); users can add their own free key.
import { getJson, prefs } from '../core/platform.js';
import { sleep } from '../core/util.js';
import { openalexWork } from './parsers.js';

const BASE = 'https://api.openalex.org';
export const OA_TYPES = ['article', 'review', 'book-chapter', 'book', 'preprint', 'dissertation', 'dataset', 'report', 'editorial', 'letter'];
/** Where the terms are looked for, with the parameter of the API for each. */
export const OA_SCOPES = { tak: 'search.title_abstract_keywords', ta: 'search.title_and_abstract', title: 'search.title', full: 'search' };
/** Types of source, as OpenAlex names them (the type of the primary source of each work). */
export const OA_SOURCE_TYPES = ['journal', 'conference', 'repository', 'book series', 'ebook platform', 'other'];
const shortId = (x) => String(x?.id || x || '').replace(/^https?:\/\/openalex\.org\//, '');
export const getApiKey = () => prefs.get('openalexKey', '') || '';
export const setApiKey = (k) => prefs.set('openalexKey', (k || '').trim());

async function call(path, params) {
  const q = new URLSearchParams(params);
  const k = getApiKey(); if (k) q.set('api_key', k);
  const url = `${BASE}${path}?${q.toString()}`;
  for (let attempt = 0; ; attempt++) {
    try { return await getJson(url); } catch (e) {
      const msg = String(e.message || e);
      if (attempt < 4 && /429|500|502|503|fetch|network/i.test(msg)) { await sleep(700 * 2 ** attempt); continue; }
      throw e;
    }
  }
}

/**
 * Builds the query-string parameters for a works search. Everything given is combined (AND):
 * terms looked for in `scope`, people (`authors`) and topics already resolved to their OpenAlex
 * identifiers, period, document types, types of source, language, and whether the source must be
 * on the CWTS core list or in DOAJ. With `topicMain` a topic counts only when it is the main one.
 */
export function searchParams({ text = '', scope = 'tak', yearFrom, yearTo, types = [], lang = '', authors = [], topics = [], topicMain = false, sourceTypes = [], core = false, doaj = false }) {
  const p = {}; const f = [];
  if (text.trim()) p[OA_SCOPES[scope] || OA_SCOPES.tak] = text.trim();
  if (authors.length) f.push('authorships.author.id:' + authors.map(shortId).join('|'));
  if (topics.length) f.push((topicMain ? 'primary_topic.id:' : 'topics.id:') + topics.map(shortId).join('|'));
  if (yearFrom || yearTo) f.push(`publication_year:${yearFrom || 1500}-${yearTo || 2100}`);
  if (types.length) f.push('type:' + types.join('|'));
  if (sourceTypes.length) f.push('primary_location.source.type:' + sourceTypes.join('|'));
  if (core) f.push('primary_location.source.is_core:true');
  if (doaj) f.push('primary_location.source.is_in_doaj:true');
  if (lang) f.push('language:' + lang);
  if (f.length) p.filter = f.join(',');
  return p;
}
/** Is there anything to search for? Terms, a person or a topic. */
export const hasQuery = (q) => (q.text || '').trim().length > 1 || (q.authors || []).length > 0 || (q.topics || []).length > 0;
/** The query as it is sent, in one line, to keep in the decisions log. */
export function describeQuery(query) {
  return Object.entries(searchParams(query)).map(([k, v]) => `${k}=${v}`).join(' & ');
}
/** People whose name matches: [{ id, name, hint, works }], the most productive first as OpenAlex returns them. */
export async function findAuthors(name) {
  const res = await call('/authors', { search: name.trim(), per_page: 8, select: 'id,display_name,orcid,works_count,last_known_institutions' });
  return (res.results || []).map((a) => ({ id: shortId(a.id), name: a.display_name, works: a.works_count, orcid: (a.orcid || '').replace(/^https?:\/\/orcid\.org\//, ''),
    hint: (a.last_known_institutions || []).slice(0, 2).map((i) => i.display_name + (i.country_code ? ` (${i.country_code})` : '')).join(', ') }));
}
/** Topics of the OpenAlex classification that match a text: [{ id, name, hint, works }]. */
export async function findTopics(text) {
  const res = await call('/topics', { search: text.trim(), per_page: 8, select: 'id,display_name,subfield,field,works_count' });
  return (res.results || []).map((t) => ({ id: shortId(t.id), name: t.display_name, works: t.works_count, hint: [t.subfield?.display_name, t.field?.display_name].filter(Boolean).join(', ') }));
}
/** How many works a search returns (one cheap request). */
export async function countWorks(query) {
  const res = await call('/works', { ...searchParams(query), per_page: 1, select: 'id' });
  return res.meta?.count ?? 0;
}
/**
 * Retrieves up to `max` works. With an API key it uses cursor paging (no limit); without
 * one OpenAlex only allows numbered pages, which reach the first 10,000 results.
 * onProgress(done, total). Returns { records, works, total }.
 */
export async function fetchWorks(query, { max = 2000, onProgress, isCancelled } = {}) {
  const works = []; let total = null; const keyed = !!getApiKey(); let cursor = '*'; let page = 1;
  if (!keyed) max = Math.min(max, 10000);
  while (works.length < max) {
    if (isCancelled?.()) break;
    const res = await call('/works', { ...searchParams(query), per_page: 100, ...(keyed ? { cursor } : { page }) });
    total = res.meta?.count ?? total;
    works.push(...(res.results || []));
    onProgress?.(Math.min(works.length, max), Math.min(total ?? max, max));
    if (!res.results?.length || works.length >= (total ?? Infinity)) break;
    if (keyed) { cursor = res.meta?.next_cursor || null; if (!cursor) break; } else if (++page > 100) break;
  }
  const cut = works.slice(0, max);
  return { works: cut, records: cut.map(openalexWork), total };
}
/**
 * Looks up works by DOI in batches of 50. Returns Map(doi → work).
 */
export async function worksByDoi(dois, { onProgress, isCancelled } = {}) {
  const out = new Map(); const list = [...new Set(dois.filter(Boolean))];
  for (let i = 0; i < list.length; i += 50) {
    if (isCancelled?.()) break;
    const batch = list.slice(i, i + 50);
    const res = await call('/works', { filter: 'doi:' + batch.join('|'), per_page: 100 });
    for (const w of res.results || []) { const d = (w.doi || '').replace(/^https?:\/\/doi\.org\//, '').toLowerCase(); if (d) out.set(d, w); }
    onProgress?.(Math.min(i + 50, list.length), list.length);
  }
  return out;
}
/** Institutions by OpenAlex ID or ROR (for coordinates). Returns Map(key → institution). */
export async function institutionsByRor(rors, { onProgress, isCancelled } = {}) {
  const out = new Map(); const list = [...new Set(rors.filter(Boolean))];
  for (let i = 0; i < list.length; i += 50) {
    if (isCancelled?.()) break;
    const batch = list.slice(i, i + 50);
    const res = await call('/institutions', { filter: 'ror:' + batch.join('|'), per_page: 100, select: 'id,ror,display_name,country_code,geo' });
    for (const inst of res.results || []) { const r = (inst.ror || '').replace(/^https?:\/\/ror\.org\//, ''); if (r) out.set(r, inst); }
    onProgress?.(Math.min(i + 50, list.length), list.length);
  }
  return out;
}
/** Finds an institution by name (first match). */
export async function institutionByName(name) {
  const res = await call('/institutions', { search: name, per_page: 1, select: 'id,ror,display_name,country_code,geo' });
  return res.results?.[0] || null;
}
