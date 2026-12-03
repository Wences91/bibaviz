// Indicator tables: one row per unit and one column per indicator. Each column shows its
// values in its own way: the figure alone, a bar, a heat cell, a circle, the density of the
// documents of the row or their trend by year. Drawn as SVG so they export like any figure.
import { MEASURES, DOC_MEASURES, LEVELS, docMeasure } from '../data/entities.js';
import { palette, ramp, textOn, INK, INK2, INK3, GRID, NEUTRAL, TRACK } from './theme.js';
import { emptyMessage, measureFormat, measureLabel, textWidth, fitText, wrapText, showTip, hideTip } from './frame.js';
import { unitsOf, unitLabel } from './charts-compare.js';
import { tableColumns, docFigure, yearlyFigure } from './catalog.js';
import { toCsv } from '../core/util.js';
import { inLang, tr } from '../core/ca.js';

const d3 = window.d3;
// figures so skewed that their density is drawn on a logarithmic scale, to see more than a spike at zero
const SKEWED = new Set(['cites', 'citesWos', 'citesScopus', 'citesOpenalex', 'citesIn', 'fwci', 'nAuthors', 'nCountries']);
const BINS = 36;
/** A smoothed histogram of values already on the scale of the drawing, between lo and hi. */
function smooth(vals, lo, hi) {
  const bins = new Float64Array(BINS); const span = hi - lo || 1;
  for (const v of vals) bins[Math.max(0, Math.min(BINS - 1, Math.floor(((v - lo) / span) * (BINS - 1) + 0.5)))]++;
  const out = new Float64Array(BINS); const sd = 1.7;
  for (let i = 0; i < BINS; i++) { let s = 0; for (let j = Math.max(0, i - 6); j <= Math.min(BINS - 1, i + 6); j++) { const u = (i - j) / sd; s += bins[j] * Math.exp(-0.5 * u * u); } out[i] = s; }
  return out;
}

export function tableRank(st, view, ctx) {
  const { th, lang } = st; const o = view.opts;
  if (!view.level) return emptyMessage(st, tr(lang, 'Elige el nivel de análisis para empezar', 'Choose the level of analysis to begin'));
  const docs = view.level === 'documents'; const cols = tableColumns(view).map((c) => ({ ...c }));
  if (!cols.length) return emptyMessage(st, tr(lang, 'Añade una columna con un indicador', 'Add a column with an indicator'));
  const kindOf = (id) => ((docs ? DOC_MEASURES[id] : MEASURES[id]) || MEASURES[id] || DOC_MEASURES[id] || {}).kind;
  const sortCol = cols.some((c) => c.id === o.sortCol) ? o.sortCol : cols[0].id; const asc = o.sortDir === 'asc';
  // a table saved when the trend was a column of its own keeps it, in front of the indicators
  if (o.spark !== false && !o.colShow && !docs) cols.unshift({ id: 'docs', as: 'trend', value: false, ghost: true, label: tr(lang, 'Tendencia', 'Trend') });
  const all = unitsOf(view, ctx).filter((e) => e[sortCol] != null);
  const ordered = [...all].sort((a, b) => (asc ? a[sortCol] - b[sortCol] : b[sortCol] - a[sortCol]) || b.docs - a.docs || String(a.name).localeCompare(String(b.name)));
  const want = Math.min(ordered.length, o.topN || 15); let rows = ordered.slice(0, want);
  if (!rows.length) return emptyMessage(st, tr(lang, 'No hay unidades que mostrar', 'No units to show'));

  const col = palette(view)[0]; const fn = ramp(view); const pad = st.pad; const size = th.tick + 0.5; const g = st.svg.append('g');
  const fmtOf = (id) => measureFormat(id); const text = (c, e) => (e[c.id] == null ? '—' : fmtOf(c.id)(e[c.id]));
  // years the figures cover, for the trends
  let y0 = Infinity; let y1 = -Infinity; for (const r of ctx.records) if (r.year != null) { if (r.year < y0) y0 = r.year; if (r.year > y1) y1 = r.year; }
  const hasYears = y1 > y0;

  /* ---- what each column needs to be drawn ---- */
  for (const c of cols) {
    c.kind = kindOf(c.id); c.label = c.label || measureLabel(c.id, lang);
    const vals = rows.map((e) => e[c.id]).filter((v) => v != null && Number.isFinite(v));
    c.hi = vals.length ? d3.max(vals) : 0; c.lo = c.kind === 'year' || c.kind === 'avg' ? (vals.length ? d3.min(vals) : 0) : 0;
    c.valW = c.value ? Math.max(30, d3.max(rows, (e) => textWidth(text(c, e), size, 650)) + 2) : 0;
    c.wordW = Math.min(104, d3.max(c.label.split(/\s+/), (word) => textWidth(word, th.tick, 650)) + 4);     // a column is never narrower than the longest word of its name
    if (c.as === 'density') {
      const fig = docFigure(c.id); const log = SKEWED.has(fig); const tf = log ? Math.log1p : (v) => v; c.sets = new Map(); let lo = Infinity; let hi = -Infinity;
      for (const e of rows) { const set = []; for (const ri of e.recs) { const v = docMeasure(ctx.records[ri], fig, ctx.citeOrder); if (v != null && Number.isFinite(v) && (!log || v >= 0)) { const t = tf(v); set.push(t); if (t < lo) lo = t; if (t > hi) hi = t; } } c.sets.set(e, set); }
      c.dom = hi > lo ? [lo, hi] : null; const back = log ? Math.expm1 : (v) => v;
      c.sub = c.dom ? `${measureFormat(fig, true)(back(lo))} – ${measureFormat(fig, true)(back(hi))}${log ? ' ' + tr(lang, '(log)', '(log)') : ''}` : '';
    }
    if (c.as === 'trend') { c.fig = yearlyFigure(c.id); c.sub = hasYears ? `${y0} – ${y1}` : ''; }
  }
  const GRAPH = { num: 0, bar: 62, heat: 0, circle: 28, density: 86, trend: 86 };
  const widths = (k) => cols.map((c) => { const gw = Math.max(c.as === 'circle' ? 24 : 34, GRAPH[c.as] * k);
    return Math.max(c.wordW, c.as === 'num' ? Math.max(c.valW, 52) : c.as === 'heat' ? Math.max(c.valW + 18, 58) : gw + (c.value ? c.valW + 7 : 0)); });
  const rankW = o.rank === false ? 0 : 34; const gap = 18; const room = st.w - pad * 2 - rankW;
  const longest = d3.max(rows, (e) => textWidth(docs ? e.name : unitLabel(e, ctx, view), size, 500)) || 0;
  let w = widths(1); let need = d3.sum(w) + gap * cols.length;
  if (need > room - 150) { w = widths(Math.max(0.5, (room - 150 - (need - d3.sum(cols, (c) => GRAPH[c.as]))) / (d3.sum(cols, (c) => GRAPH[c.as]) || 1))); need = d3.sum(w) + gap * cols.length; }
  const nameW = Math.max(Math.min(150, Math.max(90, room - need)), Math.min(longest + 16, room - need));
  const cut = rankW + nameW + need > st.w - pad * 2 + 1;                  // more columns than fit
  // the table sits in the middle of the figure: with few columns it does not hang from its left edge
  const lx = pad + Math.max(0, (st.w - pad * 2 - (rankW + nameW + need)) / 2);
  let x = lx + rankW + nameW; for (const [i, c] of cols.entries()) { c.x = x + gap; c.w = w[i]; x = c.x + c.w; }
  const right = Math.min(x, st.w - pad);

  /* ---- header ---- */
  for (const c of cols) c.head = wrapText(c.label + (c.id === sortCol && !c.ghost ? (asc ? ' ↑' : ' ↓') : ''), c.w + gap - 6, th.tick, 650, 3);
  const subs = cols.some((c) => c.sub); const headLines = d3.max(cols, (c) => c.head.length) || 1;
  const headH = headLines * th.tick * 1.2 + (subs ? th.tick * 1.15 : 0) + 12; const top = st.top + 4; const avail = st.h - st.bottom - top - headH - 8;
  let rowH = Math.min(34 * th.s, avail / rows.length);
  if (rowH < 20 * th.s) { rowH = 20 * th.s; rows = rows.slice(0, Math.max(1, Math.floor(avail / rowH))); }
  const baseY = top + headH - 8 - (subs ? th.tick * 1.15 : 0);
  g.append('text').attr('x', lx + rankW).attr('y', baseY).attr('font-size', th.tick).attr('font-weight', 650).attr('fill', INK).text(inLang(LEVELS[view.level]?.label, lang) || tr(lang, 'Unidad', 'Unit'));
  for (const c of cols) {
    c.head.forEach((l, i) => g.append('text').attr('x', c.x + c.w).attr('y', baseY - (c.head.length - 1 - i) * th.tick * 1.2).attr('text-anchor', 'end').attr('font-size', th.tick).attr('font-weight', 650).attr('fill', INK).text(l));
    if (c.sub) g.append('text').attr('x', c.x + c.w).attr('y', baseY + th.tick * 1.15).attr('text-anchor', 'end').attr('font-size', th.tick - 1.5).attr('fill', INK3).text(c.sub);
    // a click on the name of a column sorts the table by it, and again turns the order round
    if (!c.ghost && ctx.onSort) g.append('rect').attr('x', c.x - gap / 2).attr('y', top).attr('width', c.w + gap).attr('height', headH - 2).attr('fill', 'transparent').style('cursor', 'pointer')
      .on('click', () => ctx.onSort(c.id)).append('title').text(tr(lang, 'Ordenar por esta columna', 'Sort by this column'));
  }
  g.append('line').attr('x1', lx).attr('x2', right).attr('y1', top + headH - 2).attr('y2', top + headH - 2).attr('stroke', INK).attr('stroke-width', 1.2);

  /* ---- rows ---- */
  const numAt = (c, e, y, fill = null, bold = false) => g.append('text').attr('x', c.x + c.w - (c.as === 'heat' ? 8 : 0)).attr('y', y).attr('text-anchor', 'end').attr('font-size', size)
    .attr('font-weight', bold ? 650 : 400).attr('fill', fill || (bold ? INK : INK2)).style('font-variant-numeric', 'tabular-nums').text(text(c, e));
  rows.forEach((e, i) => {
    const y = top + headH + i * rowH; const mid = y + rowH / 2; const base = mid + th.tick * 0.35;
    if (i > 0) g.append('line').attr('x1', lx).attr('x2', right).attr('y1', y).attr('y2', y).attr('stroke', GRID);
    if (rankW) g.append('text').attr('x', lx + rankW - 12).attr('y', base).attr('text-anchor', 'end').attr('font-size', th.tick).attr('fill', INK3).text(i + 1);
    const name = docs ? e.name : unitLabel(e, ctx, view);
    g.append('text').attr('x', lx + rankW).attr('y', base).attr('font-size', size).attr('font-weight', th.wMark > 500 ? th.wMark : 500).attr('fill', INK).text(fitText(name, nameW - 10, size, 500))
      .on('mousemove', (ev) => showTip(ev, { title: e.name, sub: docs ? e.sub : null, rows: cols.filter((c) => !c.ghost).map((c) => [c.label, text(c, e)]) })).on('mouseleave', hideTip);
    for (const c of cols) {
      const v = e[c.id]; const bold = c.id === sortCol && !c.ghost; const gw = c.value ? c.w - c.valW - 7 : c.w; const span = c.hi - c.lo || 1;
      if (c.as === 'num') { numAt(c, e, base, null, bold); continue; }
      if (c.as === 'heat') {
        if (v != null) { const fill = fn(0.06 + 0.94 * Math.max(0, Math.min(1, (v - c.lo) / span))); g.append('rect').attr('x', c.x).attr('y', y + 1.5).attr('width', c.w).attr('height', rowH - 3).attr('fill', fill); if (c.value) numAt(c, e, base, textOn(fill), bold); } else if (c.value) numAt(c, e, base, INK3);
        continue;
      }
      if (c.value) numAt(c, e, base, null, bold);
      if (v == null) continue;
      if (c.as === 'bar') {
        const t = c.kind === 'share' ? v : c.hi > 0 ? v / c.hi : 0;
        g.append('rect').attr('x', c.x).attr('y', mid - 4).attr('width', gw).attr('height', 8).attr('fill', TRACK);
        g.append('rect').attr('x', c.x).attr('y', mid - 4).attr('width', Math.max(1.5, Math.max(0, Math.min(1, t)) * gw)).attr('height', 8).attr('fill', col);
      } else if (c.as === 'circle') {
        const R = Math.max(4, Math.min(rowH / 2 - 3, gw / 2 - 1, 12)); const cx = c.x + gw / 2;
        if (c.kind === 'share') {
          const t = Math.max(0, Math.min(1, v)); g.append('circle').attr('cx', cx).attr('cy', mid).attr('r', R).attr('fill', TRACK);
          if (t >= 0.999) g.append('circle').attr('cx', cx).attr('cy', mid).attr('r', R).attr('fill', col);
          else if (t > 0.002) { const a = t * 2 * Math.PI; g.append('path').attr('d', `M${cx},${mid}L${cx},${mid - R}A${R},${R} 0 ${t > 0.5 ? 1 : 0} 1 ${cx + R * Math.sin(a)},${mid - R * Math.cos(a)}Z`).attr('fill', col); }
        } else g.append('circle').attr('cx', cx).attr('cy', mid).attr('r', Math.max(1.2, R * Math.sqrt(c.hi > 0 ? Math.max(0, v) / c.hi : 0))).attr('fill', col).attr('fill-opacity', 0.88);
      } else if (c.as === 'density' && c.dom) {
        const set = c.sets.get(e) || []; const sx = d3.scaleLinear().domain(c.dom).range([c.x + 1, c.x + gw - 1]); const y1p = y + rowH - 6; const y0p = y + 6;
        if (set.length < 4) { for (const t of set) g.append('line').attr('x1', sx(t)).attr('x2', sx(t)).attr('y1', y1p).attr('y2', y1p - (y1p - y0p) * 0.55).attr('stroke', col).attr('stroke-width', 1.4); }
        else {
          const d = smooth(set, c.dom[0], c.dom[1]); const top2 = d3.max(d) || 1; const px = (k) => c.x + 1 + ((gw - 2) * k) / (BINS - 1); const py = (s) => y1p - (y1p - y0p) * (s / top2);
          g.append('path').attr('d', d3.area().x((s, k) => px(k)).y0(y1p).y1((s) => py(s)).curve(d3.curveBasis)(d)).attr('fill', col).attr('fill-opacity', 0.2);
          g.append('path').attr('d', d3.line().x((s, k) => px(k)).y((s) => py(s)).curve(d3.curveBasis)(d)).attr('fill', 'none').attr('stroke', col).attr('stroke-width', 1.3);
          const med = d3.median(set); g.append('line').attr('x1', sx(med)).attr('x2', sx(med)).attr('y1', y1p).attr('y2', y0p).attr('stroke', INK2).attr('stroke-width', 1);
        }
        g.append('line').attr('x1', c.x).attr('x2', c.x + gw).attr('y1', y1p + 0.5).attr('y2', y1p + 0.5).attr('stroke', GRID);
      } else if (c.as === 'trend' && hasYears) {
        const counts = new Float64Array(y1 - y0 + 1); for (const ri of e.recs) { const r = ctx.records[ri]; if (r.year == null) continue; const add = c.fig === 'docs' ? 1 : docMeasure(r, c.fig, ctx.citeOrder); if (add) counts[r.year - y0] += add; }
        const sx = d3.scaleLinear().domain([0, counts.length - 1]).range([c.x + 1, c.x + gw - 1]); const sy = d3.scaleLinear().domain([0, d3.max(counts) || 1]).range([y + rowH - 6, y + 6]);
        g.append('path').attr('d', d3.area().x((s, k) => sx(k)).y0(y + rowH - 6).y1((s) => sy(s)).curve(d3.curveMonotoneX)(counts)).attr('fill', col).attr('fill-opacity', 0.14);
        g.append('path').attr('d', d3.line().x((s, k) => sx(k)).y((s) => sy(s)).curve(d3.curveMonotoneX)(counts)).attr('fill', 'none').attr('stroke', col).attr('stroke-width', 1.4);
      }
    }
  });
  const endY = top + headH + rows.length * rowH;
  g.append('line').attr('x1', lx).attr('x2', right).attr('y1', endY).attr('y2', endY).attr('stroke', NEUTRAL);
  const notes = [];
  if (rows.length < want) notes.push(tr(lang, `Se muestran ${rows.length} filas. Amplía la ventana o reduce el máximo de elementos.`, `Showing ${rows.length} rows. Enlarge the window or lower the maximum items.`));
  if (cut) notes.push(tr(lang, 'No caben todas las columnas. Amplía la ventana o quita alguna.', 'Not every column fits. Enlarge the window or remove one.'));
  notes.forEach((n, i) => g.append('text').attr('x', pad).attr('y', endY + th.note * 1.6 * (i + 1)).attr('font-size', th.note).attr('fill', INK3).text(n));
  const real = cols.filter((c) => !c.ghost);
  return {
    plot: null, shown: rows.length, table: { sortCol, asc, columns: real.map((c) => ({ id: c.id, as: c.as, value: c.value })) },
    csv: () => toCsv([['#', inLang(LEVELS[view.level]?.label, lang) || tr(lang, 'Unidad', 'Unit'), ...real.map((c) => c.label)], ...ordered.slice(0, want).map((e, i) => [i + 1, e.name, ...real.map((c) => (e[c.id] == null ? '' : Math.round(e[c.id] * 1000) / 1000))])]),
  };
}
export { textWidth };
