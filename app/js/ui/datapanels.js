// Data area panels: sources, descriptive summary and problems.
import { html, useMemo, useState } from '../core/ui.js';
import { state, setState, openModal, closeModal, toast } from '../core/store.js';
import { L, tx, plural } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { fmt, pct, uniq } from '../core/util.js';
import { pickFiles } from '../core/platform.js';
import { DBS, DB_ORDER, FIELD, DOC_TYPES, OA } from '../data/schema.js';
import { overlap } from '../data/merge.js';
import { setPriority, yearRange, dbsPresent, undoLast } from '../data/workspace.js';
import { canReset, resetProject } from './session.js';
import { buildEntities, LEVELS, MEASURES } from '../data/entities.js';
import { DETECTORS } from '../data/clean.js';
import { FIELDS } from '../data/schema.js';
import { kindOf } from '../data/coltypes.js';
import { touchMeta } from '../data/workspace.js';
import { openMenu } from './components.js';
import { completeness } from '../data/issues.js';
import { Modal, Note, DropZone, Empty, Acc } from './components.js';
import { openImport, openSearch, openHowTo, DbPill, DB_NOTES, afterDataChange } from './importflow.js';
import { Brand, Formats } from './brands.js';
import { decodeBytes } from '../core/util.js';
import { parseFile } from '../data/parsers.js';
import { inLang } from '../core/ca.js';

export function PaneHead({ title, text, children }) {
  return html`<div class="pane-head"><div class="grow"><h2>${title}</h2>${text && html`<p>${text}</p>`}</div>${children}</div>`;
}
/** Parses picked/dropped files and opens the import assistant with them. */
export async function importPicked(ws, picked, onDone) {
  if (!picked?.length) return;
  const files = picked.map((f) => { const text = decodeBytes(f.bytes); return { name: f.name, ...parseFile(f.name, text), raw: ws.kind === 'project' ? text : null }; });
  openImport(ws, { files, onDone });
}
export const pickAndImport = async (ws, onDone) => importPicked(ws, await pickFiles({ multiple: true, accept: '.txt,.csv,.tsv,.ris,.bib,.json,.jsonl,.ciw' }), onDone);

function PriorityModal({ ws }) {
  const present = dbsPresent(ws);
  const [order, setOrder] = useState(ws.settings.priority.filter((d) => present.includes(d)));
  const move = (i, d) => { const p = [...order]; [p[i], p[i + d]] = [p[i + d], p[i]]; setOrder(p); };
  const apply = () => {
    const n = setPriority(ws, [...order, ...ws.settings.priority.filter((d) => !order.includes(d))]);
    closeModal(); afterDataChange(ws); toast(L(`Prioridad actualizada, ${n} valores cambiados`, `Priority updated, ${n} values changed`));
  };
  return html`<${Modal} title=${L('Prioridad entre bases de datos', 'Database priority')}
      subtitle=${L('La primera aporta título, año, fuente, tipo, autores, afiliaciones y palabras clave de autor; las demás rellenan huecos. Las celdas que hayas editado a mano no se tocan.', 'The first one supplies title, year, source, type, authors, affiliations and author keywords; the rest fill gaps. Cells you edited by hand are left untouched.')}
      footer=${html`<button class="btn" onClick=${closeModal}>${L('Cancelar', 'Cancel')}</button><div class="grow"></div><button class="btn primary" onClick=${apply}>${L('Aplicar', 'Apply')}</button>`}>
    <div class="card list">${order.map((d, i) => html`<div class="item" key=${d}>
      <span class=${'badge' + (i === 0 ? ' teal' : '')} style="min-width:26px;justify-content:center">${i + 1}</span>
      <div class="grow"><div style="font-weight:620"><${Brand} id=${d} /></div><div class="small muted">${tx(DB_NOTES[d])}</div></div>
      <button class="btn ghost sm icon" disabled=${i === 0} onClick=${() => move(i, -1)}><${Icon} name="chevU" size=${15} /></button>
      <button class="btn ghost sm icon" disabled=${i === order.length - 1} onClick=${() => move(i, 1)}><${Icon} name="chevD" size=${15} /></button></div>`)}</div>
  <//>`;
}

function ResetModal({ ws }) {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { const n = await resetProject(ws); closeModal(); afterDataChange(ws); toast(L(`Proyecto restablecido, con ${fmt(n)} registros`, `Project reset, with ${fmt(n)} records`)); } catch (e) { setBusy(false); toast(L('No se pudo restablecer porque falta o no se puede leer un archivo original', 'Could not reset because an original file is missing or unreadable') + ` (${e.message || e})`, 'err'); }
  };
  return html`<${Modal} size="slim" title=${L('Restablecer el proyecto', 'Reset the project')}
      subtitle=${L('Los datos vuelven a como quedaron al importarlos. Se leen otra vez los archivos originales que el proyecto guarda y se combinan con tus reglas de duplicados y de prioridad.', 'The data go back to how they were when imported. The original files the project keeps are read again and combined with your rules for duplicates and priority.')}
      footer=${html`<button class="btn" onClick=${closeModal}>${L('Cancelar', 'Cancel')}</button><div class="grow"></div><button class="btn danger" disabled=${busy} onClick=${go}>${busy ? L('Restableciendo…', 'Resetting…') : L('Restablecer', 'Reset')}</button>`}>
    <div class="col" style="gap:10px">
      <div><b>${L('Se descarta', 'Dropped')}</b><div class="small muted">${L('La limpieza y sus reglas, las celdas editadas, las fusiones hechas a mano, los registros eliminados, el enriquecimiento con OpenAlex, la geolocalización y el género inferido.', 'Cleaning and its rules, edited cells, merges made by hand, removed records, enrichment from OpenAlex, geocoding and inferred gender.')}</div></div>
      <div><b>${L('Se conserva', 'Kept')}</b><div class="small muted">${L(`Los ${ws.sources.length} archivos importados, las visualizaciones, que se redibujan con los datos restablecidos, y el registro de decisiones, donde queda anotado.`, `The ${ws.sources.length} imported files, the visualisations, which are redrawn with the reset data, and the decisions log, where it is recorded.`)}</div></div>
      <${Note} kind="plain">${L('Mientras el proyecto siga abierto puedes volver atrás con Deshacer.', 'While the project stays open you can go back with Undo.')}<//>
    </div><//>`;
}

export function SourcesPanel({ ws }) {
  const ov = useMemo(() => overlap(ws.records), [ws.dataVersion]);
  const present = dbsPresent(ws);
  if (!ws.sources.length) {
    return html`<div class="pane"><div style="max-width:720px;margin:6vh auto 0">
      <div class="eyebrow">${L('Primer paso', 'First step')}</div><div class="sp-8"></div>
      <h2>${L('Importa tus datos', 'Import your data')}</h2>
      <p class="muted" style="margin:6px 0 20px">${L('Todo lo que hagas después —limpiar, resumir, visualizar— parte de este conjunto de datos. Podrás añadir más archivos en cualquier momento.', 'Everything you do afterwards —cleaning, summarising, visualising— starts from this dataset. You can add more files at any time.')}</p>
      <${DropZone} onFiles=${(f) => importPicked(ws, f)} onPick=${() => pickAndImport(ws)}
        title=${L('Suelta aquí tus archivos o haz clic para elegirlos', 'Drop your files here or click to choose them')}
        text=${html`<${Formats} /><br />${L('Si mezclas bases de datos, te preguntaré cómo combinarlas.', 'If you mix databases, I will ask how to combine them.')}`} />
      <div class="sp-16"></div>
      <div class="row wrap"><span class="small muted">${L('¿Aún no tienes los datos?', 'No data yet?')}</span>
        <button class="btn sm" onClick=${() => openSearch(ws)}><${Icon} name="search" size=${15} /> ${L('Buscar en OpenAlex', 'Search OpenAlex')}</button>
        <button class="btn sm" onClick=${openHowTo}><${Icon} name="help" size=${15} /> ${L('Cómo exportar de cada base', 'How to export from each database')}</button></div>
    </div></div>`;
  }
  const max = Math.max(1, ...ov.map((o) => o.n));
  return html`<div class="pane">
    <${PaneHead} title=${L('Fuentes', 'Sources')} text=${L('Los archivos que forman tu conjunto de datos y cómo se han combinado.', 'The files that make up your dataset and how they were combined.')}>
      ${ws.undo.length > 0 && html`<button class="btn" title=${L('Deshace el último cambio hecho en los datos desde que abriste el proyecto', 'Undoes the last change made to the data since you opened the project') + '. ' + tx(ws.undo[ws.undo.length - 1].label)}
        onClick=${() => { const l = undoLast(ws); if (l) { afterDataChange(ws); toast(L('Deshecho. ', 'Undone. ') + tx(l)); } }}><${Icon} name="undo" size=${15} /> ${L('Deshacer', 'Undo')}</button>`}
      <button class="btn" disabled=${!canReset(ws)} title=${canReset(ws) ? L('Devuelve los datos a como quedaron al importarlos', 'Takes the data back to how they were when imported') : L('Solo en los proyectos, que guardan una copia de cada archivo importado', 'Only in projects, which keep a copy of every imported file')}
        onClick=${() => openModal(() => html`<${ResetModal} ws=${ws} />`)}><${Icon} name="refresh" size=${15} /> ${L('Restablecer…', 'Reset…')}</button>
      <button class="btn primary" onClick=${() => pickAndImport(ws)}><${Icon} name="plus" size=${16} /> ${L('Añadir datos', 'Add data')}</button>
    <//>
    <div class="grid c2" style="align-items:start">
      <div class="card"><div style="padding:14px 16px 6px"><h3>${L('Archivos importados', 'Imported files')}</h3></div>
        <div class="list">${ws.sources.map((s) => html`<div class="item" key=${s.id}>
          <${DbPill} db=${s.db} /><div class="grow" style="min-width:0"><div class="ellipsis" style="font-weight:560">${s.name}</div>
          <div class="tiny faint">${s.at.slice(0, 10)}</div></div><span class="num small">${fmt(s.records)}</span></div>`)}</div></div>
      <div class="col" style="gap:18px">
        <div class="card pad">
          <div class="row"><h3 class="grow">${L('Conjunto combinado', 'Combined dataset')}</h3><span class="badge">${fmt(ws.records.length)} ${L('registros únicos', 'unique records')}</span></div>
          <div class="sp-16"></div>
          <div class="col" style="gap:7px">${ov.map((o) => html`<div class="row" key=${o.dbs.join('+')}>
            <div style="width:178px;flex:none">${o.dbs.map((d) => html`<${DbPill} db=${d} />`)}</div>
            <div class="meter grow" style="height:9px"><i style=${`width:${o.n / max * 100}%`}></i></div><span class="num small" style="width:44px;text-align:right">${fmt(o.n)}</span></div>`)}</div>
          <div class="sp-16"></div>
          <div class="small muted">${L('Duplicados por', 'Duplicates by')} DOI${ws.settings.useTitle ? L(' y título normalizado', ' and normalised title') : L(' únicamente', ' only')}.</div>
        </div>
        ${present.length > 1 && html`<div class="card pad">
          <div class="row"><h3 class="grow">${L('Prioridad', 'Priority')}</h3><button class="btn sm" onClick=${() => openModal(() => html`<${PriorityModal} ws=${ws} />`)}>${L('Cambiar', 'Change')}</button></div>
          <div class="sp-8"></div>
          <div class="row wrap">${ws.settings.priority.filter((d) => present.includes(d)).map((d, i) => html`${i > 0 && html`<${Icon} name="chevR" size=${13} style="color:var(--ink-3)" />`}<span class="badge" style=${i === 0 ? 'font-size:13px' : null}><${Brand} id=${d} /></span>`)}</div>
        </div>`}
      </div>
    </div>
    <div class="sp-24"></div>
    <div class="card" style="overflow:hidden"><${Acc} title=${L('Registro de decisiones', 'Decisions log')} icon="note" badge=${ws.log.length}>
      <p class="small muted">${L('Cada importación y cada decisión de limpieza queda anotada, y esa es la base de una metodología transparente y replicable. En los proyectos se guarda también en el README de la carpeta.', 'Every import and cleaning decision is recorded, which is the basis of a transparent, replicable methodology. In projects it is also written to the README in the folder.')}</p>
      <table class="t"><thead><tr><th style="width:128px">${L('Cuándo', 'When')}</th><th>${L('Decisión', 'Decision')}</th><th class="r" title=${L('Registros que quedaban en el conjunto después de cada decisión', 'Records left in the dataset after each decision')}>${L('Registros en el conjunto', 'Records in the dataset')}</th></tr></thead>
        <tbody>${[...ws.log].reverse().map((l, i, list) => { const prev = list[i + 1]?.n; const d = l.n != null && prev != null ? l.n - prev : 0; return html`<tr><td class="faint num" style="white-space:nowrap">${l.at.slice(0, 16).replace('T', ' ')}</td><td>${tx(l)}</td>
          <td class="r" style="white-space:nowrap">${l.n != null ? html`${d !== 0 && html`<span style=${`color:${d < 0 ? 'var(--danger)' : 'var(--ok)'};margin-right:10px`}>${d > 0 ? '+' : '−'}${fmt(Math.abs(d))}</span>`}${fmt(l.n)}` : html`<span class="faint" title=${L('Anotado con una versión anterior, que no guardaba este dato', 'Recorded with an earlier version, which did not keep this figure')}>—</span>`}</td></tr>`; })}</tbody></table>
    <//></div>
  </div>`;
}

/* ---------- summary ---------- */
// Key figures worth keeping in mind, and facets in the manner of OpenAlex: one block per
// variable with its most frequent values. The user decides which facets and which aggregates
// of the numeric columns are shown; the choice is saved with the project.
const DEFAULT_FACETS = ['years', 'types', 'sourceTypes', 'oa', 'sources', 'institutions', 'countries', 'kwAuthor', 'fields', 'dbs'];
const FACET_MEASURES = ['docs', 'share', 'cites', 'cpd', 'fwci', 'intl', 'oaShare', 'avgAuthors', 'selfShare'];
const FACET_GROUPS = [
  [{ es: 'Quién', en: 'Who' }, ['authors', 'institutions', 'countries', 'funders']],
  [{ es: 'Dónde y cuándo', en: 'Where and when' }, ['sources', 'sourceTypes', 'years', 'types', 'langs', 'oa', 'dbs']],
  [{ es: 'Sobre qué', en: 'About what' }, ['kwAuthor', 'kwIndex', 'keywords', 'categories', 'areas', 'topics', 'subfields', 'fields']],
  [{ es: 'Género inferido', en: 'Inferred gender' }, ['gender', 'firstGender', 'lastGender', 'teamGender']],
];
const AGG = {
  sum: { label: { es: 'Suma', en: 'Sum' }, run: (v) => v.reduce((x, y) => x + y, 0) },
  mean: { label: { es: 'Media', en: 'Mean' }, run: (v) => v.reduce((x, y) => x + y, 0) / v.length },
  median: { label: { es: 'Mediana', en: 'Median' }, run: (v) => { const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; } },
  max: { label: { es: 'Máximo', en: 'Maximum' }, run: (v) => v[v.length - 1] },
  min: { label: { es: 'Mínimo', en: 'Minimum' }, run: (v) => v[0] },
};
// numeric variables that can be aggregated: the numeric columns and two counts per document
const NUMS = [...FIELDS.filter((x) => x.type === 'num').map((x) => ({ id: x.id, label: x.label, get: (r) => r[x.id] })),
  { id: 'nAuthors', label: { es: 'Autores por documento', en: 'Authors per document' }, get: (r) => r.authors.length || null },
  { id: 'nCountries', label: { es: 'Países por documento', en: 'Countries per document' }, get: (r) => r.countries.length || null }];
const NUM = Object.fromEntries(NUMS.map((x) => [x.id, x]));
const levelFields = new Set(Object.values(LEVELS).flatMap((l) => (l.fields || [l.field]).filter(Boolean)));
const fmtMeasure = (m, v) => (v == null ? '—' : MEASURES[m]?.kind === 'share' ? pct(v) : MEASURES[m]?.kind === 'avg' ? fmt(v, 2) : fmt(v));
const facetKey = (x) => (x.level || 'f:' + x.field) + '|' + (x.measure || 'docs');
const facetTitle = (x, lang) => (x.level ? inLang(LEVELS[x.level].label, lang) : inLang(FIELD[x.field].label, lang));

/** Rows of a facet: [{ name, value, ids() }], already sorted. */
function facetRows(ws, x, lang, ents) {
  if (x.level) {
    const m = x.measure || 'docs'; let list = ents(x.level).filter((e) => e[m] != null);
    if (x.level === 'years') list = [...list].sort((p, q) => q.key - p.key); else if (m !== 'docs') list = [...list].sort((p, q) => q[m] - p[m] || q.docs - p.docs);
    return list.map((e) => ({ name: e.name, value: e[m], docs: e.docs, recs: e.recs }));
  }
  const map = new Map();
  ws.records.forEach((r, i) => { const v = r[x.field]; for (const k of Array.isArray(v) ? v : v == null || v === '' ? [] : [v]) { let e = map.get(k); if (!e) map.set(k, e = { name: String(k), value: 0, recs: [] }); e.value++; e.recs.push(i); } });
  return [...map.values()].sort((p, q) => q.value - p.value).map((e) => ({ ...e, docs: e.value }));
}

function Facet({ ws, x, rows, onMeasure, onRemove }) {
  const lang = state.lang; const [more, setMore] = useState(false);
  const m = x.measure || 'docs'; const share = MEASURES[m]?.kind === 'share';
  const top = rows.slice(0, more ? 25 : 6); let max = 0; for (const r of top) if (r.value > max) max = r.value;
  const see = (r) => setState({ section: 'sheet', sheetFilter: { ids: new Set(r.recs.map((i) => ws.records[i].id)), label: facetTitle(x, lang) + ', ' + r.name } });
  const menu = (e) => openMenu(e.currentTarget, [
    ...(x.level ? [{ head: L('Qué se cuenta o se agrega', 'What is counted or aggregated') },
      ...FACET_MEASURES.map((id) => ({ label: inLang(MEASURES[id].label, lang), hint: tx(MEASURES[id].tip), on: id === m, onClick: () => onMeasure(id) })), { sep: true }] : []),
    { label: L('Quitar esta faceta', 'Remove this facet'), icon: 'x', onClick: onRemove },
  ], { right: true, width: 300 });
  return html`<div class="facet">
    <div class="facet-head"><${Icon} name=${x.level ? LEVELS[x.level].icon : 'tag'} size=${15} /><h3 class="grow ellipsis">${facetTitle(x, lang)}</h3>
      <span class="tiny faint">${fmt(rows.length)}</span><button class="btn ghost sm icon" onClick=${menu} title=${L('Opciones de la faceta', 'Facet options')}><${Icon} name="sliders" size=${14} /></button></div>
    ${m !== 'docs' && html`<div class="tiny faint" style="margin:-4px 0 8px">${inLang(MEASURES[m].label, lang)}</div>`}
    ${rows.length === 0 ? html`<div class="small muted">${L('Sin datos en este conjunto.', 'No data in this dataset.')}</div>`
      : html`<div class="facet-rows">${top.map((r) => html`<button key=${r.name} class="facet-row" onClick=${() => see(r)} title=${r.name + ', ' + L('ver sus registros', 'see its records')}>
        <i style=${`width:${max ? Math.max(1, (share ? r.value : r.value / max) * 100) : 0}%`}></i><span class="ellipsis grow">${r.name || '—'}</span><b class="num">${fmtMeasure(m, r.value)}</b></button>`)}</div>`}
    ${rows.length > 6 && html`<a class="tiny" style="display:inline-block;margin-top:8px" onClick=${() => setMore(!more)}>${more ? L('Ver menos', 'Show fewer') : L(`Ver hasta 25 de ${fmt(rows.length)}`, `Show up to 25 of ${fmt(rows.length)}`)}</a>`}
  </div>`;
}

export function SummaryPanel({ ws }) {
  const lang = state.lang; const [, bump] = useState(0);
  const conf = ws.settings.summary || {}; const facets = conf.facets || DEFAULT_FACETS.map((level) => ({ level })); const aggs = conf.aggs || [];
  const save = (patch) => { ws.settings.summary = { facets, aggs, ...patch }; touchMeta(ws); bump((x) => x + 1); };
  const fkey = facets.map(facetKey).join(';');
  const s = useMemo(() => {
    const recs = ws.records; if (!recs.length) return null;
    const cache = new Map(); const ents = (level) => { let e = cache.get(level); if (!e) cache.set(level, e = buildEntities(recs, level, { lang, citeOrder: ws.settings.priority, genderMap: ws.gender })); return e; };
    const per = recs.map((r) => r.authors.length).filter(Boolean).sort((x, y) => x - y);
    const variants = (tool) => { const g = DETECTORS[tool](recs); return { groups: g.length, names: g.reduce((t, x) => t + x.variants.length, 0) }; };
    let intl = 0; let withCountry = 0; let withInst = 0; let oa = 0; let oaKnown = 0;
    for (const r of recs) { if (r.countries.length) { withCountry++; if (r.countries.length > 1) intl++; } if (r.institutions.length) withInst++; if (r.oa) { oaKnown++; if (r.oa !== 'closed') oa++; } }
    const sources = ents('sources'); let top3 = 0; for (const e of sources.slice(0, 3)) top3 += e.docs;
    return { yr: yearRange(recs), authors: ents('authors').length, institutions: ents('institutions').length, countries: ents('countries').length, sources: sources.length, top3,
      medAuthors: per.length ? AGG.median.run(per) : null, intl, withCountry, withInst, oa, oaKnown, auVar: variants('authors'), inVar: variants('institutions'),
      rows: facets.map((x) => (x.level && !LEVELS[x.level]) || (x.field && !FIELD[x.field]) ? [] : facetRows(ws, x, lang, ents)), comp: completeness(recs, SUMMARY_FIELDS) };
  }, [ws.dataVersion, lang, fkey]);
  const aggVals = useMemo(() => aggs.map((g) => { const v = ws.records.map(NUM[g.field]?.get || (() => null)).filter((x) => typeof x === 'number' && Number.isFinite(x)).sort((x, y) => x - y); return v.length ? { v: AGG[g.fn].run(v), n: v.length } : null; }), [ws.dataVersion, JSON.stringify(aggs)]);
  if (!s) return html`<div class="pane"><${Empty} icon="summary" title=${L('Aún no hay datos que resumir', 'No data to summarise yet')} text=${L('Importa datos desde «Fuentes».', 'Import data from "Sources".')} /></div>`;
  const n = ws.records.length; const toClean = (tool) => () => setState({ section: 'clean', cleanTool: tool });
  const addFacet = (e) => {
    const has = new Set(facets.map((x) => x.level || 'f:' + x.field)); const anchor = e.currentTarget;
    const extra = FIELDS.filter((x) => !levelFields.has(x.id) && (kindOf(ws, x.id) === 'cat' || (x.type === 'list' && x.id !== 'db' && x.id !== 'gAuthors' && x.id !== 'affiliations' && x.id !== 'orcids' && x.id !== 'issn')));
    openMenu(anchor, [
      ...FACET_GROUPS.flatMap(([label, ids]) => [{ head: tx(label) }, ...ids.map((id) => ({ label: inLang(LEVELS[id].label, lang), hint: tx(LEVELS[id].desc), on: has.has(id), icon: LEVELS[id].icon, onClick: () => !has.has(id) && save({ facets: [...facets, { level: id }] }) }))]),
      ...(extra.length ? [{ head: L('Otras columnas', 'Other columns') }, ...extra.map((x) => ({ label: inLang(x.label, lang), icon: 'tag', on: has.has('f:' + x.id), onClick: () => !has.has('f:' + x.id) && save({ facets: [...facets, { field: x.id }] }) })),
        { label: L('Para contar otra columna, márcala como categoría con su icono en la hoja de datos', 'To count another column, mark it as a category with its icon in the data sheet'), off: true }] : []),
    ], { right: true, width: 320 });
  };
  const addAgg = (e) => {
    const anchor = e.currentTarget;
    openMenu(anchor, [{ head: L('Columna numérica', 'Numeric column') }, ...NUMS.map((x) => ({ label: inLang(x.label, lang), icon: 'hash', keep: true,
      onClick: () => openMenu(anchor, [{ head: inLang(x.label, lang) }, ...Object.entries(AGG).map(([fn, A]) => ({ label: tx(A.label), onClick: () => save({ aggs: [...aggs, { field: x.id, fn }] }) }))], { right: true, width: 240 }) }))], { right: true, width: 280 });
  };
  const Fig = ({ icon, value, label, sub, onClick, warn }) => html`<${onClick ? 'button' : 'div'} class=${'fig' + (onClick ? ' click' : '') + (warn ? ' warn' : '')} onClick=${onClick}>
    <${Icon} name=${icon} size=${19} /><div class="grow" style="min-width:0"><div class="v num">${value}</div><div class="k">${label}</div>${sub && html`<div class="s">${sub}</div>`}</div>
    ${onClick && html`<${Icon} name="chevR" size=${14} />`}<//>`;
  return html`<div class="pane">
    <${PaneHead} title=${L('Resumen', 'Summary')} text=${L('Las cifras que conviene tener presentes y las facetas del conjunto, que puedes cambiar a tu gusto. Describir no es analizar. Úsalo para conocer tus datos, no como resultado.', 'The figures worth keeping in mind and the facets of the dataset, which you can change at will. Describing is not analysing. Use it to know your data, not as a result.')}>
      <button class="btn" onClick=${addAgg}><${Icon} name="hash" size=${15} /> ${L('Añadir agregado', 'Add aggregate')}</button>
      <button class="btn primary" onClick=${addFacet}><${Icon} name="plus" size=${16} /> ${L('Añadir faceta', 'Add facet')}</button>
    <//>
    <div class="figs">
      <${Fig} icon="book" value=${fmt(n)} label=${L('Documentos', 'Documents')} sub=${s.yr ? (s.yr[0] === s.yr[1] ? String(s.yr[0]) : `${s.yr[0]}–${s.yr[1]}`) : L('sin año', 'no year')} />
      <${Fig} icon="user" value=${fmt(s.authors)} label=${L('Autores', 'Authors')} sub=${s.medAuthors != null ? L(`mediana de ${fmt(s.medAuthors, 1)} por documento`, `median of ${fmt(s.medAuthors, 1)} per document`) : null} />
      <${Fig} icon="building" value=${fmt(s.institutions)} label=${L('Afiliaciones', 'Affiliations')} sub=${L(`${pct(s.withInst / n)} de los documentos las indica`, `${pct(s.withInst / n)} of documents state them`)} />
      <${Fig} icon="flag" value=${fmt(s.countries)} label=${L('Países', 'Countries')} sub=${s.withCountry ? L(`${pct(s.intl / s.withCountry)} en colaboración internacional`, `${pct(s.intl / s.withCountry)} in international collaboration`) : L('sin datos de país', 'no country data')} />
      <${Fig} icon="layers" value=${fmt(s.sources)} label=${L('Fuentes', 'Sources')} sub=${s.sources > 3 ? L(`las tres primeras reúnen el ${pct(s.top3 / n)}`, `the top three hold ${pct(s.top3 / n)}`) : null} />
      <${Fig} icon="link" value=${s.oaKnown ? pct(s.oa / s.oaKnown) : '—'} label=${L('En acceso abierto', 'Open access')} sub=${s.oaKnown ? L(`sobre ${fmt(s.oaKnown)} documentos con ese dato`, `out of ${fmt(s.oaKnown)} documents with that data`) : L('sin datos de acceso', 'no access data')} />
      <${Fig} icon="alert" warn=${s.auVar.groups > 0} value=${fmt(s.auVar.groups)} label=${L('Autores con posibles variantes de nombre', 'Authors with possible name variants')}
        sub=${s.auVar.groups ? L(`${fmt(s.auVar.names)} formas de escribir que quizá sean ${fmt(s.auVar.groups)} personas`, `${fmt(s.auVar.names)} spellings that may be ${fmt(s.auVar.groups)} people`) : L('no se han detectado', 'none detected')} onClick=${s.auVar.groups && state.screen === 'project' ? toClean('authors') : null} />
      <${Fig} icon="alert" warn=${s.inVar.groups > 0} value=${fmt(s.inVar.groups)} label=${L('Afiliaciones con posibles variantes', 'Affiliations with possible variants')}
        sub=${s.inVar.groups ? L(`${fmt(s.inVar.names)} formas de escribir por unificar`, `${fmt(s.inVar.names)} spellings to unify`) : L('no se han detectado', 'none detected')} onClick=${s.inVar.groups && state.screen === 'project' ? toClean('institutions') : null} />
      ${aggs.map((g, i) => html`<div class="fig own" key=${i + g.field + g.fn}><${Icon} name="hash" size=${19} /><div class="grow" style="min-width:0"><div class="v num">${aggVals[i] ? fmt(aggVals[i].v, g.fn === 'mean' || g.fn === 'median' ? 2 : undefined) : '—'}</div>
        <div class="k">${inLang(NUM[g.field]?.label, lang) || g.field}</div><div class="s">${tx(AGG[g.fn].label).toLowerCase()}${aggVals[i] ? L(` de ${fmt(aggVals[i].n)} documentos con dato`, ` over ${fmt(aggVals[i].n)} documents with a value`) : ''}</div></div>
        <button class="btn ghost sm icon" title=${L('Quitar', 'Remove')} onClick=${() => save({ aggs: aggs.filter((_, j) => j !== i) })}><${Icon} name="x" size=${13} /></button></div>`)}
    </div>
    <div class="sp-24"></div>
    <div class="facets">${facets.map((x, i) => html`<${Facet} key=${facetKey(x)} ws=${ws} x=${x} rows=${s.rows[i] || []}
      onMeasure=${(m) => save({ facets: facets.map((y, j) => (j === i ? { ...y, measure: m } : y)) })} onRemove=${() => save({ facets: facets.filter((_, j) => j !== i) })} />`)}</div>
    ${conf.facets && html`<a class="tiny" style="display:inline-block;margin-top:12px" onClick=${() => save({ facets: DEFAULT_FACETS.map((level) => ({ level })) })}>${L('Volver a las facetas de partida', 'Back to the starting facets')}</a>`}
    <div class="sp-24"></div>
    <div class="card" style="overflow:hidden"><${Acc} title=${L('Cobertura de los campos', 'Field coverage')} icon="table">
      <p class="small muted">${L('Porcentaje de registros con dato en cada campo. Un campo poco cubierto limita los análisis que dependen de él.', 'Share of records holding a value in each field. A poorly covered field limits the analyses that depend on it.')}</p>
      <div class="grid c2" style="gap:8px 32px">${s.comp.map((c) => html`<div class="row" key=${c.field}><div class="small" style="width:44%;flex:none">${tx(FIELD[c.field].label)}</div>
        <div class=${'meter grow' + (c.pct < 0.5 ? ' low' : c.pct < 0.8 ? ' mid' : '')}><i style=${`width:${c.pct * 100}%`}></i></div><span class="num small" style="width:44px;text-align:right">${pct(c.pct)}</span></div>`)}</div><//></div>
  </div>`;
}
const SUMMARY_FIELDS = ['title', 'authors', 'year', 'source', 'type', 'doi', 'abstract', 'institutions', 'countries', 'kwAuthor', 'kwIndex', 'categories', 'topic', 'oa', 'funders', 'lang'];

/* ---------- problems ---------- */
// How much each kind of problem limits the analysis: the corner of the box carries the colour,
// the line at the bottom says it in words.
export const SEV = {
  high: { label: { es: 'Limita mucho', en: 'Strongly limiting' }, text: { es: 'Puede invalidar los análisis que dependen de este dato. Resuélvelo o renuncia a ellos.', en: 'It can invalidate the analyses that depend on this data. Fix it or give them up.' } },
  mid: { label: { es: 'Limita en parte', en: 'Partly limiting' }, text: { es: 'Los resultados pueden cambiar de forma apreciable. Revísalo antes de analizar.', en: 'Results may change noticeably. Review it before analysing.' } },
  low: { label: { es: 'Limita poco', en: 'Slightly limiting' }, text: { es: 'Efecto menor. Basta con conocerlo y declararlo.', en: 'Minor effect. Knowing it and stating it is enough.' } },
  info: { label: { es: 'No limita', en: 'Not limiting' }, text: { es: 'Contexto que conviene tener presente al interpretar.', en: 'Context worth keeping in mind when interpreting.' } },
};
const FAMILY = { trend: { es: 'evolución', en: 'trends' }, compare: { es: 'comparativas', en: 'comparisons' }, distribution: { es: 'distribuciones', en: 'distributions' }, network: { es: 'redes', en: 'networks' }, map: { es: 'mapas', en: 'maps' }, table: { es: 'tablas', en: 'tables' } };
export const Limit = ({ level }) => html`<span class=${'lim ' + level}><i></i><i></i><i></i></span>`;

export function IssueCard({ ws, issue, compact, onAct }) {
  const sev = SEV[issue.severity];
  const act = () => {
    if (onAct) { onAct(issue); return; }
    if (issue.section) setState({ section: issue.section, cleanTool: issue.tool, tab: 'data' });
    else if (issue.filter) setState({ section: 'sheet', sheetFilter: { ...issue.filter, label: tx(issue.title) }, tab: 'data' });
  };
  const affects = (issue.families || []).map((f) => tx(FAMILY[f])).filter(Boolean);
  return html`<div class=${'card issue ' + issue.severity}>
    <div class="row" style="align-items:flex-start;gap:12px">
      <div class="grow"><div style="font-weight:620">${tx(issue.title)}</div>${!compact && html`<div class="small muted" style="margin-top:3px;max-width:820px">${tx(issue.detail)}</div>`}</div>
      ${(issue.section || issue.filter) && html`<button class="btn sm" onClick=${act}>${issue.section ? L('Resolver', 'Fix') : L('Ver registros', 'See records')} <${Icon} name="chevR" size=${13} /></button>`}
    </div>
    <div class="issue-foot" title=${tx(sev.text)}><${Limit} level=${issue.severity} /><b>${tx(sev.label)}</b>${!compact && html`<span>${tx(sev.text)}</span>`}
      ${affects.length > 0 && html`<span class="grow" style="text-align:right">${L('Afecta a', 'Affects')} ${affects.join(', ')}</span>`}</div>
  </div>`;
}
/** What the corner colours mean. */
export function SeverityKey() {
  return html`<div class="sev-key">${Object.entries(SEV).map(([id, s]) => html`<div key=${id}><span class=${'corner ' + id}></span><b>${tx(s.label)}</b>${tx(s.text)}</div>`)}</div>`;
}
export function IssuesPanel({ ws, issues }) {
  if (!ws.records.length) return html`<div class="pane"><${Empty} icon="alert" title=${L('Sin datos, sin problemas', 'No data, no problems')} text=${L('Importa datos desde «Fuentes».', 'Import data from "Sources".')} /></div>`;
  return html`<div class="pane">
    <${PaneHead} title=${L('Problemas', 'Problems')} text=${L('Campos vacíos, sesgos de cobertura y fallos de normalización que pueden repercutir en tus análisis. No todos exigen actuar, pero sí conocerlos y declararlos como limitaciones.', 'Empty fields, coverage biases and normalisation flaws that may affect your analyses. Not all call for action, but all should be known and stated as limitations.')} />
    ${issues.length === 0 ? html`<${Note}>${L('No he detectado problemas relevantes.', 'No relevant problems detected.')}<//>`
      : html`<div class="col" style="gap:10px">${issues.map((i) => html`<${IssueCard} key=${i.id} ws=${ws} issue=${i} />`)}</div>
        <${SeverityKey} />`}
  </div>`;
}
export { uniq, DB_ORDER, DOC_TYPES, OA, plural };
