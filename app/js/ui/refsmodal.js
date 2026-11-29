// Before a network is built on cited references: what the reference lists of each database
// cover, how much they overlap and which ones to use.
import { html, useState, useMemo } from '../core/ui.js';
import { openModal, closeModal } from '../core/store.js';
import { L } from '../core/i18n.js';
import { fmt, pct } from '../core/util.js';
import { DBS } from '../data/schema.js';
import { applyFilters } from '../data/workspace.js';
import { REF_DBS, refOverlap, refChoice, refDbsFor } from '../net/build.js';
import { Modal, Note } from './components.js';

const REF_TYPES = ['netCitation', 'netCocit', 'netCoupling'];
/** Databases that bring reference lists to a dataset. */
export const refSources = (ws) => REF_DBS.filter((d) => ws.records.some((r) => r.refs?.[d]?.length));
/** Is there a choice to make before drawing this kind of network? */
export const needsRefChoice = (ws, type) => REF_TYPES.includes(type) && refSources(ws).length > 1;

function RefsModal({ ws, view, creating, onDone }) {
  const type = view.type; const citation = type === 'netCitation'; const order = ws.settings.priority;
  const records = useMemo(() => applyFilters(ws.records, view.filters), []);
  const ov = useMemo(() => refOverlap(records, type, ws.dataVersion), []);
  const [chosen, setChosen] = useState(() => refDbsFor(records, type, view.opts, order));
  const got = useMemo(() => refChoice(records, type, chosen, ws.dataVersion), [chosen.join()]);
  const toggle = (d) => setChosen((cur) => { const next = cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]; return [...order.filter((x) => next.includes(x)), ...next.filter((x) => !order.includes(x))]; });
  const apply = () => { view.opts.refDbs = [...chosen]; delete view.opts.refDb; view.opts.positions = null; closeModal(); onDone(view); };
  const several = chosen.length > 1; const share = (n) => (ov.total ? pct(n / ov.total) : '—');
  return html`<${Modal} size="wide" eyebrow=${L('Referencias citadas', 'Cited references')} title=${L('Tus datos traen referencias de varias bases', 'Your data bring references from several databases')}
      subtitle=${citation
        ? L('Cada base escribe las referencias a su manera. En la citación directa cada una se busca entre los documentos del conjunto, así que usar varias bases solo añade citas y no cuenta ninguna dos veces.', 'Each database writes references in its own way. In direct citation each one is looked up among the documents of the dataset, so using several databases only adds citations and counts none twice.')
        : L('Cada base escribe las referencias a su manera, y la misma obra citada desde dos bases no siempre se reconoce como una sola. Mira cuánto se solapan y decide con cuáles construir la red.', 'Each database writes references in its own way, and the same work cited from two databases is not always recognised as one. See how much they overlap and decide which ones to build the network with.')}
      footer=${html`<button class="btn" onClick=${closeModal}>${L('Cancelar', 'Cancel')}</button><div class="grow"></div>
        <span class="small muted">${chosen.length ? L(`Entran ${fmt(got.docs)} documentos con referencias (${share(got.docs)})`, `${fmt(got.docs)} documents with references go in (${share(got.docs)})`) + (got.links != null ? L(` y ${fmt(got.links)} citas entre ellos`, ` and ${fmt(got.links)} citations between them`) : '') : L('Elige al menos una base', 'Choose at least one database')}</span>
        <button class="btn primary" disabled=${!chosen.length} onClick=${apply}>${creating ? L('Generar la red', 'Build the network') : L('Aplicar', 'Apply')}</button>`}>
    <div class="tiles">
      <div class="tile"><div class="k">${L('Con referencias', 'With references')}</div><div class="v num">${fmt(ov.withRefs)}</div><div class="s">${share(ov.withRefs)} ${L('de los documentos', 'of the documents')}</div></div>
      <div class="tile"><div class="k">${L('En varias bases', 'In several databases')}</div><div class="v num">${fmt(ov.several)}</div><div class="s">${L('sus listas se solapan', 'their lists overlap')}</div></div>
      <div class="tile"><div class="k">${L('En una sola', 'In a single one')}</div><div class="v num">${fmt(ov.single)}</div><div class="s">${L('no se solapan', 'no overlap')}</div></div>
      <div class="tile"><div class="k">${L('Referencias repetidas', 'Repeated references')}</div><div class="v num">${fmt(ov.repeated)}</div><div class="s">${L('si las listas se mezclaran sin más', 'if lists were simply put together')}</div></div>
      ${citation && html`<div class="tile"><div class="k">${L('Citas entre documentos', 'Citations between documents')}</div><div class="v num">${fmt(ov.links.all)}</div><div class="s">${fmt(ov.links.shared)} ${L('las ven varias bases', 'seen by several databases')} · ${fmt(ov.links.single)} ${L('solo una', 'by one only')}</div></div>`}
    </div>
    <div class="sp-16"></div>
    <table class="t"><thead><tr><th style="width:34px"></th><th>${L('Base de datos', 'Database')}</th><th class="r">${L('Documentos con referencias', 'Documents with references')}</th><th class="r">${L('Solo en esta base', 'Only in this one')}</th><th class="r">${L('Referencias', 'References')}</th>${citation && html`<th class="r">${L('Citas que encuentra', 'Citations it finds')}</th>`}</tr></thead>
      <tbody>${REF_DBS.map((d) => { const s = ov.dbs[d]; const off = !s.docs; return html`<tr key=${d} style=${off ? 'opacity:.5' : null}>
        <td><input type="checkbox" checked=${chosen.includes(d)} disabled=${off} onChange=${() => toggle(d)} aria-label=${DBS[d].name} /></td>
        <td><b>${DBS[d].name}</b>${off ? html` <span class="small muted">${L('sin referencias en estos datos', 'no references in these data')}</span>` : chosen.length > 1 && chosen[0] === d && !citation ? html` <span class="small muted">${L('la primera que se lee', 'read first')}</span>` : ''}</td>
        <td class="r">${fmt(s.docs)} · ${share(s.docs)}</td><td class="r">${fmt(s.only)}</td><td class="r">${fmt(s.refs)}</td>${citation && html`<td class="r">${fmt(ov.links.by[d])}</td>`}</tr>`; })}</tbody></table>
    <div class="sp-16"></div>
    ${citation
      ? html`<${Note}>${L('Con todas las bases sale la red más completa. Elige una sola si quieres ceñirte a lo que esa base recoge.', 'All databases together give the most complete network. Choose a single one to keep to what that database holds.')}<//>`
      : several
        ? html`<${Note} kind="warn">${L('Con varias bases cada documento aporta una sola lista, la de la primera base elegida en la que tenga referencias según tu prioridad, de modo que ninguna referencia se le cuenta dos veces. Entre documentos leídos en bases distintas una referencia solo se reconoce como la misma si lleva DOI o es un documento del conjunto; el resto de coincidencias se pierde y esos documentos saldrán menos unidos de lo que están.', 'With several databases each document gives a single list, that of the first chosen database in which it has references following your priority, so no reference is counted twice for it. Between documents read from different databases a reference is recognised as the same only if it carries a DOI or is a document of the dataset; other matches are lost and those documents will look less linked than they are.')}<//>`
        : html`<${Note}>${L('Con una sola base todas las referencias se escriben igual y se reconocen bien, a cambio de dejar fuera los documentos que solo tienen referencias en otra.', 'With a single database all references are written alike and are recognised well, at the price of leaving out the documents whose references are only in another one.')}<//>`}
  <//>`;
}
/** Opens the window; `onDone(view)` runs once the choice is written on the view. */
export function openRefs(ws, view, { creating = false, onDone }) {
  openModal(() => html`<${RefsModal} ws=${ws} view=${view} creating=${creating} onDone=${onDone} />`);
}
/** Creates a view, asking first which reference lists to use when there is a choice. */
export function createView(ws, view, onCreate) {
  if (needsRefChoice(ws, view.type)) openRefs(ws, view, { creating: true, onDone: onCreate }); else onCreate(view);
}
