// Turns a view (the saved description of a visualisation) into a drawing.
import { applyFilters, yearRange } from '../data/workspace.js';
import { buildEntities, LEVELS, MEASURES, DOC_MEASURES, DIMS, RETIRED } from '../data/entities.js';
import { NET_LEVELS } from '../net/build.js';
import { TYPES } from './catalog.js';
import { DBS } from '../data/schema.js';
import { stage, drawAnnotations, emptyMessage } from './frame.js';
import { fmt } from '../core/util.js';
import { refreshSelfCitations, SELF_MEASURES } from '../data/selfcite.js';
import * as trend from './charts-trend.js';
import * as compare from './charts-compare.js';
import * as dist from './charts-dist.js';
import * as net from './charts-net.js';
import * as geo from './charts-map.js';
import * as table from './charts-table.js';
import { inLang, tr } from '../core/ca.js';

const RENDERERS = {
  timeBars: trend.timeBars, timeLine: trend.timeLine, timeArea: trend.timeArea, timeStream: trend.timeStream, timeBump: trend.timeBump, timeHeat: trend.timeHeat,
  scatter: compare.scatter, lollipop: compare.lollipop, barRank: compare.barRank, dumbbell: compare.dumbbell, heatmap: compare.heatmap, slope: compare.slope,
  histogram: dist.histogram, boxplot: dist.boxplot, density: dist.density, treemap: dist.treemap, lorenz: dist.lorenz, barShare: dist.barShare, upset: dist.upset, pictogram: dist.pictogram,
  netCollab: net.network, netCooc: net.network, netCitation: net.network, netCocit: net.network, netCoupling: net.network,
  mapChoro: geo.mapChoro, mapBubbles: geo.mapBubbles, mapFlows: geo.mapFlows, mapPoints: geo.mapPoints,
  tableRank: table.tableRank,
};

/** Everything a renderer needs: filtered records, cached unit tables and interaction hooks. */
export function makeContext(ws, view, lang, hooks = {}) {
  // self-citations are counted on the data as they were: bring them up to date before drawing with them
  if (ws.selfInfo?.stale && [...Object.values(view.enc || {}), ...(view.opts?.columns || [])].some((m) => SELF_MEASURES.includes(m))) refreshSelfCitations(ws);
  const records = applyFilters(ws.records, view.filters);
  const cache = new Map(); const citeOrder = ws.settings.priority;
  return {
    ws, records, lang, citeOrder, ...hooks,
    entities(level) { let e = cache.get(level); if (!e) cache.set(level, e = buildEntities(records, level, { lang, citeOrder, genderMap: ws.gender })); return e; },
  };
}
/** "Source: WoS, Scopus. 176 documents, 2018–2026" — every figure should say where it comes from. */
export function autoNote(ctx) {
  const dbs = [...new Set(ctx.records.flatMap((r) => r.db))].map((d) => DBS[d]?.name || d);
  const yr = yearRange(ctx.records); const n = ctx.records.length;
  const filtered = n !== ctx.ws.records.length;
  const of = filtered ? tr(ctx.lang, ` (de ${fmt(ctx.ws.records.length)})`, ` (of ${fmt(ctx.ws.records.length)})`) : ''; const span = yr ? `, ${yr[0]}–${yr[1]}` : '';
  return tr(ctx.lang, `Fuente: ${dbs.join(', ')}. ${fmt(n)} documentos${of}${span}`, `Source: ${dbs.join(', ')}. ${fmt(n)} documents${of}${span}`);
}

/* ---------- defence against views that cannot be drawn ---------- */
// A view may come from a file edited by hand or written by another version. Numbers out of
// range are brought back in range, and a field that does not exist, or does not apply to
// the chosen level, gets a plain message instead of a broken drawing.
const RANGES = { topN: [1, 500], topCols: [1, 60], minDocs: [1, 1e9], bins: [2, 200], period: [1, 100], maxNodes: [5, 1000], linkCount: [0, 5000], linkShare: [1, 100], minLinks: [1, 1e9], maxLinks: [1, 2000], minCluster: [1, 1e6], starts: [1, 50], minOcc: [0, 1e9], cutYear: [1000, 2200] };
function tidyOptions(o) {
  for (const [k, [lo, hi]] of Object.entries(RANGES)) {
    const v = o[k]; if (v == null) continue;
    if (typeof v !== 'number' || !Number.isFinite(v)) { delete o[k]; continue; }
    const c = Math.min(hi, Math.max(lo, Math.round(v))); if (c !== v) o[k] = c;
  }
  if (o.textScale != null && !(o.textScale >= 0.6 && o.textScale <= 2)) o.textScale = 1;
  if (o.icons != null && ![10, 50, 100, 200].includes(o.icons)) o.icons = 100;
  if (o.resolution != null && !(o.resolution >= 0 && o.resolution <= 10)) o.resolution = 1;
  if (o.faGravity != null && !(o.faGravity >= 0)) delete o.faGravity;
  if (o.faScaling != null && !(o.faScaling > 0)) delete o.faScaling;
  if (o.refDb != null && !['wos', 'scopus', 'openalex'].includes(o.refDb)) delete o.refDb;
  if (o.refDbs != null) { o.refDbs = Array.isArray(o.refDbs) ? o.refDbs.filter((d) => ['wos', 'scopus', 'openalex'].includes(d)) : []; if (!o.refDbs.length) delete o.refDbs; }
  if (o.clusterNames != null && (typeof o.clusterNames !== 'object' || Array.isArray(o.clusterNames))) delete o.clusterNames;
  for (const k of ['annotations', 'refLines', 'manualLabels', 'columns', 'exclude']) if (o[k] != null && !Array.isArray(o[k])) delete o[k];
  if (o.annotations) o.annotations = o.annotations.filter((a) => a && [a.fx, a.fy, a.tx, a.ty].every(Number.isFinite));
  if (o.refLines) o.refLines = o.refLines.filter((r) => r && (r.kind !== 'value' || Number.isFinite(r.value)));
}
/** Returns the reason a view cannot be drawn ({ es, en }) or null. */
function unusable(view) {
  const t = TYPES[view.type]; if (!t) return { es: 'Tipo de gráfico desconocido', en: 'Unknown chart type' };
  const unknown = (id) => ({ es: `No se reconoce el campo «${id}»`, en: `Unrecognised field "${id}"` });
  const notHere = { es: 'Ese indicador no está disponible para este nivel de análisis. Elige otro', en: 'That indicator is not available for this level of analysis. Choose another' };
  if (view.level && !LEVELS[view.level] && !NET_LEVELS[view.level]) return unknown(view.level);
  if (t.family === 'network') return null;
  for (const s of t.slots) {
    if (s.kind === 'level') continue; const id = view.enc[s.id]; if (!id) continue;
    if (RETIRED[id]) return RETIRED[id];
    if (s.kind === 'split') { if (!LEVELS[id] || id === 'documents') return unknown(id); continue; }
    const docs = !!s.docMeasures || view.level === 'documents';
    const isMeasure = !!(MEASURES[id] || DOC_MEASURES[id]); const isDim = !!DIMS[id];
    if (!isMeasure && !isDim) return unknown(id);
    if (s.kind === 'measure' && !isMeasure) return notHere;
    if (s.kind === 'dim' && !isDim) return notHere;
    if (isMeasure && !isDim) {
      if (s.timeMeasures) { if (!trend.TIME_MEASURES.includes(id)) return notHere; } else if (!(docs ? DOC_MEASURES[id] : MEASURES[id])) return notHere;
    }
    if (isDim && !isMeasure && view.level && !DIMS[id].levels.includes(view.level)) return notHere;
  }
  return null;
}

export function renderView(el, view, ctx, w, h) {
  if (view.opts) tidyOptions(view.opts);
  // networks keep the bottom right corner for the key of sizes: the note does not run into it
  const st = stage(el, view, w, h, ctx.lang, { note: view.opts.autoNote === false ? '' : autoNote(ctx), noteRoom: TYPES[view.type]?.family === 'network' ? 210 : 0 });
  // in the builder the legends can be dragged to another place
  if (ctx.onLegendMove) st.onLegendMove = ctx.onLegendMove;
  let out = {};
  try {
    const fn = RENDERERS[view.type];
    const why = unusable(view);
    if (!ctx.records.length) emptyMessage(st, tr(ctx.lang, 'Ningún registro cumple los filtros', 'No records match the filters'));
    else if (why) emptyMessage(st, inLang(why, ctx.lang) || why.es);
    else out = fn ? fn(st, view, ctx) || {} : {};
  } catch (e) {
    console.error(e);
    emptyMessage(st, tr(ctx.lang, 'No se pudo dibujar. ', 'Could not draw. ') + (e.message || e));
  }
  if (out.plot) drawAnnotations(st, view, out.plot, ctx.onAnnotationMove);
  return { ...out, svg: st.svg.node() };
}
