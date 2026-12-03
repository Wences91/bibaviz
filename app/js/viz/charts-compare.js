// Comparison & benchmarking: scatter, lollipop, ranked bars, dumbbell, heatmap, slope chart.
import { buildEntities, recordValues, displayName, LEVELS, DIMS, MEASURES } from '../data/entities.js';
import { countryName } from '../data/countries.js';
import { DOC_TYPES, OA } from '../data/schema.js';
import { fold } from '../core/util.js';
import { colorScale, ramp, palette, textOn, isGenderKey, genderColor, genderSort, OTHER, NEUTRAL, INK, INK2, INK3, SURFACE, GRID, EMPTY } from './theme.js';
import { GENDER, TEAM } from '../data/gender.js';
import { legend, limits, clip, axisX, axisY, numScale, logTicks, hover, measureFormat, measureLabel, textWidth, fitText, emptyMessage, refValue, placeLabels, drawLabels, labelSet, yLabelWidth } from './frame.js';
import { inLang, tr } from '../core/ca.js';

const d3 = window.d3;

/** Units of the view's level, after the minimum-documents threshold. */
export function unitsOf(view, ctx, level = view.level) {
  let list = ctx.entities(level);
  const min = view.opts.minDocs || 0;
  if (min > 1 && level !== 'documents') list = list.filter((e) => e.docs >= min);
  return list;
}
export function topUnits(view, ctx, by, n = view.opts.topN || 15) {
  const list = unitsOf(view, ctx).filter((e) => e[by] != null);
  return [...list].sort((a, b) => b[by] - a[by] || b.docs - a.docs).slice(0, n);
}
/** Short label for a unit: documents become "Surname 2021". */
export function unitLabel(e, ctx, view) {
  if (view.level !== 'documents') return e.name;
  const r = ctx.records[e.recs[0]];
  const a = r.authors[0] ? r.authors[0].split(',')[0] : (r.title || '').slice(0, 18);
  return `${a}${r.authors.length > 1 ? ' et al.' : ''} ${r.year ?? ''}`.trim();
}
export function dimLabel(dim, value, lang) {
  if (value == null || value === '') return tr(lang, 'Sin dato', 'No data');
  if (dim === 'mainCountry' || dim === 'firstCountry') return countryName(value, lang);
  if (dim === 'teamGender') return inLang(TEAM[value], lang) || value;
  if (isGenderKey(dim)) return inLang(GENDER[value], lang) || value;
  if (dim === 'type') return inLang(DOC_TYPES[value], lang) || value;
  if (dim === 'oa') return inLang(OA[value], lang) || value;
  return String(value);
}
/** Colour encoding of a set of units: categorical dimension, sequential measure or none. */
export function colorEncoding(view, units, lang, channel = 'color') {
  const c = view.enc[channel];
  if (!c) return { kind: 'none', of: () => palette(view)[0], legend: null };
  if (isGenderKey(c)) { // fixed colours and order: women, (mixed,) men, undetermined
    const keys = genderSort([...new Set(units.map((e) => e[c] || 'U'))]);
    return { kind: 'cat', of: (e) => genderColor(e[c] || 'U'), legend: { type: 'cat', title: inLang(DIMS[c].label, lang), items: keys.map((k) => ({ name: dimLabel(c, k, lang), color: genderColor(k) })) } };
  }
  if (DIMS[c]) {
    const counts = d3.rollup(units, (v) => v.length, (e) => e[c] || '');
    const keys = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
    const top = keys.slice(0, 7); const scale = colorScale(top, view);
    return { kind: 'cat', of: (e) => (top.includes(e[c] || '') ? scale(e[c] || '') : OTHER),
      legend: { type: 'cat', title: inLang(DIMS[c].label, lang), items: [...top.map((k) => ({ name: dimLabel(c, k, lang), color: scale(k) })), ...(keys.length > 7 ? [{ name: tr(lang, 'El resto', 'The rest'), color: OTHER }] : [])] } };
  }
  const vals = units.map((e) => e[c]).filter((v) => v != null); const lo = d3.min(vals) ?? 0; const hi = d3.max(vals) ?? 1; const fn = ramp(view);
  const t = d3.scaleLinear().domain([lo, hi === lo ? lo + 1 : hi]).range([0.12, 1]).clamp(true);
  return { kind: 'seq', of: (e) => (e[c] == null ? NEUTRAL : fn(t(e[c]))), legend: { type: 'ramp', title: measureLabel(c, lang), fn: (x) => fn(0.12 + x * 0.88), domain: [lo, hi], fmt: measureFormat(c, true) } };
}
function tipRows(e, ids, lang) {
  return ids.filter(Boolean).filter((id, i, a) => a.indexOf(id) === i).map((id) => [DIMS[id] ? inLang(DIMS[id].label, lang) : measureLabel(id, lang), DIMS[id] ? dimLabel(id, e[id], lang) : measureFormat(id)(e[id])]);
}
const needLevel = (st) => emptyMessage(st, tr(st.lang, 'Elige el nivel de análisis para empezar', 'Choose the level of analysis to begin'));

/* ---------- scatter ---------- */
export function scatter(st, view, ctx) {
  const { th, lang } = st; if (!view.level) return needLevel(st);
  const X = view.enc.x; const Y = view.enc.y; const S = view.enc.size;
  if (!X || !Y) return emptyMessage(st, tr(lang, 'Arrastra un indicador a cada eje', 'Drag an indicator onto each axis'));
  // limits set by hand zoom in: what falls outside them is left out of the figure
  const lx = limits(view, 'x'); const ly = limits(view, 'y'); const inside = (v, l) => (l.min == null || v >= l.min) && (l.max == null || v <= l.max);
  let units = unitsOf(view, ctx).filter((e) => e[X] != null && e[Y] != null && inside(e[X], lx) && inside(e[Y], ly));
  const rankBy = view.level === 'documents' ? (S || Y) : 'docs';
  units = [...units].sort((a, b) => (b[rankBy] ?? 0) - (a[rankBy] ?? 0)).slice(0, view.opts.topN || 40);
  if (!units.length) return emptyMessage(st, tr(lang, 'No hay unidades con esos indicadores', 'No units have those indicators'));
  const fx = measureFormat(X, true); const fy = measureFormat(Y, true);
  let enc = colorEncoding(view, units, lang);
  const refs = view.opts.refLines || []; const refX = refs.find((r) => r.axis === 'x'); const refY = refs.find((r) => r.axis === 'y');
  const vx = refX ? refValue(refX, units.map((e) => e[X])) : null; const vy = refY ? refValue(refY, units.map((e) => e[Y])) : null;
  const pal = palette(view);
  if (view.opts.colorByRef && (vx != null || vy != null)) {
    // colour by position relative to the reference line(s)
    const above = (e) => (vy != null ? e[Y] >= vy : e[X] >= vx);
    enc = { kind: 'ref', of: (e) => (above(e) ? pal[0] : pal[1]), legend: { type: 'cat', items: [
      { name: tr(lang, 'Por encima de la referencia', 'Above the reference'), color: pal[0] }, { name: tr(lang, 'Por debajo', 'Below'), color: pal[1] }] } };
  }
  const sv = S ? units.map((e) => e[S] || 0) : []; const rScale = S ? d3.scaleSqrt().domain([0, d3.max(sv) || 1]).range([3 * th.k, Math.max(9, Math.min(24, st.w / 42)) * th.k]) : () => 5.5 * th.k;
  const sizeLegend = S ? { type: 'size', title: tr(lang, 'Tamaño', 'Size'), sub: measureLabel(S, lang).toLowerCase(), scale: rScale, values: [...niceSizes(d3.max(sv) || 1), d3.max(sv) || 1], fmt: measureFormat(S, true) } : null;
  const lh = legend(st, view, [enc.legend, sizeLegend]);
  const y = numScale(units.map((e) => e[Y]), [0, 1], { log: !!view.opts.logY, zero: view.opts.zero !== false && !/Year|year/.test(Y), ...ly });
  const yt = view.opts.logY ? logTicks(y) : y.ticks(5);
  const left = st.pad + yLabelWidth(yt.map(fy), th) + 8; const top = st.top + lh + th.label + 18; const bottom = st.h - st.bottom - th.tick - th.label * 1.25 - 20; const right = st.w - st.pad - 6;
  y.range([bottom, top]);
  const x = numScale(units.map((e) => e[X]), [left + 6, right], { log: !!view.opts.logX, zero: view.opts.zero !== false && !/Year|year/.test(X), ...lx });
  const g = st.svg.append('g');
  axisY(g, y, { x: left, x1: right, th, fmtTick: fy, values: yt, title: measureLabel(Y, lang) + (view.opts.logY ? ' (log)' : ''), grid: view.opts.grid !== false, y0: top, slot: 'y' });
  axisX(g, x, { y: bottom, th, x0: left, x1: right, fmtTick: fx, values: view.opts.logX ? logTicks(x) : null, title: measureLabel(X, lang) + (view.opts.logX ? ' (log)' : ''), slot: 'x' });
  const refLabel = (r, v, f) => (r.label || (r.kind === 'mean' ? tr(lang, 'Media', 'Mean') : r.kind === 'median' ? tr(lang, 'Mediana', 'Median') : '')) + ' ' + f(v);
  if (vx != null) { const px = x(vx); g.append('line').attr('x1', px).attr('x2', px).attr('y1', top).attr('y2', bottom).attr('stroke', INK2).attr('stroke-width', 1).attr('stroke-dasharray', '4 3');
    g.append('text').attr('x', px + 5).attr('y', top + th.mark).attr('font-size', th.mark).attr('fill', INK2).text(refLabel(refX, vx, fx)); }
  if (vy != null) { const py = y(vy); g.append('line').attr('x1', left).attr('x2', right).attr('y1', py).attr('y2', py).attr('stroke', INK2).attr('stroke-width', 1).attr('stroke-dasharray', '4 3');
    g.append('text').attr('x', right).attr('y', py - 5).attr('text-anchor', 'end').attr('font-size', th.mark).attr('fill', INK2).text(refLabel(refY, vy, fy)); }
  const pts = units.map((e) => ({ e, x: x(e[X]), y: y(e[Y]), r: rScale(e[S] || 0), text: unitLabel(e, ctx, view), priority: (e[S] ?? e.docs ?? 0) })).sort((a, b) => b.r - a.r);
  const dots = g.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (d) => d.x).attr('cy', (d) => d.y).attr('r', (d) => d.r)
    .attr('fill', (d) => enc.of(d.e)).attr('fill-opacity', S ? 0.82 : 0.92).attr('stroke', SURFACE).attr('stroke-width', 1.5);
  hover(dots, (d) => ({ title: d.e.name, sub: view.level === 'documents' ? d.e.sub : null, rows: tipRows(d.e, [X, Y, S, view.enc.color, 'docs'].filter((k) => k && (view.level !== 'documents' || k !== 'docs')), lang) }));
  dots.on('click', (ev, d) => ctx.onPick?.(d.e.key, pts.map((p) => p.e.key)));
  const ls = labelSet(view, [...pts].sort((a, b) => b.priority - a.priority), (p) => p.e.key, Math.round(Math.min(18, units.length * 0.4) + 4));
  drawLabels(g, placeLabels(pts.filter((p) => ls.keys.has(p.e.key)), { x: left, y: top - 6, w: right - left + 14, h: bottom - top + 6 }, th, { force: ls.force }), th);
  return { plot: { x: left, y: top, w: right - left, h: bottom - top }, shown: units.length };
}
function niceSizes(max) {
  const a = d3.ticks(0, max, 3).filter((v) => v > 0);
  return a.length > 3 ? [a[0], a[Math.floor(a.length / 2)], a[a.length - 1]] : a.length ? a : [max];
}

/* ---------- lollipop & ranked bars ---------- */
function ranking(st, view, ctx, bars) {
  const { th, lang } = st; if (!view.level) return needLevel(st);
  const M = view.enc.x; if (!M) return emptyMessage(st, tr(lang, 'Elige un indicador', 'Choose an indicator'));
  const units = topUnits(view, ctx, M); if (!units.length) return emptyMessage(st, tr(lang, 'No hay unidades con ese indicador', 'No units have that indicator'));
  const f = measureFormat(M, true); const enc = colorEncoding(view, units, lang);
  const lh = legend(st, view, [enc.legend]);
  const names = units.map((e) => unitLabel(e, ctx, view));
  const labelW = Math.min(st.w * 0.36, Math.max(...names.map((n) => textWidth(n, th.tick))) + 4);
  const valW = Math.max(...units.map((e) => textWidth(f(e[M]), th.mark, 600))) + 10;
  const left = st.pad + labelW + 10; const top = st.top + lh + 6; const right = st.w - st.pad - valW; const bottom = st.h - st.bottom - th.tick - th.label * 1.25 - 20;
  const rowH = Math.min(34, (bottom - top) / units.length);
  const y = d3.scaleBand().domain(units.map((e) => e.key)).range([top, top + rowH * units.length]).padding(0.3);
  // a year is not counted from zero: its axis runs over the years there are
  const yearly = /year/i.test(M); const lim = limits(view, 'x'); const log = !!view.opts.logX && !yearly;
  const x = numScale(yearly ? units.map((e) => e[M]) : [0, ...units.map((e) => e[M])], [left, right], { zero: !yearly, log, ...lim });
  const g0 = st.svg.append('g'); const base = y.range()[1] + 4; const xt = log ? logTicks(x) : x.ticks(5);
  if (view.opts.grid !== false) for (const t of xt) g0.append('line').attr('x1', x(t) + 0.5).attr('x2', x(t) + 0.5).attr('y1', top).attr('y2', base).attr('stroke', GRID);
  axisX(g0, x, { y: base, th, x0: left, x1: right, fmtTick: f, values: xt, title: measureLabel(M, lang) + (log ? ' (log)' : ''), slot: 'x' });
  const g = lim.min != null || lim.max != null ? clip(st, st.svg.append('g'), { x: 0, y: top - th.mark - 10, w: right + valW + st.pad, h: base - top + th.mark + 10 }) : st.svg.append('g');
  const xin = (v) => Math.max(left, Math.min(right, x(v)));
  for (const ref of (view.opts.refLines || [])) {
    const v = refValue(ref, unitsOf(view, ctx).map((e) => e[M])); if (v == null || v > x.domain()[1]) continue;
    g.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', top - 4).attr('y2', base).attr('stroke', INK2).attr('stroke-dasharray', '4 3');
    g.append('text').attr('x', x(v) + 4).attr('y', top - 6).attr('font-size', th.mark).attr('fill', INK2).text((ref.label || (ref.kind === 'mean' ? tr(lang, 'Media', 'Mean') : ref.kind === 'median' ? tr(lang, 'Mediana', 'Median') : '')) + ' ' + f(v));
  }
  units.forEach((e, i) => {
    const cy = y(e.key) + y.bandwidth() / 2; const px = xin(e[M]); const col = enc.of(e);
    g.append('text').attr('x', left - 10).attr('y', cy + th.tick * 0.35).attr('text-anchor', 'end').attr('font-size', th.tick).attr('fill', INK).text(fitText(names[i], labelW, th.tick)).append('title').text(e.name);
    let mark;
    if (bars) {
      const bh = Math.min(y.bandwidth(), 20); const w = Math.max(1, px - left);
      mark = g.append('path').attr('d', `M${left},${cy - bh / 2}h${Math.max(0, w - 3)}q3,0 3,3v${bh - 6}q0,3 -3,3h${-Math.max(0, w - 3)}Z`).attr('fill', col);
    } else {
      g.append('line').attr('x1', left).attr('x2', px).attr('y1', cy).attr('y2', cy).attr('stroke', NEUTRAL).attr('stroke-width', 1.6);
      mark = g.append('circle').attr('cx', px).attr('cy', cy).attr('r', Math.min(6.5, y.bandwidth() / 1.6) * th.k).attr('fill', col).attr('stroke', SURFACE).attr('stroke-width', 1.5);
    }
    hover(mark.datum(e), (d) => ({ title: d.name, rows: tipRows(d, [M, 'docs', view.enc.color], lang) }));
    if (view.opts.labels !== 'none') g.append('text').attr('x', px + (bars ? 6 : 11)).attr('y', cy + th.mark * 0.36).attr('font-size', th.mark).attr('font-weight', 600).attr('fill', INK).text(f(e[M]));
  });
  g.append('line').attr('x1', left + 0.5).attr('x2', left + 0.5).attr('y1', top).attr('y2', base).attr('stroke', INK3);
  return { plot: { x: left, y: top, w: right - left, h: base - top }, shown: units.length };
}
export const lollipop = (st, view, ctx) => ranking(st, view, ctx, false);
export const barRank = (st, view, ctx) => ranking(st, view, ctx, true);

/* ---------- dumbbell ---------- */
export function dumbbell(st, view, ctx) {
  const { th, lang } = st; if (!view.level) return needLevel(st);
  const A = view.enc.x; const B = view.enc.x2; if (!A || !B) return emptyMessage(st, tr(lang, 'Elige los dos indicadores a comparar', 'Choose the two indicators to compare'));
  const all = unitsOf(view, ctx).filter((e) => e[A] != null && e[B] != null);
  const sortBy = view.opts.sortBy || 'a';
  const score = (e) => (sortBy === 'diff' ? Math.abs(e[A] - e[B]) : sortBy === 'b' ? e[B] : e[A]);
  const units = [...all].sort((a, b) => b.docs - a.docs).slice(0, Math.max(view.opts.topN || 12, 1) * 3).sort((a, b) => score(b) - score(a)).slice(0, view.opts.topN || 12);
  if (!units.length) return emptyMessage(st, tr(lang, 'No hay unidades con ambos indicadores', 'No units have both indicators'));
  const pal = palette(view); const f = measureFormat(A, true);
  const lh = legend(st, view, [{ type: 'cat', items: [{ name: measureLabel(A, lang), color: pal[0] }, { name: measureLabel(B, lang), color: pal[1] }] }]);
  const names = units.map((e) => unitLabel(e, ctx, view)); const labelW = Math.min(st.w * 0.36, Math.max(...names.map((n) => textWidth(n, th.tick))) + 4);
  const left = st.pad + labelW + 10; const top = st.top + lh + 6; const right = st.w - st.pad - 40; const bottom = st.h - st.bottom - th.tick - 16;
  const rowH = Math.min(34, (bottom - top) / units.length);
  const y = d3.scaleBand().domain(units.map((e) => e.key)).range([top, top + rowH * units.length]).padding(0.3);
  // two years (first and last, say) are compared over the years there are, never from year zero
  const yearly = /year/i.test(A) && /year/i.test(B); const log = !!view.opts.logX && !yearly; const both = units.flatMap((e) => [e[A], e[B]]);
  const x = numScale(yearly ? both : [0, ...both], [left + 6, right], { zero: !yearly, log, pad: yearly ? 0.08 : 0.05, ...limits(view, 'x') });
  const g = st.svg.append('g'); const base = y.range()[1] + 4;
  const ticks = log ? logTicks(x) : yearly ? x.ticks(5).filter((t) => Number.isInteger(t)) : x.ticks(5);
  if (view.opts.grid !== false) for (const t of ticks) g.append('line').attr('x1', x(t) + 0.5).attr('x2', x(t) + 0.5).attr('y1', top).attr('y2', base).attr('stroke', GRID);
  axisX(g, x, { y: base, th, x0: left, x1: right, fmtTick: f, values: ticks });
  units.forEach((e, i) => {
    const cy = y(e.key) + y.bandwidth() / 2;
    g.append('text').attr('x', left - 10).attr('y', cy + th.tick * 0.35).attr('text-anchor', 'end').attr('font-size', th.tick).attr('fill', INK).text(fitText(names[i], labelW, th.tick)).append('title').text(e.name);
    g.append('line').attr('x1', x(e[A])).attr('x2', x(e[B])).attr('y1', cy).attr('y2', cy).attr('stroke', NEUTRAL).attr('stroke-width', 2.4).attr('stroke-linecap', 'round');
    for (const [m, c] of [[A, pal[0]], [B, pal[1]]]) hover(g.append('circle').attr('cx', x(e[m])).attr('cy', cy).attr('r', Math.min(6.5, y.bandwidth() / 1.6) * th.k).attr('fill', c).attr('stroke', SURFACE).attr('stroke-width', 1.5).datum(e), (d) => ({ title: d.name, rows: tipRows(d, [A, B, 'docs'], lang) }));
    if (view.opts.labels !== 'none') { const hi = Math.max(e[A], e[B]); g.append('text').attr('x', x(hi) + 11).attr('y', cy + th.mark * 0.36).attr('font-size', th.mark).attr('fill', INK2).text(`${f(e[A])} | ${f(e[B])}`); }
  });
  return { plot: { x: left, y: top, w: right - left, h: base - top }, shown: units.length };
}

/* ---------- heatmap (level × level) ---------- */
export function crossTab(records, rowLevel, colLevel, rowKeys, colKeys) {
  const rset = new Map(rowKeys.map((k, i) => [k, i])); const cset = new Map(colKeys.map((k, i) => [k, i]));
  const m = rowKeys.map(() => colKeys.map(() => 0));
  const keyer = (level) => (LEVELS[level].fold ? fold : (v) => v);
  const kr = keyer(rowLevel); const kc = keyer(colLevel);
  for (const r of records) {
    const rows = [...new Set(recordValues(r, rowLevel).map(kr))].filter((k) => rset.has(k)); if (!rows.length) continue;
    const cols = [...new Set(recordValues(r, colLevel).map(kc))].filter((k) => cset.has(k));
    for (const a of rows) for (const b of cols) m[rset.get(a)][cset.get(b)]++;
  }
  return m;
}
export function heatmap(st, view, ctx) {
  const { th, lang } = st; if (!view.level) return needLevel(st);
  const colLevel = view.enc.split; if (!colLevel) return emptyMessage(st, tr(lang, 'Elige qué va en las columnas', 'Choose what goes in the columns'));
  const rows = unitsOf(view, ctx).slice(0, view.opts.topN || 12); const cols = ctx.entities(colLevel).slice(0, view.opts.topCols || 10);
  if (!rows.length || !cols.length) return emptyMessage(st, tr(lang, 'No hay datos suficientes para cruzar', 'Not enough data to cross'));
  const m = crossTab(ctx.records, view.level, colLevel, rows.map((e) => e.key), cols.map((e) => e.key));
  const rowNorm = !!view.opts.rowNorm; const max = d3.max(m.flat()) || 1; const color = ramp(view);
  const lh = legend(st, view, [{ type: 'ramp', title: rowNorm ? tr(lang, '% de los documentos de cada fila', '% of each row\'s documents') : tr(lang, 'Documentos', 'Documents'), fn: color, domain: rowNorm ? [0, 1] : [0, max], fmt: rowNorm ? (v) => Math.round(v * 100) + ' %' : undefined }]);
  const rowNames = rows.map((e) => e.name); const labelW = Math.min(st.w * 0.3, Math.max(...rowNames.map((n) => textWidth(n, th.tick))) + 4);
  const colNames = cols.map((e) => e.name); const colH = Math.min(120, Math.max(...colNames.map((n) => textWidth(n, th.tick))) * 0.72 + 14);
  const left = st.pad + labelW + 10; const top = st.top + lh + colH; const bottom = st.h - st.bottom - 6;
  const x = d3.scaleBand().domain(cols.map((e) => e.key)).range([left, st.w - st.pad]).padding(0.06);
  const y = d3.scaleBand().domain(rows.map((e) => e.key)).range([top, Math.min(bottom, top + rows.length * 38)]).padding(0.08);
  const g = st.svg.append('g');
  cols.forEach((c) => g.append('text').attr('transform', `translate(${x(c.key) + x.bandwidth() / 2 + 3},${top - 8}) rotate(-40)`).attr('font-size', th.tick).attr('fill', INK2).text(fitText(c.name, colH * 1.25, th.tick)).append('title').text(c.name));
  rows.forEach((r, i) => {
    g.append('text').attr('x', left - 10).attr('y', y(r.key) + y.bandwidth() / 2 + th.tick * 0.35).attr('text-anchor', 'end').attr('font-size', th.tick).attr('fill', INK).text(fitText(r.name, labelW, th.tick)).append('title').text(r.name);
    cols.forEach((c, j) => {
      const v = m[i][j]; const t = rowNorm ? v / (r.docs || 1) : v / max; const fill = v ? color(0.08 + Math.min(1, t) * 0.92) : EMPTY;
      hover(g.append('rect').attr('x', x(c.key)).attr('y', y(r.key)).attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 2).attr('fill', fill).datum({ r, c, v }),
        (d) => ({ title: `${d.r.name} × ${d.c.name}`, rows: [[tr(lang, 'Documentos en común', 'Shared documents'), String(d.v)], [tr(lang, '% de la fila', '% of row'), Math.round(d.v / (d.r.docs || 1) * 100) + ' %']] }));
      const label = rowNorm ? Math.round(t * 100) + '' : String(v);
      if (view.opts.labels !== 'none' && v && x.bandwidth() > textWidth(label, th.mark) + 6 && y.bandwidth() > th.mark + 4) {
        g.append('text').attr('x', x(c.key) + x.bandwidth() / 2).attr('y', y(r.key) + y.bandwidth() / 2 + th.mark * 0.35).attr('text-anchor', 'middle').attr('font-size', th.mark).attr('fill', textOn(fill)).style('pointer-events', 'none').text(label);
      }
    });
  });
  return { plot: { x: left, y: top, w: st.w - st.pad - left, h: y.range()[1] - top }, shown: rows.length };
}

/* ---------- slope chart ---------- */
export function slope(st, view, ctx) {
  const { th, lang } = st; if (!view.level) return needLevel(st);
  const M = view.enc.x || 'docs';
  const years = ctx.records.map((r) => r.year).filter((y) => y != null); if (!years.length) return emptyMessage(st, tr(lang, 'No hay años en los datos', 'No years in the data'));
  const y0 = d3.min(years); const y1 = d3.max(years); const cut = view.opts.cutYear ?? Math.floor((y0 + y1) / 2);
  const A = ctx.records.filter((r) => r.year != null && r.year <= cut); const B = ctx.records.filter((r) => r.year != null && r.year > cut);
  if (!A.length || !B.length) return emptyMessage(st, tr(lang, 'Uno de los dos periodos está vacío. Ajusta el año de corte', 'One of the two periods is empty. Adjust the cut year'));
  const ea = new Map(buildEntities(A, view.level, { lang, citeOrder: ctx.citeOrder }).map((e) => [e.key, e]));
  const eb = new Map(buildEntities(B, view.level, { lang, citeOrder: ctx.citeOrder }).map((e) => [e.key, e]));
  const units = unitsOf(view, ctx).filter((e) => (ea.get(e.key)?.[M] ?? null) != null || (eb.get(e.key)?.[M] ?? null) != null).slice(0, view.opts.topN || 10);
  const rows = units.map((e) => ({ e, a: ea.get(e.key)?.[M] ?? 0, b: eb.get(e.key)?.[M] ?? 0 }));
  if (!rows.length) return emptyMessage(st, tr(lang, 'No hay unidades con datos en este nivel', 'No units with data at this level'));
  const f = measureFormat(M, true); const pal = palette(view);
  const lh = legend(st, view, [{ type: 'cat', shape: 'line', title: measureLabel(M, lang), items: [{ name: tr(lang, 'Sube', 'Rises'), color: pal[0] }, { name: tr(lang, 'Baja', 'Falls'), color: pal[1] }] }]);
  const nameW = Math.min(st.w * 0.3, Math.max(...rows.map((r) => textWidth(r.e.name, th.mark, th.wMark))) + 50);
  const left = st.pad + nameW; const right = st.w - st.pad - nameW; const top = st.top + lh + th.label + 16; const bottom = st.h - st.bottom - 12;
  const y = numScale(rows.flatMap((r) => [r.a, r.b]), [bottom, top], { zero: false, pad: 0.06 });
  const g = st.svg.append('g');
  for (const [px, label] of [[left, `${y0}–${cut}`], [right, `${cut + 1}–${y1}`]]) {
    g.append('line').attr('x1', px).attr('x2', px).attr('y1', top - 6).attr('y2', bottom + 6).attr('stroke', GRID).attr('stroke-width', 1.2);
    g.append('text').attr('x', px).attr('y', top - 14).attr('text-anchor', 'middle').attr('font-size', th.label).attr('font-weight', 600).attr('fill', INK).text(label);
  }
  const place = (side) => { // spread labels vertically so they do not overlap
    const items = rows.map((r) => ({ r, y: y(side === 'a' ? r.a : r.b) })).sort((p, q) => p.y - q.y); const gap = th.mark * 1.3;
    for (let i = 1; i < items.length; i++) if (items[i].y - items[i - 1].y < gap) items[i].y = items[i - 1].y + gap;
    return new Map(items.map((it) => [it.r, it.y]));
  };
  const la = place('a'); const lb = place('b');
  for (const r of rows) {
    const col = r.b > r.a ? pal[0] : r.b < r.a ? pal[1] : NEUTRAL; const ya = y(r.a); const yb = y(r.b);
    hover(g.append('line').attr('x1', left).attr('x2', right).attr('y1', ya).attr('y2', yb).attr('stroke', col).attr('stroke-width', 2.2).attr('stroke-linecap', 'round').datum(r), (d) => ({ title: d.e.name, rows: [[`${y0}–${cut}`, f(d.a)], [`${cut + 1}–${y1}`, f(d.b)]] }));
    g.append('circle').attr('cx', left).attr('cy', ya).attr('r', 4 * th.k).attr('fill', col).attr('stroke', SURFACE).attr('stroke-width', 1.5);
    g.append('circle').attr('cx', right).attr('cy', yb).attr('r', 4 * th.k).attr('fill', col).attr('stroke', SURFACE).attr('stroke-width', 1.5);
    g.append('text').attr('x', left - 10).attr('y', la.get(r) + th.mark * 0.35).attr('text-anchor', 'end').attr('font-size', th.mark).attr('fill', INK).text(`${fitText(r.e.name, nameW - 56, th.mark)}  ${f(r.a)}`);
    g.append('text').attr('x', right + 10).attr('y', lb.get(r) + th.mark * 0.35).attr('font-size', th.mark).attr('fill', INK).text(`${f(r.b)}  ${fitText(r.e.name, nameW - 56, th.mark)}`);
  }
  return { plot: { x: left, y: top, w: right - left, h: bottom - top }, shown: rows.length, cut, range: [y0, y1] };
}
export { displayName, MEASURES };
