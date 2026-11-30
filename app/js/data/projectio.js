// A project is a plain folder, readable without Bib-a-Viz and friendly to version control:
//
//   my-project/
//     bibaviz.json          manifest: settings, sources, cleaning rules, decisions log
//     data/removed.jsonl    records left out by the cleaning filters, so a filter can be taken away later
//     README.md             human-readable record of how the dataset was built
//     data/records.jsonl    the unified dataset, one record per line
//     sources/              untouched copies of the imported files
//     views/<id>.json       one file per visualisation
//     exports/              figures and tables exported from the app
import { fs, joinPath, appVersion, writeLarge, readLines } from '../core/platform.js';
import { newWorkspace, logAction } from './workspace.js';
import { joinScopusRefs } from './parsers.js';
import { DBS, fillSourceType } from './schema.js';
import { USES } from './responsible.js';

export const MANIFEST = 'bibaviz.json';
const FORMAT = 1;

function manifestOf(ws) {
  return {
    app: 'BibaViz', format: FORMAT, appVersion, name: ws.name, created: ws.created, modified: ws.modified,
    question: ws.question || '', goal: ws.goal || null, use: ws.use || '', settings: ws.settings, nextId: ws.nextId, rules: ws.rules, flags: ws.flags, geo: ws.geo || {}, gender: ws.gender || {}, genderInfo: ws.genderInfo || null, selfInfo: ws.selfInfo || null,
    sources: ws.sources.map(({ raw, ...s }) => s), views: ws.views.map((v) => v.id), log: ws.log,
  };
}
function readme(ws) {
  const lines = [`# ${ws.name}`, '', '> Proyecto de Bib-a-Viz | Bib-a-Viz project', ''];
  if (ws.question) lines.push('## Tema del análisis | Topic of the analysis', '', ws.question, '');
  if (USES[ws.use]) lines.push('## Finalidad declarada | Declared purpose', '', `${USES[ws.use].label.es} | ${USES[ws.use].label.en}`, '');
  lines.push('## Fuentes | Sources', '');
  for (const s of ws.sources) lines.push(`- \`${s.name}\` — ${DBS[s.db]?.name || s.db}, ${s.records} registros/records (${s.at.slice(0, 10)})`);
  lines.push('', `En total, **${ws.records.length}** registros únicos | **${ws.records.length}** unique records in total.`, '', '## Registro de decisiones | Decisions log', '',
    '| Cuándo | Decisión | Registros en el conjunto |', '|---|---|---:|');
  // the last column says how many records were left in the dataset after each decision
  for (const l of ws.log) lines.push(`| ${l.at.slice(0, 16).replace('T', ' ')} | ${String(l.es).replace(/\|/g, '\\|').replace(/\n/g, ' ')} | ${l.n ?? '—'} |`);
  lines.push('', '---', 'Generado automáticamente por Bib-a-Viz. No edites `data/records.jsonl` a mano mientras el proyecto esté abierto.', '');
  return lines.join('\n');
}

// Large datasets are written and read in pieces: one string cannot hold them (the limit is
// about 500 million characters, which 100,000 records with their references approach).
function* slices(text, size = 8e6) { for (let i = 0; i < text.length; i += size) yield text.slice(i, i + size); }
function* batches(records, size = 2000) {
  for (let i = 0; i < records.length; i += size) { const lines = []; for (let j = i; j < Math.min(i + size, records.length); j++) lines.push(JSON.stringify(records[j])); yield lines.join('\n') + '\n'; }
}

// The records each cleaning filter left out, one per line with the filter they belong to.
function* removedBatches(map, size = 2000) {
  let lines = [];
  for (const [filter, recs] of map) for (const record of recs) { lines.push(JSON.stringify({ filter, record })); if (lines.length >= size) { yield lines.join('\n') + '\n'; lines = []; } }
  if (lines.length) yield lines.join('\n') + '\n';
}

/** Writes whatever changed since the last save. */
export async function saveProject(ws, force = false) {
  if (!ws.dir) return false;
  const d = ws.dirty;
  if (force) { await fs.mkdirp(joinPath(ws.dir, 'data')); await fs.mkdirp(joinPath(ws.dir, 'views')); await fs.mkdirp(joinPath(ws.dir, 'sources')); await fs.mkdirp(joinPath(ws.dir, 'exports')); }
  for (const s of ws.sources) {
    if (s.raw != null) { await writeLarge(joinPath(ws.dir, 'sources', s.name), slices(s.raw)); s.raw = null; }
  }
  if (force || d.data) {
    await writeLarge(joinPath(ws.dir, 'data', 'records.jsonl'), batches(ws.records));
    d.data = false;
  }
  if (force || d.removed) {
    const file = joinPath(ws.dir, 'data', 'removed.jsonl');
    if (ws._removed?.size) await writeLarge(file, removedBatches(ws._removed)); else if (await fs.exists(file)) await fs.remove(file).catch(() => {});
    d.removed = false;
  }
  const dirtyViews = force ? ws.views.map((v) => v.id) : [...d.views];
  for (const id of dirtyViews) {
    const v = ws.views.find((x) => x.id === id);
    if (v) await fs.writeText(joinPath(ws.dir, 'views', id + '.json'), JSON.stringify(v, null, 2) + '\n');
    else await fs.remove(joinPath(ws.dir, 'views', id + '.json')).catch(() => {});
  }
  d.views.clear();
  if (force || d.meta) {
    await fs.writeText(joinPath(ws.dir, MANIFEST), JSON.stringify(manifestOf(ws), null, 2) + '\n');
    await fs.writeText(joinPath(ws.dir, 'README.md'), readme(ws));
    d.meta = false;
  }
  return true;
}

export async function isProject(dir) {
  try { return await fs.exists(joinPath(dir, MANIFEST)); } catch { return false; }
}

/**
 * Projects saved before the Scopus reader kept each reference whole hold them cut by author.
 * They are put back together on opening, and the count of references that came from them too.
 */
export function repairScopusRefs(ws) {
  let fixed = 0;
  for (const r of ws.records) {
    const list = r.refs?.scopus; if (!list?.length) continue;
    const whole = joinScopusRefs(list); if (whole.length === list.length) continue;
    if (r.nRefs === list.length) r.nRefs = Math.max(whole.length, r.refs.wos?.length || 0, r.refs.openalex?.length || 0);
    r.refs.scopus = whole; fixed++;
  }
  if (fixed) {
    logAction(ws, `Referencias de Scopus recompuestas en ${fixed} registros, porque una versión anterior las cortaba por autor.`, `Scopus references put back together in ${fixed} records, because an earlier version cut them by author.`);
    ws.dirty.data = true; ws.dirty.meta = true;
  }
  return fixed;
}

export async function loadProject(dir) {
  const m = JSON.parse(await fs.readText(joinPath(dir, MANIFEST)));
  if (m.app !== 'BibaViz') throw new Error('not-a-project');
  const ws = newWorkspace('project', m.name);
  Object.assign(ws, { dir, created: m.created, modified: m.modified, question: m.question || '', goal: m.goal || null, use: m.use || '', nextId: m.nextId || 1, rules: m.rules || {}, sources: m.sources || [], log: m.log || [], geo: m.geo || {}, gender: m.gender || {}, genderInfo: m.genderInfo || null, selfInfo: m.selfInfo || null });
  Object.assign(ws.settings, m.settings || {}); Object.assign(ws.flags, m.flags || {});
  // a damaged line must not make the whole project unreadable: it is skipped and counted
  const file = joinPath(dir, 'data', 'records.jsonl'); ws.records = []; ws.skippedLines = 0;
  if (await fs.exists(file)) await readLines(file, (l) => { try { const r = JSON.parse(l); if (r && typeof r === 'object' && Array.isArray(r.authors) && Array.isArray(r.db)) ws.records.push(r); else ws.skippedLines++; } catch { ws.skippedLines++; } });
  for (const id of m.views || []) {
    try { ws.views.push(JSON.parse(await fs.readText(joinPath(dir, 'views', id + '.json')))); } catch { /* view file missing */ }
  }
  // what the cleaning filters left out comes back with its filter, as long as the filter is still listed
  const out = joinPath(dir, 'data', 'removed.jsonl'); const listed = new Set((ws.flags.cleaning || []).map((x) => x.id)); ws._removed = new Map();
  if (listed.size && await fs.exists(out)) await readLines(out, (l) => { try { const x = JSON.parse(l); if (!listed.has(x.filter) || !Array.isArray(x.record?.authors)) return; if (!ws._removed.has(x.filter)) ws._removed.set(x.filter, []); ws._removed.get(x.filter).push(x.record); } catch { /* damaged line */ } });
  ws.dirty = { meta: false, data: false, removed: false, views: new Set() };
  ws.dataVersion = 1;
  repairScopusRefs(ws);
  // projects saved before records carried a source type get it now, told from each record
  if (ws.records.some((r) => r.sourceType === undefined)) { for (const r of ws.records) if (r.sourceType === undefined) { r.sourceType = ''; fillSourceType(r); } ws.dirty.data = true; }
  return ws;
}
