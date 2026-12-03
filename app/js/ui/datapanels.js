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
import { buildEntities, countUnits, LEVELS, MEASURES } from '../data/entities.js';
import { DETECTORS } from '../data/clean.js';
import { FIELDS } from '../data/schema.js';
import { kindOf } from '../data/coltypes.js';
import { touchMeta } from '../data/workspace.js';
import { openMenu } from './components.js';
import { completeness, ISSUE_GROUPS } from '../data/issues.js';
import { Modal, Note, DropZone, Empty, Acc } from './components.js';
import { openImport, openSearch, openHowTo, DbPill, DB_NOTES, afterDataChange, ACCEPT, whereRead } from './importflow.js';
import { Brand, Formats } from './brands.js';
import { inLang } from '../core/ca.js';

export function PaneHead({ title, text, children }) {
  return html`<div class="pane-head"><div class="grow"><h2>${title}</h2>${text && html`<p>${text}</p>`}</div>${children}</div>`;
}
/** Opens the import assistant on picked or dropped files, which it reads showing how far it has got. */
export async function importPicked(ws, picked, onDone) {
  if (!picked?.length) return;
  openImport(ws, { picked, onDone });
}
export const pickAndImport = async (ws, onDone) => importPicked(ws, await pickFiles({ multiple: true, accept: ACCEPT }), onDone);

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
      <${DropZone} where=${whereRead(ws)} onFiles=${(f) => importPicked(ws, f)} onPick=${() => pickAndImport(ws)}
        title=${L('Suelta aquí tus archivos o haz clic para elegirlos', 'Drop your files here or click to choose them')}
        text=${html`<${Formats} /><br />${L('Si mezclas bases de datos, te preguntaré cómo combinarlas', 'If you mix databases, I will ask how to combine them')}`} />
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
// A small board to get to know the dataset: a few counts on top and a few boxes below, each
// with one variable drawn as bars or as a ring. It opens with three of each, so as not to
// overwhelm, and the user adds and removes at will. The choice is saved with the project.
// Nothing is computed that is not on screen, which keeps it light with tens of thousands of records.
const TILES = {
  docs: { icon: 'book', label: { es: 'Documentos', en: 'Documents' } },
  authors: { icon: 'user', label: { es: 'Autores', en: 'Authors' }, level: 'authors' },
  sources: { icon: 'layers', label: { es: 'Fuentes', en: 'Sources' }, level: 'sources' },
  institutions: { icon: 'building', label: { es: 'Afiliaciones', en: 'Affiliations' }, level: 'institutions' },
  countries: { icon: 'flag', label: { es: 'Países', en: 'Countries' }, level: 'countries' },
  oa: { icon: 'link', label: { es: 'En acceso abierto', en: 'Open access' } },
  intl: { icon: 'globe', label: { es: 'En colaboración internacional', en: 'In international collaboration' } },
  medAuthors: { icon: 'user', label: { es: 'Autores por documento', en: 'Authors per document' } },
  auVar: { icon: 'alert', label: { es: 'Autores con posibles variantes de nombre', en: 'Authors with possible name variants' }, tool: 'authors' },
  inVar: { icon: 'alert', label: { es: 'Afiliaciones con posibles variantes', en: 'Affiliations with possible variants' }, tool: 'institutions' },
};
const DEFAULT_TILES = ['docs', 'authors', 'sources'];
const DEFAULT_CARDS = [{ level: 'years' }, { level: 'types', form: 'pie' }, { level: 'sources' }];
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
const cardKey = (x) => (x.level || 'f:' + x.field) + '|' + (x.measure || 'docs');
const cardTitle = (x, lang) => (x.level ? inLang(LEVELS[x.level].label, lang) : inLang(FIELD[x.field].label, lang));
const tileKey = (t) => (typeof t === 'string' ? t : `agg:${t.agg.field}:${t.agg.fn}`);

/**
 * Rows of a box: [{ name, value, docs, recs }], already sorted, and whether its values are
 * exclusive (a document has one at most), which is what a ring needs to be read as parts of a whole.
 */
function cardRows(ws, x, lang, ents) {
  if (x.level) {
    const m = x.measure || 'docs'; const all = ents(x.level); let list = all.filter((e) => e[m] != null);
    if (x.level === 'years') list = [...list].sort((p, q) => p.key - q.key); else if (m !== 'docs') list = [...list].sort((p, q) => q[m] - p[m] || q.docs - p.docs);
    let docs = 0; let frac = 0; for (const e of all) { docs += e.docs; frac += e.frac; }
    return { rows: list.map((e) => ({ name: e.name, value: e[m], docs: e.docs, recs: e.recs })), exclusive: Math.abs(docs - frac) < 1e-6 };
  }
  const map = new Map(); let many = false;
  ws.records.forEach((r, i) => { const v = r[x.field]; const list = Array.isArray(v) ? v : v == null || v === '' ? [] : [v]; if (list.length > 1) many = true; for (const k of list) { let e = map.get(k); if (!e) map.set(k, e = { name: String(k), value: 0, recs: [] }); e.value++; e.recs.push(i); } });
  return { rows: [...map.values()].sort((p, q) => q.value - p.value).map((e) => ({ ...e, docs: e.value })), exclusive: !many };
}
const arc = (c, r0, r1, a0, a1) => {
  const at = (r, a) => `${(c + r * Math.sin(a)).toFixed(2)},${(c - r * Math.cos(a)).toFixed(2)}`; const big = a1 - a0 > Math.PI ? 1 : 0;
  return `M${at(r1, a0)}A${r1},${r1} 0 ${big} 1 ${at(r1, a1)}L${at(r0, a1)}A${r0},${r0} 0 ${big} 0 ${at(r0, a0)}Z`;
};
// one accent, lighter for each part, and what is left over in grey
const RING_TONES = [100, 72, 50, 33, 20];
const toneOf = (i, other) => (other ? 'var(--line-strong)' : `color-mix(in srgb, var(--accent) ${RING_TONES[i]}%, var(--surface))`);
/** The first values as parts of a ring, with the rest gathered in one. */
function Ring({ rows, see }) {
  const top = rows.slice(0, 5); let total = 0; for (const r of rows) total += r.docs; let rest = total; for (const r of top) rest -= r.docs;
  const parts = [...top.map((r) => ({ ...r })), ...(rest > 0 ? [{ name: L('El resto', 'The rest'), docs: rest, other: true }] : [])];
  let a = 0; const size = 132; const c = size / 2;
  return html`<div class="ring"><svg width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`} role="img" aria-label=${L('Reparto en partes', 'Split into parts')}>
      ${parts.map((p, i) => { const a0 = a; a += (p.docs / total) * Math.PI * 2; const a1 = Math.min(a, a0 + Math.PI * 2 - 1e-4); return html`<path key=${i} d=${arc(c, c - 22, c - 1, a0, a1)} fill=${toneOf(i, p.other)} stroke="var(--surface)" stroke-width="1.5"
        style=${p.other ? null : 'cursor:pointer'} onClick=${() => !p.other && see(p)}><title>${p.name}, ${fmt(p.docs)} (${pct(p.docs / total)})</title></path>`; })}
      <text x=${c} y=${c + 1} text-anchor="middle" class="ring-n">${fmt(total)}</text></svg>
    <div class="ring-key">${parts.map((p, i) => html`<button key=${i} class="ring-row" disabled=${p.other} onClick=${() => see(p)} title=${p.name}><i style=${`background:${toneOf(i, p.other)}`}></i><span class="ellipsis grow">${p.name || '—'}</span><b class="num">${pct(p.docs / total)}</b></button>`)}</div></div>`;
}
/** The years as columns, in order, which is how a period reads. */
function YearCols({ rows, measure, see }) {
  let max = 0; for (const r of rows) if (r.value > max) max = r.value;
  return html`<div><div class="ycols">${rows.map((r) => html`<button key=${r.name} onClick=${() => see(r)} title=${`${r.name}, ${fmtMeasure(measure, r.value)}`}><i style=${`height:${max ? Math.max(2, (r.value / max) * 100) : 0}%`}></i></button>`)}</div>
    <div class="row tiny faint num" style="margin-top:4px"><span>${rows[0]?.name}</span><span class="grow"></span><span>${L('máximo', 'maximum')} ${fmtMeasure(measure, max)}</span><span class="grow"></span><span>${rows[rows.length - 1]?.name}</span></div></div>`;
}
function Card({ ws, x, data, onChange, onRemove }) {
  const lang = state.lang; const [more, setMore] = useState(false); const { rows, exclusive } = data;
  const m = x.measure || 'docs'; const share = MEASURES[m]?.kind === 'share';
  const pie = x.form === 'pie' && exclusive && m === 'docs'; const years = x.level === 'years' && !pie;
  const top = rows.slice(0, more ? 25 : 7); let max = 0; for (const r of top) if (r.value > max) max = r.value;
  const see = (r) => r.recs && setState({ section: 'sheet', sheetFilter: { ids: new Set(r.recs.map((i) => ws.records[i].id)), label: cardTitle(x, lang) + ', ' + r.name } });
  const whyNot = !exclusive ? L('Un documento puede tener varios valores, así que las partes no sumarían el total', 'A document may have several values, so the parts would not add up to the whole') : m !== 'docs' ? L('Solo los documentos se reparten en partes de un total', 'Only documents split into parts of a whole') : '';
  const menu = (e) => openMenu(e.currentTarget, [
    ...(x.level ? [{ head: L('Qué se cuenta o se agrega', 'What is counted or aggregated') },
      ...FACET_MEASURES.map((id) => ({ label: inLang(MEASURES[id].label, lang), hint: tx(MEASURES[id].tip), on: id === m, onClick: () => onChange({ measure: id }) })), { sep: true }] : []),
    { label: L('Quitar este cuadro', 'Remove this box'), icon: 'x', onClick: onRemove },
  ], { right: true, width: 300 });
  return html`<div class="facet">
    <div class="facet-head"><${Icon} name=${x.level ? LEVELS[x.level].icon : 'tag'} size=${15} /><h3 class="grow ellipsis">${cardTitle(x, lang)}</h3>
      <span class="tiny faint num">${fmt(rows.length)}</span>
      <div class="seg mini" role="group" aria-label=${L('Forma del cuadro', 'Shape of the box')}>
        <button type="button" class=${pie ? '' : 'on'} title=${L('Barras', 'Bars')} onClick=${() => onChange({ form: 'bars' })}><${Icon} name="list" size=${13} /></button>
        <button type="button" class=${(pie ? 'on' : '') + (whyNot ? ' no' : '')} title=${whyNot ? L('Circular. ', 'Ring. ') + whyNot : L('Circular', 'Ring')} onClick=${() => !whyNot && onChange({ form: 'pie' })}><${Icon} name="pie" size=${13} /></button></div>
      <button class="btn ghost sm icon" onClick=${menu} title=${L('Opciones del cuadro', 'Box options')}><${Icon} name="sliders" size=${14} /></button></div>
    ${m !== 'docs' && html`<div class="tiny faint" style="margin:-4px 0 8px">${inLang(MEASURES[m].label, lang)}</div>`}
    ${rows.length === 0 ? html`<div class="small muted">${L('Sin datos en este conjunto.', 'No data in this dataset.')}</div>`
      : pie ? html`<${Ring} rows=${rows} see=${see} />`
        : years ? html`<${YearCols} rows=${rows} measure=${m} see=${see} />`
          : html`<div class="facet-rows">${top.map((r) => html`<button key=${r.name} class="facet-row" onClick=${() => see(r)} title=${r.name + ', ' + L('ver sus registros', 'see its records')}>
            <i style=${`width:${max ? Math.max(1, (share ? r.value : r.value / max) * 100) : 0}%`}></i><span class="ellipsis grow">${r.name || '—'}</span><b class="num">${fmtMeasure(m, r.value)}</b></button>`)}</div>`}
    ${!pie && !years && rows.length > 7 && html`<a class="tiny" style="display:inline-block;margin-top:8px" onClick=${() => setMore(!more)}>${more ? L('Ver menos', 'Show fewer') : L(`Ver hasta 25 de ${fmt(rows.length)}`, `Show up to 25 of ${fmt(rows.length)}`)}</a>`}
  </div>`;
}

export function SummaryPanel({ ws }) {
  const lang = state.lang; const [, bump] = useState(0);
  const conf = ws.settings.summary || {};
  // projects saved before 0.5.0 kept facets and aggregates: they become boxes and counts
  const cards = conf.cards || (conf.facets ? conf.facets.map((f) => ({ ...f })) : DEFAULT_CARDS);
  const tiles = conf.tiles || [...DEFAULT_TILES, ...(conf.aggs || []).map((agg) => ({ agg }))];
  const save = (patch) => { ws.settings.summary = { cards, tiles, ...patch }; touchMeta(ws); bump((x) => x + 1); };
  const ckey = cards.map(cardKey).join(';'); const tkey = tiles.map(tileKey).join(';');
  const recs = ws.records;
  const data = useMemo(() => {
    if (!recs.length) return [];
    const cache = new Map(); const ents = (level) => { let e = cache.get(level); if (!e) cache.set(level, e = buildEntities(recs, level, { lang, citeOrder: ws.settings.priority, genderMap: ws.gender })); return e; };
    return cards.map((x) => ((x.level && !LEVELS[x.level]) || (x.field && !FIELD[x.field]) ? { rows: [], exclusive: false } : cardRows(ws, x, lang, ents)));
  }, [ws.dataVersion, lang, ckey]);
  const counts = useMemo(() => {
    if (!recs.length) return {};
    const out = {}; const want = new Set(tiles.map(tileKey));
    let intl = 0; let withCountry = 0; let oa = 0; let oaKnown = 0; const per = [];
    for (const r of recs) { if (r.countries.length) { withCountry++; if (r.countries.length > 1) intl++; } if (r.oa) { oaKnown++; if (r.oa !== 'closed') oa++; } if (r.authors.length) per.push(r.authors.length); }
    out.base = { yr: yearRange(recs), intl, withCountry, oa, oaKnown };
    if (want.has('medAuthors')) { per.sort((x, y) => x - y); out.medAuthors = per.length ? AGG.median.run(per) : null; }
    for (const [id, T] of Object.entries(TILES)) if (T.level && want.has(id)) out[id] = countUnits(recs, T.level);
    for (const id of ['auVar', 'inVar']) if (want.has(id)) { const g = DETECTORS[TILES[id].tool](recs); out[id] = { groups: g.length, names: g.reduce((t, x) => t + x.variants.length, 0) }; }
    for (const t of tiles) if (t.agg) { const v = []; const get = NUM[t.agg.field]?.get; if (get) for (const r of recs) { const x = get(r); if (typeof x === 'number' && Number.isFinite(x)) v.push(x); } v.sort((x, y) => x - y); out[tileKey(t)] = v.length ? { v: AGG[t.agg.fn].run(v), n: v.length } : null; }
    return out;
  }, [ws.dataVersion, tkey]);
  const comp = useMemo(() => (recs.length ? completeness(recs, SUMMARY_FIELDS) : []), [ws.dataVersion]);
  if (!recs.length) return html`<div class="pane"><${Empty} icon="summary" title=${L('Aún no hay datos que resumir', 'No data to summarise yet')} text=${L('Importa datos desde «Fuentes».', 'Import data from "Sources".')} /></div>`;
  const n = recs.length; const b = counts.base || {};
  const addCard = (e) => {
    const has = new Set(cards.map((x) => x.level || 'f:' + x.field)); const anchor = e.currentTarget;
    const extra = FIELDS.filter((x) => !levelFields.has(x.id) && (kindOf(ws, x.id) === 'cat' || (x.type === 'list' && x.id !== 'db' && x.id !== 'gAuthors' && x.id !== 'affiliations' && x.id !== 'orcids' && x.id !== 'issn')));
    openMenu(anchor, [
      ...FACET_GROUPS.flatMap(([label, ids]) => [{ head: tx(label) }, ...ids.map((id) => ({ label: inLang(LEVELS[id].label, lang), hint: tx(LEVELS[id].desc), on: has.has(id), icon: LEVELS[id].icon, onClick: () => !has.has(id) && save({ cards: [...cards, { level: id }] }) }))]),
      ...(extra.length ? [{ head: L('Otras columnas', 'Other columns') }, ...extra.map((x) => ({ label: inLang(x.label, lang), icon: 'tag', on: has.has('f:' + x.id), onClick: () => !has.has('f:' + x.id) && save({ cards: [...cards, { field: x.id }] }) })),
        { label: L('Para contar otra columna, márcala como categoría con su icono en la hoja de datos', 'To count another column, mark it as a category with its icon in the data sheet'), off: true }] : []),
    ], { right: true, width: 320 });
  };
  const addTile = (e) => {
    const has = new Set(tiles.map(tileKey)); const anchor = e.currentTarget;
    openMenu(anchor, [{ head: L('Recuentos', 'Counts') },
      ...Object.entries(TILES).map(([id, T]) => ({ label: tx(T.label), icon: T.icon, on: has.has(id), onClick: () => save({ tiles: has.has(id) ? tiles.filter((t) => t !== id) : [...tiles, id] }) })),
      { sep: true }, { head: L('Agregado de una columna numérica', 'Aggregate of a numeric column') },
      ...NUMS.map((x) => ({ label: inLang(x.label, lang), icon: 'hash', keep: true,
        onClick: () => openMenu(anchor, [{ head: inLang(x.label, lang) }, ...Object.entries(AGG).map(([fn, A]) => ({ label: tx(A.label), onClick: () => save({ tiles: [...tiles, { agg: { field: x.id, fn } }] }) }))], { right: true, width: 240 }) }))], { right: true, width: 300 });
  };
  const toClean = (tool) => (state.screen === 'project' ? () => setState({ section: 'clean', cleanTool: tool }) : null);
  const tile = (t) => {
    const drop = () => save({ tiles: tiles.filter((x) => tileKey(x) !== tileKey(t)) });
    if (t.agg) { const a = counts[tileKey(t)]; return { icon: 'hash', value: a ? fmt(a.v, t.agg.fn === 'mean' || t.agg.fn === 'median' ? 2 : undefined) : '—', label: inLang(NUM[t.agg.field]?.label, lang) || t.agg.field, sub: tx(AGG[t.agg.fn].label).toLowerCase() + (a ? L(` de ${fmt(a.n)} documentos con dato`, ` over ${fmt(a.n)} documents with a value`) : ''), drop }; }
    const T = TILES[t]; if (!T) return null; const base = { icon: T.icon, label: tx(T.label), drop };
    if (t === 'docs') return { ...base, value: fmt(n), sub: b.yr ? (b.yr[0] === b.yr[1] ? String(b.yr[0]) : `${b.yr[0]}–${b.yr[1]}`) : L('sin año', 'no year') };
    if (T.level) return { ...base, value: fmt(counts[t]) };
    if (t === 'oa') return { ...base, value: b.oaKnown ? pct(b.oa / b.oaKnown) : '—', sub: b.oaKnown ? L(`sobre ${fmt(b.oaKnown)} documentos con ese dato`, `out of ${fmt(b.oaKnown)} documents with that data`) : L('sin datos de acceso', 'no access data') };
    if (t === 'intl') return { ...base, value: b.withCountry ? pct(b.intl / b.withCountry) : '—', sub: b.withCountry ? L(`sobre ${fmt(b.withCountry)} documentos con país`, `out of ${fmt(b.withCountry)} documents with a country`) : L('sin datos de país', 'no country data') };
    if (t === 'medAuthors') return { ...base, value: counts.medAuthors != null ? fmt(counts.medAuthors, 1) : '—', sub: L('mediana', 'median') };
    const v = counts[t]; if (!v) return { ...base, value: '—' };
    return { ...base, warn: v.groups > 0, value: fmt(v.groups), sub: v.groups ? L(`${fmt(v.names)} formas de escribir por unificar`, `${fmt(v.names)} spellings to unify`) : L('no se han detectado', 'none detected'), onClick: v.groups ? toClean(T.tool) : null };
  };
  return html`<div class="pane">
    <${PaneHead} title=${L('Resumen', 'Summary')} text=${L('Unos pocos recuentos y cuadros para conocer tus datos, que puedes cambiar a tu gusto. Describir no es analizar, así que úsalo para orientarte y no como resultado.', 'A few counts and boxes to get to know your data, which you can change at will. Describing is not analysing, so use it to find your way and not as a result.')}>
      <button class="btn" data-help="summary-tile" onClick=${addTile}><${Icon} name="hash" size=${15} /> ${L('Añadir recuento', 'Add count')}</button>
      <button class="btn primary" data-help="summary-card" onClick=${addCard}><${Icon} name="plus" size=${16} /> ${L('Añadir cuadro', 'Add box')}</button>
    <//>
    <div class="figs">${tiles.map((t) => { const x = tile(t); if (!x) return null; return html`<div class=${'fig own' + (x.warn ? ' warn' : '')} key=${tileKey(t)}>
      <${Icon} name=${x.icon} size=${19} /><div class="grow" style="min-width:0"><div class="v num">${x.value}</div><div class="k">${x.label}</div>${x.sub && html`<div class="s">${x.sub}</div>`}
        ${x.onClick && html`<a class="tiny" onClick=${x.onClick}>${L('Revisarlas en Limpieza', 'Review them under Cleaning')}</a>`}</div>
      <button class="btn ghost sm icon fig-x" title=${L('Quitar este recuento', 'Remove this count')} onClick=${x.drop}><${Icon} name="x" size=${13} /></button></div>`; })}</div>
    <div class="sp-24"></div>
    <div class="facets">${cards.map((x, i) => html`<${Card} key=${cardKey(x)} ws=${ws} x=${x} data=${data[i] || { rows: [], exclusive: false }}
      onChange=${(patch) => save({ cards: cards.map((y, j) => (j === i ? { ...y, ...patch } : y)) })} onRemove=${() => save({ cards: cards.filter((_, j) => j !== i) })} />`)}
      <button class="facet add" onClick=${addCard}><${Icon} name="plus" size=${20} /><span>${L('Añadir cuadro', 'Add box')}</span></button></div>
    ${(conf.cards || conf.tiles || conf.facets) && html`<a class="tiny" style="display:inline-block;margin-top:12px" onClick=${() => { ws.settings.summary = null; touchMeta(ws); bump((x) => x + 1); }}>${L('Volver al resumen de partida', 'Back to the starting summary')}</a>`}
    <div class="sp-24"></div>
    <div class="card" style="overflow:hidden"><${Acc} title=${L('Cobertura de los campos', 'Field coverage')} icon="table">
      <p class="small muted">${L('Porcentaje de registros con dato en cada campo. Un campo poco cubierto limita los análisis que dependen de él.', 'Share of records holding a value in each field. A poorly covered field limits the analyses that depend on it.')}</p>
      <div class="grid c2" style="gap:8px 32px">${comp.map((c) => html`<div class="row" key=${c.field}><div class="small" style="width:44%;flex:none">${tx(FIELD[c.field].label)}</div>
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
    if (issue.section) setState({ section: issue.section, cleanTool: issue.section === 'clean' ? issue.tool : null, enrichTool: issue.section === 'enrich' ? issue.tool : state.enrichTool, tab: 'data' });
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
/** The problems, in sections by what they are about. */
export function IssuesPanel({ ws, issues }) {
  if (!ws.records.length) return html`<div class="pane"><${Empty} icon="alert" title=${L('Sin datos, sin problemas', 'No data, no problems')} text=${L('Importa datos desde «Fuentes».', 'Import data from "Sources".')} /></div>`;
  const groups = ISSUE_GROUPS.map((g) => ({ ...g, list: issues.filter((i) => i.group === g.id) })).filter((g) => g.list.length);
  const high = issues.filter((i) => i.severity === 'high').length;
  return html`<div class="pane">
    <${PaneHead} title=${L('Problemas', 'Problems')} text=${L('Campos vacíos, sesgos de cobertura y fallos de normalización que pueden repercutir en tus análisis, agrupados por lo que afectan. No todos exigen actuar, pero sí conocerlos y declararlos como limitaciones.', 'Empty fields, coverage biases and normalisation flaws that may affect your analyses, grouped by what they affect. Not all call for action, but all should be known and stated as limitations.')} />
    ${issues.pending && html`<div class="row small muted" style="margin-bottom:14px"><div class="spinner"></div>${L('Revisando los datos…', 'Checking the data…')}</div>`}
    ${issues.length === 0 ? (!issues.pending && html`<${Note}>${L('No he detectado problemas relevantes.', 'No relevant problems detected.')}<//>`)
      : html`<div class="issue-sum small muted">${groups.map((g) => html`<a key=${g.id} onClick=${() => document.getElementById('issues-' + g.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>${tx(g.label)} <b class="num">${g.list.length}</b></a>`)}
          ${high > 0 && html`<span class="grow" style="text-align:right">${high === 1 ? L('Uno limita mucho el análisis', 'One strongly limits the analysis') : L(`${high} limitan mucho el análisis`, `${high} strongly limit the analysis`)}</span>`}</div>
        ${groups.map((g) => html`<section class="tool-group" key=${g.id} id=${'issues-' + g.id}>
          <div class="tool-group-head"><h3>${tx(g.label)}</h3><p>${tx(g.text)}</p></div>
          <div class="col" style="gap:10px">${g.list.map((i) => html`<${IssueCard} key=${i.id} ws=${ws} issue=${i} />`)}</div></section>`)}
        <${SeverityKey} />`}
  </div>`;
}
export { uniq, DB_ORDER, DOC_TYPES, OA, plural };
