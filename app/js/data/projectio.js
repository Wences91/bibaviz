// A project is a plain folder, readable without Bib-a-Viz and friendly to version control:
//
//   my-project/
//     bibaviz.json          manifest: settings, sources, cleaning rules, decisions log
//     data/removed.jsonl    records left out by the cleaning filters, so a filter can be taken away later
//     data/gender.json      the gender inferred for each author name, when it has been inferred
//     README.md             human-readable record of how the dataset was built
//     data/records.jsonl    the unified dataset, one record per line
//     sources/              untouched copies of the imported files
//     views/<id>.json       one file per visualisation
//     boards/<id>.json      one file per dashboard
//     exports/              figures and tables exported from the app
import { fs, joinPath, appVersion, writeLarge, readLines, storeSource } from '../core/platform.js';
import { newWorkspace, logAction } from './workspace.js';
import { joinScopusRefs } from './parsers.js';
import { DBS, fillSourceType } from './schema.js';
import { USES } from './responsible.js';

export const MANIFEST = 'bibaviz.json';
const FORMAT = 1;

function manifestOf(ws) {
  return {
    app: 'BibaViz', format: FORMAT, appVersion, name: ws.name, created: ws.created, modified: ws.modified,
    question: ws.question || '', goal: ws.goal || null, use: ws.use || '', settings: ws.settings, nextId: ws.nextId, rules: ws.rules, flags: ws.flags, geo: ws.geo || {}, genderInfo: ws.genderInfo || null, selfInfo: ws.selfInfo || null,
    sources: ws.sources.map(({ raw, ...s }) => s), views: ws.views.map((v) => v.id), boards: (ws.boards || []).map((b) => b.id), log: ws.log,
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
// Pieces of about four million characters, with a pause between them: writing a large dataset
// must not freeze the interface, and a record with thousands of references is large on its own.
async function* batches(records, size = 4e6) {
  let lines = []; let n = 0;
  for (const r of records) {
    const line = JSON.stringify(r); lines.push(line); n += line.length + 1;
    if (n >= size) { yield lines.join('\n') + '\n'; lines = []; n = 0; await new Promise((res) => setTimeout(res, 0)); }
  }
  if (lines.length) yield lines.join('\n') + '\n';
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
  if (force) { await fs.mkdirp(joinPath(ws.dir, 'data')); await fs.mkdirp(joinPath(ws.dir, 'views')); await fs.mkdirp(joinPath(ws.dir, 'boards')); await fs.mkdirp(joinPath(ws.dir, 'sources')); await fs.mkdirp(joinPath(ws.dir, 'exports')); }
  // the copy of each imported file: a text when it came from an API, the file itself otherwise
  for (const s of ws.sources) {
    if (s.raw == null) continue;
    const to = joinPath(ws.dir, 'sources', s.name);
    try { if (typeof s.raw === 'string') await writeLarge(to, slices(s.raw)); else await storeSource(to, s.raw); } catch (e) {
      // without the copy the project still works, but it cannot be taken back to what was imported
      console.error(e); s.lost = true; d.meta = true;
    }
    s.raw = null;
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
  // the gender inferred for each name has its own file, written only when it changes: with
  // hundreds of thousands of authors it would otherwise be rewritten with every change of a figure
  if (force || ws.gender !== ws._genderSaved) {
    const file = joinPath(ws.dir, 'data', 'gender.json'); const has = ws.gender && Object.keys(ws.gender).length > 0;
    if (has) await writeLarge(file, slices(JSON.stringify(ws.gender))); else if (await fs.exists(file)) await fs.remove(file).catch(() => {});
    ws._genderSaved = ws.gender; d.meta = true;
  }
  const dirtyViews = force ? ws.views.map((v) => v.id) : [...d.views];
  for (const id of dirtyViews) {
    const v = ws.views.find((x) => x.id === id);
    if (v) await fs.writeText(joinPath(ws.dir, 'views', id + '.json'), JSON.stringify(v, null, 2) + '\n');
    else await fs.remove(joinPath(ws.dir, 'views', id + '.json')).catch(() => {});
  }
  d.views.clear();
  const dirtyBoards = force ? (ws.boards || []).map((b) => b.id) : [...(d.boards || [])];
  if (dirtyBoards.length) await fs.mkdirp(joinPath(ws.dir, 'boards')); // projects created before 0.5.0 have no such folder
  for (const id of dirtyBoards) {
    const b = (ws.boards || []).find((x) => x.id === id);
    if (b) await fs.writeText(joinPath(ws.dir, 'boards', id + '.json'), JSON.stringify(b, null, 2) + '\n');
    else await fs.remove(joinPath(ws.dir, 'boards', id + '.json')).catch(() => {});
  }
  d.boards?.clear();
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
  // projects saved before 0.5.0 keep the inferred gender inside the manifest; it moves to its file on the next save
  const gfile = joinPath(dir, 'data', 'gender.json');
  if (!m.gender && await fs.exists(gfile)) { try { ws.gender = JSON.parse(await fs.readText(gfile)) || {}; ws._genderSaved = ws.gender; } catch { ws.gender = {}; } }
  Object.assign(ws.settings, m.settings || {}); Object.assign(ws.flags, m.flags || {});
  // a damaged line must not make the whole project unreadable: it is skipped and counted
  const file = joinPath(dir, 'data', 'records.jsonl'); ws.records = []; ws.skippedLines = 0;
  if (await fs.exists(file)) await readLines(file, (l) => { try { const r = JSON.parse(l); if (r && typeof r === 'object' && Array.isArray(r.authors) && Array.isArray(r.db)) ws.records.push(r); else ws.skippedLines++; } catch { ws.skippedLines++; } });
  for (const id of m.views || []) {
    try { ws.views.push(JSON.parse(await fs.readText(joinPath(dir, 'views', id + '.json')))); } catch { /* view file missing */ }
  }
  for (const id of m.boards || []) {
    try { const b = JSON.parse(await fs.readText(joinPath(dir, 'boards', id + '.json'))); if (b && Array.isArray(b.items)) ws.boards.push(b); } catch { /* dashboard file missing */ }
  }
  // what the cleaning filters left out comes back with its filter, as long as the filter is still listed
  const out = joinPath(dir, 'data', 'removed.jsonl'); const listed = new Set((ws.flags.cleaning || []).map((x) => x.id)); ws._removed = new Map();
  if (listed.size && await fs.exists(out)) await readLines(out, (l) => { try { const x = JSON.parse(l); if (!listed.has(x.filter) || !Array.isArray(x.record?.authors)) return; if (!ws._removed.has(x.filter)) ws._removed.set(x.filter, []); ws._removed.get(x.filter).push(x.record); } catch { /* damaged line */ } });
  ws.dirty = { meta: false, data: false, removed: false, views: new Set(), boards: new Set() };
  ws.dataVersion = 1;
  repairScopusRefs(ws);
  // projects saved before records carried a source type get it now, told from each record
  if (ws.records.some((r) => r.sourceType === undefined)) { for (const r of ws.records) if (r.sourceType === undefined) { r.sourceType = ''; fillSourceType(r); } ws.dirty.data = true; }
  return ws;
}
