// Distributions: histogram, box plot, density, treemap, concentration curve, composition
// bars and database overlap.
import { recordValues, displayName, LEVELS, docMeasure } from '../data/entities.js';
import { overlap } from '../data/merge.js';
import { DBS } from '../data/schema.js';
import { fold, quantile, fmt } from '../core/util.js';
import { colorScale, palette, textOn, isGenderKey, genderColor, genderSort, OTHER, NEUTRAL, INK, INK2, INK3, SURFACE, GRID, EMPTY } from './theme.js';
import { DIMS } from '../data/entities.js';
import { legend, limits, clip, axisX, axisY, numScale, logTicks, hover, measureFormat, measureLabel, textWidth, fitText, wrapText, emptyMessage, yLabelWidth } from './frame.js';
import { unitsOf, colorEncoding, unitLabel, dimLabel } from './charts-compare.js';
import { inLang, tr } from '../core/ca.js';

const d3 = window.d3;
const needLevel = (st) => emptyMessage(st, tr(st.lang, 'Elige el nivel de análisis para empezar', 'Choose the level of analysis to begin'));

/** Records grouped by a level (top N groups by size). 'years' sorts chronologically. */
export function groupsOf(records, level, topN, lang) {
  if (!level) return [{ key: '__all', name: '', recs: records }];
  const L = LEVELS[level]; const m = new Map();
  for (const r of records) for (const k of new Set(recordValues(r, level).map((v) => (L.fold ? fold(v) : v)))) { let g = m.get(k); if (!g) m.set(k, g = []); g.push(r); }
  let list = [...m.entries()].map(([key, recs]) => ({ key, name: displayName(level, key, lang), recs }));
  if (level === 'years') return list.sort((a, b) => a.key - b.key).slice(-Math.max(topN, 1) * 2);
  if (isGenderKey(level)) { const order = genderSort(list.map((g) => g.key)); return list.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key)); }
  return list.sort((a, b) => b.recs.length - a.recs.length).slice(0, topN);
}

/* ---------- histogram ---------- */
export function histogram(st, view, ctx) {
  const { th, lang } = st; if (!view.level) return needLevel(st);
  const M = view.enc.x; if (!M) return emptyMessage(st, tr(lang, 'Elige el indicador a distribuir', 'Choose the indicator to distribute'));
  // limits set by hand on the horizontal axis zoom into that stretch of values
  const lx = limits(view, 'x');
  const vals = unitsOf(view, ctx).map((e) => e[M]).filter((v) => v != null && Number.isFinite(v) && (lx.min == null || v >= lx.min) && (lx.max == null || v <= lx.max));
  if (vals.length < 2) return emptyMessage(st, tr(lang, 'No hay valores suficientes', 'Not enough values'));
  const f = measureFormat(M, true); const col = palette(view)[0];
  const sorted = [...vals].sort((a, b) => a - b); const med = quantile(sorted, 0.5); const mean = d3.mean(vals);
  const hi = view.opts.clipTail ? quantile(sorted, 0.98) : sorted[sorted.length - 1]; const lo = sorted[0];
  const span = hi - lo || 1; const nb = view.opts.bins || 20;
  const integer = vals.every(Number.isInteger) && span <= nb * 1.5;
  const thresholds = integer ? d3.range(Math.floor(lo), Math.ceil(hi) + 2).map((v) => v - 0.5) : d3.ticks(lo, hi, nb);
  const bins = d3.bin().domain([integer ? Math.floor(lo) - 0.5 : lo, integer ? Math.ceil(hi) + 0.5 : hi]).thresholds(thresholds)(vals.map((v) => Math.min(v, hi)));
  const y = numScale([0, d3.max(bins, (b) => b.length)], [0, 1], { log: !!view.opts.logY, ...limits(view, 'y') });
  const yt = view.opts.logY ? logTicks(y) : y.ticks(5);
  const left = st.pad + yLabelWidth(yt.map((v) => fmt(v)), th) + 8; const top = st.top + th.label + 30; const bottom = st.h - st.bottom - th.tick - th.label * 1.25 - 20; const right = st.w - st.pad - 6;
  y.range([bottom, top]);
  const x = d3.scaleLinear().domain([bins[0].x0, bins[bins.length - 1].x1]).range([left, right]);
  const g = st.svg.append('g'); const unit = inLang(LEVELS[view.level].label, lang);
  axisY(g, y, { x: left, x1: right, th, values: yt, fmtTick: (v) => fmt(v), title: tr(lang, 'Número de ', 'Number of ') + unit.toLowerCase() + (view.opts.logY ? ' (log)' : ''), grid: view.opts.grid !== false, y0: top, slot: 'level' });
  axisX(g, x, { y: bottom, th, x0: left, x1: right, fmtTick: f, ticks: Math.min(10, bins.length), title: measureLabel(M, lang) + (view.opts.clipTail ? tr(lang, ' (cola agrupada en el último tramo)', ' (tail grouped in the last bin)') : ''), slot: 'x' });
  for (const b of bins) {
    if (!b.length) continue;
    const x0 = x(b.x0) + 1; const w = Math.max(1, x(b.x1) - x(b.x0) - 2); const py = y(b.length);
    hover(g.append('rect').attr('x', x0).attr('y', py).attr('width', w).attr('height', Math.max(0.5, bottom - py)).attr('fill', col).datum(b),
      (d) => ({ title: integer ? f(Math.round((d.x0 + d.x1) / 2)) : `${f(d.x0)} – ${f(d.x1)}`, rows: [[unit, fmt(d.length)], ['%', (d.length / vals.length * 100).toFixed(1) + ' %']] }));
  }
  if (view.opts.stats !== false) {
    for (const [v, label, dy] of [[med, tr(lang, 'Mediana', 'Median'), 0], [mean, tr(lang, 'Media', 'Mean'), th.mark * 1.35]]) {
      if (v > x.domain()[1]) continue; const px = x(v);
      g.append('line').attr('x1', px).attr('x2', px).attr('y1', top - 6).attr('y2', bottom).attr('stroke', INK2).attr('stroke-width', 1).attr('stroke-dasharray', dy ? '2 3' : '4 3');
      const tw = textWidth(`${label} ${f(v)}`, th.mark); const flip = px + 8 + tw > right;
      g.append('text').attr('x', flip ? px - 5 : px + 5).attr('y', top + 12 + dy).attr('text-anchor', flip ? 'end' : 'start').attr('font-size', th.mark).attr('fill', INK2).attr('stroke', SURFACE).attr('stroke-width', 3).attr('paint-order', 'stroke').text(`${label} ${f(v)}`);
    }
  }
  return { plot: { x: left, y: top, w: right - left, h: bottom - top }, shown: vals.length };
}

/* ---------- box plot ---------- */
export function boxplot(st, view, ctx) {
  const { th, lang } = st; const M = view.enc.y;
  if (!M) return emptyMessage(st, tr(lang, 'Elige el indicador a resumir', 'Choose the indicator to summarise'));
  const groups = groupsOf(ctx.records, view.enc.split, view.opts.topN || 6, lang).map((g) => {
    const v = g.recs.map((r) => docMeasure(r, M, ctx.citeOrder)).filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b);
    if (!v.length) return null;
    const q1 = quantile(v, 0.25); const q3 = quantile(v, 0.75); const iqr = q3 - q1;
    const lo = v.find((x) => x >= q1 - 1.5 * iqr); const hi = [...v].reverse().find((x) => x <= q3 + 1.5 * iqr);
    return { ...g, v, q1, q3, med: quantile(v, 0.5), lo, hi, out: v.filter((x) => x < lo || x > hi) };
  }).filter(Boolean);
  if (!groups.length) return emptyMessage(st, tr(lang, 'No hay valores para ese indicador', 'No values for that indicator'));
  const f = measureFormat(M, true); const color = colorScale(groups.map((g) => g.key), view, view.enc.split); const single = !view.enc.split;
  const names = groups.map((g) => g.name || tr(lang, 'Todos los documentos', 'All documents'));
  const labelW = Math.min(st.w * 0.3, Math.max(...names.map((n) => textWidth(n, th.tick))) + 4);
  const left = st.pad + labelW + 10; const top = st.top + 10; const right = st.w - st.pad - 62; const bottom = st.h - st.bottom - th.tick - th.label * 1.25 - 20;
  const rowH = Math.min(64, (bottom - top) / groups.length);
  const y = d3.scaleBand().domain(groups.map((g) => g.key)).range([top, top + rowH * groups.length]).padding(0.32);
  const all = groups.flatMap((g) => (view.opts.outliers === false ? [g.lo, g.hi] : g.v));
  const x = numScale(all, [left + 6, right], { log: !!view.opts.logX, zero: true, ...limits(view, 'x') });
  const xt = view.opts.logX ? logTicks(x) : x.ticks(6); const base = y.range()[1] + 6; const g0 = st.svg.append('g');
  if (view.opts.grid !== false) for (const t of xt) g0.append('line').attr('x1', x(t) + 0.5).attr('x2', x(t) + 0.5).attr('y1', top).attr('y2', base).attr('stroke', GRID);
  axisX(g0, x, { y: base, th, x0: left, x1: right, fmtTick: f, values: xt, title: measureLabel(M, lang) + (view.opts.logX ? ' (log)' : ''), slot: 'y' });
  groups.forEach((g, i) => {
    const cy = y(g.key) + y.bandwidth() / 2; const bh = Math.min(y.bandwidth(), 26); const col = single ? palette(view)[0] : color(g.key);
    g0.append('text').attr('x', left - 10).attr('y', cy + th.tick * 0.35).attr('text-anchor', 'end').attr('font-size', th.tick).attr('fill', INK).text(fitText(names[i], labelW, th.tick)).append('title').text(names[i]);
    g0.append('line').attr('x1', x(g.lo)).attr('x2', x(g.hi)).attr('y1', cy).attr('y2', cy).attr('stroke', col).attr('stroke-width', 1.6);
    for (const v of [g.lo, g.hi]) g0.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', cy - bh / 4).attr('y2', cy + bh / 4).attr('stroke', col).attr('stroke-width', 1.6);
    hover(g0.append('rect').attr('x', x(g.q1)).attr('y', cy - bh / 2).attr('width', Math.max(1.5, x(g.q3) - x(g.q1))).attr('height', bh).attr('rx', 3).attr('fill', col).attr('fill-opacity', 0.2).attr('stroke', col).attr('stroke-width', 1.6).datum(g),
      (d) => ({ title: d.name || tr(lang, 'Todos los documentos', 'All documents'), rows: [[tr(lang, 'Documentos', 'Documents'), fmt(d.v.length)], [tr(lang, 'Mediana', 'Median'), f(d.med)], ['Q1 – Q3', `${f(d.q1)} – ${f(d.q3)}`], [tr(lang, 'Media', 'Mean'), f(d3.mean(d.v))], [tr(lang, 'Máximo', 'Maximum'), f(d.v[d.v.length - 1])]] }));
    g0.append('line').attr('x1', x(g.med)).attr('x2', x(g.med)).attr('y1', cy - bh / 2).attr('y2', cy + bh / 2).attr('stroke', col).attr('stroke-width', 2.6).style('pointer-events', 'none');
    if (view.opts.outliers !== false) {
      const rnd = d3.randomLcg(7 + i);
      for (const v of g.out.slice(0, 400)) g0.append('circle').attr('cx', x(v)).attr('cy', cy + (rnd() - 0.5) * bh * 0.5).attr('r', 2.2).attr('fill', col).attr('fill-opacity', 0.55);
    }
    g0.append('text').attr('x', right + 10).attr('y', cy + th.mark * 0.35).attr('font-size', th.mark).attr('fill', INK3).text(`n = ${fmt(g.v.length)}`);
  });
  return { plot: { x: left, y: top, w: right - left, h: base - top }, shown: groups.length };
}

/* ---------- density ---------- */
function kde(values, grid) {
  const n = values.length; const sd = d3.deviation(values) || 1; const sorted = [...values].sort((a, b) => a - b);
  const iqr = quantile(sorted, 0.75) - quantile(sorted, 0.25);
  const h = 0.9 * Math.min(sd, (iqr || sd) / 1.34) * n ** -0.2 || 1; // Silverman's rule of thumb
  return grid.map((gx) => { let s = 0; for (const v of values) { const u = (gx - v) / h; s += Math.exp(-0.5 * u * u); } return [gx, s / (n * h * Math.sqrt(2 * Math.PI))]; });
}
export function density(st, view, ctx) {
  const { th, lang } = st; const M = view.enc.x;
  if (!M) return emptyMessage(st, tr(lang, 'Elige el indicador', 'Choose the indicator'));
  const log = !!view.opts.logX; const tf = log ? Math.log1p : (v) => v; const inv = log ? Math.expm1 : (v) => v;
  const groups = groupsOf(ctx.records, view.enc.split, view.opts.topN || 3, lang).map((g) => ({ ...g, v: g.recs.map((r) => docMeasure(r, M, ctx.citeOrder)).filter((x) => x != null && Number.isFinite(x)).map(tf) })).filter((g) => g.v.length >= 5);
  if (!groups.length) return emptyMessage(st, tr(lang, 'Hacen falta al menos 5 documentos con dato por grupo', 'At least 5 documents with data per group are needed'));
  const f = measureFormat(M, true); const color = colorScale(groups.map((g) => g.key), view, view.enc.split); const multi = groups.length > 1;
  const lh = multi ? legend(st, view, [{ type: 'cat', shape: 'line', items: groups.map((g) => ({ name: `${g.name} (n = ${fmt(g.v.length)})`, color: color(g.key) })) }]) : 0;
  const all = groups.flatMap((g) => g.v); const lo = d3.min(all); const hi = d3.max(all); const pad = (hi - lo) * 0.04 || 1;
  const grid = d3.range(0, 161).map((i) => lo - (log ? 0 : pad) + ((hi + pad - (lo - (log ? 0 : pad))) * i) / 160);
  const curves = groups.map((g) => ({ g, pts: kde(g.v, grid) }));
  const left = st.pad + 8; const top = st.top + lh + 12; const bottom = st.h - st.bottom - th.tick - th.label * 1.25 - 20; const right = st.w - st.pad - 6;
  const x = d3.scaleLinear().domain([grid[0], grid[grid.length - 1]]).range([left, right]);
  const y = d3.scaleLinear().domain([0, d3.max(curves, (c) => d3.max(c.pts, (p) => p[1])) * 1.05]).range([bottom, top]);
  const g0 = st.svg.append('g');
  const ticks = log ? [0, 1, 3, 10, 30, 100, 300, 1000, 3000, 10000].filter((v) => tf(v) <= x.domain()[1] && tf(v) >= x.domain()[0]) : null;
  axisX(g0, log ? d3.scaleLinear().domain(x.domain()).range(x.range()) : x, { y: bottom, th, x0: left, x1: right, values: log ? ticks.map(tf) : null, fmtTick: (v) => f(log ? Math.round(inv(v)) : v), title: measureLabel(M, lang) + (log ? ' (log)' : ''), slot: 'x' });
  const area = d3.area().x((p) => x(p[0])).y0(bottom).y1((p) => y(p[1])).curve(d3.curveBasis); const line = d3.line().x((p) => x(p[0])).y((p) => y(p[1])).curve(d3.curveBasis);
  for (const c of curves) {
    const col = multi ? color(c.g.key) : palette(view)[0];
    g0.append('path').attr('d', area(c.pts)).attr('fill', col).attr('fill-opacity', multi ? 0.12 : 0.16);
    g0.append('path').attr('d', line(c.pts)).attr('fill', 'none').attr('stroke', col).attr('stroke-width', 2);
    const med = d3.median(c.g.v); const px = x(med);
    g0.append('line').attr('x1', px).attr('x2', px).attr('y1', bottom).attr('y2', bottom - 12).attr('stroke', col).attr('stroke-width', 2.2);
    if (!multi) g0.append('text').attr('x', px + 5).attr('y', bottom - 16).attr('font-size', th.mark).attr('fill', INK2).text(`${tr(lang, 'Mediana', 'Median')} ${f(inv(med))} | n = ${fmt(c.g.v.length)}`);
  }
  g0.append('text').attr('x', left).attr('y', top - 2).attr('font-size', th.mark).attr('fill', INK3).text(tr(lang, 'Densidad (forma de la distribución; la marca inferior es la mediana)', 'Density (shape of the distribution; the bottom tick is the median)'));
  return { plot: { x: left, y: top, w: right - left, h: bottom - top }, shown: groups.length };
}

/* ---------- treemap ---------- */
export function treemap(st, view, ctx) {
  const { th, lang } = st; if (!view.level) return needLevel(st);
  const M = view.enc.y || 'frac';
  const all = unitsOf(view, ctx).filter((e) => e[M] > 0); if (!all.length) return emptyMessage(st, tr(lang, 'No hay valores para ese indicador', 'No values for that indicator'));
  const sorted = [...all].sort((a, b) => b[M] - a[M]); const units = sorted.slice(0, view.opts.topN || 25); const rest = sorted.slice(units.length);
  const additive = ['docs', 'frac', 'cites', 'citesWos', 'citesScopus', 'citesOpenalex'].includes(M);
  const enc = colorEncoding(view, units, lang); const f = measureFormat(M, true);
  const lh = legend(st, view, [enc.legend]);
  const nodes = units.map((e) => ({ e, value: e[M] }));
  if (additive && rest.length && view.opts.other !== false) nodes.push({ other: true, value: d3.sum(rest, (e) => e[M]), n: rest.length });
  const total = d3.sum(nodes, (n) => n.value);
  const x0 = st.pad; const y0 = st.top + lh + 4; const w = st.w - st.pad * 2; const h = st.h - st.bottom - y0;
  const root = d3.treemap().size([w, h]).paddingInner(2.5).round(true)(d3.hierarchy({ children: nodes }).sum((d) => d.value).sort((a, b) => (a.data.other ? 1 : b.data.other ? -1 : b.value - a.value)));
  const g = st.svg.append('g').attr('transform', `translate(${x0},${y0})`);
  for (const leaf of root.leaves()) {
    const d = leaf.data; const fill = d.other ? OTHER : enc.of(d.e); const cw = leaf.x1 - leaf.x0; const ch = leaf.y1 - leaf.y0;
    const name = d.other ? tr(lang, `Otros (${d.n})`, `Other (${d.n})`) : unitLabel(d.e, ctx, view);
    hover(g.append('rect').attr('x', leaf.x0).attr('y', leaf.y0).attr('width', cw).attr('height', ch).attr('rx', 2).attr('fill', fill).datum(d),
      () => ({ title: d.other ? name : d.e.name, rows: [[measureLabel(M, lang), f(d.value)], ...(additive ? [[tr(lang, '% del total', '% of total'), (d.value / total * 100).toFixed(1) + ' %']] : [])] }));
    if (view.opts.labels !== 'none' && cw > 44 && ch > th.mark * 2.6) {
      const lines = wrapText(name, cw - 12, th.mark + 0.5, 600, Math.max(1, Math.floor((ch - th.mark * 1.6 - 8) / (th.mark * 1.25))));
      const t = g.append('text').attr('font-size', th.mark + 0.5).attr('fill', textOn(fill)).style('pointer-events', 'none');
      lines.forEach((l, i) => t.append('tspan').attr('x', leaf.x0 + 7).attr('y', leaf.y0 + th.mark * 1.5 + i * th.mark * 1.25).attr('font-weight', 600).text(l));
      t.append('tspan').attr('x', leaf.x0 + 7).attr('y', leaf.y0 + th.mark * 1.5 + lines.length * th.mark * 1.25).attr('fill-opacity', 0.85).text(additive ? `${f(d.value)} | ${(d.value / total * 100).toFixed(0)} %` : f(d.value));
    }
  }
  return { plot: { x: x0, y: y0, w, h }, shown: units.length };
}

/* ---------- concentration (Lorenz) ---------- */
export function lorenz(st, view, ctx) {
  const { th, lang } = st; if (!view.level) return needLevel(st);
  const M = view.enc.y || 'docs';
  const vals = unitsOf({ ...view, opts: { ...view.opts, minDocs: 0 } }, ctx).map((e) => e[M]).filter((v) => v != null && v >= 0).sort((a, b) => a - b);
  const total = d3.sum(vals); const n = vals.length;
  if (n < 3 || !total) return emptyMessage(st, tr(lang, 'No hay unidades suficientes', 'Not enough units'));
  const pts = [[0, 0]]; let acc = 0; let area = 0;
  vals.forEach((v, i) => { const prev = acc / total; acc += v; pts.push([(i + 1) / n, acc / total]); area += (prev + acc / total) / (2 * n); });
  const gini = 1 - 2 * area; const topShare = (p) => { const k = Math.max(1, Math.round(n * p)); return d3.sum(vals.slice(n - k)) / total; };
  const col = palette(view)[0]; const pc = (v) => Math.round(v * 100) + ' %';
  const size = Math.min(st.w - st.pad * 2 - 60, st.h - st.top - st.bottom - th.tick - th.label * 2.6 - 30);
  const left = st.pad + 46 + Math.max(0, (st.w - st.pad * 2 - 60 - size) / 2); const top = st.top + th.label + 18; const bottom = top + size; const right = left + size;
  const x = d3.scaleLinear().domain([0, 1]).range([left, right]); const y = d3.scaleLinear().domain([0, 1]).range([bottom, top]);
  const g = st.svg.append('g'); const unit = inLang(LEVELS[view.level].label, lang).toLowerCase();
  axisY(g, y, { x: left, x1: right, th, fmtTick: pc, ticks: 5, title: tr(lang, `% acumulado de ${measureLabel(M, lang).toLowerCase()}`, `Cumulative % of ${measureLabel(M, lang).toLowerCase()}`), grid: view.opts.grid !== false, y0: top });
  axisX(g, x, { y: bottom, th, x0: left, x1: right, fmtTick: pc, ticks: 5, title: tr(lang, `% acumulado de ${unit} (de menor a mayor)`, `Cumulative % of ${unit} (lowest to highest)`) });
  g.append('line').attr('x1', left).attr('y1', bottom).attr('x2', right).attr('y2', top).attr('stroke', INK3).attr('stroke-dasharray', '4 3');
  g.append('path').attr('d', d3.area().x((p) => x(p[0])).y0((p) => y(p[0])).y1((p) => y(p[1]))(pts)).attr('fill', col).attr('fill-opacity', 0.12);
  g.append('path').attr('d', d3.line().x((p) => x(p[0])).y((p) => y(p[1]))(pts)).attr('fill', 'none').attr('stroke', col).attr('stroke-width', 2.2);
  const notes = [`Gini ${gini.toFixed(2)}`, tr(lang, `El 10 % superior concentra el ${pc(topShare(0.1))}`, `The top 10% holds ${pc(topShare(0.1))}`), tr(lang, `El 1 % superior, el ${pc(topShare(0.01))}`, `The top 1%, ${pc(topShare(0.01))}`), `${fmt(n)} ${unit}`];
  notes.forEach((t, i) => g.append('text').attr('x', left + 14).attr('y', top + 18 + i * th.label * 1.5).attr('font-size', i === 0 ? th.label * 1.25 : th.label).attr('font-weight', i === 0 ? 650 : 400).attr('fill', i === 0 ? INK : INK2).text(t));
  return { plot: { x: left, y: top, w: size, h: size }, shown: n, gini };
}

/* ---------- composition (100% bars) ---------- */
export function barShare(st, view, ctx) {
  const { th, lang } = st; if (!view.level) return emptyMessage(st, tr(lang, 'Elige de qué partes se compone', 'Choose which parts it is made of'));
  const P = LEVELS[view.level]; const keyOf = (v) => (P.fold ? fold(v) : v);
  const groups = groupsOf(ctx.records, view.enc.split, view.opts.topN || 8, lang);
  // each record shares 1 among its parts, so every bar adds up to 100%
  const totals = new Map(); const rows = groups.map((g) => {
    const m = new Map(); let n = 0;
    for (const r of g.recs) {
      // a document shares 1 among its parts; where signatures matter (gender) each signature weighs the same
      const vals = recordValues(r, view.level).map(keyOf); if (!vals.length) continue; n++;
      const parts = P.byCount ? vals : [...new Set(vals)];
      for (const p of parts) { m.set(p, (m.get(p) || 0) + 1 / parts.length); totals.set(p, (totals.get(p) || 0) + 1 / parts.length); }
    }
    return { ...g, m, n };
  }).filter((g) => g.n > 0);
  if (!rows.length) return emptyMessage(st, tr(lang, 'No hay datos para esa composición', 'No data for that composition'));
  const order = isGenderKey(view.level) ? genderSort([...totals.keys()]) : [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k); const parts = order.slice(0, 7); const hasOther = order.length > 7;
  const color = colorScale(parts, view, view.level);
  const lh = legend(st, view, [{ type: 'cat', shape: 'rect', title: inLang(P.label, lang), items: [...parts.map((k) => ({ name: displayName(view.level, k, lang), color: color(k) })), ...(hasOther ? [{ name: tr(lang, 'El resto', 'The rest'), color: OTHER }] : [])] }]);
  const names = rows.map((g) => g.name || tr(lang, 'Todos los documentos', 'All documents')); const labelW = Math.min(st.w * 0.3, Math.max(...names.map((n) => textWidth(n, th.tick))) + 4);
  const left = st.pad + labelW + 10; const top = st.top + lh + 8; const right = st.w - st.pad - 60; const bottom = st.h - st.bottom - th.tick - 16;
  const rowH = Math.min(46, (bottom - top) / rows.length);
  const y = d3.scaleBand().domain(rows.map((g) => g.key)).range([top, top + rowH * rows.length]).padding(0.24);
  const x = d3.scaleLinear().domain([0, 1]).range([left, right]); const g0 = st.svg.append('g'); const base = y.range()[1] + 4;
  axisX(g0, x, { y: base, th, x0: left, x1: right, fmtTick: (v) => Math.round(v * 100) + ' %', ticks: 5, line: false });
  rows.forEach((g, i) => {
    const cy = y(g.key); const bh = Math.min(y.bandwidth(), 28); const yy = cy + (y.bandwidth() - bh) / 2; let acc = 0;
    g0.append('text').attr('x', left - 10).attr('y', yy + bh / 2 + th.tick * 0.35).attr('text-anchor', 'end').attr('font-size', th.tick).attr('fill', INK).text(fitText(names[i], labelW, th.tick)).append('title').text(names[i]);
    const segs = [...parts.map((k) => [k, g.m.get(k) || 0]), ...(hasOther ? [['__other', g.n - d3.sum(parts, (k) => g.m.get(k) || 0)]] : [])];
    for (const [k, v] of segs) {
      const share = v / g.n; if (share <= 0.0005) { continue; }
      const px = x(acc); const w = Math.max(0.5, x(acc + share) - px - 2); acc += share; const fill = k === '__other' ? OTHER : color(k);
      const name = k === '__other' ? tr(lang, 'El resto', 'The rest') : displayName(view.level, k, lang);
      hover(g0.append('rect').attr('x', px).attr('y', yy).attr('width', w).attr('height', bh).attr('rx', 2).attr('fill', fill).datum({ name, share, v }), (d) => ({ title: d.name, sub: names[i], rows: [['%', (d.share * 100).toFixed(1) + ' %'], [tr(lang, 'Documentos (fracc.)', 'Documents (fract.)'), fmt(d.v, 1)]] }));
      const label = Math.round(share * 100) + ' %';
      if (view.opts.labels !== 'none' && w > textWidth(label, th.mark, 600) + 10) g0.append('text').attr('x', px + 6).attr('y', yy + bh / 2 + th.mark * 0.36).attr('font-size', th.mark).attr('font-weight', 600).attr('fill', textOn(fill)).style('pointer-events', 'none').text(label);
    }
    g0.append('text').attr('x', right + 8).attr('y', yy + bh / 2 + th.mark * 0.35).attr('font-size', th.mark).attr('fill', INK3).text(`n = ${fmt(g.n)}`);
  });
  return { plot: { x: left, y: top, w: right - left, h: base - top }, shown: rows.length };
}

/* ---------- overlap between databases (UpSet) ---------- */
export function upset(st, view, ctx) {
  const { th, lang } = st; const combos = overlap(ctx.records).slice(0, 12);
  const dbs = [...new Set(combos.flatMap((c) => c.dbs))];
  if (dbs.length < 2) return emptyMessage(st, tr(lang, 'Hacen falta datos de al menos dos bases', 'Data from at least two databases are needed'));
  const totals = new Map(dbs.map((d) => [d, ctx.records.filter((r) => r.db.includes(d)).length])); dbs.sort((a, b) => totals.get(b) - totals.get(a));
  const col = palette(view)[0]; const n = ctx.records.length;
  const nameW = Math.max(...dbs.map((d) => textWidth(DBS[d].name, th.label, 600))) + 8; const setW = Math.min(170, st.w * 0.2);
  const left = st.pad + nameW + setW + 30; const right = st.w - st.pad - 8; const top = st.top + th.label + 22;
  const matrixH = dbs.length * 30; const bottom = st.h - st.bottom - matrixH - 22;
  const x = d3.scaleBand().domain(combos.map((c) => c.dbs.join('+'))).range([left, Math.min(right, left + combos.length * 74)]).padding(0.34);
  const y = numScale([0, d3.max(combos, (c) => c.n)], [bottom, top]);
  const g = st.svg.append('g');
  axisY(g, y, { x: left, x1: x.range()[1], th, fmtTick: (v) => fmt(v), ticks: 4, title: tr(lang, 'Documentos en cada combinación', 'Documents in each combination'), grid: view.opts.grid !== false, y0: top });
  const my = d3.scalePoint().domain(dbs).range([bottom + 30, bottom + 30 + (dbs.length - 1) * 30]);
  const sx = d3.scaleLinear().domain([0, d3.max([...totals.values()])]).range([0, setW]);
  dbs.forEach((d, i) => {
    if (i % 2 === 0) g.append('rect').attr('x', st.pad).attr('y', my(d) - 15).attr('width', x.range()[1] - st.pad + 6).attr('height', 30).attr('rx', 2).attr('fill', EMPTY);
    g.append('text').attr('x', st.pad + 8).attr('y', my(d) + th.label * 0.35).attr('font-size', th.label).attr('font-weight', 600).attr('fill', INK).text(DBS[d].name);
    g.append('rect').attr('x', st.pad + nameW + 14).attr('y', my(d) - 6).attr('width', sx(totals.get(d))).attr('height', 12).attr('rx', 3).attr('fill', NEUTRAL);
    g.append('text').attr('x', st.pad + nameW + 20 + sx(totals.get(d))).attr('y', my(d) + th.mark * 0.35).attr('font-size', th.mark).attr('fill', INK2).text(fmt(totals.get(d)));
  });
  for (const c of combos) {
    const cx = x(c.dbs.join('+')) + x.bandwidth() / 2; const bw = Math.min(x.bandwidth(), 28); const py = y(c.n);
    hover(g.append('path').attr('d', `M${cx - bw / 2},${bottom}V${py + 3}q0,-3 3,-3h${bw - 6}q3,0 3,3V${bottom}Z`).attr('fill', col).datum(c), (d) => ({ title: d.dbs.map((k) => DBS[k].short).join(' + '), sub: d.dbs.length === 1 ? tr(lang, 'Solo en esta base', 'Only in this database') : tr(lang, 'En todas estas bases y en ninguna otra', 'In all of these and no other'), rows: [[tr(lang, 'Documentos', 'Documents'), fmt(d.n)], ['%', (d.n / n * 100).toFixed(1) + ' %']] }));
    g.append('text').attr('x', cx).attr('y', py - 6).attr('text-anchor', 'middle').attr('font-size', th.mark).attr('font-weight', 600).attr('fill', INK).text(fmt(c.n));
    const on = dbs.filter((d) => c.dbs.includes(d));
    if (on.length > 1) g.append('line').attr('x1', cx).attr('x2', cx).attr('y1', my(on[0])).attr('y2', my(on[on.length - 1])).attr('stroke', INK).attr('stroke-width', 2.2);
    for (const d of dbs) g.append('circle').attr('cx', cx).attr('cy', my(d)).attr('r', 6).attr('fill', c.dbs.includes(d) ? INK : NEUTRAL);
  }
  return { plot: { x: left, y: top, w: x.range()[1] - left, h: bottom - top }, shown: combos.length };
}

/* ---------- pictogram of people ---------- */
// One neutral figure for everybody: the category is carried by colour, never by a skirt
// or a pair of trousers.
const PERSON = 'M5,0.4a2.6,2.6 0 1 1 0,5.2a2.6,2.6 0 1 1 0,-5.2z M1.2,10.4q0,-3.6 3.8,-3.6q3.8,0 3.8,3.6v5.2q0,0.9 -0.9,0.9h-0.5v4.6q0,0.9 -0.9,0.9h-3q-0.9,0 -0.9,-0.9v-4.6h-0.5q-0.9,0 -0.9,-0.9z';
export function pictogram(st, view, ctx) {
  const { th, lang } = st; if (!view.level) return needLevel(st);
  const D = view.enc.color; if (!D) return emptyMessage(st, tr(lang, 'Elige qué distingue a las personas (color)', 'Choose what tells people apart (colour)'));
  const gen = isGenderKey(D);
  let units = unitsOf(view, ctx);
  if (gen && !units.some((e) => e[D] && e[D] !== 'U')) return emptyMessage(st, tr(lang, 'Infiere antes el género en Datos → Enriquecer', 'Infer gender first under Data → Enrich'));
  if (view.opts.known && gen) units = units.filter((e) => e[D] && e[D] !== 'U');
  const counts = d3.rollup(units, (v) => v.length, (e) => e[D] || (gen ? 'U' : ''));
  let keys = gen ? genderSort([...counts.keys()]) : [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const total = units.length; if (!total) return emptyMessage(st, tr(lang, 'No hay unidades que mostrar', 'No units to show'));
  let cats = keys.slice(0, 7).map((k) => ({ key: k, n: counts.get(k), name: dimLabel(D, k, lang) }));
  if (keys.length > 7) cats.push({ key: '__other', n: d3.sum(keys.slice(7), (k) => counts.get(k)), name: tr(lang, 'El resto', 'The rest') });
  const scale = colorScale(cats.map((c) => c.key), view, D); const colorOf = (c) => (c.key === '__other' ? OTHER : scale(c.key));
  // share the figures out by largest remainder, so that they always add up
  const N = view.opts.icons || 100; let left = N;
  for (const c of cats) { c.share = c.n / total; c.exact = c.share * N; c.icons = Math.floor(c.exact); left -= c.icons; }
  for (const c of [...cats].sort((a, b) => (b.exact - b.icons) - (a.exact - a.icons)).slice(0, left)) c.icons++;
  const seq = cats.flatMap((c) => Array.from({ length: c.icons }, () => c));
  // layout: grid of figures on the left, big readable numbers on the right
  const sideW = Math.min(300, Math.max(210, st.w * 0.27)); const top = st.top + 8; const capH = th.note * 1.5 + 10;
  const areaW = st.w - st.pad * 2 - sideW - 24; const areaH = st.h - st.bottom - top - capH - 14;
  let best = null;
  for (const cols of [10, 20, 25, 5, 50]) { if (N % cols) continue; const rows = N / cols; const cell = Math.min(areaW / cols, areaH / (rows * 2.25)); if (!best || cell > best.cell) best = { cols, rows, cell }; }
  const { cols, cell } = best; const cw = cell; const chh = cell * 2.25; const k = (cell * 0.78) / 10;
  const gx = st.pad + Math.max(0, (areaW - cols * cw) / 2); const gy = top + Math.max(0, (areaH - best.rows * chh) / 2);
  const g = st.svg.append('g'); const unit = inLang(LEVELS[view.level].label, lang).toLowerCase();
  seq.forEach((c, i) => {
    const x = gx + (i % cols) * cw + (cw - 10 * k) / 2; const y = gy + Math.floor(i / cols) * chh + (chh - 22.4 * k) / 2;
    hover(g.append('path').attr('d', PERSON).attr('transform', `translate(${x},${y}) scale(${k})`).attr('fill', colorOf(c)).datum(c),
      (d) => ({ title: d.name, rows: [['%', fmt(d.share * 100, 1) + ' %'], [inLang(LEVELS[view.level].label, lang), fmt(d.n)]] }));
  });
  g.append('text').attr('x', gx).attr('y', gy + best.rows * chh + th.note * 1.5).attr('font-size', th.note).attr('fill', INK3)
    .text(tr(lang, `Cada figura representa el ${fmt(100 / N, 1)} % de ${fmt(total)} ${unit}`, `Each figure stands for ${fmt(100 / N, 1)}% of ${fmt(total)} ${unit}`)
      + (gen ? (view.opts.known ? tr(lang, ' con género determinado', ' of determined gender') : '') + tr(lang, ' | género inferido a partir del nombre', ' | gender inferred from the name') : ''));
  // the key sits beside the grid, centred on it; integer percentages only when they add up to 100
  const headH = th.label + 12; const sx = st.w - st.pad - sideW; const rowH = Math.min(86, (areaH + capH - headH) / cats.length);
  let sy = top + Math.max(0, (areaH + capH - headH - rowH * cats.length) / 2);
  const digits = d3.sum(cats, (c) => Math.round(c.share * 100)) === 100 ? 0 : 1; const pc = (c) => fmt(c.share * 100, digits) + ' %';
  g.append('text').attr('x', sx).attr('y', sy + th.label).attr('font-size', th.label).attr('font-weight', 600).attr('fill', INK).text(inLang(DIMS[D]?.label, lang) || '');
  sy += headH;
  for (const c of cats) {
    const big = Math.min(34, rowH * 0.42) * th.s;
    g.append('path').attr('d', PERSON).attr('transform', `translate(${sx},${sy + 2}) scale(${(big * 1.05) / 22.4})`).attr('fill', colorOf(c));
    const tx = sx + big * 0.62 + 4;
    g.append('text').attr('x', tx).attr('y', sy + big * 0.86).attr('font-size', big).attr('font-weight', 680).attr('fill', INK).text(pc(c));
    g.append('text').attr('x', tx).attr('y', sy + big * 0.86 + th.label * 1.35).attr('font-size', th.label).attr('fill', INK2).text(`${fitText(c.name, sideW - big - 70, th.label)} | ${fmt(c.n)}`);
    sy += rowH;
  }
  return { plot: null, shown: total, csv: () => [[inLang(DIMS[D]?.label, lang) || '', unit, '%'], ...cats.map((c) => [c.name, c.n, (c.share * 100).toFixed(2)])].map((r) => r.join(',')).join('\r\n') };
}
