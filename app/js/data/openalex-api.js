// OpenAlex API client: retrieving works for a search and looking records up by DOI.
// The API works without a key (small daily allowance); users can add their own free key.
import { getJson, prefs } from '../core/platform.js';
import { sleep } from '../core/util.js';
import { openalexWork } from './parsers.js';

const BASE = 'https://api.openalex.org';
export const OA_TYPES = ['article', 'review', 'book-chapter', 'book', 'preprint', 'dissertation', 'dataset', 'report', 'editorial', 'letter'];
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

/** Builds the query-string parameters for a works search. */
export function searchParams({ text = '', scope = 'tak', yearFrom, yearTo, types = [], lang = '' }) {
  const p = {}; const f = [];
  if (text.trim()) p[scope === 'full' ? 'search' : 'search.title_abstract_keywords'] = text.trim();
  if (yearFrom || yearTo) f.push(`publication_year:${yearFrom || 1500}-${yearTo || 2100}`);
  if (types.length) f.push('type:' + types.join('|'));
  if (lang) f.push('language:' + lang);
  if (f.length) p.filter = f.join(',');
  return p;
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
