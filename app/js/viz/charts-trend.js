// Evolution & trends: bars, lines, stacked areas, streamgraph, bump chart, temporal heatmap.
import { timeSeries } from '../data/entities.js';
import { colorScale, ramp, textOn, OTHER, INK, INK2, INK3, SURFACE, EMPTY, GRID } from './theme.js';
import { legend, limits, clip, logTicks, axisX, axisY, numScale, hover, showTip, hideTip, measureFormat, measureLabel, textWidth, fitText, emptyMessage, refValue, yLabelWidth } from './frame.js';
import { fmt } from '../core/util.js';
import { tr } from '../core/ca.js';

const d3 = window.d3;
export const TIME_MEASURES = ['docs', 'cites', 'cpd', 'oaShare', 'intl', 'fwci', 'avgAuthors', 'wShare'];

function series(view, ctx, extra = {}) {
  const measure = extra.measure || view.enc.y || 'docs';
  // colour-coded series are capped at the eight hues of the palette; the rest folds into "Other"
  return { measure, ...timeSeries(ctx.records, { measure, split: view.enc.split || null, topN: Math.min(view.opts.topN || 6, 8), citeOrder: ctx.citeOrder, lang: ctx.lang, cumulative: !!view.opts.cumulative, other: view.opts.other !== false, bin: view.opts.yearBin || 1, ...extra }) };
}
const nameOf = (s, measure, lang) => s.name || measureLabel(measure, lang);
function colorsFor(ts, view) {
  const scale = colorScale(ts.series.filter((s) => !s.isOther).map((s) => s.key), view, view.enc.split);
  return (s) => (s.isOther ? OTHER : scale(s.key));
}
function refLines(g, view, y, values, x0, x1, th, f, lang) {
  for (const ref of (view.opts.refLines || []).filter((r) => r.axis === 'y')) {
    const v = refValue(ref, values); if (v == null) continue;
    const py = y(v);
    g.append('line').attr('x1', x0).attr('x2', x1).attr('y1', py).attr('y2', py).attr('stroke', INK2).attr('stroke-width', 1).attr('stroke-dasharray', '4 3');
    g.append('text').attr('x', x1).attr('y', py - 4).attr('text-anchor', 'end').attr('font-size', th.mark).attr('fill', INK2)
      .text((ref.label || (ref.kind === 'mean' ? tr(lang, 'Media', 'Mean') : ref.kind === 'median' ? tr(lang, 'Mediana', 'Median') : '')) + ' ' + f(v));
  }
}

/* ---------- bars ---------- */
export function timeBars(st, view, ctx) {
  const ts = series(view, ctx); const { th, lang } = st;
  if (!ts.years.length) return emptyMessage(st, tr(lang, 'No hay años en los datos', 'No years in the data'));
  if (!ts.series.length) return emptyMessage(st, tr(lang, 'No hay datos para ese desglose', 'No data for that breakdown'));
  const f = measureFormat(ts.measure, true); const color = colorsFor(ts, view); const multi = ts.series.length > 1;
  const percent = !!view.opts.percent && multi && !ts.ratio;
  const stacked = multi && !ts.ratio && view.opts.barMode !== 'grouped';
  const lh = multi ? legend(st, view, [{ type: 'cat', shape: 'rect', items: ts.series.map((s) => ({ name: nameOf(s, ts.measure, lang), color: color(s) })) }]) : 0;
  const totals = ts.years.map((_, i) => d3.sum(ts.series, (s) => s.values[i] || 0));
  const maxV = percent ? 1 : stacked ? d3.max(totals) : d3.max(ts.series, (s) => d3.max(s.values));
  const fy = percent ? (v) => Math.round(v * 100) + ' %' : f; const lim = percent ? {} : limits(view, 'y');
  const title = percent ? tr(lang, 'Porcentaje', 'Percentage') : measureLabel(ts.measure, lang) + (view.opts.cumulative ? tr(lang, ' (acumulado)', ' (cumulative)') : '');
  const tipFor = (s, i) => ({ title: `${ts.years[i]}`, sub: multi ? nameOf(s, ts.measure, lang) : null, rows: [[measureLabel(ts.measure, lang), f(s.values[i])], ...(stacked ? [[ts.bin > 1 ? tr(lang, 'Total del periodo', 'Period total') : tr(lang, 'Total del año', 'Year total'), f(totals[i])]] : [])] });
  if (view.opts.flip) {
    // the axes swapped: the years down the left and the indicator along the bottom
    const labelW = Math.max(...ts.years.map((v) => textWidth(String(v), th.tick))) + 4; const vals = stacked ? totals : ts.series[0].values;
    const valW = view.opts.labels !== 'none' && (!multi || stacked) && !percent ? Math.max(...vals.map((v) => textWidth(f(v), th.mark, 600))) + 10 : 6;
    const left = st.pad + labelW + 10; const top = st.top + lh + 8; const right = st.w - st.pad - valW; const bottom = st.h - st.bottom - th.tick - th.label * 1.25 - 20;
    const yb = d3.scaleBand().domain(ts.years).range([top, bottom]).paddingInner(0.22).paddingOuter(0.1);
    const x = numScale([0, maxV || 1], [left, right], lim); const g = st.svg.append('g'); const ticks = x.ticks(5);
    if (view.opts.grid !== false) for (const t of ticks) g.append('line').attr('x1', x(t) + 0.5).attr('x2', x(t) + 0.5).attr('y1', top).attr('y2', bottom).attr('stroke', GRID);
    axisX(g, x, { y: bottom, th, x0: left, x1: right, fmtTick: fy, values: ticks, title, slot: 'y' });
    ts.years.forEach((yr) => g.append('text').attr('x', left - 10).attr('y', yb(yr) + yb.bandwidth() / 2 + th.tick * 0.35).attr('text-anchor', 'end').attr('font-size', th.tick).attr('fill', INK2).text(yr));
    const bh = Math.min(yb.bandwidth(), 30); const off = (yb.bandwidth() - bh) / 2; const marks = clip(st, g.append('g'), { x: left, y: top, w: right - left, h: bottom - top });
    if (stacked) {
      ts.years.forEach((yr, i) => { let acc = 0; const tot = totals[i] || 1;
        ts.series.forEach((s, si) => { const v = (s.values[i] || 0) / (percent ? tot : 1); if (!v) return; const x0 = x(acc); const x1 = x(acc + v); acc += v;
          hover(marks.append('rect').attr('x', x0 + (si > 0 ? 1.5 : 0)).attr('y', yb(yr) + off).attr('width', Math.max(0.5, x1 - x0 - (si > 0 ? 1.5 : 0))).attr('height', bh).attr('fill', color(s)).datum({ s, i }), (d) => tipFor(d.s, d.i)); }); });
    } else {
      const inner = d3.scaleBand().domain(ts.series.map((s) => s.key)).range([0, bh]).padding(multi ? 0.08 : 0);
      ts.series.forEach((s) => ts.years.forEach((yr, i) => { const v = s.values[i]; if (v == null) return;
        hover(marks.append('rect').attr('x', left).attr('y', yb(yr) + off + inner(s.key)).attr('width', Math.max(0.5, x(v) - left)).attr('height', inner.bandwidth()).attr('fill', color(s)).datum({ s, i }), (d) => tipFor(d.s, d.i)); }));
    }
    if (view.opts.labels !== 'none' && (!multi || stacked) && !percent) vals.forEach((v, i) => { if (v == null) return; const px = Math.min(right, x(v)); g.append('text').attr('x', px + 6).attr('y', yb(ts.years[i]) + yb.bandwidth() / 2 + th.mark * 0.36).attr('font-size', th.mark).attr('font-weight', 600).attr('fill', INK).text(f(v)); });
    g.append('line').attr('x1', left + 0.5).attr('x2', left + 0.5).attr('y1', top).attr('y2', bottom).attr('stroke', INK3);
    return { plot: { x: left, y: top, w: right - left, h: bottom - top } };
  }
  const y = numScale([0, maxV || 1], [0, 1], lim);
  const left = st.pad + yLabelWidth(y.ticks(5).map(fy), th) + 8; const top = st.top + lh + th.label + 18; const bottom = st.h - st.bottom - th.tick - 14;
  y.range([bottom, top]);
  const x = d3.scaleBand().domain(ts.years).range([left, st.w - st.pad]).paddingInner(0.22).paddingOuter(0.1);
  const g0 = st.svg.append('g');
  axisY(g0, y, { x: left, x1: st.w - st.pad, th, fmtTick: fy, title, grid: view.opts.grid !== false, y0: top, slot: 'y' });
  axisX(g0, x, { y: bottom, th, x0: left, x1: st.w - st.pad, band: true });
  // with limits set by hand, what falls outside the axis is cut at its edge
  const g = lim.min != null || lim.max != null ? clip(st, st.svg.append('g'), { x: left, y: top - th.mark - 8, w: st.w - st.pad - left, h: bottom - top + th.mark + 8 }) : st.svg.append('g');
  const bw = Math.min(x.bandwidth(), 30); const off = (x.bandwidth() - bw) / 2;
  if (stacked) {
    ts.years.forEach((yr, i) => {
      let acc = 0; const tot = totals[i] || 1;
      ts.series.forEach((s, si) => {
        const v = (s.values[i] || 0) / (percent ? tot : 1); if (!v) return;
        const y0 = y(acc); const y1 = y(acc + v); acc += v;
        const last = ts.series.slice(si + 1).every((o) => !(o.values[i] > 0));
        const hgt = Math.max(0.5, y0 - y1 - (si > 0 ? 1.5 : 0));
        hover(g.append('path').attr('d', roundedTop(x(yr) + off, y1, bw, hgt, last ? 3 : 0)).attr('fill', color(s)).datum({ s, i }), (d) => tipFor(d.s, d.i));
      });
    });
  } else {
    const inner = d3.scaleBand().domain(ts.series.map((s) => s.key)).range([0, bw]).padding(multi ? 0.08 : 0);
    ts.series.forEach((s) => ts.years.forEach((yr, i) => {
      const v = s.values[i]; if (v == null) return;
      const w = inner.bandwidth(); const py = y(v);
      hover(g.append('path').attr('d', roundedTop(x(yr) + off + inner(s.key), py, w, Math.max(0.5, bottom - py), Math.min(3, w / 2))).attr('fill', color(s)).datum({ s, i }), (d) => tipFor(d.s, d.i));
    }));
  }
  // selective value labels: the peak and the last year (or all, if asked)
  const mode = view.opts.labels || 'auto';
  if (mode !== 'none' && (!multi || stacked) && !percent) {
    const vals = stacked ? totals : ts.series[0].values; const peak = vals.indexOf(d3.max(vals));
    vals.forEach((v, i) => {
      if (v == null || (mode !== 'all' && i !== peak && i !== vals.length - 1)) return;
      if (mode === 'all' && x.bandwidth() < textWidth(f(v), th.mark) + 2) return;
      g.append('text').attr('x', x(ts.years[i]) + x.bandwidth() / 2).attr('y', y(v) - 5).attr('text-anchor', 'middle').attr('font-size', th.mark).attr('font-weight', 600).attr('fill', INK).text(f(v));
    });
  }
  refLines(g, view, y, stacked ? totals : ts.series[0].values, left, st.w - st.pad, th, f, lang);
  return { plot: { x: left, y: top, w: st.w - st.pad - left, h: bottom - top } };
}
function roundedTop(x, y, w, h, r) {
  r = Math.min(r, w / 2, h);
  return r > 0 ? `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z` : `M${x},${y}h${w}v${h}h${-w}Z`;
}

/* ---------- lines ---------- */
export function timeLine(st, view, ctx) {
  const ts = series(view, ctx, { other: false }); const { th, lang } = st;
  if (!ts.years.length) return emptyMessage(st, tr(lang, 'No hay años en los datos', 'No years in the data'));
  if (!ts.series.length) return emptyMessage(st, tr(lang, 'No hay datos para ese desglose', 'No data for that breakdown'));
  const f = measureFormat(ts.measure, true); const color = colorsFor(ts, view); const multi = ts.series.length > 1;
  const lh = multi ? legend(st, view, [{ type: 'cat', shape: 'line', items: ts.series.map((s) => ({ name: nameOf(s, ts.measure, lang), color: color(s) })) }]) : 0;
  const all = ts.series.flatMap((s) => s.values);
  const lim = limits(view, 'y');
  const y = numScale(all, [0, 1], { log: !!view.opts.logY, zero: view.opts.zero !== false, ...lim });
  const endLabels = multi && ts.series.length <= 6 && view.opts.labels !== 'none';
  const right = st.pad + (endLabels ? Math.min(130, Math.max(...ts.series.map((s) => textWidth(fitText(nameOf(s, ts.measure, lang), 120, th.mark), th.mark))) + 12) : 6);
  const left = st.pad + yLabelWidth(y.ticks(5).map(f), th) + 8; const top = st.top + lh + th.label + 18; const bottom = st.h - st.bottom - th.tick - 14;
  y.range([bottom, top]);
  const x = d3.scalePoint().domain(ts.years).range([left + 8, st.w - right - 4]);
  const g0 = st.svg.append('g');
  axisY(g0, y, { x: left, x1: st.w - right, th, fmtTick: f, values: view.opts.logY ? logTicks(y) : null, title: measureLabel(ts.measure, lang) + (view.opts.cumulative ? tr(lang, ' (acumulado)', ' (cumulative)') : '') + (view.opts.logY ? ' (log)' : ''), grid: view.opts.grid !== false, y0: top, slot: 'y' });
  axisX(g0, x, { y: bottom, th, x0: left, x1: st.w - right, values: ts.years, band: false });
  const g = lim.min != null || lim.max != null ? clip(st, st.svg.append('g'), { x: left, y: top, w: st.w - left, h: bottom - top }, 6) : st.svg.append('g');
  const line = d3.line().defined((v) => v != null).x((v, i) => x(ts.years[i])).y((v) => y(v)).curve(view.opts.smooth ? d3.curveMonotoneX : d3.curveLinear);
  const ends = [];
  for (const s of ts.series) {
    g.append('path').attr('d', line(s.values)).attr('fill', 'none').attr('stroke', color(s)).attr('stroke-width', 2).attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round');
    if (view.opts.points !== false && ts.years.length <= 40) {
      s.values.forEach((v, i) => { if (v != null) hover(g.append('circle').attr('cx', x(ts.years[i])).attr('cy', y(v)).attr('r', 3.6 * th.k).attr('fill', color(s)).attr('stroke', SURFACE).attr('stroke-width', 1.6).datum({ s, i }), (d) => ({ title: String(ts.years[d.i]), sub: multi ? nameOf(d.s, ts.measure, lang) : null, rows: [[measureLabel(ts.measure, lang), f(d.s.values[d.i])]] })); });
    }
    let li = s.values.length - 1; while (li > 0 && s.values[li] == null) li--;
    if (s.values[li] != null) ends.push({ s, y: y(s.values[li]), x: x(ts.years[li]), v: s.values[li] });
  }
  if (endLabels) {
    // nudge colliding end labels apart, keeping a leader to the line end
    ends.sort((a, b) => a.y - b.y); const gap = th.mark * 1.25;
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < gap) ends[i].ly = (ends[i - 1].ly ?? ends[i - 1].y) + gap;
    for (const e of ends) {
      const ly = e.ly ?? e.y;
      if (Math.abs(ly - e.y) > 2) g.append('line').attr('x1', e.x + 5).attr('x2', st.w - right + 5).attr('y1', e.y).attr('y2', ly).attr('stroke', INK3).attr('stroke-width', 0.8);
      g.append('text').attr('x', st.w - right + 8).attr('y', ly + th.mark * 0.35).attr('font-size', th.mark).attr('font-weight', th.wMark).attr('fill', INK).text(fitText(nameOf(e.s, ts.measure, lang), 120, th.mark));
    }
  } else if (!multi && view.opts.labels !== 'none' && ends[0]) {
    g.append('text').attr('x', ends[0].x).attr('y', ends[0].y - 9).attr('text-anchor', 'end').attr('font-size', th.mark).attr('font-weight', 600).attr('fill', INK).text(f(ends[0].v));
  }
  refLines(g, view, y, all, left, st.w - right, th, f, lang);
  return { plot: { x: left, y: top, w: st.w - right - left, h: bottom - top } };
}

/* ---------- stacked areas & streamgraph ---------- */
function stackedArea(st, view, ctx, stream) {
  const ts = series(view, ctx); const { th, lang } = st;
  if (!ts.years.length) return emptyMessage(st, tr(lang, 'No hay años en los datos', 'No years in the data'));
  if (!ts.series.length) return emptyMessage(st, tr(lang, 'No hay datos para ese desglose', 'No data for that breakdown'));
  if (ts.ratio) return emptyMessage(st, tr(lang, 'Los promedios y porcentajes no se pueden apilar. Usa «Líneas y puntos».', 'Averages and percentages cannot be stacked. Use "Lines & points".'));
  const f = measureFormat(ts.measure, true); const color = colorsFor(ts, view); const percent = !!view.opts.percent && !stream;
  const lh = legend(st, view, [{ type: 'cat', shape: 'rect', items: ts.series.map((s) => ({ name: nameOf(s, ts.measure, lang), color: color(s) })) }]);
  const rows = ts.years.map((yr, i) => { const o = { yr }; ts.series.forEach((s) => { o[s.key] = s.values[i] || 0; }); return o; });
  const stack = d3.stack().keys(ts.series.map((s) => s.key)).offset(stream ? d3.stackOffsetWiggle : percent ? d3.stackOffsetExpand : d3.stackOffsetNone).order(stream ? d3.stackOrderInsideOut : d3.stackOrderNone);
  const layers = stack(rows);
  const lo = d3.min(layers, (l) => d3.min(l, (d) => d[0])); const hi = d3.max(layers, (l) => d3.max(l, (d) => d[1]));
  const fy = percent ? (v) => Math.round(v * 100) + ' %' : f;
  const y = stream ? d3.scaleLinear().domain([lo, hi]) : numScale([0, hi || 1], [0, 1]);
  const left = st.pad + (stream ? 0 : yLabelWidth(y.ticks(5).map(fy), th) + 8); const top = st.top + lh + (stream ? 8 : th.label + 18); const bottom = st.h - st.bottom - th.tick - 14;
  y.range([bottom, top]);
  const x = d3.scalePoint().domain(ts.years).range([left + (stream ? 4 : 0), st.w - st.pad - 2]);
  const g = st.svg.append('g');
  if (!stream) axisY(g, y, { x: left, x1: st.w - st.pad, th, fmtTick: fy, title: percent ? tr(lang, 'Porcentaje', 'Percentage') : measureLabel(ts.measure, lang), grid: view.opts.grid !== false, y0: top, slot: 'y' });
  axisX(g, x, { y: bottom, th, x0: left, x1: st.w - st.pad, values: ts.years, line: !stream });
  const area = d3.area().x((d) => x(d.data.yr)).y0((d) => y(d[0])).y1((d) => y(d[1])).curve(stream ? d3.curveBasis : d3.curveMonotoneX);
  layers.forEach((layer) => {
    const s = ts.series.find((q) => q.key === layer.key);
    g.append('path').attr('d', area(layer)).attr('fill', color(s)).attr('fill-opacity', 0.92).attr('stroke', SURFACE).attr('stroke-width', 1.2).datum(s)
      .style('cursor', 'pointer').on('mousemove', (e, d) => {
        const [mx] = d3.pointer(e, st.svg.node()); const i = Math.max(0, Math.min(ts.years.length - 1, Math.round((mx - x(ts.years[0])) / (x.step() || 1))));
        showTip(e, { title: nameOf(d, ts.measure, lang), sub: String(ts.years[i]), rows: [[measureLabel(ts.measure, lang), f(d.values[i])], [tr(lang, 'Total del periodo', 'Period total'), f(d.total)]] });
      }).on('mouseleave', hideTip);
    if (stream && view.opts.labels !== 'none') {
      // direct label at the thickest point, only when it fits
      let best = 0; let bi = 0; layer.forEach((d, i) => { const t = y(d[0]) - y(d[1]); if (t > best) { best = t; bi = i; } });
      const name = nameOf(s, ts.measure, lang); const tw = textWidth(name, th.mark, 600);
      if (best > th.mark * 1.5 && tw < (st.w - left - st.pad) * 0.4) {
        const px = Math.max(left + tw / 2 + 4, Math.min(st.w - st.pad - tw / 2 - 4, x(ts.years[bi])));
        g.append('text').attr('x', px).attr('y', (y(layer[bi][0]) + y(layer[bi][1])) / 2 + th.mark * 0.35).attr('text-anchor', 'middle').attr('font-size', th.mark).attr('font-weight', 600).attr('fill', textOn(color(s))).style('pointer-events', 'none').text(name);
      }
    }
  });
  return { plot: { x: left, y: top, w: st.w - st.pad - left, h: bottom - top } };
}
export const timeArea = (st, view, ctx) => stackedArea(st, view, ctx, false);
export const timeStream = (st, view, ctx) => stackedArea(st, view, ctx, true);

/* ---------- bump chart ---------- */
export function periodsOf(years, size) {
  const out = []; for (let i = 0; i < years.length; i += size) { const a = years[i]; const b = years[Math.min(years.length - 1, i + size - 1)]; out.push({ from: a, to: b, label: a === b ? String(a) : `${a}–${String(b).slice(-2)}`, i0: i, i1: Math.min(years.length, i + size) }); }
  return out;
}
export function timeBump(st, view, ctx) {
  const ts = series(view, ctx, { other: false, cumulative: false, bin: 1 }); const { th, lang } = st;
  if (!ts.years.length || ts.series.length < 2) return emptyMessage(st, tr(lang, 'Elige por qué desglosar para comparar posiciones', 'Choose a breakdown to compare positions'));
  const size = view.opts.period || Math.max(1, Math.ceil(ts.years.length / 7)); const periods = periodsOf(ts.years, size);
  const f = measureFormat(ts.measure, true); const color = colorsFor(ts, view);
  // value and rank of every series in every period
  const table = ts.series.map((s) => ({ s, vals: periods.map((p) => { const v = s.values.slice(p.i0, p.i1).filter((x) => x != null); return v.length ? (ts.ratio ? d3.mean(v) : d3.sum(v)) : 0; }) }));
  const ranks = periods.map((_, pi) => { const order = [...table].sort((a, b) => b.vals[pi] - a.vals[pi]); const m = new Map(); order.forEach((t, r) => m.set(t.s.key, r + 1)); return m; });
  const nameW = Math.min(170, Math.max(...ts.series.map((s) => textWidth(s.name, th.mark, th.wMark))) + 26);
  const left = st.pad + nameW; const right = st.pad + nameW; const top = st.top + 14; const bottom = st.h - st.bottom - th.tick - 16;
  const x = d3.scalePoint().domain(periods.map((p) => p.label)).range([left, st.w - right]);
  const y = d3.scalePoint().domain(d3.range(1, ts.series.length + 1)).range([top + 10, bottom - 8]);
  const g = st.svg.append('g');
  axisX(g, x, { y: bottom, th, x0: left - 10, x1: st.w - right + 10, values: periods.map((p) => p.label), line: false });
  const line = d3.line().x((d) => x(d.p)).y((d) => y(d.r)).curve(d3.curveBumpX);
  const r = Math.max(8, Math.min(13, (bottom - top) / ts.series.length / 2.3)) * Math.min(1.4, Math.max(0.7, th.k));
  for (const t of table) {
    const pts = periods.map((p, pi) => ({ p: p.label, r: ranks[pi].get(t.s.key), v: t.vals[pi], period: p }));
    g.append('path').attr('d', line(pts)).attr('fill', 'none').attr('stroke', color(t.s)).attr('stroke-width', 2.6).attr('stroke-opacity', 0.9);
    for (const d of pts) {
      hover(g.append('circle').attr('cx', x(d.p)).attr('cy', y(d.r)).attr('r', r).attr('fill', color(t.s)).attr('stroke', SURFACE).attr('stroke-width', 2).datum(d), (q) => ({ title: t.s.name, sub: q.period.label, rows: [[tr(lang, 'Posición', 'Rank'), '#' + q.r], [measureLabel(ts.measure, lang), f(q.v)]] }));
      g.append('text').attr('x', x(d.p)).attr('y', y(d.r) + th.mark * 0.36).attr('text-anchor', 'middle').attr('font-size', th.mark * 0.95).attr('font-weight', 650).attr('fill', textOn(color(t.s))).style('pointer-events', 'none').text(d.r);
    }
    g.append('text').attr('x', left - r - 8).attr('y', y(pts[0].r) + th.mark * 0.35).attr('text-anchor', 'end').attr('font-size', th.mark).attr('font-weight', th.wMark).attr('fill', INK).text(fitText(t.s.name, nameW - 24, th.mark, 500));
    g.append('text').attr('x', st.w - right + r + 8).attr('y', y(pts[pts.length - 1].r) + th.mark * 0.35).attr('font-size', th.mark).attr('font-weight', th.wMark).attr('fill', INK).text(fitText(t.s.name, nameW - 24, th.mark, 500));
  }
  return { plot: { x: left, y: top, w: st.w - right - left, h: bottom - top } };
}

/* ---------- temporal heatmap ---------- */
export function timeHeat(st, view, ctx) {
  const measure = view.enc.color || 'docs';
  const ts = series(view, ctx, { measure, other: false, cumulative: false, topN: view.opts.topN || 20 }); const { th, lang } = st;
  if (!ts.years.length || !view.enc.split) return emptyMessage(st, tr(lang, 'Elige qué elementos van en las filas', 'Choose which items go in the rows'));
  if (!ts.series.length) return emptyMessage(st, tr(lang, 'No hay datos para ese desglose', 'No data for that breakdown'));
  const f = measureFormat(measure, true); const color = ramp(view); const rowNorm = !!view.opts.rowNorm;
  const maxAll = d3.max(ts.series, (s) => d3.max(s.values)) || 1;
  const lh = legend(st, view, [{ type: 'ramp', title: measureLabel(measure, lang) + (rowNorm ? tr(lang, ' (relativo a cada fila)', ' (relative to each row)') : ''), fn: color, domain: rowNorm ? [0, 1] : [0, maxAll], fmt: rowNorm ? (v) => Math.round(v * 100) + ' %' : f }]);
  const labelW = Math.min(240, Math.max(...ts.series.map((s) => textWidth(s.name, th.tick))) + 4);
  const left = st.pad + labelW + 10; const top = st.top + lh + 8; const bottom = st.h - st.bottom - th.tick - 14;
  const x = d3.scaleBand().domain(ts.years).range([left, st.w - st.pad]).padding(0.06);
  const y = d3.scaleBand().domain(ts.series.map((s) => s.key)).range([top, Math.min(bottom, top + ts.series.length * 34)]).padding(0.1);
  const g = st.svg.append('g');
  axisX(g, x, { y: y.range()[1] + 2, th, x0: left, x1: st.w - st.pad, band: true, line: false });
  for (const s of ts.series) {
    const rowMax = d3.max(s.values) || 1;
    g.append('text').attr('x', left - 10).attr('y', y(s.key) + y.bandwidth() / 2 + th.tick * 0.35).attr('text-anchor', 'end').attr('font-size', th.tick).attr('fill', INK2).text(fitText(s.name, labelW, th.tick)).append('title').text(s.name);
    s.values.forEach((v, i) => {
      const t = v == null ? null : (rowNorm ? v / rowMax : v / maxAll); const fill = t == null || v === 0 ? EMPTY : color(0.08 + t * 0.92);
      const cell = g.append('rect').attr('x', x(ts.years[i])).attr('y', y(s.key)).attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', Math.min(2, x.bandwidth() / 4)).attr('fill', fill).datum({ s, i });
      hover(cell, (d) => ({ title: d.s.name, sub: String(ts.years[d.i]), rows: [[measureLabel(measure, lang), f(d.s.values[d.i])]] }));
      if (view.opts.labels === 'all' && v && x.bandwidth() > textWidth(f(v), th.mark) + 4 && y.bandwidth() > th.mark + 2) {
        g.append('text').attr('x', x(ts.years[i]) + x.bandwidth() / 2).attr('y', y(s.key) + y.bandwidth() / 2 + th.mark * 0.35).attr('text-anchor', 'middle').attr('font-size', th.mark).attr('fill', textOn(fill)).style('pointer-events', 'none').text(f(v));
      }
    });
  }
  return { plot: { x: left, y: top, w: st.w - st.pad - left, h: y.range()[1] - top } };
}
export { fmt };
