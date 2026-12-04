// Visualisation tabs: the gallery (family → chart type) and the builder. A figure first takes
// its level of analysis, chosen among layers piled up from the one that gathers most to the
// finest, and then its indicators, each dragged to the space of the chart that draws it.
// Everything else lives in a side panel that can stay closed.
import { html, useState, useMemo, useRef, useEffect } from '../core/ui.js';
import { state, setState, toast, openModal, closeModal } from '../core/store.js';
import { L, tx } from '../core/i18n.js';
import { Icon, iconPath, iconFilled } from '../core/icons.js';
import { fmt, slug } from '../core/util.js';
import { saveFile, joinPath, appVersion, prefs, openExternal } from '../core/platform.js';
import { touchView, yearRange, filterCount } from '../data/workspace.js';
import { LEVELS, MAIN_LEVELS, SPLIT_LEVELS, UNIT_LEVELS, PART_LEVELS, GENDER_LEVELS, LEVEL_GROUPS, levelGroup, inGroupOrder, MEASURES, DOC_MEASURES, MEASURE_CATS, DIMS, DIMENSIONS, levelCoverage } from '../data/entities.js';
import { DOC_TYPES, DBS } from '../data/schema.js';
import { FAMILIES, TYPES, typesOf, profile, availability, familyAvailability, coverageOf, familyCoverage, newView, blankView, missingSlots, fixedAxes, layerOf, WHOLE, WHOLE_LABEL, givenBy, slotValue, slotNeeded, COLUMN_FORMS, formFits, tableColumns } from '../viz/catalog.js';
import { PALETTES, RAMPS, paletteColors, rampFn, palette as viewPalette, setChartMode, isGenderKey } from '../viz/theme.js';
import { makeContext, renderView } from '../viz/render.js';
import { svgString, svgToPng, hideTip, showTip, LEGEND_POS } from '../viz/frame.js';
import { TIME_MEASURES } from '../viz/charts-trend.js';
import { NET_LEVELS, isClusterUnit } from '../net/build.js';
import { CLUSTER_MEASURES } from '../viz/charts-net.js';
import { createView, openRefs, refSources } from './refsmodal.js';
import { LAYOUTS } from '../net/layout.js';
import { ALGORITHMS } from '../net/cluster.js';
import { CENTRALITY, NODE_AGG, EDGE_AGG } from '../net/metrics.js';
import { PRUNING } from '../net/prune.js';
import { Choice, Cov, Note, Seg, Switch, Acc, Opt, LazyInput, Modal, openMenu } from './components.js';
import { Art } from './art.js';
import { RAW_CITES, measuresUsed, comparesPeople, comparesOnRawCites, useNormalised, PEOPLE_NOTE, ASSESS_NOTE } from '../data/responsible.js';
import { methodNote } from '../viz/methodnote.js';
import { openResponsible } from './responsible.js';
import { tr, inLang } from '../core/ca.js';

export const viewTitle = (v) => tx(TYPES[v.type]?.label);
export const levelLabel = (id, lang = state.lang) => inLang((LEVELS[id]?.label || NET_LEVELS[id]?.label || { es: id, en: id }), lang);
const levelDesc = (id) => tx(LEVELS[id]?.desc || NET_LEVELS[id]?.desc);
const useProfile = (ws) => useMemo(() => profile(ws.records, ws.geo), [ws, ws.dataVersion]);

/* =================== gallery =================== */
export function NewVizTab({ ws, onCreate, onCancel, embedded }) {
  const [family, setFamily] = useState(null);
  const p = useProfile(ws);
  const body = !family ? html`
      <div class="eyebrow">${L('Nueva visualización', 'New visualisation')}</div><div class="sp-8"></div>
      <h2>${L('¿Qué quieres mostrar?', 'What do you want to show?')}</h2>
      <p class="muted" style="margin:6px 0 22px;max-width:760px">${L('Elige primero el tipo de pregunta; después concretarás el gráfico. En la esquina de cada opción verás qué parte de tus registros tiene los datos que necesita; las atenuadas no se pueden construir con este conjunto.', 'First choose the kind of question; you will pick the exact chart next. The corner of each option shows what share of your records hold the data it needs; dimmed ones cannot be built with this dataset.')}</p>
      <div class="grid c3">${Object.entries(FAMILIES).map(([id, f], i) => { const a = familyAvailability(id, p); return html`<${Choice} key=${id} cov=${familyCoverage(id, p)} title=${tx(f.label)} text=${tx(f.desc)}
        kicker=${a.ok && a.partial ? L('parcial', 'partial') : null} art=${html`<${Art} name=${f.art} w=${150} />`} off=${!a.ok} why=${tx(a.why)} onClick=${() => setFamily(id)} />`; })}</div>`
    : html`
      <a class="row small" style="gap:6px;margin-bottom:12px;display:inline-flex" onClick=${() => setFamily(null)}><${Icon} name="arrowL" size=${14} /> ${L('Todas las familias', 'All families')}</a>
      <h2>${tx(FAMILIES[family].label)}</h2>
      <p class="muted" style="margin:6px 0 22px;max-width:760px">${L('Elige el gráfico que mejor responde a lo que quieres contar. Podrás cambiarlo después sin perder la configuración.', 'Pick the chart that best answers what you want to tell. You can change it later without losing the configuration.')}</p>
      <div class="grid c2">${typesOf(family).map((t) => { const a = availability(t.id, p); return html`<${Choice} key=${t.id} row cov=${coverageOf(t.id, p)} title=${tx(t.label)} text=${tx(t.desc)}
        art=${html`<${Art} name=${t.art} w=${104} />`} off=${!a.ok} why=${tx(a.why)} onClick=${() => createView(ws, blankView(newView(t.id, p)), onCreate)} />`; })}</div>`;
  if (embedded) return body;
  return html`<div class="page grow"><div class="page-inner wide" style="padding-top:36px">${body}</div></div>`;
}

/* =================== field catalogue for the builder =================== */
// Which levels each chart takes. The charts that compare units share one list (MAIN_LEVELS, the
// units and each document on its own), always in the order of the groups, and a chart departs
// from it only where what it draws asks for it.
const LEVELS_FOR = {
  netCollab: inGroupOrder(['authors', 'institutions', 'countries']), netCooc: inGroupOrder(['kwAuthor', 'kwIndex', 'keywords']),
  netCocit: ['refSources', 'refAuthors', 'refs'], netCoupling: inGroupOrder(['authors', 'institutions', 'countries', 'sources', 'documents']),
  slope: UNIT_LEVELS, heatmap: UNIT_LEVELS,                       // a document has a single year, and is no row of a cross table
  treemap: inGroupOrder([...UNIT_LEVELS, ...PART_LEVELS]),        // the parts of a whole
  barShare: inGroupOrder([...PART_LEVELS, ...GENDER_LEVELS, 'countries', 'sources', 'categories', 'areas', 'subfields', 'fields']),
  pictogram: inGroupOrder(['authors', 'institutions', 'documents']),   // its figures stand for people
};
/** Charts whose groups can also be the years. */
const SPLIT_BY_YEAR = ['boxplot', 'barShare', 'density', 'heatmap'];
/** A list of indicators with those of one same category gathered: [{ cat, items }], a lone indicator with cat null. */
export function byCategory(list) {
  const n = {}; for (const o of list) if (o.cat) n[o.cat] = (n[o.cat] || 0) + 1;
  const out = []; const at = {};
  for (const o of list) {
    if (o.cat && n[o.cat] > 1) { if (!at[o.cat]) out.push(at[o.cat] = { cat: o.cat, items: [] }); at[o.cat].items.push(o); } else out.push({ cat: null, items: [o] });
  }
  return out;
}
/** A list of levels by group: [{ group, label, items }], in the order of the groups. What belongs to no group ('*', the whole dataset) goes first, with no name. */
export function byLevelGroup(list, lang = state.lang) {
  const out = [];
  for (const o of list) { const g = o.group || ''; let e = out.find((x) => x.group === g); if (!e) out.push(e = { group: g, label: g === '*' ? '' : g ? inLang(LEVEL_GROUPS[g].label, lang) : tr(lang, 'Referencias citadas', 'Cited references'), items: [] }); e.items.push(o); }
  return out;
}
const covCache = new WeakMap();
/** Share of records with data for a level (cached per dataset version). */
export function levelCov(ws, p, id) {
  if (id === 'documents') return ws.records.length ? 1 : 0;
  if (NET_LEVELS[id]) return p.anyRefs;
  let c = covCache.get(ws); if (!c || c.v !== ws.dataVersion) covCache.set(ws, c = { v: ws.dataVersion, m: new Map() });
  if (!c.m.has(id)) c.m.set(id, levelCoverage(ws.records, id));
  return c.m.get(id);
}
const NEED_GENDER = { es: 'Infiere antes el género de los autores en Datos → Enriquecer.', en: 'Infer the gender of the authors first, under Data → Enrich.' };
/** Does a view use the inferred gender anywhere? */
export const usesGender = (view) => [view.level, ...Object.values(view.enc || {}), ...(view.opts.columns || [])].some((v) => isGenderKey(v) || v === 'wShare' || v === 'gUnknown') || (view.family === 'network' && view.opts.view === 'overlay' && view.opts.overlay === 'gender');
// FWCI and percentile also reach WoS or Scopus records through enrichment, so they are judged by the data, not by the database
const NEED_SELF = { es: 'Calcula antes las autocitas en Datos → Enriquecer.', en: 'Count the self-citations first, under Data → Enrich.' };
function measureOk(id, p) { const m = MEASURES[id] || DOC_MEASURES[id]; if (m?.gender) return p.gender > 0; if (m?.self) return p.self > 0; if (['fwci', 'top10', 'pctile'].includes(id)) return p.norm > 0; return !m?.db || p.dbs.includes(m.db); }
/** Options a slot accepts: [{ id, label, kind }]. */
export function slotOptions(slot, view, ws, p, lang) {
  const lev = (id) => { const cov = levelCov(ws, p, id); return { id, kind: 'level', group: levelGroup(id), label: levelLabel(id, lang), tip: (LEVELS[id]?.gender && cov <= 0 ? inLang(NEED_GENDER, lang) + ' ' : '') + levelDesc(id), cov, off: cov <= 0 }; };
  if (slot.kind === 'level') return (LEVELS_FOR[view.type] || MAIN_LEVELS).map(lev);
  if (slot.kind === 'split') {
    const list = SPLIT_BY_YEAR.includes(view.type) ? inGroupOrder([...SPLIT_LEVELS, 'years']) : SPLIT_LEVELS;
    const out = list.filter((id) => id !== view.level).map(lev);
    // where the chart allows it, the level may be the dataset taken as one
    return slot.whole ? [{ id: WHOLE, kind: 'level', group: '*', label: inLang(WHOLE_LABEL, lang), tip: tr(lang, 'Todos los documentos del conjunto como una sola serie, sin dividirlos por nada.', 'Every document of the dataset as one series, not divided by anything.'), cov: null, off: false }, ...out] : out;
  }
  const measures = () => {
    const src = slot.timeMeasures ? TIME_MEASURES : (slot.docMeasures || view.level === 'documents') ? Object.keys(DOC_MEASURES) : Object.keys(MEASURES);
    const level = view.level || givenBy(view).level || null;         // the level the user chose, or the one the chart draws
    return src.map((id) => { const m = MEASURES[id] || DOC_MEASURES[id]; const fits = !m.levels || !level || m.levels.includes(level); const ok = fits && measureOk(id, p);
      return { id, kind: 'measure', dim: m.dim, cat: m.cat || null, label: inLang(m.label, lang), tip: ok ? tx(m.tip) : !fits ? L(`Solo se calcula para ${m.levels.map((l) => levelLabel(l, lang).toLowerCase()).join(', ')}`, `Only computed for ${m.levels.map((l) => levelLabel(l, lang).toLowerCase()).join(', ')}`) : m.gender ? inLang(NEED_GENDER, lang) : m.self ? inLang(NEED_SELF, lang) : L(`Necesita datos de ${DBS[m.db]?.name}`, `Needs data from ${DBS[m.db]?.name}`), off: !ok, cov: ok ? (m.gender ? p.gender : m.self ? p.self : null) : fits ? 0 : null }; });
  };
  const dims = () => Object.entries(DIMS).filter(([, d]) => view.level && d.levels.includes(view.level)).map(([id, d]) => { const need = !!d.gender && !(p.gender > 0); return { id, kind: 'dim', label: inLang(d.label, lang), off: need, cov: d.gender ? p.gender : null, tip: need ? inLang(NEED_GENDER, lang) : null }; });
  if (slot.kind === 'measure' || slot.kind === 'columns') return measures();
  if (slot.kind === 'dim') return dims();
  return [...dims(), ...measures()];
}
export function fieldLabel(id, lang = state.lang) {
  if (!id) return '';
  if (id === WHOLE) return inLang(WHOLE_LABEL, lang);
  if (MEASURES[id] || DOC_MEASURES[id]) return inLang((MEASURES[id] || DOC_MEASURES[id]).label, lang);
  if (DIMS[id]) return inLang(DIMS[id].label, lang);
  return levelLabel(id, lang);
}
const slotKey = (s) => s.id + s.kind;

/* =================== chart canvas =================== */
function ChartCanvas({ ws, view, annotate, onAnnotate, update, canvasRef, onDrawn, onLink, onSlot, slotTip }) {
  const box = useRef(null); const out = useRef(null); const hooks = useRef({}); hooks.current = { onLink, onSlot, slotTip };
  const [size, setSize] = useState(null);
  const lang = state.lang;
  useEffect(() => {
    const el = box.current; const measure = () => { const r = el.getBoundingClientRect(); if (r.width > 50 && r.height > 50) setSize({ w: Math.round(r.width), h: Math.round(r.height) }); };
    measure(); const ro = new ResizeObserver(measure); ro.observe(el); return () => ro.disconnect();
  }, []);
  const filterKey = JSON.stringify(view.filters || {});
  const ctx = useMemo(() => makeContext(ws, view, lang, {
    onPick: (key) => update((v) => { const cur = new Set(v.opts.labels === 'manual' ? v.opts.manualLabels : []); if (cur.has(key)) cur.delete(key); else cur.add(key); v.opts.labels = 'manual'; v.opts.manualLabels = [...cur]; }),
    onAnnotationMove: () => update(() => {}),
    onLayout: () => update(() => {}),
    // a legend dragged over the figure settles at the nearest corner or side
    onLegendMove: (pos) => update((v) => { v.opts.legendPos = pos; }),
    // what is behind a link of a network, to be shown under the figure
    onLink: (ev) => hooks.current.onLink?.(ev),
    // a click on the head of a column of a table sorts by it, and a second one turns the order round
    onSort: (id) => update((v) => { const cur = v.opts.sortCol || tableColumns(v)[0]?.id; if (cur === id) v.opts.sortDir = v.opts.sortDir === 'asc' ? 'desc' : 'asc'; else { v.opts.sortCol = id; v.opts.sortDir = 'desc'; } }),
  }), [ws.dataVersion, filterKey, lang, view.id]);
  useEffect(() => {
    if (!size) return;
    hideTip();
    out.current = renderView(box.current, view, ctx, size.w, size.h);
    if (canvasRef) canvasRef.current = out.current;
    // the titles the figure writes on its axes are the control of what they show: a click changes it
    const drawn = [];
    out.current.svg?.querySelectorAll('[data-slot]').forEach((n) => {
      const id = n.getAttribute('data-slot'); drawn.push(id);
      n.addEventListener('click', (e) => { e.stopPropagation(); hideTip(); hooks.current.onSlot?.(id, n); });
      n.addEventListener('mousemove', (e) => { const tip = hooks.current.slotTip?.(id, n.getAttribute('data-axis')); if (tip) showTip(e, tip); });
      n.addEventListener('mouseleave', hideTip);
    });
    onDrawn?.(drawn); // the options panel shows figures of the drawing (clusters, Q…): let it refresh
  }, [view.rev, ctx, size?.w, size?.h, state.theme]);
  const click = (e) => {
    if (!annotate || !out.current?.plot) return;
    const r = box.current.getBoundingClientRect(); const p = out.current.plot;
    onAnnotate({ fx: (e.clientX - r.left - p.x) / p.w, fy: (e.clientY - r.top - p.y) / p.h });
  };
  if (canvasRef) canvasRef.redraw = (mode) => { // a light (or dark) copy of the figure, for export
    const prev = state.theme; const host = document.createElement('div'); setChartMode(mode);
    try { return renderView(host, view, ctx, size.w, size.h).svg; } finally { setChartMode(prev); }
  };
  return html`<div class="b-canvas" ref=${box} onClick=${click} style=${annotate ? 'cursor:crosshair' : null}></div>`;
}

/* =================== shelves =================== */
let dragging = null;
/** A field of the list. It can be dragged to a zone, and a click puts it in the zone the list is for. */
function Chip({ opt, on, hint, onPick }) {
  const off = !!opt.off;
  return html`<div data-id=${opt.id} class=${'chip ' + (opt.kind === 'measure' ? 'mea' : 'dim') + (off ? ' off' : '') + (on ? ' on' : '')} draggable=${!off} title=${opt.tip || opt.label}
    onClick=${() => { if (!off) onPick?.(opt); }}
    onDragStart=${(e) => { if (off) { e.preventDefault(); return; } dragging = opt; e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', opt.id); setState({ dragKind: opt.kind + ':' + opt.id }); }}
    onDragEnd=${() => { dragging = null; setState({ dragKind: null }); }}>
    <span class="ty">${opt.kind === 'measure' ? '#' : opt.kind === 'dim' ? 'Aa' : html`<${LevelMark} id=${opt.id} size=${13} />`}</span><span class="ellipsis">${opt.label}</span>
    ${hint && !on && html`<span class="badge box sug">${L('sugerido', 'suggested')}</span>`}
    ${opt.cov != null && opt.cov < 0.995 && html`<${Cov} value=${opt.cov} />`}
    ${on && html`<${Icon} name="check" size=${13} style="margin-left:auto;flex:none" />`}</div>`;
}
/** What Bib-a-Viz proposes for a zone, when the figure brings a proposal and it can be used now. */
const suggestionFor = (view, slot, options) => {
  if (!view.proposal) return null;
  const id = (slot.kind === 'level' ? view.proposal.level : view.proposal.enc?.[slot.id]) || (slot.whole ? WHOLE : null);
  return id && options.some((o) => o.id === id && !o.off) ? id : null;
};
/** The items of a menu for a list of options: levels under their group, attributes, and indicators under dimension and category. */
function optionItems(options, item) {
  const levels = byLevelGroup(options.filter((o) => o.kind === 'level'));
  return [
    ...(levels.length > 1 ? levels.flatMap((g) => [...(g.label ? [{ head: g.label }] : []), ...g.items.map(item)]) : levels.flatMap((g) => g.items.map(item))),
    ...options.filter((o) => o.kind === 'dim').map(item),
    ...Object.entries(DIMENSIONS).flatMap(([d, D]) => { const list = options.filter((o) => o.kind === 'measure' && o.dim === d); return list.length ? [{ head: tx(D.label) },
      ...byCategory(list).flatMap((c) => (c.cat ? [{ sub: tx(MEASURE_CATS[c.cat].label) }, ...c.items.map((o) => ({ ...item(o), indent: true }))] : c.items.map(item)))] : []; }),
  ];
}
/** What a zone takes, as a menu: opened from the zone itself or from the title the figure writes for it. */
function openSlotMenu(anchor, slot, view, options, onAssign, head = null) {
  const value = slotValue(view, slot); const hint = suggestionFor(view, slot, options);
  const item = (o) => ({ label: o.label, hint: o.tip, on: o.id === value, off: o.off, icon: o.kind === 'level' ? levelIcon(o.id) : null, right: html`${o.id === hint && o.id !== value && html`<span class="badge box">${L('sugerido', 'suggested')}</span>`}${o.cov != null && (o.kind === 'level' || o.off) ? html`<${Cov} value=${o.cov} />` : null}`, onClick: () => onAssign(slot, o.id) });
  openMenu(anchor, [{ head: head || tx(slot.label) }, ...optionItems(options, item), ...(value ? [{ sep: true }, { label: L('Quitar', 'Remove'), icon: 'x', onClick: () => onAssign(slot, null) }] : [])], { width: 330 });
}
/** The icon of a level, the same wherever the level shows. */
const levelIcon = (id) => (id === WHOLE ? 'database' : LEVELS[id]?.icon || NET_LEVELS[id]?.icon || 'layers');
/** A level as its icon in its own colour: one look for each level in every figure. */
export function LevelMark({ id, size = 14 }) {
  const hue = id === WHOLE ? null : LEVELS[id]?.hue ?? NET_LEVELS[id]?.hue;
  return html`<span class=${'lvmark' + (hue == null ? ' plain' : '')} style=${hue == null ? null : `--lvh:${hue}`}><${Icon} name=${levelIcon(id)} size=${size} /></span>`;
}
/**
 * A zone of the chart: what it holds, or that it is empty. A click opens what it takes, a field
 * dropped on it goes in and replaces what was there. With `locked` it waits for an earlier layer.
 */
function Shelf({ slot, view, options, onAssign, compact, upright, locked, why, bare, label, big }) {
  const [over, setOver] = useState(false);
  const value = slotValue(view, slot); const accepts = !locked && dragging && options.some((o) => o.id === dragging.id && !o.off);
  const hint = suggestionFor(view, slot, options);
  // an empty zone of a figure that is being built is a space: large, and saying what it waits for
  const space = big && !value && !locked; const needed = slotNeeded(slot);
  const waits = slot.kind === 'measure' ? L('arrastra aquí un indicador', 'drag an indicator here') : slot.kind === 'dim' ? L('arrastra aquí un atributo', 'drag an attribute here') : slot.kind === 'dimOrMeasure' ? L('arrastra aquí un atributo o un indicador', 'drag an attribute or an indicator here') : L('arrastra aquí un nivel', 'drag a level here');
  const menu = (e) => { if (!locked) openSlotMenu(e.currentTarget, slot, view, options, onAssign); };
  return html`<div data-help=${slot.kind === 'level' || slot.layer === 'level' ? 'b-shelves' : null} title=${locked ? why : null}
      class=${'shelf' + (upright ? ' upright' : '') + (space ? ' space' : '') + (value ? ' full' : '') + (locked ? ' locked' : '') + (over && accepts ? ' over' : '') + (!value && needed && !locked ? ' need' : '') + (state.dragKind && accepts && !over ? ' hint' : '') + (state.dragKind && !accepts ? ' deny' : '')}
      onClick=${menu} onDragOver=${(e) => { if (accepts) { e.preventDefault(); setOver(true); } }} onDragLeave=${() => setOver(false)}
      onDrop=${(e) => { e.preventDefault(); setOver(false); if (accepts) onAssign(slot, dragging.id); }}>
    ${!bare && html`<span class="lab">${label || tx(slot.label)}</span>`}
    ${value ? html`${(slot.kind === 'level' || slot.kind === 'split') && html`<${LevelMark} id=${value} />`}<span class="val ellipsis">${fieldLabel(value)}</span>` : space ? html`<span class="waits">${waits}${needed ? '' : ' ' + L('(opcional)', '(optional)')}</span>` : html`<span class="ellipsis">${locked ? (bare ? '—' : '') : compact ? L('elige', 'choose') : L('arrastra aquí o haz clic', 'drag here or click')}</span>`}
    ${locked ? null : value ? html`<span class="clear" title=${L('Quitar', 'Remove')} onClick=${(e) => { e.stopPropagation(); onAssign(slot, null); }}><${Icon} name="x" size=${13} /></span>` : html`<${Icon} name="chevD" size=${12} style="margin-left:auto;color:var(--ink-3)" />`}
  </div>`;
}
/** What a table shows in each column, as the user left it. */
function writeColumns(v, list) {
  v.opts.columns = list.map((c) => c.id); v.opts.colShow = Object.fromEntries(list.map((c) => [c.id, { as: c.as, value: c.value !== false }])); v.opts.spark = false;
  if (!v.opts.columns.includes(v.opts.sortCol)) { delete v.opts.sortCol; delete v.opts.sortDir; }
}
/**
 * The columns of a table: one piece per indicator, in the order they are drawn. A field dropped
 * at the end adds a column and one dropped on a column takes its place. A click on a column
 * says how it is shown, whether its figure is written, and moves or removes it.
 */
function ColumnsShelf({ slot, view, options, update, locked, why, big }) {
  const [over, setOver] = useState(null); const lang = state.lang;
  const cols = tableColumns(view); const ids = cols.map((c) => c.id);
  const accepts = !locked && dragging && options.some((o) => o.id === dragging.id && !o.off);
  const change = (fn) => update((v) => writeColumns(v, fn(tableColumns(v).map((c) => ({ ...c })))));
  const add = (id) => change((list) => (list.some((c) => c.id === id) ? list : [...list, { id, as: 'num', value: true }]));
  const toggle = (id) => change((list) => (list.some((c) => c.id === id) ? list.filter((c) => c.id !== id) : [...list, { id, as: 'num', value: true }]));
  const sorted = ids.includes(view.opts.sortCol) ? view.opts.sortCol : ids[0];
  const colMenu = (e, c, i) => { e.stopPropagation(); if (locked) return; openMenu(e.currentTarget, [
    { head: L('Mostrar como', 'Show as') },
    ...Object.entries(COLUMN_FORMS).map(([f, F]) => { const fits = formFits(f, c.id, view.level); return { label: tx(F.label), hint: fits ? tx(F.tip) : view.level === 'documents' ? L('No aplica cuando cada fila es un solo documento.', 'It does not apply when each row is a single document.') : L('Este indicador no sale de un dato de cada documento que se pueda repartir así.', 'This indicator does not come from a figure of each document that can be spread this way.'), icon: F.icon, on: c.as === f, off: !fits, onClick: () => change((list) => list.map((x) => (x.id === c.id ? { ...x, as: f, value: f === 'num' ? true : x.value } : x))) }; }),
    { sep: true },
    ...(c.as !== 'num' ? [{ label: L('Escribir la cifra', 'Write the figure'), icon: c.value ? 'boxOn' : 'boxOff', onClick: () => change((list) => list.map((x) => (x.id === c.id ? { ...x, value: !x.value } : x))) }] : []),
    { label: L('Ordenar la tabla por esta columna', 'Sort the table by this column'), icon: 'chevD', on: sorted === c.id, onClick: () => update((v) => { v.opts.sortCol = c.id; }) },
    ...(i > 0 ? [{ label: L('Mover a la izquierda', 'Move left'), icon: 'arrowL', onClick: () => change((list) => { const n = [...list]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; }) }] : []),
    ...(i < cols.length - 1 ? [{ label: L('Mover a la derecha', 'Move right'), icon: 'arrowR', onClick: () => change((list) => { const n = [...list]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; return n; }) }] : []),
    { sep: true }, { label: L('Quitar la columna', 'Remove the column'), icon: 'x', onClick: () => change((list) => list.filter((x) => x.id !== c.id)) },
  ], { width: 320 }); };
  const addMenu = (anchor) => { if (locked) return; const now = tableColumns(view).map((c) => c.id);
    openMenu(anchor, optionItems(options, (o) => ({ label: o.label, hint: o.off ? o.tip : null, off: o.off, icon: now.includes(o.id) ? 'boxOn' : 'boxOff', keep: true, onClick: () => { toggle(o.id); setTimeout(() => addMenu(anchor), 0); } })), { width: 330 }); };
  const dropOn = (e, i) => { e.preventDefault(); e.stopPropagation(); setOver(null); if (!accepts) return; const id = dragging.id;
    if (i == null) add(id); else change((list) => (list.some((c) => c.id === id) ? list : list.map((c, k) => (k === i ? { ...c, id, as: formFits(c.as, id, view.level) ? c.as : 'num' } : c)))); };
  return html`<div data-help="b-columns" title=${locked ? why : null} class=${'shelf cols' + (big && !cols.length && !locked ? ' space' : '') + (cols.length ? ' full' : '') + (locked ? ' locked' : '') + (!cols.length && !locked ? ' need' : '') + (state.dragKind && accepts ? ' hint' : '') + (state.dragKind && !accepts ? ' deny' : '')}>
    <span class="lab">${tx(slot.label)}</span>
    ${cols.map((c, i) => html`<button key=${c.id} type="button" class=${'colchip' + (over === i && accepts ? ' over' : '')} title=${L('Cómo se enseña esta columna', 'How this column is shown')}
        onClick=${(e) => colMenu(e, c, i)} onDragOver=${(e) => { if (accepts) { e.preventDefault(); setOver(i); } }} onDragLeave=${() => setOver(null)} onDrop=${(e) => dropOn(e, i)}>
      <${Icon} name=${COLUMN_FORMS[c.as].icon} size=${13} /><span class="ellipsis">${fieldLabel(c.id, lang)}</span>${sorted === c.id && html`<span class="faint">${view.opts.sortDir === 'asc' ? '↑' : '↓'}</span>`}</button>`)}
    ${!locked && html`<button type="button" class=${'colchip add' + (over === 'add' && accepts ? ' over' : '')} onClick=${(e) => addMenu(e.currentTarget)}
        onDragOver=${(e) => { if (accepts) { e.preventDefault(); setOver('add'); } }} onDragLeave=${() => setOver(null)} onDrop=${(e) => dropOn(e, null)}>
      <${Icon} name="plus" size=${13} />${cols.length ? L('columna', 'column') : L('arrastra aquí un indicador o haz clic', 'drag an indicator here or click')}</button>`}
  </div>`;
}

/**
 * The levels a figure can be about, as one stack of slabs seen in perspective: the largest
 * layer, on top, is the one that gathers most (the whole dataset, a country, a field) and the
 * smallest, at the bottom, the finest (an author, a keyword, each document on its own). A line
 * ties every slab to its name. The stack shows the levels of one question at a time, chosen
 * with the tabs above it (who, where it is published, about what), each with its icon.
 */
function LevelStack({ options, value, hint, onPick }) {
  const lang = state.lang;
  const whole = options.find((o) => o.id === WHOLE); const docs = options.find((o) => o.id === 'documents');
  const groups = byLevelGroup(options.filter((o) => o.id !== WHOLE && o.id !== 'documents'), lang).map((g) => ({ ...g, graded: g.group === '' || !!LEVEL_GROUPS[g.group]?.graded, icon: LEVEL_GROUPS[g.group]?.icon || 'quote' }));
  const home = (groups.find((g) => g.items.some((o) => o.id === (value || hint))) || groups[0])?.group;
  const [tab, setTab] = useState(null); const cur = groups.find((g) => g.group === (tab ?? home)) || groups[0] || null;
  const items = [...(whole ? [whole] : []), ...(cur ? cur.items : []), ...(docs ? [docs] : [])]; const n = items.length;
  // the slabs: each one a rhombus with some thickness, narrower the finer its level, and set so that the front of each shows under the one above
  const CX = 360; const WMAX = n > 6 ? 268 : 300; const WMIN = 116; const FLAT = n > 6 ? 0.27 : 0.3; const T = 12; const graded = !cur || cur.graded;
  const W = items.map((o, i) => (n === 1 || o.id === WHOLE ? WMAX : o.id === 'documents' ? WMIN : graded ? WMAX - ((WMAX - WMIN) * i) / (n - 1) : WMAX * 0.8));
  const H = W.map((w) => w * FLAT); const Y = []; let y = 12;
  items.forEach((o, i) => { Y.push(y); if (i < n - 1) y += H[i] + T - H[i + 1] / 2 - 3; });
  const height = n ? Math.round(Y[n - 1] + H[n - 1] + T + 14) : 0; const r1 = (v) => Math.round(v * 10) / 10;
  const slab = (o, i) => {
    const w = W[i] / 2; const h = H[i]; const top = Y[i]; const mid = top + h / 2; const left = i % 2 === 0; const sx = left ? CX - w : CX + w; const lx = left ? CX - WMAX / 2 - 34 : CX + WMAX / 2 + 34; const ly = mid + T / 2;
    const pc = o.cov == null ? null : Math.round(o.cov * 100); const sub = [o.id === WHOLE ? L('sin dividir', 'not divided') : null, o.off ? L('sin datos', 'no data') : pc != null && o.cov < 0.995 ? L(`${o.cov > 0 && pc === 0 ? '<1' : pc} % de los registros`, `${o.cov > 0 && pc === 0 ? '<1' : pc}% of the records`) : null, o.id === hint && o.id !== value ? L('sugerido', 'suggested') : null].filter(Boolean).join(' | ');
    // each level wears its own colour and carries its icon lying on its plane, in the part of the
    // slab the one above leaves in sight (all of it for the first, the front half for the rest)
    const hue = o.id === WHOLE ? null : LEVELS[o.id]?.hue ?? NET_LEVELS[o.id]?.hue; const whole = i === 0;
    const a = whole ? w : w / 2; const b = whole ? h / 2 : h / 4; const k = Math.min(2.3, 0.86 / (12 / a + 6.7 / b)); const iy = whole ? mid : top + h * 0.74;
    return html`<g key=${o.id} data-level=${o.id} class=${'lv' + (o.off ? ' off' : '') + (o.id === value ? ' on' : '') + (hue == null ? '' : ' hued')} style=${`--tone:${Math.round((n > 1 ? 20 - (15 * i) / (n - 1) : 14))}%${hue == null ? '' : `;--lvh:${hue}`}`} role="button" aria-disabled=${o.off ? 'true' : null} onClick=${() => { if (!o.off) onPick(o.id); }}>
      <title>${o.tip || o.label}</title>
      <g class="lv-slab">
        <path class="side" d=${`M${r1(CX - w)},${r1(mid)}L${CX},${r1(top + h)}L${CX},${r1(top + h + T)}L${r1(CX - w)},${r1(mid + T)}Z`} />
        <path class="side b" d=${`M${r1(CX + w)},${r1(mid)}L${CX},${r1(top + h)}L${CX},${r1(top + h + T)}L${r1(CX + w)},${r1(mid + T)}Z`} />
        <path class="top" d=${`M${CX},${r1(top)}L${r1(CX + w)},${r1(mid)}L${CX},${r1(top + h)}L${r1(CX - w)},${r1(mid)}Z`} />
        <path class=${'lv-ico' + (iconFilled(levelIcon(o.id)) ? ' filled' : '')} d=${iconPath(levelIcon(o.id))} transform=${`translate(${CX},${r1(iy)}) scale(${r1(k)},${r1(k * 0.56)}) translate(-12,-12)`} />
      </g>
      <path class="lead" d=${`M${r1(sx)},${r1(ly)}H${left ? lx + 8 : lx - 8}`} />
      <rect class="lv-hit" x=${left ? 0 : lx - 8} y=${r1(ly - 18)} width=${left ? lx + 8 : 2 * CX - lx + 8} height="38" />
      <circle class="lv-dot" cx=${left ? lx + 8 : lx - 8} cy=${r1(ly)} r="3.2" />
      <text class="lv-name" x=${lx} y=${r1(ly + (sub ? -1 : 4.5))} text-anchor=${left ? 'end' : 'start'}>${o.label}</text>
      ${sub && html`<text class="lv-sub" x=${lx} y=${r1(ly + 14)} text-anchor=${left ? 'end' : 'start'}>${sub}</text>`}
    </g>`;
  };
  return html`<div class="lstack-box" data-help="b-layers">
    ${groups.length > 1 && html`<div class="ptabs" role="tablist">${groups.map((g) => { const live = g.items.filter((o) => !o.off).length; return html`<button key=${g.group} type="button" role="tab" aria-selected=${g === cur ? 'true' : 'false'} class=${'ptab' + (g === cur ? ' on' : '') + (live ? '' : ' none')} onClick=${() => setTab(g.group)}>
      <${Icon} name=${g.icon} size=${17} /><span>${g.label}</span><span class="num">${live || '—'}</span></button>`; })}</div>`}
    ${groups.length > 1 && cur && html`<div class="ptab-what">${tx(LEVEL_GROUPS[cur.group]?.desc) || L('Lo que citan los documentos, es decir, las referencias de su bibliografía.', 'What the documents cite, that is, the references of their lists.')}</div>`}
    ${n > 0 && html`<svg class="lstack" width=${2 * CX} height=${height} viewBox=${`0 0 ${2 * CX} ${height}`} role="group" aria-label=${cur?.label || L('Nivel de análisis', 'Level of analysis')}>${items.map((o, i) => [o, i]).reverse().map(([o, i]) => slab(o, i))}</svg>`}
  </div>`;
}

/* =================== options panel =================== */
function Num({ value, onCommit, min = 1, max = 500, step = 1, w = 74 }) {
  return html`<${LazyInput} type="number" value=${value ?? ''} min=${min} max=${max} step=${step} style=${`width:${w}px`} onCommit=${(v) => onCommit(v == null || Number.isNaN(v) ? null : Math.max(min, Math.min(max, v)))} />`;
}
function PaletteMenu({ view, set, update }) {
  const cur = viewPalette(view);
  const items = Object.entries(PALETTES).map(([id, p]) => ({ label: html`<span class="row" style="gap:10px"><span class="swatches">${paletteColors(id).slice(0, 8).map((c) => html`<i style=${`background:${c}`}></i>`)}</span>${tx(p.label)}</span>`, on: id === (view.opts.palette || 'biba'), onClick: () => set('palette', id) }));
  items.push({ sep: true }, { label: L('Personalizada…', 'Custom…'), hint: L('Elige tú cada color', 'Pick every colour yourself'), on: view.opts.palette === 'custom', onClick: () => update((x) => { x.opts.customPalette = [...viewPalette(x)]; x.opts.palette = 'custom'; }) });
  return html`<button class="btn sm" onClick=${(e) => openMenu(e.currentTarget, items, { right: true })}><span class="swatches" style="width:64px">${cur.slice(0, 6).map((c) => html`<i style=${`background:${c}`}></i>`)}</span></button>`;
}
function RampMenu({ view, set }) {
  const grad = (fn) => `background:linear-gradient(90deg,${[0, 0.25, 0.5, 0.75, 1].map((t) => fn(t)).join(',')})`;
  return html`<button class="btn sm" onClick=${(e) => openMenu(e.currentTarget, Object.entries(RAMPS).map(([id, r]) => ({ label: html`<span class="row" style="gap:10px"><span class="swatches" style=${grad(rampFn(id))}></span>${tx(r.label)}</span>`, hint: r.credit || null, on: id === (view.opts.seq || 'teal'), onClick: () => set('seq', id) })), { right: true, width: 300 })}>
    <span class="swatches" style=${'width:64px;' + grad(rampFn(view.opts.seq))}></span></button>`;
}
/** A menu to tick any number of values. It stays open and is drawn again with each change, so that several can be ticked in a row. */
export function MultiPick({ label, options, value, onChange }) {
  const show = (anchor, cur) => openMenu(anchor, [
    ...options.map(([id, name]) => ({ label: name, icon: cur.includes(id) ? 'boxOn' : 'boxOff', keep: true, onClick: () => { const next = cur.includes(id) ? cur.filter((x) => x !== id) : options.map(([k]) => k).filter((k) => k === id || cur.includes(k)); onChange(next); show(anchor, next); } })),
    ...(cur.length ? [{ sep: true }, { label: L('Quitar todos', 'Clear all'), icon: 'x', keep: true, onClick: () => { onChange([]); show(anchor, []); } }] : []),
  ], { right: true, width: 250 });
  const names = value.map((id) => options.find(([k]) => k === id)?.[1]).filter(Boolean);
  return html`<button class="btn sm" style="max-width:158px" title=${names.join(', ') || null} onClick=${(e) => show(e.currentTarget, value)}><span class="ellipsis">${value.length === 0 ? label : value.length === 1 ? names[0] : `${value.length} ${L('elegidos', 'chosen')}`}</span> <${Icon} name="chevD" size=${12} /></button>`;
}

const HAS = (view, ...types) => types.includes(view.type);
const LEGEND_NAMES = [['tl', { es: 'Arriba, a la izquierda', en: 'Top, left' }], ['tc', { es: 'Arriba, centrada', en: 'Top, centred' }], ['tr', { es: 'Arriba, a la derecha', en: 'Top, right' }], ['l', { es: 'A la izquierda', en: 'On the left' }], ['r', { es: 'A la derecha', en: 'On the right' }],
  ['bl', { es: 'Abajo, a la izquierda', en: 'Bottom, left' }], ['bc', { es: 'Abajo, centrada', en: 'Bottom, centred' }], ['br', { es: 'Abajo, a la derecha', en: 'Bottom, right' }]];
function OptionsPanel({ ws, view, p, update, annotate, setAnnotate, lastOut }) {
  const set = (k, v) => update((x) => { x.opts[k] = v; });
  const o = view.opts; const fam = view.family; const t = view.type; const lang = state.lang;
  const yr = yearRange(ws.records); const f = view.filters || {};
  const setF = (k, v) => update((x) => { x.filters = { ...(x.filters || {}), [k]: v }; });
  const types = [...new Set(ws.records.map((r) => r.type).filter(Boolean))]; const dbs = [...new Set(ws.records.flatMap((r) => r.db))];
  const entityType = !!view.level && view.level !== 'documents' && fam !== 'network';
  const refAxes = t === 'scatter' ? ['x', 'y'] : HAS(view, 'lollipop', 'barRank') ? ['x'] : HAS(view, 'timeBars', 'timeLine') ? ['y'] : [];
  const refs = o.refLines || [];
  // the axes that carry numbers and can be given limits by hand; in the bars per year it is the axis of the indicator, wherever it lies
  const limitAxes = t === 'scatter' ? ['x', 'y'] : HAS(view, 'lollipop', 'barRank', 'dumbbell', 'boxplot') ? ['x'] : HAS(view, 'timeBars', 'timeLine') ? ['y'] : t === 'histogram' ? ['x', 'y'] : [];
  const axisWord = (a) => (HAS(view, 'timeBars', 'timeLine') ? L('indicador', 'indicator') : a === 'x' ? L('eje X', 'X axis') : L('eje Y', 'Y axis'));
  const swap = () => update((v) => {
    if (v.type === 'timeBars') { v.opts.flip = !v.opts.flip; return; }
    const q = v.opts; [v.enc.x, v.enc.y] = [v.enc.y, v.enc.x]; [q.logX, q.logY] = [q.logY, q.logX]; [q.xMin, q.yMin] = [q.yMin, q.xMin]; [q.xMax, q.yMax] = [q.yMax, q.xMax];
    q.refLines = (q.refLines || []).map((r) => ({ ...r, axis: r.axis === 'x' ? 'y' : 'x' }));
  });
  const hasLegend = (fam === 'trend' && !HAS(view, 'timeBump')) || HAS(view, 'scatter', 'lollipop', 'barRank', 'dumbbell', 'heatmap', 'slope', 'density', 'treemap', 'barShare', 'pictogram');
  const addRef = (axis, kind) => update((x) => { x.opts.refLines = [...(x.opts.refLines || []).filter((r) => r.axis !== axis), { axis, kind, value: kind === 'value' ? 0 : null }]; });
  const usesRamp = HAS(view, 'timeHeat', 'heatmap', 'mapChoro') || (t === 'tableRank' && tableColumns(view).some((c) => c.as === 'heat')) || (view.enc.color && (MEASURES[view.enc.color] || DOC_MEASURES[view.enc.color])) || (fam === 'network' && o.view === 'overlay' && o.overlay !== 'gender');
  return html`<div>
    <${Acc} title=${L('Datos', 'Data')} icon="filter" open=${true} badge=${filterCount(f) || null}>
      ${!HAS(view, 'upset', 'lorenz', 'histogram', 'netCitation', 'pictogram') && fam !== 'network' && html`<${Opt} label=${fam === 'trend' || HAS(view, 'boxplot', 'density', 'barShare') ? L('Máx. de series o grupos', 'Max. series or groups') : L('Máx. de elementos', 'Max. items')}><${Num} value=${o.topN} onCommit=${(v) => set('topN', v || 10)} max=${t === 'scatter' ? 500 : 60} /><//>`}
      ${t === 'heatmap' && html`<${Opt} label=${L('Máx. de columnas', 'Max. columns')}><${Num} value=${o.topCols || 10} onCommit=${(v) => set('topCols', v || 10)} max=${30} /><//>`}
      ${entityType && !HAS(view, 'lorenz', 'barShare') && html`<${Opt} label=${L('Mín. de documentos', 'Min. documents')} tip=${L('Descarta unidades con menos documentos para evitar que casos anecdóticos dominen los indicadores relativos.', 'Drops units with fewer documents, which keeps anecdotal cases from dominating relative indicators.')}><${Num} value=${o.minDocs || 1} onCommit=${(v) => set('minDocs', v || 1)} max=${10000} /><//>`}
      ${yr && html`<${Opt} label=${L('Periodo', 'Period')}><span class="row" style="gap:5px"><${Num} value=${f.yearFrom ?? ''} onCommit=${(v) => setF('yearFrom', v)} min=${1500} max=${2200} w=${66} />–<${Num} value=${f.yearTo ?? ''} onCommit=${(v) => setF('yearTo', v)} min=${1500} max=${2200} w=${66} /></span><//>`}
      ${types.length > 1 && html`<${Opt} label=${L('Tipos documentales', 'Document types')}><${MultiPick} label=${L('Todos', 'All')} options=${types.map((k) => [k, inLang(DOC_TYPES[k], lang) || k])} value=${f.types || []} onChange=${(v) => setF('types', v)} /><//>`}
      ${dbs.length > 1 && html`<${Opt} label=${L('Bases de datos', 'Databases')}><${MultiPick} label=${L('Todas', 'All')} options=${dbs.map((k) => [k, DBS[k]?.name || k])} value=${f.dbs || []} onChange=${(v) => setF('dbs', v)} /><//>`}
      ${filterCount(f) > 0 && html`<a class="small" onClick=${() => update((x) => { x.filters = {}; })}>${L('Quitar filtros', 'Clear filters')}</a>`}
      ${HAS(view, 'timeBars', 'timeLine') && html`<${Opt} label=${L('Acumulado', 'Cumulative')}><${Switch} on=${!!o.cumulative} onChange=${(v) => set('cumulative', v)} /><//>`}
      ${HAS(view, 'timeBars', 'timeArea') && view.enc.split && html`<${Opt} label=${L('En porcentaje', 'As percentage')}><${Switch} on=${!!o.percent} onChange=${(v) => set('percent', v)} /><//>`}
      ${t === 'timeBars' && view.enc.split && html`<${Opt} label=${L('Disposición', 'Layout')}><${Seg} value=${o.barMode || 'stacked'} onChange=${(v) => set('barMode', v)} options=${[['stacked', L('Apiladas', 'Stacked')], ['grouped', L('Agrupadas', 'Grouped')]]} /><//>`}
      ${HAS(view, 'timeBars', 'timeArea', 'timeStream', 'treemap') && html`<${Opt} label=${L('Juntar los demás en «El resto»', 'Gather the others as "The rest"')}><${Switch} on=${o.other !== false} onChange=${(v) => set('other', v)} /><//>`}
      ${HAS(view, 'timeBars', 'timeLine', 'timeArea', 'timeStream', 'timeHeat') && html`<${Opt} label=${L('Agrupar los años de', 'Gather the years by')} tip=${L('Suma los años en periodos de dos, tres, cinco o diez. Suaviza los altibajos de un año a otro cuando hay pocos documentos.', 'Adds the years up in periods of two, three, five or ten. It smooths the ups and downs from one year to the next when documents are few.')}>
        <${Seg} value=${o.yearBin || 1} onChange=${(v) => set('yearBin', v)} options=${[[1, '1'], [2, '2'], [3, '3'], [5, '5'], [10, '10']]} /><//>`}
      ${t === 'timeBump' && html`<${Opt} label=${L('Años por periodo', 'Years per period')}><${Num} value=${o.period || ''} onCommit=${(v) => set('period', v)} max=${20} /><//>`}
      ${HAS(view, 'timeHeat', 'heatmap') && html`<${Opt} label=${L('Relativo a cada fila', 'Relative to each row')} tip=${L('Compara perfiles con independencia del tamaño de cada fila.', 'Compares profiles regardless of each row\'s size.')}><${Switch} on=${!!o.rowNorm} onChange=${(v) => set('rowNorm', v)} /><//>`}
      ${t === 'slope' && lastOut?.range && html`<${Opt} label=${L('Año de corte', 'Cut year')}><${Num} value=${o.cutYear ?? lastOut.cut} onCommit=${(v) => set('cutYear', v)} min=${lastOut.range[0]} max=${lastOut.range[1] - 1} /><//>`}
      ${t === 'dumbbell' && html`<${Opt} label=${L('Ordenar por', 'Sort by')}><${Seg} value=${o.sortBy || 'a'} onChange=${(v) => set('sortBy', v)} options=${[['a', '1.º'], ['b', '2.º'], ['diff', L('Diferencia', 'Gap')]]} /><//>`}
      ${t === 'histogram' && html`<${Opt} label=${L('Número de tramos', 'Number of bins')}><${Num} value=${o.bins || 20} onCommit=${(v) => set('bins', v || 20)} min=${4} max=${80} /><//>
        <${Opt} label=${L('Agrupar la cola (P98)', 'Group the tail (P98)')} tip=${L('Junta el 2 % de valores más altos en el último tramo para ver el cuerpo de la distribución.', 'Puts the top 2% of values in the last bin to show the body of the distribution.')}><${Switch} on=${!!o.clipTail} onChange=${(v) => set('clipTail', v)} /><//>
        <${Opt} label=${L('Marcar media y mediana', 'Mark mean and median')}><${Switch} on=${o.stats !== false} onChange=${(v) => set('stats', v)} /><//>`}
      ${t === 'pictogram' && html`<${Opt} label=${L('Figuras', 'Figures')} tip=${L('Con 100 figuras cada una equivale a un 1 %; con 10, «una de cada diez».', 'With 100 figures each one stands for 1%; with 10, "one in ten".')}><${Seg} value=${o.icons || 100} onChange=${(v) => set('icons', v)} options=${[[10, '10'], [50, '50'], [100, '100'], [200, '200']]} /><//>
        ${isGenderKey(view.enc.color) && html`<${Opt} label=${L('Solo género determinado', 'Determined gender only')} tip=${L('Deja fuera a quienes no tienen género inferido. El porcentaje de mujeres se calcula entonces sobre los casos determinados; indica siempre cuántos quedan fuera.', 'Leaves out those with no inferred gender. The share of women is then computed over determined cases; always state how many are left out.')}><${Switch} on=${!!o.known} onChange=${(v) => set('known', v)} /><//>`}`}
      ${t === 'boxplot' && html`<${Opt} label=${L('Mostrar valores extremos', 'Show outliers')}><${Switch} on=${o.outliers !== false} onChange=${(v) => set('outliers', v)} /><//>`}
      ${t === 'tableRank' && html`<${TableOptions} view=${view} set=${set} update=${update} />`}
      ${fam === 'network' && html`<${NetworkOptions} ws=${ws} view=${view} set=${set} lastOut=${lastOut} update=${update} />`}
      ${fam === 'map' && html`<${MapOptions} view=${view} set=${set} />`}
    <//>
    ${fam === 'network' && html`<${NetworkSections} view=${view} set=${set} lastOut=${lastOut} update=${update} p=${p} />`}
    ${(refAxes.length > 0 || limitAxes.length > 0 || HAS(view, 'scatter', 'timeLine', 'histogram', 'boxplot', 'density', 'dumbbell')) && html`<${Acc} title=${L('Ejes y referencias', 'Axes & references')} icon="line" badge=${(refs.length + limitAxes.filter((a) => o[a + 'Min'] != null || o[a + 'Max'] != null).length) || null}>
      ${HAS(view, 'scatter', 'timeBars') && html`<button class="btn sm" style="align-self:flex-start" onClick=${swap}><${Icon} name="swap" size=${14} /> ${L('Intercambiar los ejes', 'Swap the axes')}</button>`}
      ${limitAxes.map((a) => html`<${Opt} key=${a} label=${L('Límites del ', 'Limits of the ') + axisWord(a)} tip=${L('De dónde a dónde va el eje. Sirve para quitar el espacio que sobra o para acercarse a una parte de la figura. Deja vacío un extremo para que lo ponga el gráfico.', 'Where the axis runs from and to. It serves to drop spare room or to zoom into a part of the figure. Leave one end empty for the chart to set it.')}>
        <span class="row" style="gap:5px"><${Num} value=${o[a + 'Min'] ?? ''} onCommit=${(v) => set(a + 'Min', v)} min=${-1e12} max=${1e12} step="any" w=${66} />–<${Num} value=${o[a + 'Max'] ?? ''} onCommit=${(v) => set(a + 'Max', v)} min=${-1e12} max=${1e12} step="any" w=${66} /></span><//>`)}
      ${HAS(view, 'scatter', 'boxplot', 'density', 'dumbbell', 'lollipop', 'barRank') && html`<${Opt} label=${L('Eje X logarítmico', 'Logarithmic X axis')}><${Switch} on=${!!o.logX} onChange=${(v) => set('logX', v)} /><//>`}
      ${HAS(view, 'scatter', 'timeLine', 'histogram') && html`<${Opt} label=${L('Eje Y logarítmico', 'Logarithmic Y axis')}><${Switch} on=${!!o.logY} onChange=${(v) => set('logY', v)} /><//>`}
      ${HAS(view, 'scatter', 'timeLine') && html`<${Opt} label=${L('Empezar los ejes en cero', 'Start axes at zero')}><${Switch} on=${o.zero !== false} onChange=${(v) => set('zero', v)} /><//>`}
      ${refAxes.map((axis) => { const r = refs.find((x) => x.axis === axis); return html`<div class="field" key=${axis}><span>${L('Línea de referencia', 'Reference line')} | ${axis === 'x' ? (t === 'scatter' ? L('eje X', 'X axis') : L('indicador', 'indicator')) : L('eje Y', 'Y axis')}</span>
        <div class="row" style="gap:6px"><${Seg} value=${r?.kind || 'none'} onChange=${(k) => (k === 'none' ? update((x) => { x.opts.refLines = refs.filter((q) => q.axis !== axis); }) : addRef(axis, k))}
          options=${[['none', L('No', 'None')], ['mean', L('Media', 'Mean')], ['median', L('Mediana', 'Median')], ['value', L('Valor', 'Value')]]} />
          ${r?.kind === 'value' && html`<${Num} value=${r.value} min=${-1e9} max=${1e9} step=${0.1} w=${70} onCommit=${(v) => update((x) => { x.opts.refLines = refs.map((q) => (q.axis === axis ? { ...q, value: v ?? 0 } : q)); })} />`}</div>
        ${r && html`<${LazyInput} value=${r.label || ''} placeholder=${L('Texto de la línea (opcional)', 'Line text (optional)')} onCommit=${(v) => update((x) => { x.opts.refLines = refs.map((q) => (q.axis === axis ? { ...q, label: v } : q)); })} />`}</div>`; })}
      ${t === 'scatter' && refs.length > 0 && html`<${Opt} label=${L('Colorear según la referencia', 'Colour by the reference')} tip=${L('Distingue los puntos que quedan por encima y por debajo de la línea.', 'Tells apart the points above and below the line.')}><${Switch} on=${!!o.colorByRef} onChange=${(v) => set('colorByRef', v)} /><//>`}
    <//>`}
    ${t !== 'pictogram' && html`<${Acc} title=${L('Etiquetas', 'Labels')} icon="tag">
      <${Seg} value=${o.labels || 'auto'} onChange=${(v) => set('labels', v)} options=${[['auto', L('Automáticas', 'Automatic')], ['all', L('Todas', 'All')], ['none', L('Ninguna', 'None')], ...(HAS(view, 'scatter') || fam === 'network' || HAS(view, 'mapBubbles', 'mapPoints') ? [['manual', L('A mano', 'Manual')]] : [])]} />
      ${(HAS(view, 'scatter') || fam === 'network' || HAS(view, 'mapBubbles', 'mapPoints')) && html`<span class="small muted">${L('Haz clic en un punto para poner o quitar su etiqueta.', 'Click a point to add or remove its label.')}${o.labels === 'manual' ? ` (${(o.manualLabels || []).length})` : ''}</span>`}
      <${Opt} label=${L('En negrita', 'In bold')} tip=${L('Las etiquetas van en letra normal para que no compitan con los títulos ni con los nombres de los clústeres.', 'Labels are set in regular weight so that they do not compete with the titles or with the names of the clusters.')}><${Switch} on=${!!o.labelBold} onChange=${(v) => set('labelBold', v)} /><//>
    <//>`}
    <${Acc} title=${L('Estilo', 'Style')} icon="palette">
      ${!HAS(view, 'timeHeat', 'heatmap', 'mapChoro', 'lorenz', 'upset') && !(t === 'pictogram' && isGenderKey(view.enc.color)) && html`<${Opt} label=${L('Paleta', 'Palette')}><${PaletteMenu} view=${view} set=${set} update=${update} /><//>
        ${o.palette === 'custom' && html`<div class="row wrap" style="gap:5px">${(o.customPalette || []).map((c, i) => html`<input type="color" key=${i} value=${c} title=${L('Color', 'Colour') + ' ' + (i + 1)} onChange=${(e) => update((x) => { x.opts.customPalette = x.opts.customPalette.map((q, k) => (k === i ? e.target.value : q)); })} />`)}</div>`}`}
      ${usesRamp && html`<${Opt} label=${L('Degradado', 'Colour ramp')}><${RampMenu} view=${view} set=${set} /><//>`}
      ${hasLegend && html`<${Opt} label=${L('Posición de la leyenda', 'Place of the legend')} tip=${L('También puedes arrastrar la leyenda sobre la figura y soltarla en una esquina o en un lado.', 'You can also drag the legend over the figure and drop it at a corner or on a side.')}>
        <select class="select sm" value=${LEGEND_POS.includes(o.legendPos) ? o.legendPos : 'tl'} onChange=${(e) => set('legendPos', e.target.value)}>${LEGEND_NAMES.map(([id, l]) => html`<option key=${id} value=${id}>${tx(l)}</option>`)}</select><//>`}
      <${Opt} label=${L('Tamaño del texto', 'Text size')}><input type="range" min="0.8" max="1.6" step="0.05" value=${o.textScale || 1} style="width:120px" onInput=${(e) => set('textScale', +e.target.value)} /><//>
      ${(HAS(view, 'scatter', 'lollipop', 'dumbbell', 'slope', 'timeLine', 'timeBump', 'mapBubbles', 'mapPoints', 'mapFlows') || fam === 'network') && html`<${Opt} label=${fam === 'network' ? L('Tamaño de los nodos', 'Node size') : HAS(view, 'mapBubbles') ? L('Tamaño de las burbujas', 'Bubble size') : L('Tamaño de los puntos', 'Point size')}
        tip=${L('Agranda o reduce todos a la vez. La proporción entre ellos, que es lo que lleva el dato, no cambia.', 'Makes them all larger or smaller at once. The proportion between them, which is what carries the data, does not change.')}><input type="range" min="0.5" max="2" step="0.05" value=${o.markScale || 1} style="width:120px" onInput=${(e) => set('markScale', +e.target.value)} /><//>`}
      ${!HAS(view, 'treemap', 'upset', 'tableRank', 'timeBump', 'timeStream', 'slope', 'barShare', 'pictogram') && fam !== 'network' && fam !== 'map' && html`<${Opt} label=${L('Rejilla', 'Grid')}><${Switch} on=${o.grid !== false} onChange=${(v) => set('grid', v)} /><//>`}
      ${t === 'timeLine' && html`<${Opt} label=${L('Puntos', 'Points')}><${Switch} on=${o.points !== false} onChange=${(v) => set('points', v)} /><//><${Opt} label=${L('Líneas suavizadas', 'Smoothed lines')}><${Switch} on=${!!o.smooth} onChange=${(v) => set('smooth', v)} /><//>`}
    <//>
    <${Acc} title=${L('Títulos y fuente', 'Titles & source')} icon="text">
      <label class="field"><span>${L('Título', 'Title')}</span><${LazyInput} cls="input sm" value=${o.title || ''} placeholder=${L('Di qué muestra la figura', 'Say what the figure shows')} onCommit=${(v) => set('title', v)} /></label>
      <${Opt} label=${L('Título en negrita', 'Title in bold')}><${Switch} on=${o.titleBold !== false} onChange=${(v) => set('titleBold', v)} /><//>
      <label class="field"><span>${L('Subtítulo', 'Subtitle')}</span><${LazyInput} cls="input sm" value=${o.subtitle || ''} placeholder=${L('Unidad, periodo, criterio…', 'Unit, period, criterion…')} onCommit=${(v) => set('subtitle', v)} /></label>
      <${Opt} label=${L('Nota de fuente automática', 'Automatic source note')}><${Switch} on=${o.autoNote !== false} onChange=${(v) => set('autoNote', v)} /><//>
      <label class="field"><span>${L('Nota propia', 'Custom note')}</span><${LazyInput} cls="input sm" value=${o.note || ''} placeholder=${L('Sustituye a la automática', 'Replaces the automatic one')} onCommit=${(v) => set('note', v)} /></label>
      <${Opt} label=${L('Fuente en negrita', 'Source in bold')}><${Switch} on=${!!o.noteBold} onChange=${(v) => set('noteBold', v)} /><//>
    <//>
    ${!HAS(view, 'tableRank', 'pictogram') && html`<${Acc} title=${L('Anotaciones', 'Annotations')} icon="note" badge=${(o.annotations || []).length || null} open=${annotate}>
      <button class=${'btn sm' + (annotate ? ' primary' : '')} onClick=${() => setAnnotate(!annotate)}><${Icon} name="cursor" size=${14} /> ${annotate ? L('Haz clic en el gráfico…', 'Click on the chart…') : L('Señalar un punto del gráfico', 'Point at a spot on the chart')}</button>
      <span class="small muted">${L('Después escribe el texto aquí y arrastra la nota en el gráfico para colocarla.', 'Then type the text here and drag the note on the chart to place it.')}</span>
      ${(o.annotations || []).map((a) => html`<div class="row" key=${a.id} style="gap:6px"><${LazyInput} cls="input sm grow" value=${a.text} placeholder=${L('Texto de la nota', 'Note text')} onCommit=${(v) => update((x) => { x.opts.annotations.find((q) => q.id === a.id).text = v; })} />
        <button class="btn ghost sm icon" onClick=${() => update((x) => { x.opts.annotations = x.opts.annotations.filter((q) => q.id !== a.id); })}><${Icon} name="trash" size=${14} /></button></div>`)}
    <//>`}
  </div>`;
}

/** The table: its order, its numbering and, column by column, how each one is shown. */
function TableOptions({ view, set, update }) {
  const o = view.opts; const lang = state.lang; const cols = tableColumns(view); const legacy = o.spark !== false && !o.colShow && view.level !== 'documents';
  const change = (fn) => update((v) => writeColumns(v, fn(tableColumns(v).map((c) => ({ ...c })))));
  return html`
    ${cols.length > 0 && html`<${Opt} label=${L('Ordenar por', 'Sort by')}><select class="select sm" style="max-width:150px" value=${cols.some((c) => c.id === o.sortCol) ? o.sortCol : cols[0].id} onChange=${(e) => set('sortCol', e.target.value)}>${cols.map((c) => html`<option value=${c.id}>${fieldLabel(c.id, lang)}</option>`)}</select><//>
      <${Opt} label=${L('Orden', 'Order')}><${Seg} value=${o.sortDir === 'asc' ? 'asc' : 'desc'} onChange=${(v) => set('sortDir', v)} options=${[['desc', L('Descendente', 'Descending')], ['asc', L('Ascendente', 'Ascending')]]} /><//>`}
    <${Opt} label=${L('Numerar las filas', 'Number the rows')}><${Switch} on=${o.rank !== false} onChange=${(v) => set('rank', v)} /><//>
    ${legacy && html`<${Opt} label=${L('Tendencia anual', 'Yearly trend')} tip=${L('La columna de tendencia de las tablas hechas con versiones anteriores. Ahora la tendencia es una forma de enseñar una columna.', 'The trend column of tables made with earlier versions. The trend is now a way of showing a column.')}><${Switch} on=${true} onChange=${() => set('spark', false)} /><//>`}
    ${cols.length > 0 && html`<div class="field"><span title=${L('También se cambia con un clic en la columna, encima de la tabla.', 'It also changes with a click on the column, above the table.')}>${L('Cómo se enseña cada columna', 'How each column is shown')}</span>
      <div class="col" style="gap:6px">${cols.map((c) => html`<div class="row" key=${c.id} style="gap:6px">
        <span class="grow ellipsis small" title=${fieldLabel(c.id, lang)}>${fieldLabel(c.id, lang)}</span>
        <select class="select sm" style="width:112px;flex:none" value=${c.as} onChange=${(e) => change((list) => list.map((x) => (x.id === c.id ? { ...x, as: e.target.value, value: e.target.value === 'num' ? true : x.value } : x)))}>
          ${Object.entries(COLUMN_FORMS).map(([f, F]) => html`<option value=${f} disabled=${!formFits(f, c.id, view.level)}>${tx(F.label)}</option>`)}</select>
        <button class=${'btn ghost sm icon' + (c.value ? '' : ' dim')} disabled=${c.as === 'num'} title=${c.value ? L('Se escribe la cifra. Clic para ocultarla.', 'The figure is written. Click to hide it.') : L('La cifra no se escribe. Clic para mostrarla.', 'The figure is not written. Click to show it.')}
          onClick=${() => change((list) => list.map((x) => (x.id === c.id ? { ...x, value: !x.value } : x)))}><${Icon} name=${c.value ? 'hash' : 'minus'} size=${13} /></button></div>`)}</div></div>`}`;
}
function NetworkOptions({ ws, view, set, lastOut, update }) {
  const o = view.opts; const info = lastOut?.net; const t = view.type;
  const [term, setTerm] = useState('');
  const citation = t === 'netCitation'; const byCites = citation || (t === 'netCoupling' && view.level === 'documents');
  return html`
    <${Opt} label=${citation ? L('Mín. de citas locales', 'Min. local citations') : byCites ? L('Mín. de citas', 'Min. citations') : L('Mín. de apariciones', 'Min. occurrences')} tip=${L('Umbral para que un elemento entre en el mapa. Indícalo siempre al presentar la figura.', 'Threshold for an item to enter the map. Always report it with the figure.')}><${Num} value=${o.minOcc ?? info?.minOcc ?? ''} onCommit=${(v) => set('minOcc', v)} min=${byCites ? 0 : 1} max=${10000} /><//>
    <${Opt} label=${L('Máx. de nodos', 'Max. nodes')}><${Num} value=${o.maxNodes || 150} onCommit=${(v) => set('maxNodes', v || 150)} min=${5} max=${1000} /><//>
    ${!citation && t !== 'netCoupling' && html`<${Opt} label=${L('Recuento', 'Counting')} tip=${L('Con el recuento fraccionado cada documento reparte su peso entre sus enlaces, de modo que los trabajos con muchos firmantes no dominan.', 'With fractional counting each document shares its weight among its links, so papers with many authors do not dominate.')}><${Seg} value=${o.counting || 'full'} onChange=${(v) => set('counting', v)} options=${[['full', L('Completo', 'Full')], ['fractional', L('Fraccionado', 'Fractional')]]} /><//>`}
    ${!citation && html`<${Opt} label=${L('Normalización', 'Normalisation')} tip=${L('La fuerza de asociación divide cada enlace por el producto de los totales de sus dos extremos, para que los elementos muy frecuentes no parezcan relacionados con todo. Afecta a la disposición y a los clústeres.', 'Association strength divides each link by the product of the totals of its two ends, so very frequent items do not look related to everything. It affects layout and clusters.')}><${Seg} value=${o.normalize || 'association'} onChange=${(v) => set('normalize', v)} options=${[['association', L('Asociación', 'Association')], ['none', L('Ninguna', 'None')]]} /><//>`}
    ${t === 'netCooc' && html`<div class="field"><span>${L('Excluir términos', 'Exclude terms')}</span>
      <div class="row" style="gap:6px"><input class="input sm grow" value=${term} placeholder=${L('p. ej. los de tu búsqueda', 'e.g. those of your search')} onInput=${(e) => setTerm(e.target.value)}
        onKeyDown=${(e) => { if (e.key === 'Enter' && term.trim()) { update((x) => { x.opts.exclude = [...new Set([...(x.opts.exclude || []), term.trim().toLowerCase()])]; }); setTerm(''); } }} /></div>
      <div class="row wrap" style="gap:5px">${(o.exclude || []).map((x) => html`<span class="badge box" key=${x}>${x} <a onClick=${() => update((v) => { v.opts.exclude = v.opts.exclude.filter((q) => q !== x); })} style="color:inherit;display:inline-flex"><${Icon} name="x" size=${11} /></a></span>`)}</div></div>`}
    ${['netCitation', 'netCocit', 'netCoupling'].includes(t) && refSources(ws).length > 1 && html`<${Opt} label=${L('Referencias de', 'References from')} tip=${L('Qué bases aportan las referencias citadas. Al cambiarlas verás cuánto cubre cada una y cuánto se solapan.', 'Which databases supply the cited references. On changing them you will see how much each one covers and how much they overlap.')}>
      <span class="row" style="gap:8px"><b class="small">${(info?.refDbs || []).map((d) => DBS[d]?.short).join(' + ') || '—'}</b><button class="btn sm" onClick=${() => openRefs(ws, view, { onDone: () => update(() => {}) })}>${L('Cambiar…', 'Change…')}</button></span><//>`}
    ${['netCollab', 'netCooc'].includes(t) && html`<${Opt} label=${L('Máx. de elementos por documento', 'Max. items per document')} tip=${L('Los documentos con más firmantes, instituciones o palabras clave que este número se dejan fuera de la red. Un trabajo de un gran consorcio, con cientos de firmantes, añadiría decenas de miles de enlaces iguales entre todos ellos y taparía el resto. Indícalo al presentar la figura.', 'Documents with more authors, institutions or keywords than this number are left out of the network. A paper by a large consortium, with hundreds of authors, would add tens of thousands of equal links among them all and bury the rest. Report it with the figure.')}><${Num} value=${o.maxPerDoc || 200} onCommit=${(v) => set('maxPerDoc', v || 200)} min=${2} max=${100000} /><//>
      ${info?.skipped > 0 && html`<${Note} kind="warn">${info.skipped === 1 ? L(`Un documento tiene más de ${fmt(info.cap)} elementos y no entra en la red.`, `One document has more than ${fmt(info.cap)} items and is left out of the network.`) : L(`${fmt(info.skipped)} documentos tienen más de ${fmt(info.cap)} elementos y no entran en la red.`, `${fmt(info.skipped)} documents have more than ${fmt(info.cap)} items and are left out of the network.`)} ${L('Sus firmantes cuentan menos documentos y menos enlaces aquí que en una tabla.', 'Their authors count fewer documents and fewer links here than in a table.')}<//>`}`}
    <${Opt} label=${L('Solo la componente principal', 'Main component only')} tip=${L('Deja el mayor grupo de nodos enlazados entre sí y retira los grupos sueltos y los nodos sin enlaces. Los clústeres, la disposición y las centralidades se calculan entonces sobre esa parte. Indícalo al presentar la figura.', 'Keeps the largest group of nodes linked to one another and removes loose groups and nodes with no links. Clusters, layout and centrality are then computed on that part. Report it with the figure.')}><${Switch} on=${!!o.giant} onChange=${(v) => update((x) => { x.opts.giant = v; x.opts.positions = null; })} /><//>
    ${info && html`<div class="small muted">${fmt(info.nodes)} ${L('nodos', 'nodes')} | ${fmt(info.links)} ${L('enlaces', 'links')}${info.giant && info.dropped
      ? L(` | componente principal, quedan fuera ${fmt(info.dropped)} nodos de otras ${fmt(info.components - 1)}`, ` | main component, ${fmt(info.dropped)} nodes of ${fmt(info.components - 1)} others left out`)
      : info.components > 1 ? ` | ${fmt(info.components)} ${L('componentes sin enlaces entre sí', 'components with no links between them')}` : info.components === 1 ? ` | ${L('una sola componente', 'a single component')}` : ''}${
      info.refDbs?.length ? ' | ' + L(`referencias de ${info.refDbs.map((d) => DBS[d]?.short).join(', ')}`, `references from ${info.refDbs.map((d) => DBS[d]?.short).join(', ')}`) : ''}</div>`}`;
}
/** A slider for the usual range and a box to type any value between min and top. */
function Slide({ value, onCommit, min = 0, max = 3, top = max, step = 0.05, fallback = 1, unit = '' }) {
  const [v, setV] = useState(value);
  useEffect(() => { setV(value); }, [value]);
  const commit = (x) => { const r = Math.max(min, Math.min(top, Math.round(x * 100) / 100)); setV(r); if (r !== value) onCommit(r); };
  return html`<span class="row" style="gap:6px">
    <input type="range" min=${min} max=${max} step=${step} value=${Math.min(max, v)} style="width:88px" onInput=${(e) => setV(+e.target.value)} onChange=${(e) => commit(+e.target.value)} />
    <${LazyInput} type="number" value=${v} min=${min} max=${top} step=${step} style="width:60px" onCommit=${(x) => commit(x == null || Number.isNaN(x) ? fallback : x)} />${unit && html`<span class="small muted">${unit}</span>`}</span>`;
}
/** Clusters, layout and what nodes show: one section each, below the data section. */
function NetworkSections({ view, set, lastOut, update, p }) {
  const o = view.opts; const lang = state.lang; const info = lastOut?.net;
  // options that move every node also forget the positions set by hand
  const move = (k, v) => update((x) => { x.opts[k] = v; x.opts.positions = null; });
  const layout = LAYOUTS[o.layout] ? o.layout : 'vos'; const algorithm = ALGORITHMS[o.algorithm] ? o.algorithm : 'leiden';
  const measures = [['occ', lastOut?.sizeTitle || L('Documentos', 'Documents')], ...Object.entries(CENTRALITY).map(([id, c]) => [id, inLang(c.label, lang)])];
  const clusters = isClusterUnit(o); const scatter = clusters && o.clusterView === 'scatter';
  const genderOk = view.level === 'authors' && !clusters;
  // pruning changes the network, and with it the clusters and the layout: it is said before doing it
  const askPrune = (v) => {
    if (v === (PRUNING[o.prune] ? o.prune : 'none')) return;
    if (v === 'none' || (PRUNING[o.prune] && o.prune !== 'none')) { move('prune', v); return; }
    openModal(() => html`<${Modal} size="slim" title=${L('Podar cambia la red', 'Pruning changes the network')}
        footer=${html`<button class="btn" onClick=${closeModal}>${L('Dejarla como está', 'Leave it as it is')}</button><div class="grow"></div><button class="btn primary" onClick=${() => { closeModal(); move('prune', v); }}>${L('Podar la red', 'Prune the network')}</button>`}>
      <div class="prose"><p>${L('Con la poda la red se queda solo con una parte de sus enlaces, y todo lo que sale de ellos se vuelve a calcular.', 'With pruning the network keeps only part of its links, and everything that comes out of them is worked out again.')}</p>
        <ul><li>${L('Los clústeres pueden cambiar, y con ellos sus nombres y sus colores.', 'The clusters may change, and with them their names and their colours.')}</li>
          <li>${L('Los nodos cambian de sitio, y se pierden los que hayas colocado a mano.', 'The nodes change place, and the ones you placed by hand are lost.')}</li>
          <li>${L('Las centralidades se miden sobre los enlaces que quedan.', 'Centrality is measured on the links that are left.')}</li></ul>
        <p class="small muted">${L('Se puede quitar cuando quieras, y la red vuelve a ser la de antes.', 'It can be taken away whenever you like, and the network goes back to what it was.')}</p></div><//>`);
  };
  return html`
    <${Acc} title=${L('Clústeres', 'Clusters')} icon="layers" badge=${info ? info.clusters : null} open=${true}>
      <${Opt} label=${L('Algoritmo', 'Algorithm')} tip=${tx(ALGORITHMS[algorithm].tip)}><${Seg} value=${algorithm} onChange=${(v) => set('algorithm', v)} options=${Object.entries(ALGORITHMS).map(([id, a]) => [id, inLang(a.label, lang)])} /><//>
      <${Opt} label=${L('Resolución', 'Resolution')} tip=${L('Cuanto más alta, más clústeres y más pequeños. Con 1 se obtiene la modularidad estándar y con 0, un clúster por cada componente de la red. El deslizador llega a 3 y en la casilla puedes escribir cualquier valor entre 0 y 10.', 'The higher, the more and smaller the clusters. 1 gives standard modularity and 0, one cluster per component of the network. The slider goes up to 3 and the box takes any value between 0 and 10.')}><${Slide} value=${o.resolution ?? 1} max=${3} top=${10} onCommit=${(v) => set('resolution', v)} /><//>
      <${Opt} label=${L('Tamaño mínimo', 'Minimum size')} tip=${L('Los clústeres con menos elementos se fusionan con el vecino con el que están más enlazados. Es un paso posterior, ajeno al algoritmo; los que no tienen enlaces con el resto se mantienen.', 'Clusters with fewer items are merged into the neighbour they are most linked to. This is a later step, not part of the algorithm; those with no links to the rest are kept.')}><${Num} value=${o.minCluster ?? info?.minCluster ?? 1} onCommit=${(v) => set('minCluster', v)} max=${500} /><//>
      <${Opt} label=${L('Arranques aleatorios', 'Random starts')} tip=${L('El algoritmo parte de un orden al azar; se repite este número de veces y se conserva la mejor partición.', 'The algorithm starts from a random order; it is repeated this many times and the best partition is kept.')}><${Num} value=${o.starts || 10} onCommit=${(v) => set('starts', v || 10)} max=${50} /><//>
      ${info && html`<div class="small" title=${L('Modularidad estándar de la partición (resolución 1, pesos originales de los enlaces), sea cual sea la función optimizada. Por encima de 0,3 suele indicar estructura de comunidades clara.', 'Standard modularity of the partition (resolution 1, original link weights), whatever function was optimised. Above 0.3 usually indicates clear community structure.')}><b class="num">Q = ${fmt(info.modularity, 3)}</b> <span class="muted">${L('modularidad', 'modularity')} | ${fmt(info.clusters)} ${L('clústeres', 'clusters')}${info.merged ? ` | ${fmt(info.merged)} ${info.merged === 1 ? L('fusionado por tamaño', 'merged by size') : L('fusionados por tamaño', 'merged by size')}` : ''}</span></div>`}
      ${!clusters && html`<${Opt} label=${L('Nombres sobre el mapa', 'Names on the map')} tip=${L('Escribe el nombre de cada clúster en medio de sus nodos.', 'Writes the name of each cluster in the middle of its nodes.')}><${Switch} on=${!!o.clusterLabels} onChange=${(v) => set('clusterLabels', v)} /><//>`}
      <${ClusterNames} view=${view} list=${lastOut?.clusters || []} update=${update} />
    <//>
    ${clusters && html`<${Acc} title=${L('Clústeres como unidad', 'Clusters as the unit')} icon="iScatter" open=${true}>
      <span class="small muted">${L('Cada clúster es ahora la unidad de análisis. Aquí decides cómo se resume lo que contiene y con qué indicadores se compara.', 'Each cluster is now the unit of analysis. Here you decide how what it holds is summarised and which indicators it is compared on.')}</span>
      <${Opt} label=${L('Valor de los nodos', 'Node value')} tip=${L('Cómo se resume el valor de los miembros de cada clúster.', 'How the values of the members of each cluster are summarised.')}><select class="select sm" value=${o.aggNodes || 'sum'} onChange=${(e) => set('aggNodes', e.target.value)}>${Object.entries(NODE_AGG).map(([id, l]) => html`<option value=${id}>${inLang(l, lang)}</option>`)}</select><//>
      ${!scatter && html`<${Opt} label=${L('Valor de los enlaces', 'Link value')} tip=${L('Cómo se resumen los enlaces que unen a los miembros de dos clústeres. Media y mediana se calculan sobre los enlaces existentes.', 'How the links joining the members of two clusters are summarised. Mean and median are taken over existing links.')}><select class="select sm" value=${o.aggEdges || 'sum'} onChange=${(e) => move('aggEdges', e.target.value)}>${Object.entries(EDGE_AGG).map(([id, l]) => html`<option value=${id}>${inLang(l, lang)}</option>`)}</select><//>`}
      ${scatter && [['clusterX', L('Eje X', 'X axis'), 'ext'], ['clusterY', L('Eje Y', 'Y axis'), 'dens'], ['clusterSize', L('Tamaño', 'Size'), 'members']].map(([k, label, def]) => { const cur = o[k] === 'none' && k === 'clusterSize' ? 'none' : CLUSTER_MEASURES[o[k]] ? o[k] : def;
        return html`<${Opt} key=${k} label=${label} tip=${tx(CLUSTER_MEASURES[cur]?.tip) || null}><select class="select sm" style="max-width:170px" value=${cur} onChange=${(e) => set(k, e.target.value)}>
          ${Object.entries(CLUSTER_MEASURES).map(([id, m]) => html`<option value=${id}>${inLang(m.label, lang)}</option>`)}${k === 'clusterSize' && html`<option value="none">${L('Todos iguales', 'All the same')}</option>`}</select><//>`; })}
      ${scatter && html`<span class="small muted">${L('Con centralidad y densidad es el diagrama estratégico del análisis de palabras asociadas (Callon, Courtial y Laville, 1991). Las líneas discontinuas son las medianas.', 'With centrality and density it is the strategic diagram of co-word analysis (Callon, Courtial & Laville, 1991). The dashed lines are the medians.')}</span>`}
      ${info?.aggregated && html`<div class="small muted">${fmt(info.shownNodes)} ${L('clústeres', 'clusters')}${scatter ? '' : ` | ${fmt(info.shownLinks)} ${L('enlaces entre clústeres', 'links between clusters')}`}</div>`}
    <//>`}
    ${!scatter && html`    <${Acc} title=${L('Disposición', 'Layout')} icon="network">
      <${Opt} label=${L('Algoritmo', 'Algorithm')}><select class="select sm" value=${layout} onChange=${(e) => move('layout', e.target.value)}>${Object.entries(LAYOUTS).map(([id, l]) => html`<option value=${id}>${inLang(l.label, lang)}</option>`)}</select><//>
      <span class="small muted">${tx(LAYOUTS[layout].tip)}${info?.components > 1 && !info.giant ? ' ' + L('Como la red tiene partes sin enlaces entre sí, cada una se dispone por separado y las menores se colocan alrededor de la mayor, de modo que la distancia entre partes no significa nada.', 'As the network has parts with no links between them, each one is laid out on its own and the smaller ones are placed around the largest, so the distance between parts means nothing.') : ''}</span>
      ${layout === 'fa2' && html`
        <${Opt} label=${L('Gravedad', 'Gravity')} tip=${L('Atrae los nodos hacia el centro; evita que los componentes sueltos se alejen.', 'Pulls nodes towards the centre; keeps loose components from drifting away.')}><${Num} value=${o.faGravity ?? 1} onCommit=${(v) => move('faGravity', v ?? 1)} min=${0} max=${50} step=${0.1} /><//>
        <${Opt} label=${L('Escala (repulsión)', 'Scaling (repulsion)')} tip=${L('Más alta = mapa más disperso. Si se deja vacío, 10 con menos de 100 nodos y 2 con más, como en Gephi.', 'Higher = sparser map. If left empty, 10 below 100 nodes and 2 above, as in Gephi.')}><${Num} value=${o.faScaling ?? ''} onCommit=${(v) => move('faScaling', v)} min=${0.1} max=${200} step=${0.1} /><//>
        <${Opt} label=${L('Modo LinLog', 'LinLog mode')} tip=${L('Atracción logarítmica, que da clústeres más compactos.', 'Logarithmic attraction, which gives tighter clusters.')}><${Switch} on=${!!o.faLinLog} onChange=${(v) => move('faLinLog', v)} /><//>
        <${Opt} label=${L('Gravedad fuerte', 'Strong gravity')}><${Switch} on=${!!o.faStrong} onChange=${(v) => move('faStrong', v)} /><//>`}
      <button class="btn sm" onClick=${() => update((x) => { x.opts.seed = (x.opts.seed || 1) + 1; x.opts.positions = null; })}><${Icon} name="refresh" size=${14} /> ${L('Recolocar el mapa', 'Re-run the layout')}</button>
    <//>
    <${Acc} title=${L('Nodos y centralidad', 'Nodes & centrality')} icon="iScatter">
      <${Opt} label=${L('Tamaño según', 'Size by')} tip=${tx(CENTRALITY[o.sizeBy]?.tip) || null}><select class="select sm" style="max-width:150px" value=${CENTRALITY[o.sizeBy] ? o.sizeBy : 'occ'} onChange=${(e) => set('sizeBy', e.target.value)}>${measures.map(([id, l]) => html`<option value=${id}>${l}</option>`)}</select><//>
      <${Opt} label=${L('Color', 'Colour')}><${Seg} value=${o.view || 'clusters'} onChange=${(v) => set('view', v)} options=${[['clusters', L('Clústeres', 'Clusters')], ['overlay', L('Indicador', 'Indicator')]]} /><//>
      ${o.view === 'overlay' && html`<${Opt} label=${L('Indicador', 'Indicator')} tip=${tx(CENTRALITY[o.overlay]?.tip) || null}><select class="select sm" style="max-width:150px" value=${o.overlay || 'meanYear'} onChange=${(e) => set('overlay', e.target.value)}>
        ${[['meanYear', L('Año medio', 'Mean year')], ['cpd', L('Citas por documento', 'Citations per document')], ...Object.entries(CENTRALITY).map(([id, c]) => [id, inLang(c.label, lang)])].map(([id, l]) => html`<option value=${id}>${l}</option>`)}
        ${genderOk && html`<option value="gender" disabled=${!(p?.gender > 0)}>${L('Género inferido', 'Inferred gender')}${p?.gender > 0 ? '' : L(' (sin inferir)', ' (not inferred)')}</option>`}</select><//>
        ${genderOk && !(p?.gender > 0) && html`<span class="small muted">${tx(NEED_GENDER)}</span>`}`}
      <${Opt} label=${L('Evitar que se solapen', 'Keep nodes from overlapping')} tip=${L('Separa los nodos que quedarían unos encima de otros, sin alejarlos de su sitio. Si lo desactivas, cada nodo queda exactamente donde lo pone la disposición, aunque tape a otro.', 'Moves apart the nodes that would sit on top of each other, without taking them far from their place. If you turn it off, each node stays exactly where the layout puts it, even if it covers another.')}><${Switch} on=${o.overlap !== true} onChange=${(v) => set('overlap', !v)} /><//>
      <${Opt} label=${L('Opacidad de los nodos', 'Node opacity')} tip=${L('Con nodos algo transparentes se ve lo que queda debajo, sean otros nodos o los enlaces.', 'With somewhat see-through nodes, what lies beneath shows, be it other nodes or the links.')}><${Slide} value=${Math.round((o.nodeOpacity ?? 1) * 100)} min=${15} max=${100} step=${5} unit="%" fallback=${100} onCommit=${(v) => set('nodeOpacity', v / 100)} /><//>
      <span class="small muted">${info?.directed
        ? L('Las centralidades se calculan sobre la red mostrada sin tener en cuenta la dirección de los enlaces y se incluyen al exportar los datos de la figura.', 'Centrality is computed on the network shown, leaving the direction of the links aside, and is included when exporting the figure data.')
        : L('Las centralidades se calculan sobre la red mostrada (no dirigida) y se incluyen al exportar los datos de la figura.', 'Centrality is computed on the network shown (undirected) and is included when exporting the figure data.')}</span>
    <//>
    <${Acc} title=${L('Enlaces', 'Links')} icon="link" badge=${info && info.drawnLinks < info.shownLinks ? fmt(info.drawnLinks) : null}>
      <${Opt} label=${L('Poda', 'Pruning')} tip=${L('Quita enlaces para que la red se lea. Pathfinder deja los caminos más fuertes. Un enlace se queda cuando ningún otro camino entre sus dos extremos es más fuerte que él, y la fuerza de un camino es la de su enlace más débil. Es la red PFNET(r = ∞, q = n − 1) de Schvaneveldt, Durso y Dearholt (1989). Los enlaces que pesan lo mismo se conservan todos, así que en redes con muchos empates quita poco. El árbol va más lejos y deja solo los enlaces imprescindibles para que todo siga unido, uno menos que nodos (Kruskal, 1956). En los dos casos ningún nodo queda suelto.', 'It removes links so that the network can be read. Pathfinder leaves the strongest paths. A link stays when no other path between its two ends is stronger than it, and the strength of a path is that of its weakest link. It is the PFNET(r = ∞, q = n − 1) network of Schvaneveldt, Durso and Dearholt (1989). Links that weigh the same are all kept, so in networks with many ties it removes little. The tree goes further and leaves only the links needed for everything to stay joined, one fewer than nodes (Kruskal, 1956). In both cases no node is cut off.')}>
        ${info?.directed ? html`<span class="small muted" style="text-align:right">${L('No aplica, todos los enlaces pesan lo mismo', 'Not applicable, every link weighs the same')}</span>`
          : html`<${Seg} value=${PRUNING[o.prune] ? o.prune : 'none'} onChange=${askPrune} options=${Object.entries(PRUNING).map(([id, x]) => [id, inLang(x.label, lang)])} />`}<//>
      ${info?.pruned != null && html`<${Note} kind="warn">${L(`La poda ha cambiado la red. Quedan ${fmt(info.pruned)} de sus ${fmt(info.links)} enlaces, y los clústeres, la disposición y las centralidades se han calculado con ellos.`, `Pruning has changed the network. ${fmt(info.pruned)} of its ${fmt(info.links)} links are left, and clusters, layout and centrality have been worked out with them.`)}${info.pruning === 'pathfinder' && info.pruned > info.links * 0.6 ? ' ' + L('Pathfinder conserva los enlaces que pesan lo mismo, y en esta red son muchos. El árbol poda más.', 'Pathfinder keeps the links that weigh the same, and in this network they are many. The tree prunes more.') : ''}<//>`}
      <${Opt} label=${L('Enlaces que se muestran', 'Links shown')} tip=${L('Qué parte de los enlaces se dibuja, empezando por los de más peso. Por defecto, todos. Con la poda, es la parte de los que quedan tras ella. No cambia los clústeres ni la disposición.', 'What share of the links is drawn, starting with the heaviest. All of them by default. With pruning, it is the share of those left after it. It changes neither the clusters nor the layout.')}><${Slide} value=${o.linkShare ?? 100} min=${1} max=${100} step=${1} unit="%" fallback=${100} onCommit=${(v) => set('linkShare', v)} /><//>
      ${info && info.drawnLinks < info.shownLinks && html`<span class="small muted">${L(`Se dibujan ${fmt(info.drawnLinks)} de los ${fmt(info.shownLinks)} enlaces, los de más peso.`, `${fmt(info.drawnLinks)} of the ${fmt(info.shownLinks)} links are drawn, the heaviest ones.`)}${info.drawnLinks >= info.maxLinks ? ' ' + L('Es el máximo que se puede dibujar con soltura.', 'It is the most that can be drawn smoothly.') : ''}</span>`}
      <${Opt} label=${L('Forma de los enlaces', 'Shape of the links')}><${Seg} value=${o.linkShape === 'straight' ? 'straight' : 'curve'} onChange=${(v) => set('linkShape', v)} options=${[['curve', L('Curvos', 'Curved')], ['straight', L('Rectos', 'Straight')]]} /><//>
      <span class="small muted">${L('Un clic en un enlace enseña debajo de la red qué hay detrás de él.', 'A click on a link shows under the network what is behind it.')}</span>
    <//>`}`;
}
/** Names of the clusters, to rename them: what is typed shows on the legend, the map and the data. */
function ClusterNames({ view, list, update }) {
  const [all, setAll] = useState(false);
  const names = view.opts.clusterNames || {}; const shown = all ? list : list.slice(0, 8);
  const rename = (key, text) => update((x) => { const n = { ...(x.opts.clusterNames || {}) }; if (text.trim()) n[key] = text.trim(); else delete n[key]; x.opts.clusterNames = n; });
  if (!list.length) return null;
  return html`<div class="field"><span title=${L('El nombre por defecto son sus dos elementos principales. Lo que escribas aquí lo sustituye en la leyenda, el mapa, el diagrama y los datos exportados. Déjalo vacío para volver al nombre por defecto.', 'The default name is its two main items. What you type here replaces it on the legend, the map, the diagram and the exported data. Leave it empty to go back to the default name.')}>${L('Nombres de los clústeres', 'Cluster names')}</span>
    <div class="col" style="gap:5px">${shown.map((c) => html`<div class="row" key=${c.key} style="gap:7px">
      <i style=${`width:9px;height:9px;flex:none;background:${c.color}`}></i>
      <${LazyInput} cls="input sm grow" value=${names[c.key] || ''} placeholder=${c.name} onCommit=${(v) => rename(c.key, v)} />
      <span class="num small muted" style="width:28px;text-align:right" title=${L('Elementos del clúster', 'Items in the cluster')}>${fmt(c.size)}</span></div>`)}</div>
    ${list.length > 8 && html`<a class="small" onClick=${() => setAll(!all)}>${all ? L('Ver solo los 8 mayores', 'Show only the 8 largest') : L(`Ver los ${list.length}`, `Show all ${list.length}`)}</a>`}</div>`;
}
function MapOptions({ view, set }) {
  const o = view.opts;
  return html`
    <${Opt} label=${L('Encuadre', 'Region')}><select class="select sm" value=${o.region || 'world'} onChange=${(e) => set('region', e.target.value)}>
      ${[['world', L('Mundo', 'World')], ['europe', L('Europa', 'Europe')], ['americas', L('América', 'Americas')], ['asia', L('Asia y Oceanía', 'Asia & Oceania')], ['africa', L('África', 'Africa')], ['data', L('Ajustar a los datos', 'Fit to data')]].map(([id, l]) => html`<option value=${id}>${l}</option>`)}</select><//>
    <${Opt} label=${L('Proyección', 'Projection')}><select class="select sm" value=${o.projection || 'naturalEarth'} onChange=${(e) => set('projection', e.target.value)}>
      ${[['naturalEarth', 'Natural Earth'], ['equalEarth', 'Equal Earth'], ['mercator', 'Mercator']].map(([id, l]) => html`<option value=${id}>${l}</option>`)}</select><//>
    ${view.type === 'mapFlows' && html`<${Opt} label=${L('Mín. de colaboraciones', 'Min. collaborations')}><${Num} value=${o.minLinks || 2} onCommit=${(v) => set('minLinks', v || 1)} max=${10000} /><//>
      <${Opt} label=${L('Máx. de arcos', 'Max. arcs')}><${Num} value=${o.maxLinks || 60} onCommit=${(v) => set('maxLinks', v || 60)} max=${500} /><//>`}
    ${view.type === 'mapChoro' && html`<${Opt} label=${L('Escala del color', 'Colour scale')}><${Seg} value=${o.scale || 'linear'} onChange=${(v) => set('scale', v)} options=${[['linear', L('Lineal', 'Linear')], ['log', 'Log'], ['quantile', L('Cuantiles', 'Quantiles')]]} /><//>`}`;
}

/* =================== tips =================== */
function Tips({ ws, view, onClose }) {
  const t = TYPES[view.type]; const warn = [];
  const cy = new Date().getFullYear(); const f = view.filters || {};
  if ((view.family === 'trend' || view.type === 'slope') && ws.records.some((r) => r.year >= cy) && !(f.yearTo != null && f.yearTo < cy)) warn.push(L(`Tus datos incluyen ${cy}, un año incompleto. Considera cerrar el periodo en ${cy - 1} (Datos → Periodo).`, `Your data include ${cy}, an incomplete year. Consider ending the period at ${cy - 1} (Data → Period).`));
  const usesCites = measuresUsed(view).some((v) => RAW_CITES.includes(v));
  if (usesCites && new Set(ws.records.flatMap((r) => r.db)).size > 1) warn.push(L('Las «Citas» combinan varias bases de datos según tu prioridad. Para comparar con rigor usa las de una sola base (Citas WoS, Citas Scopus…).', '"Citations" combine several databases following your priority. For rigorous comparison use those of a single database (WoS citations, Scopus citations…).'));
  if (usesCites) warn.push(L('Las citas en bruto no son comparables entre áreas ni entre años, porque los trabajos antiguos y los de campos que citan mucho siempre salen favorecidos.', 'Raw citations are not comparable across fields or years, because older works and those in high-citation fields always come out ahead.'));
  if (comparesPeople(view)) warn.push(L('Contar documentos o citas por autor describe actividad dentro de este conjunto. Por sí solo no mide calidad ni impacto.', 'Counting documents or citations per author describes activity within this dataset. On its own it measures neither quality nor impact.'));
  if ((view.level === 'institutions' || view.enc.split === 'institutions') && ['lollipop', 'barRank', 'tableRank', 'timeBump'].includes(view.type)) warn.push(L('Una lista ordenada de instituciones describe este conjunto y depende de su tamaño y de la cobertura de la base de datos. No la traslades a la evaluación de personas, equipos o unidades.', 'An ordered list of institutions describes this dataset and depends on its size and on database coverage. Do not carry it over to the assessment of people, teams or units.'));
  if (usesGender(view)) {
    const sh = ws.genderInfo?.stats?.ships; const tot = sh ? sh.F + sh.M + sh.U : 0;
    warn.push(L('El género es una inferencia estadística a partir del nombre de pila. Es binaria, tiene errores desiguales según el origen de los nombres y no ve a quien firma con iniciales. Sirve para describir conjuntos, no a personas concretas.', 'Gender is a statistical inference from the given name. It is binary, has uneven errors across name origins and is blind to authors signing with initials. It describes sets, not individual people.'));
    if (tot) warn.push(L(`En este conjunto, el ${Math.round((sh.U / tot) * 100)} % de las autorías queda sin género determinado. Indícalo junto a la figura, porque cuanto mayor es, menos fiable resulta la comparación.`, `In this dataset, ${Math.round((sh.U / tot) * 100)}% of authorships have no determined gender. State it with the figure, because the higher it is, the less reliable the comparison.`));
  }
  return html`<div class="tips" style="margin-bottom:14px">
    <h3><${Icon} name="bulb" size=${17} /> ${L('Consejos para', 'Tips for')} «${tx(t.label)}»<span class="grow"></span><a onClick=${onClose} style="color:inherit;display:inline-flex"><${Icon} name="x" size=${15} /></a></h3>
    <div>${tx(t.desc)}</div>
    <ul>${t.tips.map((x, i) => html`<li key=${i}>${tx(x)}</li>`)}${warn.map((x, i) => html`<li key=${'w' + i}><b>${x}</b></li>`)}</ul>
  </div>`;
}

/* =================== what is behind a link =================== */
/** The small window under a network that tells what a link stands for. */
function LinkPanel({ ev, onClose }) {
  const lang = state.lang; const [all, setAll] = useState(false);
  const n = ev.total; const shown = all ? ev.rows : ev.rows.slice(0, 60); const one = n === 1;
  const what = ev.kind === 'pairs' ? (one ? L('enlace entre elementos de los dos clústeres', 'link between items of the two clusters') : L('enlaces entre elementos de los dos clústeres', 'links between items of the two clusters'))
    : ev.kind === 'citation' ? ''
    : ev.kind === 'refs' ? (ev.level === 'documents' ? (one ? L('referencia que citan los dos', 'reference cited by both') : L('referencias que citan los dos', 'references cited by both')) : (one ? L('referencia que comparten sus documentos', 'reference shared by their documents') : L('referencias que comparten sus documentos', 'references shared by their documents')))
    : ev.type === 'netCocit' ? (one ? L('documento del conjunto que los cita juntos', 'document of the dataset citing them together') : L('documentos del conjunto que los citan juntos', 'documents of the dataset citing them together'))
    : ev.type === 'netCollab' ? (one ? L('documento firmado en común', 'document signed together') : L('documentos firmados en común', 'documents signed together'))
    : (one ? L('documento en el que coinciden', 'document where they meet') : L('documentos en los que coinciden', 'documents where they meet'));
  const doc = (r, tag) => html`<div class="lp-row" key=${(tag || '') + r.id}>
    ${tag && html`<span class="lp-tag">${tag}</span>`}
    <div class="grow" style="min-width:0"><div class="lp-title">${r.title}</div>
      <div class="lp-sub">${[r.by, r.year, r.source].filter(Boolean).join(' | ')}</div></div>
    ${r.cites != null && html`<span class="num small muted" title=${L('Citas', 'Citations')}>${fmt(r.cites)}</span>`}
    ${r.doi && html`<a class="lp-doi" title=${'https://doi.org/' + r.doi} onClick=${() => openExternal('https://doi.org/' + r.doi)}><${Icon} name="external" size=${13} /></a>`}</div>`;
  return html`<div class="link-panel" onClick=${(e) => e.stopPropagation()}>
    <div class="lp-head">
      <div class="grow" style="min-width:0"><div class="lp-ends ellipsis"><b>${ev.a}</b><span class="faint">${ev.directed && !ev.clusters ? L(' cita a ', ' cites ') : ' | '}</span><b>${ev.b}</b></div>
        <div class="small muted">${ev.kind === 'citation' ? L('El primero tiene al segundo en su lista de referencias.', 'The first has the second in its reference list.') : html`<span class="num">${fmt(n)}</span> ${what}`}${
          ev.kind !== 'citation' && ev.weight != null && Math.abs(ev.weight - n) > 1e-9 && html` | ${ev.weightLabel} <span class="num">${fmt(ev.weight, Number.isInteger(ev.weight) ? 0 : 2)}</span>`}</div></div>
      <button class="btn ghost sm icon" onClick=${onClose} aria-label=${L('Cerrar', 'Close')}><${Icon} name="x" size=${14} /></button>
    </div>
    <div class="lp-list">
      ${ev.kind === 'citation' && ev.rows.map((r, i) => doc(r, i === 0 ? L('Cita', 'Citing') : L('Citado', 'Cited')))}
      ${ev.kind === 'docs' && shown.map((r) => doc(r))}
      ${ev.kind === 'refs' && shown.map((r, i) => html`<div class="lp-row" key=${i}><div class="grow lp-title" style="font-weight:400">${r.label}</div>${r.n > 1 && html`<span class="num small muted" title=${L('Pares de documentos que la comparten', 'Pairs of documents sharing it')}>${fmt(r.n)}</span>`}</div>`)}
      ${ev.kind === 'pairs' && shown.map((r, i) => html`<div class="lp-row" key=${i}><div class="grow lp-title" style="font-weight:400">${r.a}<span class="faint"> | </span>${r.b}</div><span class="num small muted">${fmt(r.w, Number.isInteger(r.w) ? 0 : 2)}</span></div>`)}
      ${!n && html`<div class="small muted" style="padding:8px 0">${L('No se ha encontrado en los registros qué hay detrás de este enlace.', 'What is behind this link could not be found in the records.')}</div>`}
      ${n > shown.length && html`<a class="small" style="display:inline-block;margin:6px 0" onClick=${() => setAll(true)}>${L(`Ver los ${fmt(n)}`, `Show all ${fmt(n)}`)}</a>`}
    </div>
  </div>`;
}

/* =================== the builder =================== */
const measureOf = (id) => MEASURES[id] || DOC_MEASURES[id] || null;

export function VizTab({ ws, view, onBack, tipsOpen = false }) {
  const p = useProfile(ws); const lang = state.lang;
  const [optsOpen, setOptsOpen] = useState(true);
  const [tips, setTips] = useState(tipsOpen);
  const [annotate, setAnnotate] = useState(false); const [, setDrawn] = useState(0);
  const [titled, setTitled] = useState('');   // the zones whose title the figure itself writes, on its axes
  const [link, setLink] = useState(null);
  const canvas = useRef(null);
  const t = TYPES[view.type]; const fam = FAMILIES[view.family];
  const update = (fn) => { fn(view); touchView(ws, view); setState({}); };
  const options = useMemo(() => Object.fromEntries(t.slots.map((s) => [slotKey(s), slotOptions(s, view, ws, p, lang)])), [view.type, view.level, ws.dataVersion, lang]);
  const optsOf = (s) => options[slotKey(s)] || [];
  // the detail of a link belongs to the drawing it was asked on
  useEffect(() => { setLink(null); }, [view.id, view.rev, ws.dataVersion, lang]);

  const assign = (slot, id) => update((v) => {
    if (slot.kind === 'level') {
      v.level = id;
      // keep only encodings that still make sense for the new level
      for (const s of TYPES[v.type].slots) {
        if (s.kind === 'level' || s.kind === 'split') continue;
        const ok = slotOptions(s, v, ws, p, lang).filter((o) => !o.off);
        if (s.kind === 'columns') { if (v.opts.columns?.length) v.opts.columns = v.opts.columns.filter((c) => ok.some((o) => o.id === c)); continue; }
        if (!ok.some((o) => o.id === v.enc[s.id])) v.enc[s.id] = null;
      }
      v.opts.manualLabels = []; if (v.opts.labels === 'manual') v.opts.labels = 'auto'; v.opts.positions = null;
    } else if (slot.whole) { v.enc[slot.id] = id === WHOLE ? null : id; v.whole = !!id; }   // the whole dataset is a choice too
    else v.enc[slot.id] = id;
  });
  const changeType = (e) => openMenu(e.currentTarget, typesOf(view.family).map((x) => { const a = availability(x.id, p); return { label: tx(x.label), hint: a.ok ? null : tx(a.why), off: !a.ok, on: x.id === view.type,
    onClick: () => update((v) => {
      // the new chart keeps what was already chosen and still fits; nothing else is placed, only proposed
      const fresh = blankView(newView(x.id, p)); const had = { ...v.enc }; const hadColumns = v.opts.columns; const hadShow = v.opts.colShow;
      const wasWhole = TYPES[v.type].slots.some((s) => s.whole && slotValue(v, s) === WHOLE);
      v.type = x.id; v.proposal = fresh.proposal;
      v.level = v.level && slotOptions({ kind: 'level' }, { ...v, type: x.id }, ws, p, lang).some((o) => o.id === v.level && !o.off) ? v.level : fresh.level;
      v.enc = { ...fresh.enc };
      for (const s of TYPES[x.id].slots) if (s.kind !== 'level' && s.kind !== 'columns' && had[s.id] && slotOptions(s, v, ws, p, lang).some((o) => o.id === had[s.id] && !o.off)) v.enc[s.id] = had[s.id];
      if (TYPES[x.id].slots.some((s) => s.whole)) v.whole = wasWhole; else delete v.whole;
      v.opts = { ...fresh.opts, ...v.opts, positions: null }; if (x.id === 'tableRank') { v.opts.columns = hadColumns?.length ? hadColumns : []; v.opts.colShow = hadShow || fresh.opts.colShow; }
    }) }; }), { width: 300 });
  const addAnnotation = ({ fx, fy }) => { update((v) => { v.opts.annotations = [...(v.opts.annotations || []), { id: 'a' + Date.now().toString(36), fx, fy, tx: Math.min(0.8, fx + 0.06), ty: Math.max(0.06, fy - 0.12), text: L('Nota', 'Note') }]; }); setAnnotate(false); setOptsOpen(true); };
  const exportAs = async (kind, asSeen = false) => {
    if (!canvas.current?.svg) return;
    const node = state.theme === 'dark' && !asSeen ? canvas.redraw('light') : canvas.current.svg;
    const name = slug(view.name || view.opts.title || viewTitle(view)); const dir = ws.dir ? joinPath(ws.dir, 'exports') : null;
    // the method note travels with the figure unless the box in the menu has been unticked
    const also = prefs.get('exportNote', true) ? { suffix: L('-metodo', '-method') + '.md', data: methodNote(ws, view, { lang, version: appVersion, out: canvas.current }) } : null;
    try {
      if (kind === 'svg') await saveFile({ name: name + '.svg', mime: 'image/svg+xml', data: svgString(node), dir, also });
      else if (kind === 'csv') await saveFile({ name: name + '.csv', mime: 'text/csv', data: '﻿' + (canvas.current.csv?.() || ''), dir, also });
      else await saveFile({ name: name + '.png', mime: 'image/png', data: await svgToPng(node, kind === 'png4' ? 4 : 2), dir, also });
      toast(also ? L('Figura exportada con su ficha de método', 'Figure exported with its method note') : L('Figura exportada', 'Figure exported'));
    } catch (e) {
      const msg = String(e.message || e);
      if (/companion-failed/.test(msg)) toast(L('Figura exportada, pero no se pudo guardar la ficha de método', 'Figure exported, but the method note could not be saved'), 'err');
      else if (!/cancel/i.test(msg)) toast(L('No se pudo exportar. ', 'Export failed. ') + msg, 'err');
    }
  };
  const exportMenu = (anchor) => { const withNote = prefs.get('exportNote', true); openMenu(anchor, [
    ...(state.theme === 'dark' ? [{ head: L('Sobre fondo claro, lista para publicar', 'On a light background, ready to publish') }] : []),
    { label: 'SVG', hint: L('Vectorial, editable en Illustrator o Inkscape', 'Vector, editable in Illustrator or Inkscape'), icon: 'image', onClick: () => exportAs('svg') },
    { label: 'PNG', hint: L('Imagen a doble resolución', 'Image at double resolution'), icon: 'image', onClick: () => exportAs('png') },
    { label: L('PNG para imprenta', 'PNG for print'), hint: L('Cuádruple resolución (≈300 ppp)', 'Quadruple resolution (≈300 dpi)'), icon: 'image', onClick: () => exportAs('png4') },
    ...(state.theme === 'dark' ? [{ sep: true }, { label: L('PNG tal como se ve', 'PNG as displayed'), hint: L('Sobre fondo oscuro', 'On a dark background'), icon: 'moon', onClick: () => exportAs('png', true) }] : []),
    ...(canvas.current?.csv ? [{ sep: true }, { label: L('Datos de la figura (CSV)', 'Figure data (CSV)'), icon: 'table', onClick: () => exportAs('csv') }] : []),
    { sep: true }, { label: L('Acompañar con la ficha de método', 'Add the method note'), hint: L('Un texto con las fuentes, los indicadores, el método y los límites, guardado junto a la figura', 'A text with the sources, indicators, method and limits, saved next to the figure'), icon: withNote ? 'boxOn' : 'boxOff', keep: true, onClick: () => { prefs.set('exportNote', !withNote); exportMenu(anchor); } },
  ], { right: true, width: 320 }); };

  // responsible use: who is being compared, what the analysis is for, and raw citations
  const people = comparesPeople(view); const assess = ws.use === 'assess';
  const rawCites = comparesOnRawCites(view) && !view.opts.rawCitesOk;
  const accepts = (s, id) => slotOptions(s, view, ws, p, lang).some((x) => x.id === id && !x.off);
  const toNormalised = () => update((v) => { if (!useNormalised(v, TYPES[v.type].slots, accepts)) v.opts.rawCitesOk = true; });
  const keepRaw = () => update((v) => { v.opts.rawCitesOk = true; });

  /* ---- what the figure is made of: its level first, then the indicators in their spaces ---- */
  const given = givenBy(view); const val = (s) => slotValue(view, s);
  const inLayer = (id) => t.slots.filter((s) => layerOf(s) === id);
  const levelSlot = inLayer('level')[0] || null; const measureSlots = inLayer('measure'); const extraSlots = inLayer('extra');
  const columnsSlot = measureSlots.find((s) => s.kind === 'columns') || null;
  const levelDone = levelSlot ? !!val(levelSlot) : true;
  const lacking = missingSlots(view); const building = lacking.length > 0; const unitClusters = isClusterUnit(view.opts);
  const piling = !!levelSlot && !levelDone;      // nothing else is offered until the figure has its level
  const [dim, setDim] = useState(null);        // the dimension whose indicators are unfolded in the list
  const [open, setOpen] = useState({});        // parts of the list opened or closed by hand
  useEffect(() => { setDim(null); setOpen({}); }, [view.id, view.type]);
  const placed = t.slots.flatMap((s) => (s.kind === 'columns' ? tableColumns(view).map((c) => c.id) : s.kind === 'level' || s.kind === 'split' ? [] : [val(s)])).filter((id) => id && measureOf(id) && !DIMS[id]);
  const dimsUsed = [...new Set(placed.map((id) => measureOf(id).dim))];
  // every indicator some zone of the chart takes, once, and the dimensions they belong to
  const measures = useMemo(() => { const seen = new Set(); const out = []; for (const s of t.slots) for (const o of optsOf(s)) if (o.kind === 'measure' && !seen.has(o.id)) { seen.add(o.id); out.push(o); } return out; }, [options]);
  const dims = Object.entries(DIMENSIONS).map(([id, D]) => { const all = measures.filter((o) => o.dim === id); return { id, D, n: all.filter((o) => !o.off).length, any: all.length > 0 }; });
  const inUse = new Set([...Object.values(view.enc || {}), ...(view.opts.columns || [])].filter(Boolean));
  const takes = (s, id) => optsOf(s).some((o) => o.id === id && !o.off);
  // a click on a field of the list puts it in the space that waits for it; where to change one that is taken is said by dragging
  const pick = (slot, id) => assign(slot, slotValue(view, slot) === id && !slotNeeded(slot) ? null : id);
  const pickMeasure = (id) => {
    if (columnsSlot) { update((v) => { const list = tableColumns(v); writeColumns(v, list.some((c) => c.id === id) ? list.filter((c) => c.id !== id) : [...list, { id, as: 'num', value: true }]); }); return; }
    const fit = t.slots.filter((s) => s.kind !== 'level' && s.kind !== 'split' && takes(s, id)); const holder = fit.find((s) => val(s) === id);
    if (holder) { if (!slotNeeded(holder)) assign(holder, null); return; }
    const to = fit.find((s) => slotNeeded(s) && !val(s)) || fit.find((s) => !val(s));
    if (to) assign(to, id); else toast(L('Los espacios donde encaja ya están ocupados. Arrástralo al que quieras cambiar.', 'The spaces it fits are already taken. Drag it onto the one you want to change.'));
  };
  const proposedColumns = (view.proposal?.columns || []).filter((id) => MEASURES[id] && measureOk(id, p));
  const fill = () => update((v) => {
    const pr = v.proposal || {}; const free = (sl) => slotOptions(sl, v, ws, p, lang).filter((o) => !o.off);
    for (const sl of TYPES[v.type].slots) {
      if (slotValue(v, sl)) continue; const ok = free(sl);
      if (sl.kind === 'level') { v.level = ok.some((o) => o.id === pr.level) ? pr.level : ok[0]?.id || null; continue; }
      if (sl.kind === 'columns') { const ids = (proposedColumns.length ? proposedColumns : ['docs']).filter((id) => ok.some((o) => o.id === id)); writeColumns(v, ids.map((id, i) => ({ id, as: i === 0 ? 'bar' : 'num', value: true }))); continue; }
      const want = pr.enc?.[sl.id];
      if (ok.some((o) => o.id === want)) v.enc[sl.id] = want; else if (sl.whole) v.whole = true; else if (sl.required) v.enc[sl.id] = ok[0]?.id || null;
    }
  });
  // what is proposed for each zone that is still empty: shown, and placed only if the user asks
  const proposals = t.slots.filter((sl) => sl.kind !== 'columns' && !val(sl)).map((sl) => ({ sl, id: suggestionFor(view, sl, optsOf(sl)) })).filter((x) => x.id);
  const canFill = proposals.length > 0 || (columnsSlot && !val(columnsSlot) && proposedColumns.length > 0);
  const at = (where) => t.slots.filter((s) => s.place === where);
  const fixed = fixedAxes(view); const fixedAt = (where) => fixed.filter((x) => x.place === where);
  // once the figure is drawn, what goes on an axis is changed from the title of that axis, in the
  // figure itself, so its zone does not stand beside it any more. Zones the figure writes no title
  // for go to the row above it, and the optional ones that are empty are offered under it.
  const idOf = (sl) => (sl.kind === 'level' ? 'level' : sl.id); const inFigure = new Set(titled.split(',').filter(Boolean));
  const onFigure = (sl) => !building && inFigure.has(idOf(sl));
  const optional = (sl) => !slotNeeded(sl) && !val(sl) && sl.kind !== 'columns';
  const topZones = building ? at('top') : t.slots.filter((sl) => sl.place !== 'legend' && !onFigure(sl) && !optional(sl));
  const legendZones = building ? at('legend') : at('legend').filter((sl) => !optional(sl));
  const offered = building ? [] : t.slots.filter((sl) => optional(sl) && !onFigure(sl));
  const axisName = (a) => (a === 'x' ? L('Eje X', 'X axis') : L('Eje Y', 'Y axis'));
  const slotOfId = (id) => t.slots.find((sl) => idOf(sl) === id);
  const openFromFigure = (id, node) => { const sl = slotOfId(id); if (sl) openSlotMenu(node, sl, view, optsOf(sl), assign, `${axisName(node.getAttribute('data-axis'))}, ${(sl.kind === 'level' ? L('nivel de análisis', 'level of analysis') : L('indicador', 'indicator'))}`); };
  const slotTip = (id, axis) => { const sl = slotOfId(id); if (!sl) return null; return { title: axisName(axis), sub: sl.kind === 'level' ? L('Nivel de análisis', 'Level of analysis') : L('Indicador', 'Indicator'), rows: [[L('Clic para cambiarlo', 'Click to change it'), '']] }; };
  const canSwap = !building && (view.type === 'scatter' || view.type === 'timeBars');
  const swapAxes = () => update((v) => {
    if (v.type === 'timeBars') { v.opts.flip = !v.opts.flip; return; }
    const o = v.opts; [v.enc.x, v.enc.y] = [v.enc.y, v.enc.x]; [o.logX, o.logY] = [o.logY, o.logX]; [o.xMin, o.yMin] = [o.yMin, o.xMin]; [o.xMax, o.yMax] = [o.yMax, o.xMax];
    o.refLines = (o.refLines || []).map((r) => ({ ...r, axis: r.axis === 'x' ? 'y' : 'x' }));
  });
  // while the figure is being built its empty zones are large spaces, each where the chart draws what it holds
  const zoneOf = (s, extra = {}) => (s.kind === 'columns'
    ? html`<${ColumnsShelf} key=${slotKey(s)} slot=${s} view=${view} options=${optsOf(s)} update=${update} big=${building} ...${extra} />`
    : html`<${Shelf} key=${slotKey(s)} slot=${s} view=${view} options=${optsOf(s)} onAssign=${assign} big=${building} ...${extra} />`);

  /* ---- the list at the left: the level, then the indicators by dimension and what breaks the figure down ---- */
  const chips = (list, on, hint, onPick) => list.map((o) => html`<${Chip} key=${o.kind + o.id} opt=${o} on=${on(o)} hint=${hint(o)} onPick=${onPick} />`);
  const grouped = (list, slot) => { const g = byLevelGroup(list, lang); const draw = (items) => chips(items, (o) => val(slot) === o.id, (o) => suggestionFor(view, slot, optsOf(slot)) === o.id, (o) => pick(slot, o.id));
    return g.length > 1 ? g.map((x) => html`${x.label && html`<div class="f-sub" key=${x.group}>${x.label}</div>`}${draw(x.items)}`) : draw(list); };
  const suggested = new Set(proposals.filter((x) => x.sl.kind !== 'level' && x.sl.kind !== 'split').map((x) => x.id)); for (const id of (columnsSlot && !val(columnsSlot) ? proposedColumns : [])) suggested.add(id);
  const measureChips = (list) => byCategory(list).map((c) => html`${c.cat && html`<div class="f-sub" key=${c.cat}>${tx(MEASURE_CATS[c.cat].label)}</div>`}${chips(c.items, (o) => inUse.has(o.id), (o) => suggested.has(o.id), (o) => pickMeasure(o.id))}`);
  const lockWhy = L('Antes hay que elegir el nivel de análisis.', 'The level of analysis comes first.');
  const isOpen = (id) => open[id] ?? (id === 'level' ? piling : true);
  const part = (id, title, value, body, { locked = false, now = false } = {}) => html`<div class=${'lstep' + (locked ? ' locked' : now ? ' active' : '')}>
    <button class=${'lstep-head' + (locked ? ' locked' : '')} onClick=${() => { if (!locked) setOpen({ ...open, [id]: !isOpen(id) }); }} title=${locked ? lockWhy : null} aria-expanded=${!locked && isOpen(id) ? 'true' : 'false'}>
      <span class="grow" style="min-width:0"><span class="lname">${title}</span>${value && html`<span class="lval ellipsis">${value}</span>`}</span>
      ${!locked && html`<${Icon} name=${isOpen(id) ? 'chevU' : 'chevD'} size=${12} style="color:var(--ink-3);flex:none" />`}</button>
    ${!locked && isOpen(id) && html`<div class="lstep-body">${body}</div>`}</div>`;
  const givenLine = (text, why) => html`<div class="lgiven"><b>${text}</b><span>${why || L('lo pone el gráfico', 'set by the chart')}</span></div>`;
  const levelValue = levelSlot ? (val(levelSlot) ? fieldLabel(val(levelSlot)) : null) : given.level ? levelLabel(given.level) : null;
  const extraLists = extraSlots.filter((s) => optsOf(s).some((o) => o.kind !== 'measure') || s.kind === 'split');
  const extraValue = extraSlots.map((s) => val(s)).filter(Boolean).map((id) => fieldLabel(id)).join(', ') || null;
  const fields = html`<aside class="b-fields" data-help="b-fields">
    <div class="lsteps-intro">${L('Primero, el nivel de análisis. Después, cada indicador a su espacio.', 'First, the level of analysis. Then, each indicator to its space.')}</div>
    ${part('level', L('Nivel de análisis', 'Level of analysis'), levelValue, html`
      <div class="f-what">${L('De quién o de qué habla la figura. Dentro de cada grupo van del que más reúne al más fino.', 'Who or what the figure is about. Within each group they go from the one that gathers most to the finest.')}</div>
      ${levelSlot ? grouped(optsOf(levelSlot), levelSlot) : givenLine(levelValue)}`, { now: piling })}
    ${part('measure', L('Indicadores', 'Indicators'), placed.length ? placed.map((id) => fieldLabel(id)).join(', ') : !measures.length && given.measure ? tx(given.measure.label) : null, !measures.length
      ? givenLine(given.measure ? tx(given.measure.label) : '—', given.measure?.dim ? L(`lo pone el gráfico, y es de ${tx(DIMENSIONS[given.measure.dim].label).toLowerCase()}`, `set by the chart, and it belongs to ${tx(DIMENSIONS[given.measure.dim].label).toLowerCase()}`) : null)
      : html`<div class="f-what">${columnsSlot ? L('Abre una dimensión y marca sus indicadores, o arrástralos a las columnas. Cada uno es una columna.', 'Open a dimension and tick its indicators, or drag them to the columns. Each one is a column.') : L('Abre una dimensión y arrastra sus indicadores al espacio del gráfico que les toca.', 'Open a dimension and drag its indicators to the space of the chart they belong to.')}</div>
        <div class="dims">${dims.map(({ id, D, n, any }) => { const on = dim === id; const used = dimsUsed.includes(id); return html`<button key=${id} data-dim=${id} class=${'dimrow' + (on ? ' on' : '') + (n ? '' : ' off')} aria-disabled=${n ? null : 'true'} aria-expanded=${on ? 'true' : 'false'} onClick=${() => n && setDim(on ? null : id)}
            title=${tx(D.desc) + (n ? '' : ' ' + (D.off ? tx(D.off) : any ? L('Faltan los datos que necesitan sus indicadores.', 'The data its indicators need are missing.') : L('Este gráfico no admite indicadores de esta dimensión.', 'This chart takes no indicators of this dimension.')))}>
            <${Icon} name=${D.icon} size=${14} /><span class="grow ellipsis">${tx(D.label)}</span>${used && html`<i class="used" title=${L('Hay un indicador suyo en la figura', 'One of its indicators is in the figure')}></i>`}<span class="num">${n || '—'}</span><${Icon} name=${on ? 'chevU' : 'chevD'} size=${11} /></button>
          ${on && html`<div class="dim-items">${measureChips(measures.filter((o) => o.dim === id))}</div>`}`; })}</div>`, { locked: piling, now: !piling && building && measureSlots.some((s) => !val(s)) })}
    ${extraSlots.length > 0 && part('extra', L('Desglose y color', 'Breakdown & colour'), extraValue, html`
      <div class="f-what">${L('En qué se divide la figura o qué rasgo le da color. Arrástralo a su espacio.', 'What the figure is broken down by, or which trait colours it. Drag it to its space.')}${extraSlots.some((s) => optsOf(s).some((o) => o.kind === 'measure')) ? ' ' + L('El tamaño y el color también admiten un indicador de la lista de arriba.', 'Size and colour also take an indicator of the list above.') : ''}</div>
      ${extraLists.map((s) => { const o = optsOf(s).filter((x) => x.kind !== 'measure'); return html`<div class="f-zone" key=${slotKey(s)}>${tx(s.label)}${slotNeeded(s) && !val(s) ? html` <span class="faint">${L('falta', 'missing')}</span>` : ''}</div>
        ${o.length ? html`${grouped(o.filter((x) => x.kind === 'level'), s)}${chips(o.filter((x) => x.kind === 'dim'), (x) => val(s) === x.id, (x) => suggestionFor(view, s, optsOf(s)) === x.id, (x) => pick(s, x.id))}` : html`<div class="f-what wait">${L('No hay atributos para este nivel.', 'There are no attributes for this level.')}</div>`}`; })}`, { locked: piling, now: !piling && building && !measureSlots.some((s) => !val(s)) })}
  </aside>`;

  // while a field is dragged over a finished figure, the zones that take it show as places to drop it
  const dropZones = !building && state.dragKind && dragging ? t.slots.filter((sl) => optsOf(sl).some((o) => o.id === dragging.id && !o.off)) : null;
  const dropInto = (sl) => { if (!dragging) return; if (sl.kind === 'columns') update((v) => { const list = tableColumns(v); if (!list.some((c) => c.id === dragging.id)) writeColumns(v, [...list, { id: dragging.id, as: 'num', value: true }]); }); else assign(sl, dragging.id); };
  const stillNeeded = lacking.map((s) => tx(s.label));

  return html`<div class="builder grow">
    ${fields}
    <div class="b-center">
      <div class="b-bar">
        ${onBack && html`<button class="btn ghost sm" onClick=${onBack}><${Icon} name="arrowL" size=${15} /></button>`}
        <span class="row muted small" style="gap:7px"><${Icon} name=${fam.icon} size=${15} />${tx(fam.label)}</span>
        <span class="faint">/</span>
        <button class="btn sm" data-help="b-type" onClick=${changeType} title=${L('Cambiar de gráfico dentro de la familia', 'Switch chart within the family')}><b>${tx(t.label)}</b> <${Icon} name="chevD" size=${12} /></button>
        <${LazyInput} cls="input sm" style="width:210px" value=${view.name || ''} placeholder=${L('Nombre de la pestaña', 'Tab name')} onCommit=${(v) => update((x) => { x.name = v; })} />
        <div class="grow"></div>
        <button data-help="b-tips" class=${'btn sm' + (tips ? ' primary' : '')} onClick=${() => setTips(!tips)}><${Icon} name="bulb" size=${15} /> ${L('Consejos', 'Tips')}</button>
        <button class="btn sm" data-help="b-export" onClick=${(e) => exportMenu(e.currentTarget)}><${Icon} name="download" size=${15} /> ${L('Exportar', 'Export')}</button>
        <button data-help="b-opts" class=${'btn sm icon' + (optsOpen ? ' primary' : '')} onClick=${() => setOptsOpen(!optsOpen)} title=${L('Opciones', 'Options')}><${Icon} name="sliders" size=${15} /></button>
      </div>
      <div class="b-stage">
        ${tips && html`<${Tips} ws=${ws} view=${view} onClose=${() => setTips(false)} />`}
        ${(people || assess) && html`<div style="margin-bottom:10px"><${Note} kind="warn">${people ? tx(PEOPLE_NOTE) : tx(ASSESS_NOTE)}${people && assess ? ' ' + tx(ASSESS_NOTE) : ''} <a onClick=${openResponsible}>${L('Uso responsable', 'Responsible use')}</a><//></div>`}
        ${rawCites && !building && html`<div style="margin-bottom:10px"><${Note}>${L('Estás comparando con citas en bruto, que favorecen a los trabajos antiguos y a las áreas que citan mucho.', 'You are comparing on raw citations, which favour older works and high-citation areas.')} ${p.norm > 0
          ? L(`El ${Math.round(p.norm * 100)} % de estos registros tiene FWCI y percentil de OpenAlex, que descuentan el campo, el año y el tipo de documento.`, `${Math.round(p.norm * 100)}% of these records carry the OpenAlex FWCI and percentile, which discount field, year and document type.`)
          : L('Este conjunto no tiene indicadores normalizados. Se obtienen al enriquecer los registros con OpenAlex.', 'This dataset has no normalised indicators. They come with enriching the records from OpenAlex.')}
          <div class="row wrap" style="margin-top:8px;gap:8px 14px">
            ${p.norm > 0 ? html`<button class="btn sm" onClick=${toNormalised}>${L('Usar el indicador normalizado', 'Use the normalised indicator')}</button>` : state.screen === 'project' && html`<button class="btn sm" onClick=${() => setState({ tab: 'data', section: 'enrich' })}>${L('Ir a Datos → Enriquecer', 'Go to Data → Enrich')}</button>`}
            <a onClick=${keepRaw}>${L('Mantener las citas en bruto', 'Keep raw citations')}</a>
          </div><//></div>`}
        ${usesGender(view) && !(p.gender > 0) && html`<div style="margin-bottom:10px"><${Note} kind="warn">${L('Esta visualización usa el género inferido de los autores, que no está disponible en este conjunto.', 'This visualisation uses the inferred gender of the authors, which is not available in this dataset.')} ${state.screen === 'project' ? html`<a onClick=${() => setState({ tab: 'data', section: 'enrich' })}>${L('Inferirlo en Datos → Enriquecer', 'Infer it under Data → Enrich')}</a>` : tx(NEED_GENDER)}<//></div>`}
        ${!piling && html`<div class="row wrap b-top">
          ${topZones.map((s) => zoneOf(s, { compact: true }))}
          ${view.family === 'network' && html`<div class="shelf full fixed" title=${L('Con Elementos cada nodo es un autor, una palabra, un documento… Con Clústeres la unidad pasa a ser cada grupo detectado, con sus propios indicadores.', 'With Items each node is an author, a word, a document… With Clusters the unit becomes each group found, with indicators of its own.')}>
              <span class="lab">${L('Unidad', 'Unit')}</span><${Seg} value=${unitClusters ? 'clusters' : 'items'} onChange=${(v) => update((x) => { x.opts.unit = v; delete x.opts.aggregate; })} options=${[['items', L('Elementos', 'Items')], ['clusters', L('Clústeres', 'Clusters')]]} /></div>
            ${unitClusters && html`<div class="shelf full fixed"><span class="lab">${L('Figura', 'Figure')}</span><${Seg} value=${view.opts.clusterView === 'scatter' ? 'scatter' : 'network'} onChange=${(v) => update((x) => { x.opts.clusterView = v; })} options=${[['network', L('Red', 'Network')], ['scatter', L('Dispersión', 'Scatter')]]} /></div>`}`}
          <div class="grow"></div>
          ${view.family === 'network' && canvas.current?.center && html`<button class="btn sm" style="align-self:center" title=${L('Vuelve a mostrar la red entera y centrada. También con doble clic en el fondo.', 'Shows the whole network again, centred. Also with a double click on the background.')}
            onClick=${() => canvas.current?.center?.()}><${Icon} name="fit" size=${14} /> ${L('Centrar', 'Centre')}</button>`}
          ${legendZones.map((s) => zoneOf(s, { compact: true }))}
        </div>`}
        <div class="b-plot">
        ${building && !piling && (at('left').length > 0 || fixedAt('left').length > 0) && html`<div class="b-left">
          ${at('left').map((s) => zoneOf(s, { compact: true, upright: true }))}
          ${fixedAt('left').map((x) => html`<div class="b-given upright" key=${tx(x.label)} title=${L('Lo pone el propio gráfico y no se puede cambiar', 'Set by the chart itself, and it cannot be changed')}><${Icon} name="lock" size=${12} /><span>${tx(x.label)}</span><b>${tx(x.value)}</b></div>`)}
        </div>`}
        <div data-help="b-canvas" class=${'b-figure' + (building ? '' : ' drawn')}>
          <${ChartCanvas} ws=${ws} view=${view} annotate=${annotate} onAnnotate=${addAnnotation} update=${update} canvasRef=${canvas} onLink=${setLink} onSlot=${openFromFigure} slotTip=${slotTip}
            onDrawn=${(list) => { setDrawn((d) => d + 1); const k = (list || []).join(); if (k !== titled) setTitled(k); }} />
          ${piling && html`<div class="blank">
            <div class="blank-top"><div class="blank-art"><${Art} name=${t.art} w=${92} /></div>
              <div><h2>${L('¿De quién o de qué habla esta figura?', 'Who or what is this figure about?')}</h2>
              <p>${L('Elige una capa. La más grande es la que más reúne y la más pequeña, la más fina. Las pestañas cambian de pregunta.', 'Choose a layer. The largest is the one that gathers most and the smallest, the finest. The tabs change the question.')}</p></div></div>
            <${LevelStack} options=${optsOf(levelSlot)} value=${val(levelSlot)} hint=${suggestionFor(view, levelSlot, optsOf(levelSlot))} onPick=${(id) => assign(levelSlot, id)} />
            ${canFill && html`<div class="suggest"><a class="small" onClick=${fill}>${L('Colocar lo que sugiere Bib-a-Viz', 'Place what Bib-a-Viz suggests')}</a>
              <span class="small muted"> ${L('Encaja con estos datos, pero no se coloca solo.', 'It fits these data, but it is not placed on its own.')}</span></div>`}
          </div>`}
          ${!piling && building && html`<div class="blank waiting">
            <div class="blank-art big"><${Art} name=${t.art} w=${250} /></div>
            <h2>${L('Ahora, cada indicador a su espacio', 'Now, each indicator to its space')}</h2>
            <p>${L('Los espacios marcados están donde el gráfico dibuja lo que contienen. Abre una dimensión en la lista y arrastra.', 'The marked spaces sit where the chart draws what they hold. Open a dimension in the list and drag.')} ${L('Falta ', 'Missing ')}${stillNeeded.join(', ')}.</p>
            ${canFill && html`<div class="suggest"><a class="small" onClick=${fill}>${L('Colocar lo que sugiere Bib-a-Viz', 'Place what Bib-a-Viz suggests')}</a>
              <span class="small muted"> ${L('Encaja con estos datos, pero no se coloca solo.', 'It fits these data, but it is not placed on its own.')}</span></div>`}
          </div>`}
          ${dropZones && html`<div class="drop-layer">
            <div>${dropZones.length ? L('Suelta el campo en la zona donde quieres que vaya', 'Drop the field on the zone where you want it') : L('Este campo no encaja en ninguna zona de este gráfico', 'This field fits no zone of this chart')}</div>
            <div class="drop-zones">${dropZones.map((sl) => html`<${DropBox} key=${slotKey(sl)} label=${tx(sl.label)} holds=${sl.kind === 'columns' ? null : val(sl) ? fieldLabel(val(sl)) : null} adds=${sl.kind === 'columns'} onDrop=${() => dropInto(sl)} />`)}</div>
          </div>`}
          ${link && html`<${LinkPanel} ev=${link} onClose=${() => { setLink(null); canvas.current?.clearLink?.(); }} />`}
        </div>
        </div>
        ${building && !piling && (at('bottom').length > 0 || fixedAt('bottom').length > 0) && html`<div class="row wrap b-bottom">
          ${at('bottom').map((s) => zoneOf(s))}
          ${fixedAt('bottom').map((x) => html`<div class="b-given" key=${tx(x.label)} title=${L('Lo pone el propio gráfico y no se puede cambiar', 'Set by the chart itself, and it cannot be changed')}><${Icon} name="lock" size=${12} /><span>${tx(x.label)}</span><b>${tx(x.value)}</b><span class="faint">${L('fijo en este gráfico', 'fixed in this chart')}</span></div>`)}
        </div>`}
        ${!building && (canSwap || offered.length > 0) && html`<div class="row wrap b-under" data-help="b-under">
          ${canSwap && html`<button class="btn sm" onClick=${swapAxes} title=${view.type === 'timeBars' ? L('Pone los años en vertical y el indicador en horizontal, o al revés', 'Puts the years down the side and the indicator along the bottom, or back') : L('Pasa al eje Y lo que está en el eje X, y al revés', 'Moves to the Y axis what is on the X axis, and the other way round')}><${Icon} name="swap" size=${14} /> ${L('Intercambiar los ejes', 'Swap the axes')}</button>`}
          <div class="grow"></div>
          ${offered.map((sl) => html`<button key=${slotKey(sl)} class="btn sm dashed" onClick=${(e) => openSlotMenu(e.currentTarget, sl, view, optsOf(sl), assign)}
              onDragOver=${(e) => { if (dragging && takes(sl, dragging.id)) e.preventDefault(); }} onDrop=${(e) => { e.preventDefault(); if (dragging && takes(sl, dragging.id)) assign(sl, dragging.id); }}
              title=${L('Una variable más para la figura. Elígela aquí o arrastra un campo.', 'One more variable for the figure. Choose it here or drag a field.')}><${Icon} name="plus" size=${13} /> ${L('Añadir', 'Add')} ${tx(sl.label).toLowerCase()}</button>`)}
        </div>`}
      </div>
    </div>
    <aside class=${'b-opts' + (optsOpen ? '' : ' closed')}>${optsOpen && html`<${OptionsPanel} ws=${ws} view=${view} p=${p} update=${update} annotate=${annotate} setAnnotate=${setAnnotate} lastOut=${canvas.current} />`}</aside>
  </div>`;
}
/** A place to drop a field on a finished figure: the zone, and what the field would replace there. */
function DropBox({ label, holds, adds, onDrop }) {
  const [over, setOver] = useState(false);
  return html`<div class=${'drop-box' + (over ? ' over' : '')} onDragOver=${(e) => { e.preventDefault(); setOver(true); }} onDragLeave=${() => setOver(false)} onDrop=${(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); onDrop(); }}>
    <b>${label}</b><span>${adds ? L('añade una columna', 'adds a column') : holds ? L('sustituye a ', 'replaces ') + holds : L('está vacía', 'is empty')}</span></div>`;
}
