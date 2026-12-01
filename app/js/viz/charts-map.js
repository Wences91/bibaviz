// Geographic maps: choropleth, bubbles and collaboration arcs by country, and
// institutions at their coordinates (after geocoding in Data → Enrich).
import { allCountries, countryName } from '../data/countries.js';
import { ramp, palette, NEUTRAL, INK, INK2, SURFACE, LAND } from './theme.js';
import { legendRow, sizeKey, showTip, hideTip, emptyMessage, placeLabels, drawLabels, labelSet, measureFormat, measureLabel } from './frame.js';
import { fmt } from '../core/util.js';
import { tr } from '../core/ca.js';
import { asset } from '../core/asset.js';

const d3 = window.d3; const topojson = window.topojson;
const REGIONS = { europe: [[-24, 34], [44, 71]], americas: [[-168, -56], [-30, 72]], asia: [[42, -47], [179, 56]], africa: [[-20, -36], [54, 38]] };

let world = null; let loading = null;
function loadWorld(onReady) {
  if (world) return world;
  if (!loading) {
    loading = fetch(asset('vendor/world-50m.json')).then((r) => r.json()).then((topo) => {
      const features = topojson.feature(topo, topo.objects.countries).features.filter((f) => f.id !== '010'); // without Antarctica
      const byNum = new Map(allCountries().filter((c) => c.num).map((c) => [c.num, c]));
      for (const f of features) f.a2 = byNum.get(String(f.id).padStart(3, '0'))?.a2 || null;
      world = { features, byA2: new Map(features.filter((f) => f.a2).map((f) => [f.a2, f])) };
    });
  }
  loading.then(() => onReady?.());
  return null;
}
const centroids = () => new Map(allCountries().filter((c) => c.lat != null).map((c) => [c.a2, [c.lng, c.lat]]));

/** Base map: projection fitted to the chosen region, land drawn in a neutral tone. */
function baseMap(st, view, ctx, legendH, dataCodes = []) {
  const w = loadWorld(() => ctx.onLayout?.());
  if (!w) { emptyMessage(st, tr(st.lang, 'Cargando el mapa…', 'Loading the map…')); return null; }
  const plot = { x: st.pad, y: st.top + legendH + 4, w: st.w - st.pad * 2, h: st.h - st.bottom - st.top - legendH - 8 };
  const proj = (view.opts.projection === 'mercator' ? d3.geoMercator() : view.opts.projection === 'equalEarth' ? d3.geoEqualEarth() : d3.geoNaturalEarth1());
  const region = view.opts.region || 'world'; let target;
  if (REGIONS[region]) { const [[x0, y0], [x1, y1]] = REGIONS[region]; target = { type: 'MultiPoint', coordinates: [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1]] }; } else if (region === 'data' && dataCodes.length) target = { type: 'FeatureCollection', features: dataCodes.map((c) => w.byA2.get(c)).filter(Boolean) };
  else target = { type: 'FeatureCollection', features: w.features };
  if (region !== 'world') proj.rotate([0, 0]);
  proj.fitExtent([[plot.x + 6, plot.y + 6], [plot.x + plot.w - 6, plot.y + plot.h - 6]], target);
  const path = d3.geoPath(proj);
  const clip = 'mclip' + Math.random().toString(36).slice(2, 8);
  st.svg.append('defs').append('clipPath').attr('id', clip).append('rect').attr('x', plot.x).attr('y', plot.y).attr('width', plot.w).attr('height', plot.h).attr('rx', 8);
  const root = st.svg.append('g').attr('clip-path', `url(#${clip})`); const g = root.append('g');
  const land = g.append('g').selectAll('path').data(w.features).join('path').attr('d', path).attr('fill', LAND).attr('stroke', SURFACE).attr('stroke-width', 0.6).attr('stroke-linejoin', 'round');
  st.svg.call(d3.zoom().scaleExtent([1, 12]).translateExtent([[plot.x - plot.w, plot.y - plot.h], [plot.x + plot.w * 2, plot.y + plot.h * 2]])
    .on('zoom', (e) => { g.attr('transform', e.transform); g.selectAll('.keep').attr('transform', function () { const d = d3.select(this).datum(); return d && d.x != null ? `translate(${d.x},${d.y}) scale(${1 / e.transform.k}) translate(${-d.x},${-d.y})` : null; }); land.attr('stroke-width', 0.6 / e.transform.k); })).on('dblclick.zoom', null);
  return { w, plot, proj, path, g, land };
}
function countryUnits(view, ctx, measure) {
  const min = view.opts.minDocs || 0;
  return ctx.entities('countries').filter((e) => e.docs >= min && e[measure] != null);
}
function tipFor(e, ids, lang) {
  return { title: e.name, rows: [...new Set(['docs', ...ids.filter(Boolean)])].map((id) => [measureLabel(id, lang), measureFormat(id)(e[id])]) };
}

/* ---------- choropleth ---------- */
export function mapChoro(st, view, ctx) {
  const { th, lang } = st; const M = view.enc.color || 'docs';
  const units = countryUnits(view, ctx, M); if (!units.length) return emptyMessage(st, tr(lang, 'No hay datos de país', 'No country data'));
  const vals = units.map((e) => e[M]); const lo = d3.min(vals); const hi = d3.max(vals); const fn = ramp(view); const f = measureFormat(M, true);
  const mode = view.opts.scale || 'linear'; let t;
  if (mode === 'log') { const s = d3.scaleSymlog().domain([Math.min(0, lo), hi || 1]).range([0.12, 1]); t = (v) => s(v); } else if (mode === 'quantile') { const s = d3.scaleQuantile().domain(vals).range([0.2, 0.4, 0.6, 0.8, 1]); t = (v) => s(v); } else { const s = d3.scaleLinear().domain([Math.min(0, lo), hi === lo ? lo + 1 : hi]).range([0.1, 1]); t = (v) => s(v); }
  const lh = legendRow(st.svg, th, st.pad, st.top, st.w - st.pad * 2, [{ type: 'ramp', title: measureLabel(M, lang) + (mode === 'log' ? ' (log)' : mode === 'quantile' ? tr(lang, ' (quintiles)', ' (quintiles)') : ''), fn: (x) => fn(0.1 + x * 0.9), domain: [Math.min(0, lo), hi], fmt: f },
    { type: 'cat', shape: 'rect', items: [{ name: tr(lang, 'Sin documentos', 'No documents'), color: LAND }] }]);
  const m = baseMap(st, view, ctx, lh, units.map((e) => e.key)); if (!m) return {};
  const by = new Map(units.map((e) => [e.key, e]));
  m.land.attr('fill', (d) => (by.has(d.a2) ? fn(t(by.get(d.a2)[M])) : LAND)).filter((d) => by.has(d.a2)).style('cursor', 'pointer')
    .on('mousemove', (e, d) => showTip(e, tipFor(by.get(d.a2), [M], lang))).on('mouseleave', hideTip);
  return { plot: m.plot, shown: units.length };
}

/* ---------- bubbles ---------- */
export function mapBubbles(st, view, ctx) {
  const { th, lang } = st; const S = view.enc.size || 'docs'; const C = view.enc.color;
  const units = countryUnits(view, ctx, S).filter((e) => e[S] > 0); if (!units.length) return emptyMessage(st, tr(lang, 'No hay datos de país', 'No country data'));
  const rScale = d3.scaleSqrt().domain([0, d3.max(units, (e) => e[S])]).range([2.5 * th.k, Math.max(14, Math.min(38, st.w / 26)) * th.k]);
  const fn = ramp(view); const cv = C ? units.map((e) => e[C]).filter((v) => v != null) : []; const cLo = d3.min(cv) ?? 0; const cHi = d3.max(cv) ?? 1;
  const ct = d3.scaleLinear().domain([cLo, cHi === cLo ? cLo + 1 : cHi]).range([0.15, 1]); const col = palette(view)[0];
  const sMax = d3.max(units, (e) => e[S]);
  const lh = legendRow(st.svg, th, st.pad, st.top, st.w - st.pad * 2, [
    C ? { type: 'ramp', title: tr(lang, 'Color', 'Colour'), sub: measureLabel(C, lang).toLowerCase(), fn: (x) => fn(0.15 + x * 0.85), domain: [cLo, cHi], fmt: measureFormat(C, true) } : null]);
  const m = baseMap(st, view, ctx, lh, units.map((e) => e.key)); if (!m) return {};
  const drawKey = () => sizeKey(st.svg, th, { right: m.plot.x + m.plot.w - 10, bottom: m.plot.y + m.plot.h - 10, title: tr(lang, 'Tamaño', 'Size'), sub: measureLabel(S, lang).toLowerCase(), scale: rScale, values: [...d3.ticks(0, sMax, 4), sMax], fmt: measureFormat(S, true), backing: true });
  const cen = centroids();
  const pts = units.map((e) => { const p = cen.has(e.key) ? m.proj(cen.get(e.key)) : null; return p ? { e, x: p[0], y: p[1], r: rScale(e[S]), text: e.name, priority: e[S] } : null; }).filter(Boolean).sort((a, b) => b.r - a.r);
  m.g.append('g').selectAll('circle').data(pts).join('circle').attr('class', 'keep').attr('cx', (d) => d.x).attr('cy', (d) => d.y).attr('r', (d) => d.r)
    .attr('fill', (d) => (C ? (d.e[C] == null ? NEUTRAL : fn(ct(d.e[C]))) : col)).attr('fill-opacity', 0.82).attr('stroke', SURFACE).attr('stroke-width', 1.4).style('cursor', 'pointer')
    .on('mousemove', (e, d) => showTip(e, tipFor(d.e, [S, C], lang))).on('mouseleave', hideTip).on('click', (e, d) => ctx.onPick?.(d.e.key));
  const ls = labelSet(view, [...pts].sort((a, b) => b.priority - a.priority), (p) => p.e.key, 10);
  drawLabels(m.g, placeLabels(pts.filter((p) => ls.keys.has(p.e.key)), { x: m.plot.x, y: m.plot.y, w: m.plot.w, h: m.plot.h }, th, { force: ls.force }), th);
  drawKey();
  return { plot: m.plot, shown: pts.length };
}

/* ---------- collaboration arcs ---------- */
export function mapFlows(st, view, ctx) {
  const { th, lang } = st;
  const pairs = new Map();
  for (const r of ctx.records) { const cs = [...new Set(r.countries)].sort(); for (let a = 1; a < cs.length; a++) for (let b = 0; b < a; b++) { const k = cs[b] + '|' + cs[a]; pairs.set(k, (pairs.get(k) || 0) + 1); } }
  let links = [...pairs.entries()].map(([k, n]) => { const [a, b] = k.split('|'); return { a, b, n }; }).filter((l) => l.n >= (view.opts.minLinks || 1)).sort((p, q) => q.n - p.n).slice(0, view.opts.maxLinks || 60);
  if (!links.length) return emptyMessage(st, tr(lang, 'No hay colaboraciones entre países con ese mínimo', 'No collaborations between countries at that minimum'));
  const units = new Map(ctx.entities('countries').map((e) => [e.key, e])); const involved = [...new Set(links.flatMap((l) => [l.a, l.b]))];
  const pal = palette(view); const wScale = d3.scaleSqrt().domain([0, links[0].n]).range([0.6, 7]);
  const rScale = d3.scaleSqrt().domain([0, d3.max(involved, (c) => units.get(c)?.docs || 1)]).range([2.5 * th.k, 13 * th.k]);
  const lh = legendRow(st.svg, th, st.pad, st.top, st.w - st.pad * 2, [{ type: 'cat', shape: 'line', items: [{ name: tr(lang, `Documentos en colaboración (máx. ${fmt(links[0].n)})`, `Co-authored documents (max. ${fmt(links[0].n)})`), color: pal[1] }] },
    { type: 'cat', items: [{ name: tr(lang, 'País', 'Country'), color: pal[0] }] }]);
  const m = baseMap(st, view, ctx, lh, involved); if (!m) return {};
  const maxDocs = d3.max(involved, (c) => units.get(c)?.docs || 1);
  const cen = centroids(); const pos = new Map(involved.filter((c) => cen.has(c)).map((c) => [c, m.proj(cen.get(c))]));
  const arc = (l) => { const p = pos.get(l.a); const q = pos.get(l.b); if (!p || !q) return null; const dx = q[0] - p[0]; const dy = q[1] - p[1]; const d = Math.hypot(dx, dy); const bend = Math.min(0.3, 40 / (d || 1) + 0.12); return `M${p[0]},${p[1]}Q${(p[0] + q[0]) / 2 + dy * bend * (dx > 0 ? 1 : -1)},${(p[1] + q[1]) / 2 - Math.abs(dx) * bend} ${q[0]},${q[1]}`; };
  m.g.append('g').attr('fill', 'none').selectAll('path').data(links.filter((l) => pos.has(l.a) && pos.has(l.b)).reverse()).join('path').attr('d', arc).attr('stroke', pal[1]).attr('stroke-opacity', 0.5).attr('stroke-width', (l) => wScale(l.n)).attr('stroke-linecap', 'round').attr('vector-effect', 'non-scaling-stroke').style('cursor', 'pointer')
    .on('mousemove', (e, l) => showTip(e, { title: `${countryName(l.a, lang)} – ${countryName(l.b, lang)}`, rows: [[tr(lang, 'Documentos en colaboración', 'Co-authored documents'), fmt(l.n)]] })).on('mouseleave', hideTip);
  const pts = involved.filter((c) => pos.has(c)).map((c) => ({ e: units.get(c) || { key: c, name: countryName(c, lang), docs: 0 }, x: pos.get(c)[0], y: pos.get(c)[1], r: rScale(units.get(c)?.docs || 1), text: countryName(c, lang), priority: units.get(c)?.docs || 0 }));
  m.g.append('g').selectAll('circle').data(pts).join('circle').attr('class', 'keep').attr('cx', (d) => d.x).attr('cy', (d) => d.y).attr('r', (d) => d.r).attr('fill', pal[0]).attr('stroke', SURFACE).attr('stroke-width', 1.4).style('cursor', 'pointer')
    .on('mousemove', (e, d) => showTip(e, tipFor(d.e, ['intl'], lang))).on('mouseleave', hideTip);
  const ls = labelSet(view, [...pts].sort((a, b) => b.priority - a.priority), (p) => p.e.key, 10);
  drawLabels(m.g, placeLabels(pts.filter((p) => ls.keys.has(p.e.key)), { x: m.plot.x, y: m.plot.y, w: m.plot.w, h: m.plot.h }, th, { force: ls.force }), th);
  sizeKey(st.svg, th, { right: m.plot.x + m.plot.w - 10, bottom: m.plot.y + m.plot.h - 10, title: tr(lang, 'Tamaño', 'Size'), sub: tr(lang, 'documentos', 'documents'), scale: rScale, values: [...d3.ticks(0, maxDocs, 4), maxDocs], fmt: measureFormat('docs', true), backing: true });
  return { plot: m.plot, shown: links.length };
}

/* ---------- institutions as points ---------- */
/** Institutions with coordinates, gathered from the geocoding stored in the records. */
export function geocodedInstitutions(ctx) {
  const geo = ctx.ws.geo || {};
  return ctx.entities('institutions').filter((e) => geo[e.key]).map((e) => ({ e, ...geo[e.key] }));
}
export function mapPoints(st, view, ctx) {
  const { th, lang } = st; const S = view.enc.size || 'docs';
  const list = geocodedInstitutions(ctx).filter((d) => d.e[S] != null && d.e.docs >= (view.opts.minDocs || 0)).sort((a, b) => b.e[S] - a.e[S]).slice(0, view.opts.topN && view.opts.topN > 15 ? view.opts.topN : 300);
  if (!list.length) return emptyMessage(st, tr(lang, 'Geolocaliza antes las instituciones en Datos → Enriquecer', 'Geocode the institutions first under Data → Enrich'));
  const sMax = d3.max(list, (d) => d.e[S]) || 1;
  const rScale = d3.scaleSqrt().domain([0, sMax]).range([2.5 * th.k, Math.max(12, Math.min(30, st.w / 34)) * th.k]); const col = palette(view)[1];
  const lh = 0;
  const codes = [...new Set(list.map((d) => d.cc).filter(Boolean))];
  const m = baseMap(st, view, ctx, lh, codes); if (!m) return {};
  const pts = list.map((d) => { const p = m.proj([d.lng, d.lat]); return p ? { e: d.e, x: p[0], y: p[1], r: rScale(d.e[S]), text: d.e.name, priority: d.e[S] } : null; }).filter(Boolean).sort((a, b) => b.r - a.r);
  m.g.append('g').selectAll('circle').data(pts).join('circle').attr('class', 'keep').attr('cx', (d) => d.x).attr('cy', (d) => d.y).attr('r', (d) => d.r).attr('fill', col).attr('fill-opacity', 0.78).attr('stroke', SURFACE).attr('stroke-width', 1.3).style('cursor', 'pointer')
    .on('mousemove', (e, d) => showTip(e, tipFor(d.e, [S, 'cites'], lang))).on('mouseleave', hideTip).on('click', (e, d) => ctx.onPick?.(d.e.key));
  const ls = labelSet(view, [...pts].sort((a, b) => b.priority - a.priority), (p) => p.e.key, 10);
  drawLabels(m.g, placeLabels(pts.filter((p) => ls.keys.has(p.e.key)), { x: m.plot.x, y: m.plot.y, w: m.plot.w, h: m.plot.h }, th, { force: ls.force }), th);
  sizeKey(st.svg, th, { right: m.plot.x + m.plot.w - 10, bottom: m.plot.y + m.plot.h - 10, title: tr(lang, 'Tamaño', 'Size'), sub: measureLabel(S, lang).toLowerCase(), scale: rScale, values: [...d3.ticks(0, sMax, 4), sMax], fmt: measureFormat(S, true), backing: true });
  return { plot: m.plot, shown: pts.length };
}
export { INK, INK2 };
