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
import { buildEntities, timeSeries } from '../data/entities.js';
import { completeness } from '../data/issues.js';
import { Modal, Note, DropZone, Empty, Acc } from './components.js';
import { openImport, DbPill, DB_NOTES, afterDataChange } from './importflow.js';
import { decodeBytes } from '../core/util.js';
import { parseFile } from '../data/parsers.js';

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
      <div class="grow"><div style="font-weight:620">${DBS[d].name}</div><div class="small muted">${tx(DB_NOTES[d])}</div></div>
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
        text=${L('Web of Science, Scopus, OpenAlex, RIS o BibTeX. Si mezclas bases de datos, te preguntaré cómo combinarlas.', 'Web of Science, Scopus, OpenAlex, RIS or BibTeX. If you mix databases, I will ask how to combine them.')} />
      <div class="sp-16"></div>
      <div class="row"><span class="small muted">${L('¿Aún no tienes los datos?', 'No data yet?')}</span>
        <button class="btn sm" onClick=${() => openImport(ws)}><${Icon} name="search" size=${15} /> ${L('Buscar en OpenAlex o ver cómo exportar', 'Search OpenAlex or see how to export')}</button></div>
    </div></div>`;
  }
  const max = Math.max(1, ...ov.map((o) => o.n));
  return html`<div class="pane">
    <${PaneHead} title=${L('Fuentes', 'Sources')} text=${L('Los archivos que forman tu conjunto de datos y cómo se han combinado.', 'The files that make up your dataset and how they were combined.')}>
      ${ws.undo.length > 0 && html`<button class="btn" title=${L('Deshace el último cambio hecho en los datos desde que abriste el proyecto', 'Undoes the last change made to the data since you opened the project') + ' · ' + tx(ws.undo[ws.undo.length - 1].label)}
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
          <div class="row wrap">${ws.settings.priority.filter((d) => present.includes(d)).map((d, i) => html`${i > 0 && html`<${Icon} name="chevR" size=${13} style="color:var(--ink-3)" />`}<span class=${'badge' + (i === 0 ? ' teal' : '')}>${DBS[d].name}</span>`)}</div>
        </div>`}
      </div>
    </div>
    <div class="sp-24"></div>
    <div class="card" style="overflow:hidden"><${Acc} title=${L('Registro de decisiones', 'Decisions log')} icon="note" badge=${ws.log.length}>
      <p class="small muted">${L('Cada importación y cada decisión de limpieza queda anotada, y esa es la base de una metodología transparente y replicable. En los proyectos se guarda también en el README de la carpeta.', 'Every import and cleaning decision is recorded, which is the basis of a transparent, replicable methodology. In projects it is also written to the README in the folder.')}</p>
      <table class="t"><tbody>${[...ws.log].reverse().map((l) => html`<tr><td class="faint num" style="white-space:nowrap;width:128px">${l.at.slice(0, 16).replace('T', ' ')}</td><td>${tx(l)}</td></tr>`)}</tbody></table>
    <//></div>
  </div>`;
}

/* ---------- summary ---------- */
function BarList({ rows, max, color = 'var(--ink-2)', fmtVal = fmt }) {
  const m = max ?? Math.max(1, ...rows.map((r) => r[1]));
  return html`<div class="col" style="gap:6px">${rows.map(([name, v, sub]) => html`<div key=${name} class="row" style="gap:10px">
    <div class="ellipsis small" style="width:44%;flex:none" title=${name}>${name}</div>
    <div class="meter grow" style="height:8px"><i style=${`width:${Math.max(1.5, v / m * 100)}%;background:${color}`}></i></div>
    <span class="num small" style="width:52px;text-align:right">${fmtVal(v)}</span>${sub != null && html`<span class="num tiny faint" style="width:40px;text-align:right">${sub}</span>`}</div>`)}</div>`;
}
function YearBars({ years, values }) {
  const max = Math.max(1, ...values); const w = 100 / years.length;
  return html`<div><div style="display:flex;align-items:flex-end;height:120px;gap:2px">${values.map((v, i) => html`<div key=${years[i]} title=${`${years[i]}: ${fmt(v)}`}
      style=${`flex:1;height:${Math.max(1, v / max * 100)}%;background:var(--ink-2);min-width:2px`}></div>`)}</div>
    <div class="row tiny faint num" style="justify-content:space-between;margin-top:5px"><span>${years[0]}</span>${years.length > 6 && html`<span>${years[Math.floor(years.length / 2)]}</span>`}<span>${years[years.length - 1]}</span></div></div>`;
}
const SUMMARY_FIELDS = ['title', 'authors', 'year', 'source', 'type', 'doi', 'abstract', 'institutions', 'countries', 'kwAuthor', 'kwIndex', 'categories', 'topic', 'oa', 'funders', 'lang'];

export function SummaryPanel({ ws }) {
  const lang = state.lang;
  const s = useMemo(() => {
    const recs = ws.records; if (!recs.length) return null;
    const ts = timeSeries(recs, { measure: 'docs' });
    const top = (level, n = 8) => buildEntities(recs, level, { lang, citeOrder: ws.settings.priority }).slice(0, n);
    const count = (level) => buildEntities(recs, level, { lang }).length;
    const types = buildEntities(recs, 'types', { lang }); const oa = buildEntities(recs, 'oa', { lang });
    const cites = [['wos', 'citesWos'], ['scopus', 'citesScopus'], ['openalex', 'citesOpenalex']].map(([db, f]) => { const have = recs.filter((r) => r[f] != null); return { db, n: have.length, sum: have.reduce((a, r) => a + r[f], 0) }; }).filter((c) => c.n);
    return { ts, yr: yearRange(recs), authors: count('authors'), sources: count('sources'), countries: count('countries'), institutions: count('institutions'),
      topAuthors: top('authors'), topSources: top('sources'), topCountries: top('countries'), topKw: top('keywords', 10), topInst: top('institutions'), types, oa, cites,
      comp: completeness(recs, SUMMARY_FIELDS), intl: recs.filter((r) => r.countries.length > 1).length, withCountry: recs.filter((r) => r.countries.length).length,
      perDoc: recs.reduce((a, r) => a + r.authors.length, 0) / recs.length };
  }, [ws.dataVersion, lang]);
  if (!s) return html`<div class="pane"><${Empty} icon="summary" title=${L('Aún no hay datos que resumir', 'No data to summarise yet')} text=${L('Importa datos desde «Fuentes».', 'Import data from "Sources".')} /></div>`;
  const n = ws.records.length;
  return html`<div class="pane">
    <${PaneHead} title=${L('Resumen', 'Summary')} text=${L('Una descripción básica del conjunto para saber qué tienes entre manos. Describir no es analizar. Úsalo para conocer tus datos, no como resultado.', 'A basic description of the dataset so you know what you are working with. Describing is not analysing. Use it to know your data, not as a result.')} />
    <div class="tiles">
      <div class="tile"><div class="k">${L('Documentos', 'Documents')}</div><div class="v num">${fmt(n)}</div></div>
      <div class="tile"><div class="k">${L('Periodo', 'Period')}</div><div class="v num">${s.yr ? (s.yr[0] === s.yr[1] ? s.yr[0] : `${s.yr[0]}–${s.yr[1]}`) : '—'}</div></div>
      <div class="tile"><div class="k">${L('Autores', 'Authors')}</div><div class="v num">${fmt(s.authors)}</div><div class="s">${fmt(s.perDoc, 1)} ${L('por documento', 'per document')}</div></div>
      <div class="tile"><div class="k">${L('Fuentes', 'Sources')}</div><div class="v num">${fmt(s.sources)}</div></div>
      <div class="tile"><div class="k">${L('Instituciones', 'Institutions')}</div><div class="v num">${fmt(s.institutions)}</div></div>
      <div class="tile"><div class="k">${L('Países', 'Countries')}</div><div class="v num">${fmt(s.countries)}</div><div class="s">${s.withCountry ? pct(s.intl / s.withCountry) : '—'} ${L('colab. internacional', 'intl. collaboration')}</div></div>
      ${s.cites.map((c) => html`<div class="tile" key=${c.db}><div class="k">${L('Citas', 'Citations')} ${DBS[c.db].short}</div><div class="v num">${fmt(c.sum)}</div><div class="s">${fmt(c.sum / c.n, 1)} ${L('por doc.', 'per doc')} · ${fmt(c.n)} docs</div></div>`)}
    </div>
    <div class="sp-24"></div>
    <div class="grid c2" style="align-items:start">
      <div class="card pad"><h3>${L('Documentos por año', 'Documents per year')}</h3><div class="sp-16"></div><${YearBars} years=${s.ts.years} values=${s.ts.series[0]?.values || []} /></div>
      <div class="card pad"><h3>${L('Tipos documentales', 'Document types')}</h3><div class="sp-16"></div><${BarList} rows=${s.types.map((e) => [e.name, e.docs, pct(e.docs / n)])} /></div>
      <div class="card pad"><h3>${L('Autores con más documentos', 'Authors with most documents')}</h3><div class="sp-16"></div><${BarList} rows=${s.topAuthors.map((e) => [e.name, e.docs])} /></div>
      <div class="card pad"><h3>${L('Fuentes más frecuentes', 'Most frequent sources')}</h3><div class="sp-16"></div><${BarList} rows=${s.topSources.map((e) => [e.name, e.docs])} /></div>
      <div class="card pad"><h3>${L('Instituciones', 'Institutions')}</h3><div class="sp-16"></div>${s.topInst.length ? html`<${BarList} rows=${s.topInst.map((e) => [e.name, e.docs])} />` : html`<span class="muted small">${L('Sin datos de afiliación.', 'No affiliation data.')}</span>`}</div>
      <div class="card pad"><h3>${L('Países', 'Countries')}</h3><div class="sp-16"></div>${s.topCountries.length ? html`<${BarList} rows=${s.topCountries.map((e) => [e.name, e.docs])} />` : html`<span class="muted small">${L('Sin datos de país.', 'No country data.')}</span>`}</div>
      <div class="card pad"><h3>${L('Palabras clave más frecuentes', 'Most frequent keywords')}</h3><div class="sp-16"></div>${s.topKw.length ? html`<${BarList} rows=${s.topKw.map((e) => [e.name, e.docs])} />` : html`<span class="muted small">${L('Sin palabras clave.', 'No keywords.')}</span>`}</div>
      <div class="card pad"><h3>${L('Acceso abierto', 'Open access')}</h3><div class="sp-16"></div><${BarList} rows=${s.oa.map((e) => [e.name, e.docs, pct(e.docs / n)])} /></div>
    </div>
    <div class="sp-24"></div>
    <div class="card pad"><h3>${L('Cobertura de los campos', 'Field coverage')}</h3>
      <p class="small muted" style="margin:4px 0 14px">${L('Porcentaje de registros con dato en cada campo. Un campo poco cubierto limita los análisis que dependen de él.', 'Share of records holding a value in each field. A poorly covered field limits the analyses that depend on it.')}</p>
      <div class="grid c2" style="gap:8px 32px">${s.comp.map((c) => html`<div class="row" key=${c.field}><div class="small" style="width:44%;flex:none">${tx(FIELD[c.field].label)}</div>
        <div class=${'meter grow' + (c.pct < 0.5 ? ' low' : c.pct < 0.8 ? ' mid' : '')}><i style=${`width:${c.pct * 100}%`}></i></div><span class="num small" style="width:44px;text-align:right">${pct(c.pct)}</span></div>`)}</div></div>
  </div>`;
}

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
    <div class="issue-foot" title=${tx(sev.text)}><${Limit} level=${issue.severity} /><b>${tx(sev.label)}</b>${!compact && html`<span>· ${tx(sev.text)}</span>`}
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
