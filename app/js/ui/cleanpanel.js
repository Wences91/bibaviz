// Cleaning: name normalisation (authors, institutions, keywords, sources), document
// types and period, and possible versions of the same work. Every tool proposes; the
// user decides. Decisions are logged and can be undone.
import { html, useState, useMemo } from '../core/ui.js';
import { state, setState, toast } from '../core/store.js';
import { L, tx } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { fmt, key } from '../core/util.js';
import { DOC_TYPES } from '../data/schema.js';
import { DETECTORS } from '../data/clean.js';
import { findDuplicates } from '../data/merge.js';
import { addRules, removeRecords, mergeTwo, logAction, undoLast, yearRange, touchMeta, activeCleaning, canRestore, restoreRemoved } from '../data/workspace.js';
import { FIELD } from '../data/schema.js';
import { Note, Empty, Choice } from './components.js';
import { PaneHead } from './datapanels.js';
import { DbPill, afterDataChange } from './importflow.js';

const TOOLS = [
  ['authors', 'user', { es: 'Autores', en: 'Authors' }, { es: 'Une las distintas formas de escribir el nombre de una misma persona.', en: 'Joins the different ways of writing one person\'s name.' }],
  ['institutions', 'building', { es: 'Instituciones', en: 'Institutions' }, { es: 'Unifica abreviaturas, idiomas y variantes de cada institución.', en: 'Unifies abbreviations, languages and variants of each institution.' }],
  ['keywords', 'tag', { es: 'Palabras clave', en: 'Keywords' }, { es: 'Junta singulares y plurales, guiones y variantes del mismo término.', en: 'Joins singulars and plurals, hyphens and variants of the same term.' }],
  ['sources', 'book', { es: 'Fuentes', en: 'Sources' }, { es: 'Detecta revistas escritas de más de una forma.', en: 'Finds journals written in more than one way.' }],
  ['types', 'filter', { es: 'Tipos y periodo', en: 'Types & period' }, { es: 'Decide qué tipologías documentales y qué años entran en el análisis.', en: 'Decide which document types and years enter the analysis.' }],
  ['versions', 'copy', { es: 'Posibles versiones', en: 'Possible versions' }, { es: 'Revisa trabajos con el mismo título que no se fusionaron solos.', en: 'Review works with the same title that were not merged automatically.' }],
];
const FIELD_OF = { authors: 'authors', institutions: 'institutions', sources: 'source' };

function VariantTool({ ws, tool }) {
  const groups = useMemo(() => DETECTORS[tool](ws.records), [ws.dataVersion, tool]);
  const [canon, setCanon] = useState({}); const [skip, setSkip] = useState({}); const [off, setOff] = useState({}); const [q, setQ] = useState(''); const [shown, setShown] = useState(40);
  const gid = (g) => g.field + '|' + g.variants.map((v) => v.value).sort().join('|');
  const list = groups.filter((g) => !skip[gid(g)] && (!q || g.variants.some((v) => key(v.value).includes(key(q)))));
  const apply = (gs) => {
    const byField = new Map(); let n = 0;
    for (const g of gs) {
      const id = gid(g); const target = canon[id] || g.canonical; const pairs = g.variants.filter((v) => !off[id + '|' + v.value] && v.value !== target).map((v) => [v.value, target]);
      if (!pairs.length) continue; n++;
      if (!byField.has(g.field)) byField.set(g.field, []); byField.get(g.field).push(...pairs);
    }
    let recs = 0; for (const [field, pairs] of byField) recs += addRules(ws, field, pairs, { es: 'Normalización de nombres', en: 'Name normalisation' });
    if (n) { logAction(ws, `Limpieza (${tx(TOOLS.find((t) => t[0] === tool)[2]).toLowerCase()}), ${n} grupos de variantes unificados.`, `Cleaning (${TOOLS.find((t) => t[0] === tool)[2].en.toLowerCase()}), ${n} variant groups unified.`); afterDataChange(ws); toast(L(`${n} grupos unificados en ${recs} registros`, `${n} groups unified across ${recs} records`)); }
  };
  const safe = list.filter((g) => g.confidence === 'high');
  if (!groups.length) return html`<${Note}>${L('No he encontrado variantes que unificar. Si echas en falta alguna, edítala directamente en la hoja de datos.', 'No variants to unify were found. If you miss one, edit it directly in the data sheet.')}<//>`;
  return html`<div>
    <div class="row" style="margin-bottom:14px">
      <span class="muted small">${fmt(list.length)} ${L('grupos de variantes', 'variant groups')}</span><div class="grow"></div>
      <input class="input sm" style="width:220px" placeholder=${L('Filtrar…', 'Filter…')} value=${q} onInput=${(e) => setQ(e.target.value)} />
      <button class="btn primary sm" disabled=${!safe.length} onClick=${() => apply(safe)}><${Icon} name="merge" size=${15} /> ${L('Unificar los', 'Unify the')} ${fmt(safe.length)} ${L('seguros', 'safe ones')}</button>
    </div>
    <${Note} kind="plain">${tool === 'authors' ? L('Se marcan como «seguros» los que tienen las mismas palabras en otro orden o un único nombre completo compatible con las iniciales. Los «a revisar» comparten apellido e inicial con más de un nombre posible, así que comprueba que son la misma persona (homónimos).', 'Groups are marked "safe" when they hold the same words in another order, or a single full name compatible with the initials. Those "to review" share surname and initial with more than one possible name, so check they are the same person (homonyms).')
      : L('Se propone como forma preferida la más frecuente o la más completa. Puedes elegir otra, o desmarcar las variantes que no correspondan.', 'The most frequent or most complete form is proposed as preferred. You can choose another, or untick the variants that do not belong.')}<//>
    <div class="sp-16"></div>
    <div class="col" style="gap:10px">${list.slice(0, shown).map((g) => { const id = gid(g); const target = canon[id] || g.canonical; return html`<div class="card" key=${id} style="padding:12px 14px">
      <div class="row" style="align-items:flex-start;gap:12px">
        <div class="grow" style="min-width:0">
          <div class="row wrap" style="gap:6px">${g.variants.map((v) => { const isOff = off[id + '|' + v.value]; const isT = v.value === target; return html`<button key=${v.value} class=${'btn sm' + (isT ? ' primary' : '')} style=${isOff ? 'opacity:.4;text-decoration:line-through' : null}
            title=${isT ? L('Forma preferida', 'Preferred form') : L('Clic para usar como forma preferida · Mayús+clic para excluir del grupo', 'Click to use as preferred form · Shift+click to leave out of the group')}
            onClick=${(e) => (e.shiftKey ? setOff({ ...off, [id + '|' + v.value]: !isOff }) : setCanon({ ...canon, [id]: v.value }))}>${v.value} <span class="num" style="opacity:.65">${fmt(v.n)}</span></button>`; })}</div>
          <div class="tiny faint" style="margin-top:6px">${g.field === 'kwAuthor' ? L('Palabras clave de autor', 'Author keywords') + ' · ' : g.field === 'kwIndex' ? L('Palabras clave indexadas', 'Index keywords') + ' · ' : ''}→ ${target}</div>
        </div>
        <span class=${'badge ' + (g.confidence === 'high' ? 'green' : 'warn')}>${g.confidence === 'high' ? L('Seguro', 'Safe') : L('A revisar', 'To review')}</span>
        <button class="btn sm" onClick=${() => apply([g])}>${L('Unificar', 'Unify')}</button>
        <button class="btn ghost sm icon" title=${L('Ignorar, no son lo mismo', 'Ignore, not the same')} onClick=${() => setSkip({ ...skip, [id]: true })}><${Icon} name="x" size=${14} /></button>
      </div></div>`; })}</div>
    ${list.length > shown && html`<div class="center" style="margin-top:14px"><button class="btn" onClick=${() => setShown(shown + 60)}>${L('Ver más', 'Show more')} (${fmt(list.length - shown)})</button></div>`}
  </div>`;
}

function TypesTool({ ws }) {
  const lang = state.lang; const yr = yearRange(ws.records);
  const [sel, setSel] = useState({}); const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const counts = useMemo(() => { const m = new Map(); for (const r of ws.records) m.set(r.type || '', (m.get(r.type || '') || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]); }, [ws.dataVersion]);
  const junk = ws.records.filter((r) => r.x?.paratext || ['paratext', 'peer-review', 'supplementary-materials', 'component'].includes(r.x?.typeRaw));
  const chosen = Object.entries(sel).filter(([, v]) => v).map(([k]) => k); const nSel = ws.records.filter((r) => chosen.includes(r.type || '')).length;
  const outYears = ws.records.filter((r) => r.year != null && ((from && r.year < +from) || (to && r.year > +to)));
  const del = (ids, es, en, kind) => { const n = removeRecords(ws, ids, es, en, kind); if (n) { afterDataChange(ws); toast(L(`${n} registros eliminados. Puedes deshacerlo en la hoja de datos.`, `${n} records removed. You can undo it in the data sheet.`)); } setSel({}); };
  return html`<div class="grid c2" style="align-items:start">
    <div class="card pad"><h3>${L('Tipos documentales', 'Document types')}</h3>
      <p class="small muted" style="margin:4px 0 12px">${L('Marca las tipologías que quieres excluir del conjunto. Lo habitual es quedarse con artículos y revisiones (y comunicaciones o libros según el área).', 'Tick the types you want to exclude from the dataset. The usual choice is to keep articles and reviews (plus proceedings or books depending on the field).')}</p>
      <table class="t"><tbody>${counts.map(([k, n]) => html`<tr key=${k}><td style="width:28px"><input type="checkbox" checked=${!!sel[k]} onChange=${(e) => setSel({ ...sel, [k]: e.target.checked })} /></td>
        <td>${k ? (DOC_TYPES[k]?.[lang] || k) : L('Sin tipo', 'No type')} ${k && !DOC_TYPES[k]?.citable && html`<span class="badge warn" style="margin-left:6px">${L('menor', 'minor')}</span>`}</td><td class="r">${fmt(n)}</td><td class="r faint">${Math.round(n / ws.records.length * 100)} %</td></tr>`)}</tbody></table>
      <div class="sp-16"></div>
      <div class="row"><button class="btn sm" onClick=${() => setSel(Object.fromEntries(counts.filter(([k]) => k && !DOC_TYPES[k]?.citable).map(([k]) => [k, true])))}>${L('Marcar los menores', 'Tick the minor ones')}</button><div class="grow"></div>
        <button class="btn danger sm" disabled=${!nSel} onClick=${() => del(ws.records.filter((r) => chosen.includes(r.type || '')).map((r) => r.id), `Exclusión de los tipos documentales ${chosen.map((k) => DOC_TYPES[k]?.es || k).join(', ')}`, `Excluded the document types ${chosen.map((k) => DOC_TYPES[k]?.en || k).join(', ')}`, 'types')}><${Icon} name="trash" size=${14} /> ${L('Eliminar', 'Remove')} ${fmt(nSel)}</button></div>
      ${junk.length > 0 && html`<div class="sp-16"></div><${Note} kind="warn">${fmt(junk.length)} ${L('registros de OpenAlex son paratextos, informes de revisión o materiales suplementarios.', 'OpenAlex records are paratexts, peer-review reports or supplementary materials.')}
        <a onClick=${() => del(junk.map((r) => r.id), 'Exclusión de paratextos y materiales suplementarios de OpenAlex', 'OpenAlex paratexts and supplementary materials excluded', 'junk')}> ${L('Eliminarlos', 'Remove them')}</a><//>`}
    </div>
    <div class="card pad"><h3>${L('Periodo', 'Period')}</h3>
      <p class="small muted" style="margin:4px 0 12px">${L('Acota los años del conjunto. Recuerda que el año en curso está incompleto y distorsiona las tendencias.', 'Bound the years of the dataset. Remember the current year is incomplete and distorts trends.')} ${yr ? L(`Ahora: ${yr[0]}–${yr[1]}.`, `Now: ${yr[0]}–${yr[1]}.`) : ''}</p>
      <div class="row"><input class="input" type="number" style="width:100px" placeholder=${yr ? String(yr[0]) : ''} value=${from} onInput=${(e) => setFrom(e.target.value)} /><span>–</span>
        <input class="input" type="number" style="width:100px" placeholder=${yr ? String(yr[1]) : ''} value=${to} onInput=${(e) => setTo(e.target.value)} />
        <button class="btn sm" onClick=${() => setTo(String(new Date().getFullYear() - 1))}>${L('Hasta el año pasado', 'Up to last year')}</button></div>
      <div class="sp-16"></div>
      <button class="btn danger sm" disabled=${!outYears.length} onClick=${() => del(outYears.map((r) => r.id), `Periodo acotado a ${from || yr[0]}–${to || yr[1]}`, `Period bounded to ${from || yr[0]}–${to || yr[1]}`, 'period')}><${Icon} name="trash" size=${14} /> ${L('Eliminar', 'Remove')} ${fmt(outYears.length)} ${L('registros fuera del periodo', 'records outside the period')}</button>
      <div class="sp-16"></div>
      <${Note} kind="plain">${L('Si solo quieres acotar una visualización concreta, no hace falta borrar, porque cada visualización tiene su propio filtro de periodo y de tipos.', 'If you only want to bound one visualisation there is no need to delete, because every visualisation has its own period and type filter.')}<//>
    </div>
  </div>`;
}

function VersionsTool({ ws }) {
  const lang = state.lang;
  const pairs = useMemo(() => { const d = findDuplicates(ws.records, { useDoi: true, useTitle: true }); const kept = new Set(ws.flags.keptPairs || []); return d.conflicts.map(([i, j]) => [ws.records[i], ws.records[j]]).filter(([a, b]) => !kept.has(a.id + '|' + b.id)); }, [ws.dataVersion, (ws.flags.keptPairs || []).length]);
  if (!pairs.length) return html`<${Note}>${L('No quedan posibles versiones por revisar.', 'No possible versions left to review.')}<//>`;
  const card = (r) => html`<div class="grow" style="min-width:0;flex-basis:0"><div style="font-weight:600" class="small">${r.title}</div>
    <div class="tiny muted" style="margin-top:3px">${r.db.map((d) => html`<${DbPill} db=${d} />`)} ${r.year ?? '—'} · ${DOC_TYPES[r.type]?.[lang] || r.type || '—'} · ${r.source || '—'}</div><div class="tiny faint">${r.doi || L('sin DOI', 'no DOI')}</div></div>`;
  const done = (msg) => { afterDataChange(ws); toast(msg); };
  return html`<div>
    <${Note} kind="plain">${L('Estos pares comparten título pero difieren en DOI, tipo o fuente. Suelen ser un preprint y su artículo, una comunicación y el artículo posterior, o un conjunto de datos asociado. Decide si cuentan como un trabajo o como dos, porque de ello dependen los recuentos de producción.', 'These pairs share a title but differ in DOI, type or source. They are usually a preprint and its article, a conference paper and the later article, or a companion dataset. Decide whether they count as one work or two, because output counts depend on it.')}<//>
    <div class="sp-16"></div>
    <div class="col" style="gap:10px">${pairs.slice(0, 60).map(([a, b]) => html`<div class="card" key=${a.id + b.id} style="padding:12px 14px">
      <div class="row" style="align-items:flex-start;gap:18px">${card(a)}${card(b)}</div>
      <div class="row" style="margin-top:10px;gap:8px"><div class="grow"></div>
        <button class="btn sm" onClick=${() => { mergeTwo(ws, a.id, b.id); done(L('Fusionados en un registro', 'Merged into one record')); }}><${Icon} name="merge" size=${14} /> ${L('Fusionar, son el mismo', 'Merge, same work')}</button>
        <button class="btn sm" onClick=${() => { removeRecords(ws, [b.id], 'Versión duplicada descartada', 'Duplicate version discarded', 'version'); done(L('Descartado el segundo', 'Second one discarded')); }}>${L('Quedarme con el primero', 'Keep the first')}</button>
        <button class="btn sm" onClick=${() => { removeRecords(ws, [a.id], 'Versión duplicada descartada', 'Duplicate version discarded', 'version'); done(L('Descartado el primero', 'First one discarded')); }}>${L('Quedarme con el segundo', 'Keep the second')}</button>
        <button class="btn ghost sm" onClick=${() => { ws.flags.keptPairs = [...(ws.flags.keptPairs || []), a.id + '|' + b.id]; touchMeta(ws); setState({}); }}>${L('Mantener ambos, son distintos', 'Keep both, different works')}</button></div>
    </div>`)}</div>
    ${pairs.length > 60 && html`<p class="small muted" style="margin-top:12px">${L(`Se muestran 60 de ${pairs.length}.`, `Showing 60 of ${pairs.length}.`)}</p>`}
  </div>`;
}

const RULE_TOOL = { authors: 'authors', institutions: 'institutions', source: 'sources', kwAuthor: 'keywords', kwIndex: 'keywords' };
const FILTER_TOOL = { types: 'types', period: 'types', junk: 'types', version: 'versions' };
/** How many active filters or rules belong to each tool. */
function toolCounts(list) { const m = {}; for (const x of list) { const t = x.kind === 'rules' ? RULE_TOOL[x.field] : FILTER_TOOL[x.sub]; if (t) m[t] = (m[t] || 0) + (x.kind === 'rules' ? x.n : 1); } return m; }

/** What is applied to the dataset right now: every filter that removed records and every set of unification rules. */
function ActiveCleaning({ ws, list }) {
  const lang = state.lang; const removed = list.filter((x) => x.kind === 'filter').reduce((s, x) => s + x.n, 0);
  const back = (x) => { const n = restoreRemoved(ws, x.id); if (n) { afterDataChange(ws); toast(L(`Filtro retirado, ${fmt(n)} registros recuperados`, `Filter taken away, ${fmt(n)} records back`)); } };
  return html`<div class="card active-clean" style="margin-bottom:18px">
    <div class="row" style="padding:11px 14px;gap:10px"><${Icon} name="filter" size=${16} style="color:var(--ink-3)" /><h3 class="grow">${L('Activo ahora', 'Active now')}</h3>
      ${list.length > 0 && html`<span class="small muted">${removed > 0 ? L(`${fmt(removed)} registros fuera del conjunto`, `${fmt(removed)} records out of the dataset`) + ' · ' : ''}${fmt(ws.records.length)} ${L('dentro', 'in')}</span>`}</div>
    ${list.length === 0 ? html`<div class="small muted" style="padding:0 14px 13px 40px">${L('Ningún filtro ni regla de limpieza. El conjunto está tal como se importó.', 'No cleaning filter or rule. The dataset is as it was imported.')}</div>`
      : html`<div class="list" style="border-top:1px solid var(--line)">${list.map((x) => (x.kind === 'filter' ? html`<div class="item" key=${x.id}>
          <div class="grow" style="min-width:0"><div class="ellipsis" style="font-weight:560" title=${tx(x.label)}>${tx(x.label)}</div>
            <div class="tiny faint">${L('Filtro', 'Filter')} · ${x.at.slice(0, 10)}</div></div>
          <span class="num small" style="color:var(--danger)">−${fmt(x.n)}</span>
          <button class="btn sm" disabled=${!canRestore(ws, x.id)} onClick=${() => back(x)}
            title=${canRestore(ws, x.id) ? L('Devuelve estos registros al conjunto', 'Puts these records back into the dataset') : L('Se aplicó en una sesión anterior. Para recuperar los registros usa Restablecer, en Fuentes.', 'It was applied in an earlier session. To get the records back use Reset, under Sources.')}><${Icon} name="x" size=${13} /> ${L('Quitar filtro', 'Remove filter')}</button>
        </div>` : html`<div class="item" key=${x.id}>
          <div class="grow" style="min-width:0"><div style="font-weight:560">${FIELD[x.field]?.label[lang] || x.field}</div><div class="tiny faint">${L('Reglas de unificación', 'Unification rules')}</div></div>
          <span class="num small">${fmt(x.n)}</span>
          <span class="small muted" style="width:128px;text-align:right">${L('variantes unificadas', 'variants unified')}</span>
        </div>`))}</div>`}
  </div>`;
}

export function CleanPanel({ ws }) {
  const tool = state.cleanTool || null;
  if (!ws.records.length && !(ws.flags.cleaning || []).length) return html`<div class="pane"><${Empty} icon="sparkle" title=${L('Nada que limpiar todavía', 'Nothing to clean yet')} text=${L('Importa datos desde «Fuentes».', 'Import data from "Sources".')} /></div>`;
  const undo = () => { const l = undoLast(ws); if (l) { afterDataChange(ws); toast(L('Deshecho. ', 'Undone. ') + tx(l)); } };
  const active = activeCleaning(ws); const counts = toolCounts(active);
  const mine = tool ? active.filter((x) => (x.kind === 'rules' ? RULE_TOOL[x.field] : FILTER_TOOL[x.sub]) === tool) : active;
  return html`<div class="pane">
    <${PaneHead} title=${tool ? html`<span class="row"><a onClick=${() => setState({ cleanTool: null })} style="display:inline-flex;color:var(--ink-3)"><${Icon} name="arrowL" size=${20} /></a>${tx(TOOLS.find((t) => t[0] === tool)[2])}</span>` : L('Limpieza', 'Cleaning')}
      text=${tool ? tx(TOOLS.find((t) => t[0] === tool)[3]) : L('Un conjunto de datos depurado es aquel en el que sabes exactamente qué hay y puedes justificar cada decisión. Estas herramientas proponen; tú decides, y todo queda anotado en el registro de decisiones.', 'A clean dataset is one where you know exactly what is in it and can justify every decision. These tools propose; you decide, and everything is noted in the decisions log.')}>
      ${ws.undo.length > 0 && html`<button class="btn" onClick=${undo}><${Icon} name="undo" size=${15} /> ${L('Deshacer', 'Undo')}</button>`}
    <//>
    ${(!tool || mine.length > 0) && html`<${ActiveCleaning} ws=${ws} list=${mine} />`}
    ${!tool ? html`<div class="grid c3">${TOOLS.map(([id, icon, label, desc]) => html`<${Choice} key=${id} title=${tx(label)} text=${tx(desc)} artHeight=${64}
        tag=${counts[id] ? html`<span class="badge teal">${fmt(counts[id])} ${id === 'types' || id === 'versions' ? (counts[id] === 1 ? L('filtro activo', 'active filter') : L('filtros activos', 'active filters')) : L('reglas activas', 'active rules')}</span>` : null}
        art=${html`<${Icon} name=${icon} size=${30} style="color:var(--teal-ink)" />`} onClick=${() => setState({ cleanTool: id })} />`)}</div>`
      : tool === 'types' ? html`<${TypesTool} ws=${ws} />` : tool === 'versions' ? html`<${VersionsTool} ws=${ws} />` : html`<${VariantTool} key=${tool} ws=${ws} tool=${tool} />`}
  </div>`;
}
export { FIELD_OF };
