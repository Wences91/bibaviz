// Network maps: nodes sized by occurrences or by a centrality measure, coloured by
// community (or by an indicator), links as soft curves, with an arrowhead where the network
// is directed. Nodes can be dragged, the map zoomed, labels toggled by click. With
// aggregation on, every community is one node. When an option moves the nodes (another
// layout, other parameters), they travel from where they were to their new place.
import { computeNetwork, isClusterUnit, linkEvidence } from '../net/build.js';
import { CENTRALITY, NODE_AGG, EDGE_AGG } from '../net/metrics.js';
import { ALGORITHMS } from '../net/cluster.js';
import { colorScale, ramp, genderColor, OTHER, NEUTRAL, INK, INK3, SURFACE } from './theme.js';
import { GENDER } from '../data/gender.js';
import { legendRow, sizeKey, hover, showTip, hideTip, emptyMessage, placeLabels, drawLabels, labelSet, textWidth, fitText, measureFormat, axisX, axisY, numScale, yLabelWidth } from './frame.js';
import { toCsv, fmt } from '../core/util.js';
import { LEVELS } from '../data/entities.js';
import { inLang, tr } from '../core/ca.js';

const d3 = window.d3;
const OVERLAY = { meanYear: { es: 'Año medio', en: 'Mean year' }, cpd: { es: 'Citas por documento', en: 'Citations per document' }, ...Object.fromEntries(Object.entries(CENTRALITY).map(([k, v]) => [k, v.label])) };
/** Number format of a node measure. */
const fmtOf = (id) => (id === 'meanYear' ? (v) => v.toFixed(0) : id === 'betweenness' || id === 'closeness' || id === 'eigenvector' ? (v) => fmt(v, v !== 0 && Math.abs(v) < 0.1 ? 3 : 2) : id === 'degree' ? (v) => fmt(v, 0) : (v) => fmt(v, 1));
export const NET_OVERLAYS = OVERLAY;

// What the last drawing of each view left on screen: where every node was and the zoom, so
// that the next drawing can start from there. Only drawings shown in the window count.
const LAST = new Map();
const r1 = (v) => Math.round(v * 10) / 10;
const lc = (t) => String(t).charAt(0).toLowerCase() + String(t).slice(1);
// Past this many links the drawing gets too heavy to handle; the heaviest are kept.
const MAX_LINKS = 20000;
/** What a cluster can be measured by when clusters are the unit (see clusterScatter). */
export const CLUSTER_MEASURES = {
  ext: { label: { es: 'Centralidad (enlaces con otros clústeres)', en: 'Centrality (links with other clusters)' }, tip: { es: 'Suma del peso de los enlaces que unen a sus elementos con los de otros clústeres, tal como estén normalizados en la red. Dice cuánto se relaciona el clúster con el resto.', en: 'Sum of the weights of the links joining its items to those of other clusters, as normalised in the network. It tells how much the cluster relates to the rest.' } },
  dens: { label: { es: 'Densidad (enlaces internos por elemento)', en: 'Density (internal links per item)' }, tip: { es: 'Suma del peso de los enlaces entre sus propios elementos dividida por cuántos son. Dice lo cohesionado que está el clúster.', en: 'Sum of the weights of the links among its own items divided by how many they are. It tells how cohesive the cluster is.' } },
  members: { label: { es: 'N.º de elementos', en: 'No. of items' }, tip: { es: 'Cuántos elementos reúne el clúster.', en: 'How many items the cluster gathers.' } },
  occ: { label: { es: 'Valor de los nodos', en: 'Node value' }, tip: { es: 'El valor de sus elementos resumido como se indica en «Valor de los nodos».', en: 'The value of its items, summarised as set under "Node value".' } },
  meanYear: { label: { es: 'Año medio', en: 'Mean year' }, tip: { es: 'Año medio de los documentos de sus elementos.', en: 'Mean year of the documents of its items.' } },
  cpd: { label: { es: 'Citas por documento', en: 'Citations per document' }, tip: { es: 'Citas por documento de sus elementos.', en: 'Citations per document of its items.' } },
};
/** What the weight of a link counts in each kind of network, to name it wherever it is shown. */
export function linkWeightLabel(view, net, lang) {
  const o = view.opts || {};
  if (net.aggregated) return tr(lang, 'Enlaces entre sus elementos', 'Links between their items') + ` (${inLang((EDGE_AGG[net.agg?.edgeAgg] || EDGE_AGG.sum), lang).toLowerCase()})`;
  if (view.type === 'netCitation') return tr(lang, 'Citas', 'Citations');
  if (view.type === 'netCoupling') return tr(lang, 'Referencias compartidas', 'Shared references');
  if (o.counting === 'fractional') return tr(lang, 'Peso del enlace (recuento fraccionado)', 'Link weight (fractional counting)');
  if (view.type === 'netCocit') return tr(lang, 'Documentos que los citan juntos', 'Documents citing them together');
  if (view.type === 'netCollab') return tr(lang, 'Documentos firmados en común', 'Documents signed together');
  return tr(lang, 'Documentos en los que coinciden', 'Documents where they meet');
}
const clusterFmt = (id) => (id === 'members' ? (v) => fmt(v, 0) : id === 'meanYear' ? (v) => v.toFixed(1) : id === 'ext' || id === 'dens' ? (v) => fmt(v, Math.abs(v) < 10 ? 2 : 1) : (v) => fmt(v, 1));

export function network(st, view, ctx) {
  const { th, lang } = st; const o = view.opts;
  if (view.type !== 'netCitation' && !view.level) return emptyMessage(st, tr(lang, 'Elige qué elementos forman la red', 'Choose which items make up the network'));
  if (isClusterUnit(o) && o.clusterView === 'scatter') return clusterScatter(st, view, ctx);
  const net = computeNetwork(view, ctx);
  if (!net.nodes.length) return emptyMessage(st, net.refDb === null ? tr(lang, 'Los registros no incluyen referencias citadas', 'Records do not include cited references') : tr(lang, 'No hay elementos suficientes. Baja el mínimo de apariciones', 'Not enough items. Lower the minimum occurrences'));
  if (!net.links.length) return emptyMessage(st, tr(lang, 'No hay enlaces entre los elementos seleccionados', 'There are no links between the selected items'));

  const names = o.clusterNames || {}; const cName = (c) => names[c.key] || c.name;
  const agg = net.aggregated; const overlay = o.view === 'overlay'; const om = OVERLAY[o.overlay] || o.overlay === 'gender' ? o.overlay : 'meanYear';
  const sizeBy = CENTRALITY[o.sizeBy] ? o.sizeBy : 'occ'; const sizeOf = (n) => n[sizeBy] || 0;
  const clusterIds = net.clusters.map((c) => c.id); const cScale = colorScale(clusterIds, view);
  const ov = net.nodes.map((n) => n[om]).filter((v) => v != null); const oLo = d3.min(ov) ?? 0; const oHi = d3.max(ov) ?? 1; const fn = ramp(view);
  const ot = d3.scaleLinear().domain([oLo, oHi === oLo ? oLo + 1 : oHi]).range([0.1, 1]);
  const byGender = overlay && om === 'gender' && !agg; const gOf = (n) => ctx.ws.gender?.[n.key]?.g || 'U';
  const colorOf = (n) => (byGender ? genderColor(gOf(n)) : overlay ? (n[om] == null ? NEUTRAL : fn(ot(n[om]))) : cScale(n.cluster));
  const maxOcc = d3.max(net.nodes, sizeOf) || 1;
  const rScale = d3.scaleSqrt().domain([0, maxOcc]).range([3.2 * th.k, Math.max(9, Math.min(agg ? 30 : 20, st.w / (agg ? 34 : 52), 0.34 * Math.sqrt((st.w * st.h) / net.nodes.length))) * th.k]);
  const occTitle = net.sizeLabel ? inLang(net.sizeLabel, lang) : tr(lang, 'Documentos', 'Documents');
  const sizeTitle = sizeBy !== 'occ' ? inLang(CENTRALITY[sizeBy].label, lang) : agg ? (net.agg.nodeAgg === 'count' ? tr(lang, 'Elementos agregados', 'Items aggregated') : `${occTitle} (${inLang(NODE_AGG[net.agg.nodeAgg], lang).toLowerCase()})`) : occTitle;
  const sizeFmt = sizeBy === 'occ' ? null : fmtOf(sizeBy);
  const colorTitle = tr(lang, 'Color', 'Colour');
  const lh = legendRow(st.svg, th, st.pad, st.top, st.w - st.pad * 2, [
    byGender ? { type: 'cat', title: colorTitle, sub: tr(lang, 'género inferido', 'inferred gender'), items: ['F', 'M', 'U'].map((k) => ({ name: inLang(GENDER[k], lang), color: genderColor(k) })) }
      : overlay && OVERLAY[om] ? { type: 'ramp', title: colorTitle, sub: lc(inLang(OVERLAY[om], lang)), fn: (t) => fn(0.1 + t * 0.9), domain: [oLo, oHi], fmt: om === 'cpd' ? measureFormat('cpd', true) : fmtOf(om) }
      : { type: 'cat', title: colorTitle, sub: tr(lang, 'clústeres', 'clusters'), items: [...net.clusters.slice(0, 8).map((c) => ({ name: fitText(cName(c), 190, th.legend), color: cScale(c.id) })), ...(net.clusters.length > 8 ? [{ name: net.clusters.length === 9 ? tr(lang, 'Otro clúster', '1 more cluster') : tr(lang, `Otros ${net.clusters.length - 8} clústeres`, `${net.clusters.length - 8} more clusters`), color: OTHER }] : [])] },
    net.directed ? { type: 'cat', shape: 'arrow', items: [{ name: agg ? tr(lang, 'del clúster que cita al citado', 'from the citing cluster to the cited one') : tr(lang, 'del documento que cita al citado', 'from the citing document to the cited one'), color: INK3 }] } : null,
  ], { align: 'center' });
  const key = sizeKey(st.svg, th, { right: st.w - st.pad, bottom: st.h - 13, title: tr(lang, 'Tamaño', 'Size'), sub: lc(sizeTitle), scale: rScale, values: [...d3.ticks(0, maxOcc, 4), maxOcc], fmt: sizeFmt || ((v) => fmt(v, Number.isInteger(v) ? 0 : 1)) });
  const plot = { x: st.pad, y: st.top + lh + 4, w: st.w - st.pad * 2, h: st.h - Math.max(st.bottom, key.h + 18) - st.top - lh - 8 };
  // fit the layout into the plot with one scale for both axes
  const saved = o.positions || {}; const P = net.nodes.map((n) => saved[n.key] || [n.x, n.y]);
  const xe = d3.extent(P, (p) => p[0]); const ye = d3.extent(P, (p) => p[1]);
  const m = 46; const k = Math.min((plot.w - m * 2) / (xe[1] - xe[0] || 1), (plot.h - m * 2) / (ye[1] - ye[0] || 1));
  const ox = plot.x + plot.w / 2 - ((xe[0] + xe[1]) / 2) * k; const oy = plot.y + plot.h / 2 - ((ye[0] + ye[1]) / 2) * k;
  const px = (p) => ox + p[0] * k; const py = (p) => oy + p[1] * k;
  const pts = net.nodes.map((n, i) => ({ n, i, x: px(P[i]), y: py(P[i]), r: rScale(sizeOf(n)), text: agg ? names[net.clusters[n.cluster]?.key] || n.name : n.name, priority: sizeOf(n) / maxOcc + n.occ * 1e-9 }));
  // Nudge overlapping nodes apart while keeping them close to their place in the layout,
  // so dense areas stay readable. Nodes the user has moved by hand are left where they are.
  // With `overlap` nothing is nudged: each node stays where the layout puts it, even over another.
  const apart = o.overlap !== true;
  const sim = !apart ? null : d3.forceSimulation(pts.map((p) => ({ i: p.i, x: p.x, y: p.y, hx: p.x, hy: p.y, r: p.r, fx: saved[p.n.key] ? p.x : null, fy: saved[p.n.key] ? p.y : null })))
    .force('x', d3.forceX((d) => d.hx).strength(0.22)).force('y', d3.forceY((d) => d.hy).strength(0.22)).force('collide', d3.forceCollide((d) => d.r + 2.2).iterations(2)).stop();
  if (sim) for (let i = 0; i < 90; i++) sim.tick();
  for (const d of sim ? sim.nodes() : []) { pts[d.i].x = Math.max(plot.x + pts[d.i].r, Math.min(plot.x + plot.w - pts[d.i].r, d.x)); pts[d.i].y = Math.max(plot.y + pts[d.i].r, Math.min(plot.y + plot.h - pts[d.i].r, d.y)); }

  // Where the nodes were in the previous drawing of this view. `ax, ay` is where a node is
  // drawn right now, which differs from `x, y` only while it travels.
  const live = !!view.id && st.svg.node().isConnected; const last = view.id ? LAST.get(view.id) : null;
  if (live) last?.stop?.();
  const sameSize = !!last && last.w === st.w && last.h === st.h;
  const was = new Map(sameSize ? last.pts.map((p) => [p.n.key, p]) : []);
  let kept = 0; let moved = 0;
  for (const p of pts) { const q = was.get(p.n.key); p.ax = p.x; p.ay = p.y; if (!q) continue; kept++; p.from = [q.ax, q.ay]; if (Math.hypot(q.ax - p.x, q.ay - p.y) > 1.5) moved++; }
  const sameMap = kept >= pts.length * 0.5 && kept >= was.size * 0.5;
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const travel = live && sameMap && moved > 0 && !calm;
  if (travel) for (const p of pts) if (p.from) { p.ax = p.from[0]; p.ay = p.from[1]; }

  const clip = 'clip' + Math.random().toString(36).slice(2, 8);
  st.svg.append('defs').append('clipPath').attr('id', clip).append('rect').attr('x', plot.x).attr('y', plot.y).attr('width', plot.w).attr('height', plot.h);
  const root = st.svg.append('g').attr('clip-path', `url(#${clip})`); const g = root.append('g');
  const share = Math.max(1, Math.min(100, o.linkShare ?? 100)); const straight = o.linkShape === 'straight';
  // With pruning only the strongest paths are drawn (Pathfinder). In direct citation every link
  // weighs the same, so there is nothing to prune. Clusters, layout and centrality use every link.
  const pruned = o.prune === 'pathfinder' && !net.directed; const offered = pruned ? net.pathfinder() : net.links;
  const links = [...offered].sort((a, b) => b.w - a.w).slice(0, Math.min(MAX_LINKS, Math.max(1, Math.ceil((offered.length * share) / 100))));
  const wExt = d3.extent(links, (l) => l.w); const wSqrt = d3.scaleSqrt().domain([0, wExt[1] || 1]).range([0.5, 3.4]);
  const wScale = wExt[0] === wExt[1] ? () => 1.1 : wSqrt;                 // links that all weigh the same are drawn thin
  // A link is a soft curve between the two nodes, or a straight line. In a directed network it leaves from the
  // edge of the node that cites and ends, with an arrowhead, at the edge of the one cited.
  const geom = (l) => {
    const a = pts[l.s]; const b = pts[l.t]; const dx = b.ax - a.ax; const dy = b.ay - a.ay;
    const bend = straight ? 0 : 0.12; const cx = (a.ax + b.ax) / 2 - dy * bend; const cy = (a.ay + b.ay) / 2 + dx * bend;
    const to = straight ? 'L' : `Q${r1(cx)},${r1(cy)} `;
    if (!net.directed) return { d: `M${r1(a.ax)},${r1(a.ay)}${to}${r1(b.ax)},${r1(b.ay)}`, head: '' };
    const hl = 4.6 + wScale(l.w) * 1.9; const hw = hl * 0.42; const len = Math.hypot(dx, dy);
    if (len < a.r + b.r + hl + 3) return { d: `M${r1(a.ax)},${r1(a.ay)}L${r1(b.ax)},${r1(b.ay)}`, head: '' };   // no room for an arrow
    let ux = b.ax - cx; let uy = b.ay - cy; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
    let vx = cx - a.ax; let vy = cy - a.ay; const vl = Math.hypot(vx, vy) || 1; vx /= vl; vy /= vl;
    const tx = b.ax - ux * (b.r + 1.6); const ty = b.ay - uy * (b.r + 1.6); const bx = tx - ux * hl; const by = ty - uy * hl;
    return { d: `M${r1(a.ax + vx * a.r)},${r1(a.ay + vy * a.r)}${to}${r1(bx)},${r1(by)}`,
      head: `M${r1(tx)},${r1(ty)}L${r1(bx - uy * hw)},${r1(by + ux * hw)}L${r1(bx + uy * hw)},${r1(by - ux * hw)}Z` };
  };
  const linkColor = (l) => (byGender && gOf(net.nodes[l.s]) === gOf(net.nodes[l.t]) ? genderColor(gOf(net.nodes[l.s])) : net.nodes[l.s].cluster === net.nodes[l.t].cluster && !overlay ? cScale(net.nodes[l.s].cluster) : NEUTRAL);
  const drawn = links.reverse();
  const heavy = drawn.length > 3000; const faint = Math.max(0.07, Math.min(1, Math.sqrt(500 / drawn.length))); const rest = (net.directed ? 0.42 : 0.3) * faint;
  const linkG = g.append('g').attr('fill', 'none');
  const linkSel = linkG.selectAll('path').data(drawn).join('path')
    .attr('stroke', linkColor).attr('stroke-opacity', rest).attr('stroke-width', (l) => wScale(l.w)).attr('stroke-linecap', net.directed ? 'butt' : 'round');
  const headSel = net.directed ? g.append('g').attr('stroke', 'none').selectAll('path').data(drawn).join('path').attr('fill', linkColor).attr('fill-opacity', 0.8) : null;
  const drawLinks = (which = null) => {
    (which ? linkSel.filter(which) : linkSel).each(function (l) { l.g = geom(l); }).attr('d', (l) => l.g.d);
    if (headSel) (which ? headSel.filter(which) : headSel).attr('d', (l) => l.g.head);
  };
  // the link under the pointer and the one whose detail is open, drawn again over the rest
  const hotSel = g.append('path').attr('fill', 'none').attr('stroke', INK).attr('stroke-opacity', 0.55).attr('stroke-linecap', 'round').attr('display', 'none').style('pointer-events', 'none');
  const pickSel = g.append('path').attr('fill', 'none').attr('stroke', INK).attr('stroke-opacity', 0.9).attr('stroke-linecap', 'round').attr('display', 'none').style('pointer-events', 'none');
  const solid = Math.max(0.15, Math.min(1, o.nodeOpacity ?? 1));           // how see-through the nodes are, set in the options
  const nodeSel = g.append('g').selectAll('circle').data([...pts].sort((a, b) => b.r - a.r)).join('circle').attr('r', (d) => d.r)
    .attr('fill', (d) => colorOf(d.n)).attr('fill-opacity', solid).attr('stroke', SURFACE).attr('stroke-opacity', Math.min(1, solid + 0.25)).attr('stroke-width', 1.4);
  // Names of the clusters over the map, each at the middle of its nodes. They are placed
  // first, from the largest cluster, moving one up or down when two would run into each other.
  const dark = d3.hsl(SURFACE).l < 0.5; const tSize = th.mark * 1.55; const titled = [];
  if (!agg && o.clusterLabels) for (const c of net.clusters) {
    const mine = pts.filter((p) => p.n.cluster === c.id); if (mine.length < 2) continue;
    const text = fitText(cName(c), 240, tSize, 700); const w = textWidth(text, tSize, 700) + 6; const mx = d3.mean(mine, (p) => p.x); const my = d3.mean(mine, (p) => p.y);
    for (const dy of [0, -1, 1, -2, 2, -3, 3]) {
      const box = { x: mx - w / 2, y: my + dy * tSize * 1.15 - tSize * 0.8, w, h: tSize * 1.15 };
      if (titled.some((t) => t.box.x < box.x + box.w && t.box.x + t.box.w > box.x && t.box.y < box.y + box.h && t.box.y + t.box.h > box.y)) continue;
      titled.push({ c, pts: mine, text, box, dy: dy * tSize * 1.15 }); break;
    }
  }
  const ls = labelSet(view, [...pts].sort((a, b) => b.priority - a.priority), (p) => p.n.key, Math.max(12, Math.round(pts.length * (titled.length ? 0.2 : 0.4))));
  // labels stay inside the plot, so that none is cut at its edge, and clear of every node
  const placed = placeLabels(pts.filter((p) => ls.keys.has(p.n.key)), { x: plot.x + 2, y: plot.y + 2, w: plot.w - 4, h: plot.h - 4 }, th, { force: ls.force, maxW: 150, avoid: [...pts, ...titled] });
  const labelSel = g.append('g').attr('font-size', th.mark).attr('fill', INK).style('pointer-events', 'none').selectAll('text').data(placed).join('text')
    .attr('x', (d) => d.lx).attr('y', (d) => d.ly).attr('text-anchor', (d) => d.anchor).attr('font-weight', (d) => (sizeOf(d.n) >= maxOcc * 0.35 ? Math.max(540, th.wMark) : th.wMark))
    .attr('stroke', SURFACE).attr('stroke-width', 3).attr('stroke-linejoin', 'round').attr('paint-order', 'stroke').text((d) => d.text);
  const titleSel = g.append('g').attr('font-size', tSize).attr('font-weight', 700).attr('text-anchor', 'middle').style('pointer-events', 'none').selectAll('text').data(titled).join('text')
    // the colour of the cluster as its nodes wear it, only a touch deeper so that the letters hold against the surface
    .attr('fill', (d) => { if (overlay) return INK; const c = d3.color(cScale(d.c.id)); return String(dark ? c.brighter(0.25) : c.darker(0.3)); })
    .attr('stroke', SURFACE).attr('stroke-width', 4.5).attr('stroke-linejoin', 'round').attr('paint-order', 'stroke').text((d) => d.text);
  let hot = null; let picked = null;
  const drawMarked = () => { hotSel.attr('d', hot ? hot.g.d : null); pickSel.attr('d', picked ? picked.g.d : null); };
  const drawNodes = () => {
    titleSel.attr('x', (d) => r1(d3.mean(d.pts, (p) => p.ax))).attr('y', (d) => r1(d3.mean(d.pts, (p) => p.ay) + d.dy + tSize * 0.1));
    nodeSel.attr('cx', (d) => r1(d.ax)).attr('cy', (d) => r1(d.ay));
    labelSel.attr('transform', (d) => { const p = pts[d.i]; return p.ax === d.x && p.ay === d.y ? null : `translate(${r1(p.ax - d.x)},${r1(p.ay - d.y)})`; });
  };
  drawNodes(); drawLinks();

  // zoom and pan, kept from one drawing of the view to the next
  const zoom = d3.zoom().scaleExtent([0.4, 12]).filter((e) => e.type === 'wheel' || (e.type === 'mousedown' && e.target.tagName !== 'circle' && e.target.tagName !== 'tspan' && e.target.tagName !== 'text'));
  const keep = { w: st.w, h: st.h, pts, zoom: null, stop: null };
  zoom.on('zoom', (e) => { g.attr('transform', e.transform); keep.zoom = e.transform; });
  const center = () => { st.svg.transition().duration(450).call(zoom.transform, d3.zoomIdentity); };
  st.svg.call(zoom).on('dblclick.zoom', null).on('dblclick', (e) => { if (e.target.tagName !== 'circle') center(); });
  const relaid = travel && moved > kept * 0.4;                            // most nodes change place: show the whole map again
  if (sameSize && sameMap && last.zoom && last.zoom.k !== undefined) {
    st.svg.call(zoom.transform, last.zoom);
    if (relaid) st.svg.transition().duration(700).call(zoom.transform, d3.zoomIdentity);
  }
  if (travel) {
    // new nodes fade in at their place while the rest travel to theirs
    nodeSel.filter((d) => !d.from).attr('opacity', 0).transition().duration(600).attr('opacity', 1);
    const dur = Math.max(650, Math.min(1300, 500 + 26 * Math.sqrt(pts.length))); const ease = d3.easeCubicInOut;
    const timer = d3.timer((ms) => {
      const t = Math.min(1, ms / dur); const e = ease(t);
      for (const p of pts) if (p.from && !p.held) { p.ax = p.from[0] + (p.x - p.from[0]) * e; p.ay = p.from[1] + (p.y - p.from[1]) * e; }
      if (t >= 1) { for (const p of pts) { p.ax = p.x; p.ay = p.y; } timer.stop(); keep.stop = null; }
      drawNodes(); if (!heavy || t >= 1) { drawLinks(); drawMarked(); }
      if (heavy && t >= 1) { linkG.attr('opacity', null); headSel?.attr('opacity', null); }
    });
    if (heavy) { linkG.attr('opacity', 0); headSel?.attr('opacity', 0); }
    keep.stop = () => timer.stop();
  }
  if (live) { LAST.delete(view.id); LAST.set(view.id, keep); if (LAST.size > 12) LAST.delete(LAST.keys().next().value); }

  // neighbours for hover emphasis
  const nb = net.nodes.map(() => new Set()); for (const l of net.links) { nb[l.s].add(l.t); nb[l.t].add(l.s); }
  const emphasise = (i) => {
    nodeSel.attr('fill-opacity', (d) => (i == null ? solid : d.i === i || nb[i].has(d.i) ? Math.max(solid, 0.9) : Math.min(0.14, solid)));
    linkSel.attr('stroke-opacity', (l) => (i == null ? rest : l.s === i || l.t === i ? 0.8 : Math.min(0.04, rest)));
    headSel?.attr('fill-opacity', (l) => (i == null ? 0.8 : l.s === i || l.t === i ? 1 : 0.06));
    labelSel.attr('fill-opacity', (d) => (i == null || d.i === i || nb[i].has(d.i) ? 1 : 0.2));
  };
  const level = inLang(LEVELS[view.level]?.one, lang) || '';
  const cenRows = (n) => Object.keys(CENTRALITY).map((id) => [inLang(CENTRALITY[id].label, lang), fmtOf(id)(n[id])]);
  nodeSel.style('cursor', 'pointer')
    .on('mousemove', (e, d) => showTip(e, agg
      ? { title: names[net.clusters[d.n.cluster]?.key] || tr(lang, 'Clúster', 'Cluster') + ' ' + (d.n.cluster + 1), sub: d.n.top.join(' | ') + (d.n.members > d.n.top.length ? ' …' : ''),
        rows: [[tr(lang, 'Elementos agregados', 'Items aggregated'), fmt(d.n.members)], [`${occTitle} (${inLang(NODE_AGG[net.agg.nodeAgg === 'count' ? 'sum' : net.agg.nodeAgg], lang).toLowerCase()})`, fmt(net.agg.nodeAgg === 'count' ? d.n.total : d.n.occ, 1)], [tr(lang, 'Peso de los enlaces internos', 'Weight of internal links'), fmt(d.n.internal, 1)], ...cenRows(d.n)] }
      : { title: d.n.title || d.n.name, sub: d.n.title ? d.n.name : level, rows: [[occTitle, fmt(d.n.occ)], ...(net.directed && d.n.out != null ? [[tr(lang, 'Documentos del conjunto que cita', 'Documents of the dataset it cites'), fmt(d.n.out)]] : []), ...cenRows(d.n), ...(d.n.meanYear != null ? [[tr(lang, 'Año medio', 'Mean year'), d.n.meanYear.toFixed(1)]] : []), [tr(lang, 'Clúster', 'Cluster'), fitText(net.clusters[d.n.cluster] ? cName(net.clusters[d.n.cluster]) : '', 220, 12)]] }))
    .on('mouseenter', (e, d) => emphasise(d.i)).on('mouseleave', () => { hideTip(); emphasise(null); })
    .on('click', (e, d) => { if (e.defaultPrevented) return; ctx.onPick?.(d.n.key); })
    .call(d3.drag().on('start', () => hideTip()).on('drag', function (e, d) {
      d.moved = true; d.held = true; d.x = e.x; d.y = e.y; d.ax = d.x; d.ay = d.y;
      d3.select(this).attr('cx', d.x).attr('cy', d.y); drawLinks((l) => l.s === d.i || l.t === d.i); drawMarked(); labelSel.filter((q) => q.i === d.i).attr('fill-opacity', 0);
    }).on('end', (e, d) => {
      if (!d.moved) return;
      view.opts.positions = { ...(view.opts.positions || {}), [d.n.key]: [(d.x - ox) / k, (d.y - oy) / k] };
      ctx.onLayout?.();
    }));
  // A link is too thin to aim at, so it is found by where the pointer is: the nearest one within
  // a few pixels answers, whatever the zoom. A click on it tells what the link stands for.
  const bend = straight ? 0 : 0.12; const pieces = straight ? 1 : 8;
  const nearest = (mx, my, tol) => {
    let best = null; let bd = tol;
    for (const l of drawn) {
      const a = pts[l.s]; const b = pts[l.t]; const dx = b.ax - a.ax; const dy = b.ay - a.ay; const cx = (a.ax + b.ax) / 2 - dy * bend; const cy = (a.ay + b.ay) / 2 + dx * bend;
      if (mx < Math.min(a.ax, b.ax, cx) - bd || mx > Math.max(a.ax, b.ax, cx) + bd || my < Math.min(a.ay, b.ay, cy) - bd || my > Math.max(a.ay, b.ay, cy) + bd) continue;
      let px = a.ax; let py = a.ay;
      for (let i = 1; i <= pieces; i++) {
        const t = i / pieces; const u = 1 - t; const qx = u * u * a.ax + 2 * u * t * cx + t * t * b.ax; const qy = u * u * a.ay + 2 * u * t * cy + t * t * b.ay;
        const vx = qx - px; const vy = qy - py; const f = Math.max(0, Math.min(1, ((mx - px) * vx + (my - py) * vy) / (vx * vx + vy * vy || 1)));
        const d = Math.hypot(mx - px - vx * f, my - py - vy * f); if (d <= bd) { bd = d; best = l; }
        px = qx; py = qy;
      }
    }
    // not the stretch of a link that runs under one of its own nodes
    if (best && (Math.hypot(mx - pts[best.s].ax, my - pts[best.s].ay) < pts[best.s].r || Math.hypot(mx - pts[best.t].ax, my - pts[best.t].ay) < pts[best.t].r)) return null;
    return best;
  };
  const wLabel = linkWeightLabel(view, net, lang); const arrow = net.directed ? ' → ' : ' | ';
  const setHot = (l, e) => {
    if (l !== hot) { hot = l; hotSel.attr('display', l ? null : 'none').attr('stroke-width', l ? wScale(l.w) + 2.4 : 0); drawMarked(); st.svg.style('cursor', l ? 'pointer' : null); if (!l) hideTip(); }
    if (l) showTip(e, { title: pts[l.s].text + arrow + pts[l.t].text, sub: tr(lang, 'Haz clic para ver qué hay detrás de este enlace', 'Click to see what is behind this link'), rows: net.directed && !agg ? [] : [[wLabel, fmt(l.w, Number.isInteger(l.w) ? 0 : 2)]] });
  };
  let frame = 0;
  st.svg.on('mousemove.link', (e) => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (e.buttons || e.target.tagName === 'circle' || !st.svg.node().isConnected) { setHot(null); return; }
      const [mx, my] = d3.pointer(e, g.node()); setHot(nearest(mx, my, 6 / (d3.zoomTransform(st.svg.node()).k || 1)), e);
    });
  }).on('mouseleave.link', () => setHot(null))
    .on('click.link', (e) => {
      if (e.defaultPrevented || !hot || e.target.tagName === 'circle') return;
      picked = hot; pickSel.attr('display', null).attr('stroke-width', wScale(picked.w) + 2.4); drawMarked(); hideTip();
      ctx.onLink?.({ ...linkEvidence(view, ctx, net, picked), weightLabel: wLabel });
    });
  return {
    plot, shown: pts.length, sizeTitle: occTitle,
    /** Shows the whole map again, undoing zoom and pan. */
    center,
    /** Forgets the link whose detail was open. */
    clearLink: () => { picked = null; pickSel.attr('display', 'none'); },
    clusters: net.clusters.map((c) => ({ id: c.id, key: c.key, name: c.name, size: c.size, color: cScale(c.id) })),
    net: { nodes: net.base.nodes, links: net.base.links, clusters: net.clusters.length, minOcc: net.minOcc, refDb: net.refDb, refDbs: net.refDbs || null, modularity: net.modularity, algorithm: net.algorithm, merged: net.merged, minCluster: net.minCluster, aggregated: agg, shownNodes: net.nodes.length, shownLinks: net.links.length,
      drawnLinks: drawn.length, maxLinks: MAX_LINKS, directed: !!net.directed, components: net.components, dropped: net.dropped, giant: net.giant, pruned: pruned ? offered.length : null },
    csv: () => { const r4 = (v) => Math.round(v * 1e4) / 1e4; const cen = (n) => [n.degree, r4(n.strength), r4(n.betweenness), r4(n.closeness), r4(n.eigenvector)]; const cenHead = Object.values(CENTRALITY).map((c) => inLang(c.label, lang));
      return toCsv(agg
        ? [[tr(lang, 'Clúster', 'Cluster'), tr(lang, 'Elementos agregados', 'Items aggregated'), sizeBy === 'occ' ? sizeTitle : occTitle, tr(lang, 'Peso de los enlaces internos', 'Weight of internal links'), ...cenHead, tr(lang, 'Elementos principales', 'Main items'), `Q (${inLang(ALGORITHMS[net.algorithm].label, lang)})`],
          ...net.nodes.map((n) => [names[net.clusters[n.cluster]?.key] || n.cluster + 1, n.members, r4(n.occ), r4(n.internal), ...cen(n), n.top.join(' | '), r4(net.modularity)])]
        : [[tr(lang, 'Elemento', 'Item'), occTitle, ...(net.directed ? [tr(lang, 'Documentos del conjunto que cita', 'Documents of the dataset it cites')] : []), tr(lang, 'Clúster', 'Cluster'), ...cenHead, tr(lang, 'Año medio', 'Mean year'), `Q (${inLang(ALGORITHMS[net.algorithm].label, lang)})`],
          ...net.nodes.map((n) => [n.title || n.name, n.occ, ...(net.directed ? [n.out ?? ''] : []), names[net.clusters[n.cluster]?.key] || n.cluster + 1, ...cen(n), n.meanYear != null ? n.meanYear.toFixed(1) : '', r4(net.modularity)])]); },
  };
}

/**
 * Clusters as the unit, one point each, on two of their measures. By default it is the
 * strategic diagram of co-word analysis (Callon, Courtial & Laville, 1991): centrality on
 * the horizontal axis, density on the vertical one, with the medians as reference lines.
 */
export function clusterScatter(st, view, ctx) {
  const { th, lang } = st; const o = view.opts;
  if (view.type !== 'netCitation' && !view.level) return emptyMessage(st, tr(lang, 'Elige qué elementos forman la red', 'Choose which items make up the network'));
  const net = computeNetwork(view, ctx);
  if (!net.nodes.length) return emptyMessage(st, net.refDb === null ? tr(lang, 'Los registros no incluyen referencias citadas', 'Records do not include cited references') : tr(lang, 'No hay elementos suficientes. Baja el mínimo de apariciones', 'Not enough items. Lower the minimum occurrences'));
  const names = o.clusterNames || {}; const X = CLUSTER_MEASURES[o.clusterX] ? o.clusterX : 'ext'; const Y = CLUSTER_MEASURES[o.clusterY] ? o.clusterY : 'dens';
  const S = o.clusterSize === 'none' ? null : CLUSTER_MEASURES[o.clusterSize] ? o.clusterSize : 'members';
  const occTitle = net.sizeLabel ? inLang(net.sizeLabel, lang) : tr(lang, 'Documentos', 'Documents'); const occLabel = net.agg.nodeAgg === 'count' ? inLang(CLUSTER_MEASURES.members.label, lang) : `${occTitle} (${inLang(NODE_AGG[net.agg.nodeAgg], lang).toLowerCase()})`;
  const label = (id) => (id === 'occ' ? occLabel : inLang(CLUSTER_MEASURES[id].label, lang));
  const units = net.nodes.filter((n) => n[X] != null && n[Y] != null).map((n) => ({ n, c: net.clusters[n.cluster], name: names[net.clusters[n.cluster]?.key] || n.name }));
  if (!units.length) return emptyMessage(st, tr(lang, 'Ningún clúster tiene esos dos indicadores', 'No cluster has those two indicators'));
  const cScale = colorScale(net.clusters.map((c) => c.id), view); const fx = clusterFmt(X); const fy = clusterFmt(Y);
  const sMax = S ? d3.max(units, (u) => u.n[S] || 0) || 1 : 1; const rScale = S ? d3.scaleSqrt().domain([0, sMax]).range([4 * th.k, Math.max(11, Math.min(30, st.w / 34)) * th.k]) : () => 7 * th.k;
  const key = S ? sizeKey(st.svg, th, { right: st.w - st.pad, bottom: st.h - 13, title: tr(lang, 'Tamaño', 'Size'), sub: lc(label(S)), scale: rScale, values: [...d3.ticks(0, sMax, 4), sMax], fmt: clusterFmt(S) }) : { w: 0, h: 0 };
  const y = numScale(units.map((u) => u.n[Y]), [0, 1], { zero: Y !== 'meanYear' }); const yt = y.ticks(5);
  const left = st.pad + yLabelWidth(yt.map(fy), th) + 8; const top = st.top + th.label + 18; const right = st.w - st.pad - 6;
  const bottom = st.h - Math.max(st.bottom, key.h + 18) - th.tick - th.label * 1.25 - 20;
  y.range([bottom, top]); const x = numScale(units.map((u) => u.n[X]), [left + 6, right], { zero: X !== 'meanYear' });
  const g = st.svg.append('g');
  axisY(g, y, { x: left, x1: right, th, fmtTick: fy, values: yt, title: label(Y), grid: o.grid !== false, y0: top });
  axisX(g, x, { y: bottom, th, x0: left, x1: right, fmtTick: fx, title: label(X) });
  // medians split the plane in four when there are clusters enough to speak of a middle
  if (units.length >= 4) {
    const mx = d3.median(units, (u) => u.n[X]); const my = d3.median(units, (u) => u.n[Y]); const med = tr(lang, 'Mediana', 'Median');
    g.append('line').attr('x1', x(mx)).attr('x2', x(mx)).attr('y1', top).attr('y2', bottom).attr('stroke', INK3).attr('stroke-width', 1).attr('stroke-dasharray', '4 3');
    g.append('line').attr('x1', left).attr('x2', right).attr('y1', y(my)).attr('y2', y(my)).attr('stroke', INK3).attr('stroke-width', 1).attr('stroke-dasharray', '4 3');
    g.append('text').attr('x', x(mx) + 5).attr('y', top + th.mark).attr('font-size', th.mark).attr('fill', INK3).text(`${med} ${fx(mx)}`);
    g.append('text').attr('x', right).attr('y', y(my) - 5).attr('text-anchor', 'end').attr('font-size', th.mark).attr('fill', INK3).text(`${med} ${fy(my)}`);
  }
  const pts = units.map((u) => ({ ...u, x: x(u.n[X]), y: y(u.n[Y]), r: rScale(S ? u.n[S] || 0 : 0), text: u.name, priority: u.n.members })).sort((a, b) => b.r - a.r);
  const dots = g.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (d) => d.x).attr('cy', (d) => d.y).attr('r', (d) => d.r)
    .attr('fill', (d) => cScale(d.n.cluster)).attr('fill-opacity', 0.86).attr('stroke', SURFACE).attr('stroke-width', 1.5);
  hover(dots, (d) => ({ title: d.name, sub: d.n.top.join(' | ') + (d.n.members > d.n.top.length ? ' …' : ''),
    rows: [...new Set([X, Y, S, 'members'].filter(Boolean))].map((id) => [label(id), clusterFmt(id)(d.n[id])]) }));
  const mode = o.labels || 'auto'; const shown = mode === 'none' ? [] : pts;
  drawLabels(g, placeLabels(shown, { x: left, y: top - 6, w: right - left + 14, h: bottom - top + 6 }, th, { force: mode === 'all', maxW: 200 }), th);
  return {
    plot: { x: left, y: top, w: right - left, h: bottom - top }, shown: units.length, sizeTitle: occTitle, scatter: true,
    clusters: net.clusters.map((c) => ({ id: c.id, key: c.key, name: c.name, size: c.size, color: cScale(c.id) })),
    net: { nodes: net.base.nodes, links: net.base.links, clusters: net.clusters.length, minOcc: net.minOcc, refDb: net.refDb, refDbs: net.refDbs || null, modularity: net.modularity, algorithm: net.algorithm, merged: net.merged, minCluster: net.minCluster, aggregated: true, shownNodes: net.nodes.length, shownLinks: net.links.length,
      drawnLinks: 0, maxLinks: MAX_LINKS, directed: !!net.directed, components: net.components, dropped: net.dropped, giant: net.giant },
    csv: () => { const r4 = (v) => (v == null ? '' : Math.round(v * 1e4) / 1e4); const ids = [...new Set([X, Y, S, 'members', 'ext', 'dens'].filter(Boolean))];
      return toCsv([[tr(lang, 'Clúster', 'Cluster'), ...ids.map(label), tr(lang, 'Elementos principales', 'Main items')], ...units.map((u) => [u.name, ...ids.map((id) => r4(u.n[id])), u.n.top.join(' | ')])]); },
  };
}
export { textWidth, hover };
