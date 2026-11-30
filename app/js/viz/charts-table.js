// Indicator tables: one row per unit, several indicators, an inline bar for the sorting
// column and a small yearly trend. Drawn as SVG so they export like any other figure.
import { MEASURES } from '../data/entities.js';
import { palette, INK, INK2, INK3, GRID, NEUTRAL, TRACK } from './theme.js';
import { emptyMessage, measureFormat, measureLabel, textWidth, fitText, wrapText, showTip, hideTip } from './frame.js';
import { unitsOf, unitLabel } from './charts-compare.js';
import { toCsv } from '../core/util.js';

const d3 = window.d3;
const tr = (lang, es, en) => (lang === 'es' ? es : en);
const PCT = new Set(['share', 'oaShare', 'intl', 'uncited', 'top10']);

export function tableRank(st, view, ctx) {
  const { th, lang } = st; if (!view.level) return emptyMessage(st, tr(lang, 'Elige el nivel de análisis para empezar', 'Choose the level of analysis to begin'));
  const cols = (view.opts.columns?.length ? view.opts.columns : ['docs', 'cites', 'cpd']).filter((c) => MEASURES[c] && view.level !== 'documents');
  const docCols = view.level === 'documents' ? ['year', 'cites', 'nAuthors'] : null; const columns = docCols || cols;
  const sortCol = columns.includes(view.opts.sortCol) ? view.opts.sortCol : columns[0];
  const all = unitsOf(view, ctx).filter((e) => e[sortCol] != null);
  let rows = [...all].sort((a, b) => b[sortCol] - a[sortCol] || b.docs - a.docs).slice(0, view.opts.topN || 15);
  if (!rows.length) return emptyMessage(st, tr(lang, 'No hay unidades que mostrar', 'No units to show'));
  const col = palette(view)[0]; const pad = st.pad; const spark = view.opts.spark !== false && view.level !== 'documents';
  const headH = th.tick * 2.9; const top = st.top + 4; const avail = st.h - st.bottom - top - headH - 6;
  let rowH = Math.min(34 * th.s, avail / rows.length);
  if (rowH < 20 * th.s) { rowH = 20 * th.s; rows = rows.slice(0, Math.max(1, Math.floor(avail / rowH))); }
  const sparkW = spark ? 92 : 0; const rankW = 34; const barW = 60; const g = st.svg.append('g');
  // the name column keeps at least 220 px; indicator columns share the rest
  const numW = Math.max(60, Math.min(112, (st.w - pad * 2 - rankW - sparkW - barW - 220) / Math.max(1, columns.length)));
  const nameW = Math.max(140, st.w - pad * 2 - rankW - sparkW - numW * columns.length - barW);
  // header
  let x = pad + rankW + nameW; const colX = [];
  g.append('text').attr('x', pad + rankW).attr('y', top + headH - 10).attr('font-size', th.tick).attr('font-weight', 650).attr('fill', INK).text(view.level === 'documents' ? tr(lang, 'Documento', 'Document') : tr(lang, 'Unidad', 'Unit'));
  if (spark) { g.append('text').attr('x', x + 4).attr('y', top + headH - 10).attr('font-size', th.tick).attr('font-weight', 650).attr('fill', INK).text(tr(lang, 'Tendencia', 'Trend')); x += sparkW; }
  columns.forEach((c, ci) => {
    const w = numW + (c === sortCol ? barW : 0); colX.push([x, w]);
    const lines = wrapText(measureLabel(c, lang) + (c === sortCol ? ' ↓' : ''), w - 8, th.tick, 650, 2);
    lines.forEach((l, i) => g.append('text').attr('x', x + w - 4 - (c === sortCol ? barW : 0)).attr('y', top + headH - 10 - (lines.length - 1 - i) * th.tick * 1.2).attr('text-anchor', 'end').attr('font-size', th.tick).attr('font-weight', 650).attr('fill', INK).text(l));
    x += w; if (ci < columns.length - 1) x += 0;
  });
  const right = x;
  g.append('line').attr('x1', pad).attr('x2', right).attr('y1', top + headH - 2).attr('y2', top + headH - 2).attr('stroke', INK).attr('stroke-width', 1.2);
  // yearly output for the sparklines
  const years = ctx.records.map((r) => r.year).filter((y) => y != null); const y0 = d3.min(years); const y1 = d3.max(years);
  const maxSort = d3.max(rows, (e) => e[sortCol]) || 1;
  rows.forEach((e, i) => {
    const y = top + headH + i * rowH; const mid = y + rowH / 2 + th.tick * 0.35;
    if (i > 0) g.append('line').attr('x1', pad).attr('x2', right).attr('y1', y).attr('y2', y).attr('stroke', GRID);
    g.append('text').attr('x', pad + rankW - 12).attr('y', mid).attr('text-anchor', 'end').attr('font-size', th.tick).attr('fill', INK3).text(i + 1);
    const name = unitLabel(e, ctx, view);
    g.append('text').attr('x', pad + rankW).attr('y', mid).attr('font-size', th.tick + 0.5).attr('font-weight', th.wMark > 500 ? th.wMark : 500).attr('fill', INK).text(fitText(view.level === 'documents' ? e.name : name, nameW - 14, th.tick + 0.5, 500))
      .on('mousemove', (ev) => showTip(ev, { title: e.name, sub: view.level === 'documents' ? e.sub : null, rows: columns.map((c) => [measureLabel(c, lang), measureFormat(c)(e[c])]) })).on('mouseleave', hideTip);
    if (spark && y0 != null && y1 > y0) {
      const counts = new Array(y1 - y0 + 1).fill(0); for (const ri of e.recs) { const yr = ctx.records[ri].year; if (yr != null) counts[yr - y0]++; }
      const sx = d3.scaleLinear().domain([0, counts.length - 1]).range([pad + rankW + nameW + 4, pad + rankW + nameW + sparkW - 14]); const sy = d3.scaleLinear().domain([0, d3.max(counts) || 1]).range([y + rowH - 7, y + 7]);
      g.append('path').attr('d', d3.area().x((v, k) => sx(k)).y0(y + rowH - 7).y1((v) => sy(v)).curve(d3.curveMonotoneX)(counts)).attr('fill', col).attr('fill-opacity', 0.14);
      g.append('path').attr('d', d3.line().x((v, k) => sx(k)).y((v) => sy(v)).curve(d3.curveMonotoneX)(counts)).attr('fill', 'none').attr('stroke', col).attr('stroke-width', 1.4);
    }
    columns.forEach((c, ci) => {
      const [cx, w] = colX[ci]; const f = measureFormat(c); const v = e[c]; const isSort = c === sortCol;
      g.append('text').attr('x', cx + w - 4 - (isSort ? barW : 0)).attr('y', mid).attr('text-anchor', 'end').attr('font-size', th.tick + 0.5).attr('font-weight', isSort ? 650 : 400).attr('fill', isSort ? INK : INK2).style('font-variant-numeric', 'tabular-nums').text(v == null ? '—' : f(v));
      if (isSort && v != null) {
        const bw = Math.max(1.5, (PCT.has(c) ? v : v / maxSort) * (barW - 12));
        g.append('rect').attr('x', cx + w - barW + 6).attr('y', y + rowH / 2 - 4).attr('width', barW - 12).attr('height', 8).attr('rx', 1).attr('fill', TRACK);
        g.append('rect').attr('x', cx + w - barW + 6).attr('y', y + rowH / 2 - 4).attr('width', bw).attr('height', 8).attr('rx', 2).attr('fill', col);
      }
    });
  });
  const endY = top + headH + rows.length * rowH;
  g.append('line').attr('x1', pad).attr('x2', right).attr('y1', endY).attr('y2', endY).attr('stroke', NEUTRAL);
  if (rows.length < Math.min(all.length, view.opts.topN || 15)) g.append('text').attr('x', pad).attr('y', endY + th.note * 1.6).attr('font-size', th.note).attr('fill', INK3).text(tr(lang, `Se muestran ${rows.length} filas. Amplía la ventana o reduce el máximo de elementos.`, `Showing ${rows.length} rows. Enlarge the window or lower the maximum items.`));
  return {
    plot: null, shown: rows.length,
    csv: () => toCsv([['#', tr(lang, 'Unidad', 'Unit'), ...columns.map((c) => measureLabel(c, lang))], ...[...all].sort((a, b) => b[sortCol] - a[sortCol]).slice(0, view.opts.topN || 15).map((e, i) => [i + 1, e.name, ...columns.map((c) => (e[c] == null ? '' : Math.round(e[c] * 1000) / 1000))])]),
  };
}
export { textWidth };
