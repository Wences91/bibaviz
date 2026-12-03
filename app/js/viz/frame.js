// Shared chart furniture: stage (title, subtitle, note), axes, legends, tooltips, label
// placement, annotations and export. Charts stay quiet: hairline grid, no chart junk,
// text in ink tokens and colour reserved for the marks.
import { INK, INK2, INK3, GRID, AXIS, SURFACE, SERIF, typography } from './theme.js';
import { fmt, fmtCompact, pct, escapeHtml } from '../core/util.js';
import { MEASURES, DOC_MEASURES } from '../data/entities.js';
import { inLang } from '../core/ca.js';
import { asset } from '../core/asset.js';

const d3 = window.d3;
let ctx = null;
export function textWidth(text, size, weight = 400, font = '"Helvetica Neue", Helvetica, Arial, sans-serif') {
  if (!ctx) ctx = document.createElement('canvas').getContext('2d');
  ctx.font = `${weight} ${size}px ${font}`;
  return ctx.measureText(String(text ?? '')).width;
}
export function fitText(text, maxW, size, weight = 400) {
  text = String(text ?? '');
  if (textWidth(text, size, weight) <= maxW) return text;
  let lo = 0; let hi = text.length;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (textWidth(text.slice(0, mid) + '…', size, weight) <= maxW) lo = mid; else hi = mid - 1; }
  return lo > 0 ? text.slice(0, lo).trimEnd() + '…' : '';
}
/** Splits a text into at most `maxLines` lines of `maxW` pixels. */
export function wrapText(text, maxW, size, weight = 400, maxLines = 3, font = undefined) {
  const words = String(text ?? '').split(/\s+/); const lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (textWidth(t, size, weight, font) <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = fitText(lines[maxLines - 1] + ' …', maxW, size, weight); }
  return lines;
}

/* ---------- number formats ---------- */
const PCT = new Set(['share', 'oaShare', 'intl', 'uncited', 'top10', 'pctile', 'wShare', 'gUnknown']);
const YEAR = new Set(['firstYear', 'lastYear', 'year']);
export function measureFormat(id, compact = false) {
  if (PCT.has(id)) return (v) => pct(v, v != null && v < 0.1 && v > 0 ? 1 : 0);
  if (YEAR.has(id)) return (v) => (v == null ? '—' : String(Math.round(v)));
  if (id === 'meanYear') return (v) => (v == null ? '—' : v.toFixed(1));
  if (id === 'cpd' || id === 'fwci' || id === 'avgAuthors' || id === 'frac') return (v) => fmt(v, v != null && Math.abs(v) < 10 ? 2 : 1);
  return compact ? fmtCompact : (v) => fmt(v);
}
export function measureLabel(id, lang) {
  const m = MEASURES[id] || DOC_MEASURES[id];
  return m ? inLang(m.label, lang) || m.label.es : id;
}

/* ---------- stage ---------- */
/**
 * Clears the container and draws the frame. Returns { svg, th, w, h, top, bottom }
 * where top/bottom are the vertical space already taken by title and note.
 */
export function stage(el, view, w, h, lang, defaults = {}) {
  const th = typography(view);
  d3.select(el).selectAll('*').remove();
  const svg = d3.select(el).append('svg').attr('xmlns', 'http://www.w3.org/2000/svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`)
    .attr('font-family', th.font).style('display', 'block').style('user-select', 'none');
  svg.append('rect').attr('class', 'bg').attr('width', w).attr('height', h).attr('fill', SURFACE);
  const pad = 22; let top = pad;
  const title = view.opts.title || defaults.title || ''; const subtitle = view.opts.subtitle ?? defaults.subtitle ?? '';
  if (title) {
    const lines = wrapText(title, w - pad * 2, th.title, th.wTitle, 2, th.serif);
    lines.forEach((l, i) => svg.append('text').attr('x', pad).attr('y', top + th.title * 0.85 + i * th.title * 1.25).attr('font-family', th.serif).attr('font-size', th.title).attr('font-weight', th.wTitle).attr('fill', INK).text(l));
    top += lines.length * th.title * 1.25 + 3;
  }
  if (subtitle) {
    const lines = wrapText(subtitle, w - pad * 2, th.subtitle, 400, 2);
    lines.forEach((l, i) => svg.append('text').attr('x', pad).attr('y', top + th.subtitle * 0.9 + i * th.subtitle * 1.35).attr('font-size', th.subtitle).attr('fill', INK2).text(l));
    top += lines.length * th.subtitle * 1.35 + 2;
  }
  if (title || subtitle) top += 8;
  let bottom = 14;
  const note = view.opts.note || defaults.note || '';
  if (note) {
    const lines = wrapText(note, w - pad * 2 - (defaults.noteRoom || 0), th.note, th.wNote, 2);   // noteRoom: space kept at the right for a key
    lines.forEach((l, i) => svg.append('text').attr('x', pad).attr('y', h - 12 - (lines.length - 1 - i) * th.note * 1.35).attr('font-size', th.note).attr('font-weight', th.wNote).attr('fill', th.wNote > 500 ? INK2 : INK3).text(l));
    bottom = 14 + lines.length * th.note * 1.35 + 6;
  }
  return { svg, th, w, h, top, bottom, pad, lang };
}
export function emptyMessage(st, text) {
  st.svg.append('text').attr('x', st.w / 2).attr('y', st.h / 2).attr('text-anchor', 'middle').attr('font-size', 13).attr('fill', INK3).text(text);
}

/* ---------- legends ---------- */
/**
 * Draws a row of legends starting at (x, y). parts:
 *  { type: 'cat', title, items: [{ name, color }], shape: 'dot'|'line'|'rect'|'arrow' }
 *  { type: 'size', title, scale, values, fmt }
 *  { type: 'ramp', title, fn, domain: [a, b], fmt }
 * A part may carry `sub`, a quiet word after its title ("Colour  clusters"). With
 * `align: 'center'` every line of the row is centred in the width given.
 * Returns the height used.
 */
export function legendRow(svg, th, x, y, maxW, parts, { align = 'left', info = null } = {}) {
  const all = svg.append('g').attr('class', 'legend').attr('font-size', th.legend).attr('fill', INK2);
  let cx = x; let cy = y; const lh = th.legend * 1.75; let rowH = lh; let g = all.append('g'); let widest = 0;
  const endLine = () => { widest = Math.max(widest, cx - x - 16); if (align === 'center' && cx > x) g.attr('transform', `translate(${Math.max(0, (maxW - (cx - x - 16)) / 2)},0)`); };
  const newLine = () => { endLine(); cx = x; cy += rowH; rowH = lh; g = all.append('g'); };
  for (const p of parts) {
    if (!p) continue;
    // size and ramp keys are kept in one piece: if they do not fit, the whole key wraps
    let need = 60; const nest = p.type === 'size' ? nested(p, th) : null;
    if (nest) need = nest.w;
    else if (p.type === 'ramp') need = 200;
    if (p.title) {
      const tw = textWidth(p.title, th.legend, 600);
      if (cx > x && cx + tw + 10 + need > x + maxW) newLine();
      g.append('text').attr('x', cx).attr('y', cy + th.legend).attr('font-weight', 600).attr('fill', INK).text(p.title);
      cx += tw + (p.sub ? 6 : 10);
      if (p.sub) { g.append('text').attr('x', cx).attr('y', cy + th.legend).text(p.sub); cx += textWidth(p.sub, th.legend) + 12; }
    }
    if (p.type === 'cat') {
      for (const it of p.items) {
        const name = fitText(it.name, p.shape === 'arrow' ? 280 : 200, th.legend); const tw = textWidth(name, th.legend); const mw = p.shape === 'line' || p.shape === 'arrow' ? 18 : 10;
        if (cx > x && cx + mw + 6 + tw > x + maxW) newLine();
        if (p.shape === 'line') g.append('line').attr('x1', cx).attr('x2', cx + 16).attr('y1', cy + th.legend * 0.66).attr('y2', cy + th.legend * 0.66).attr('stroke', it.color).attr('stroke-width', 2.4).attr('stroke-linecap', 'round');
        else if (p.shape === 'arrow') { const ay = cy + th.legend * 0.66; g.append('line').attr('x1', cx).attr('x2', cx + 11).attr('y1', ay).attr('y2', ay).attr('stroke', it.color).attr('stroke-width', 1.4); g.append('path').attr('d', `M${cx + 17},${ay}L${cx + 10},${ay - 3.2}L${cx + 10},${ay + 3.2}Z`).attr('fill', it.color); }
        else if (p.shape === 'rect') g.append('rect').attr('x', cx).attr('y', cy + th.legend * 0.18).attr('width', 10).attr('height', 10).attr('rx', 2.5).attr('fill', it.color);
        else g.append('circle').attr('cx', cx + 5).attr('cy', cy + th.legend * 0.64).attr('r', 4.6).attr('fill', it.color);
        g.append('text').attr('x', cx + mw + 6).attr('y', cy + th.legend).text(name);
        cx += mw + 6 + tw + 16;
      }
    } else if (nest) {
      if (!p.title && cx > x && cx + need > x + maxW) newLine();
      rowH = Math.max(rowH, nest.rmax * 2 + 8);
      const base = cy + Math.max(lh - 3, nest.rmax * 2 + 2); const mid = cx + nest.rmax;
      nest.keep.forEach((v, i) => {
        const r = p.scale(v); const top = base - 2 * r;
        g.append('circle').attr('cx', mid).attr('cy', base - r).attr('r', r).attr('fill', 'none').attr('stroke', INK3).attr('stroke-width', 1);
        g.append('line').attr('x1', mid).attr('x2', mid + nest.rmax + 5).attr('y1', top).attr('y2', top).attr('stroke', INK3).attr('stroke-width', 0.6);
        g.append('text').attr('x', mid + nest.rmax + 9).attr('y', top + th.legend * 0.35).text(nest.labels[i]);
      });
      cx += nest.w + 6;
    } else if (p.type === 'ramp') {
      const bw = 110; const f = p.fmt || fmtCompact;
      const a = f(p.domain[0]); const b = f(p.domain[1]); const aw = textWidth(a, th.legend);
      if (cx > x && cx + aw + bw + 50 > x + maxW) newLine();
      const id = 'ramp' + Math.random().toString(36).slice(2, 8);
      const grad = svg.append('defs').append('linearGradient').attr('id', id);
      for (let i = 0; i <= 10; i++) grad.append('stop').attr('offset', `${i * 10}%`).attr('stop-color', p.fn(i / 10));
      g.append('text').attr('x', cx).attr('y', cy + th.legend).text(a);
      g.append('rect').attr('x', cx + aw + 6).attr('y', cy + th.legend * 0.22).attr('width', bw).attr('height', 9).attr('rx', 3).attr('fill', `url(#${id})`);
      g.append('text').attr('x', cx + aw + bw + 12).attr('y', cy + th.legend).text(b);
      cx += aw + bw + 18 + textWidth(b, th.legend) + 16;
    }
    cx += 8;
  }
  endLine();
  if (info) { info.w = Math.max(0, widest); info.g = all; }
  return parts.filter(Boolean).length ? cy - y + rowH + 4 : 0;
}
/** Where the legends of a chart can sit: the corners, the middle of each side. */
export const LEGEND_POS = ['tl', 'tc', 'tr', 'l', 'r', 'bl', 'bc', 'br'];
/**
 * The legends of a chart, placed where the view says: along the top (at the left by default,
 * centred or at the right), along the bottom, or down one side. It draws them and takes their
 * room from the stage, so the chart lays itself out in what is left. In the builder the
 * legends can be dragged, and they settle at the nearest of those places. Returns the height
 * taken at the top of the stage.
 */
export function legend(st, view, parts) {
  const list = (parts || []).filter(Boolean); if (!list.length) return 0;
  const pos = LEGEND_POS.includes(view.opts?.legendPos) ? view.opts.legendPos : 'tl'; const { svg, th } = st; const full = st.w - st.pad * 2;
  const info = {}; let top = 0;
  if (pos === 'l' || pos === 'r') {
    const colW = Math.min(230, Math.max(120, full * 0.24));
    const h = legendRow(svg, th, 0, 0, colW, list, { info }); const bw = Math.min(colW, info.w) + 6;
    const y = Math.max(st.top, st.top + (st.h - st.top - st.bottom - h) / 2);
    if (pos === 'r') { info.g.attr('transform', `translate(${st.w - st.pad - bw},${y})`); st.w -= bw + 12; }
    // at the left the chart starts further in: the margin grows, and so does the width it measures from
    else { info.g.attr('transform', `translate(${st.pad},${y})`); st.pad += bw + 12; st.w += bw + 12; st.shift = bw + 12; }
  } else {
    const h = legendRow(svg, th, st.pad, 0, full, list, { info, align: pos[1] === 'c' ? 'center' : 'left' });
    const dx = pos[1] === 'r' ? Math.max(0, full - info.w) : 0;
    if (pos[0] === 't') { info.g.attr('transform', `translate(${dx},${st.top})`); top = h; }
    else { info.g.attr('transform', `translate(${dx},${st.h - st.bottom - h + 4})`); st.bottom += h; }
  }
  if (st.onLegendMove) {
    let moved = false; const base = info.g.attr('transform') || ''; let dx = 0; let dy = 0;
    info.g.style('cursor', 'grab').call(d3.drag().on('drag', (e) => { moved = true; dx += e.dx; dy += e.dy; info.g.attr('transform', `translate(${dx},${dy}) ${base}`).attr('opacity', 0.7); })
      .on('end', (e) => {
        if (!moved) return; const [px, py] = d3.pointer(e.sourceEvent, svg.node()); const W = +svg.attr('width'); const H = +svg.attr('height'); const fx = px / W; const fy = py / H;
        const to = fy > 0.3 && fy < 0.7 && (fx < 0.22 || fx > 0.78) ? (fx < 0.5 ? 'l' : 'r') : (fy < 0.5 ? 't' : 'b') + (fx < 0.34 ? 'l' : fx > 0.66 ? 'r' : 'c');
        st.onLegendMove(to);
      }));
  }
  return top;
}
/** The limits the user has set for an axis, { min, max }, each a number or undefined. */
export function limits(view, axis) {
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
  return { min: num(view.opts?.[axis + 'Min']), max: num(view.opts?.[axis + 'Max']) };
}
export const hasLimits = (view, axis) => { const l = limits(view, axis); return l.min != null || l.max != null; };
/** Keeps what a group draws inside a rectangle, for an axis whose limits leave marks out. */
export function clip(st, g, { x, y, w, h }, pad = 0) {
  const id = 'clip' + Math.random().toString(36).slice(2, 8);
  st.svg.append('defs').append('clipPath').attr('id', id).append('rect').attr('x', x - pad).attr('y', y - pad).attr('width', Math.max(0, w + pad * 2)).attr('height', Math.max(0, h + pad * 2));
  return g.attr('clip-path', `url(#${id})`);
}
/** From the largest down, the values of a key of sizes whose figures do not run into the one above. */
function sizeSteps(values, scale, th) {
  const vals = [...new Set(values)].filter((v) => v > 0).sort((a, b) => b - a); const keep = []; let lastTop = -Infinity;
  for (const v of vals) { const top = -2 * scale(v); if (top - lastTop >= th.legend * 1.08) { keep.push(v); lastTop = top; } }
  return keep;
}
/** What a key of sizes drawn inside a row of legends needs: the values kept, their labels and its width. */
function nested(p, th) {
  const keep = sizeSteps(p.values, p.scale, th); if (!keep.length) return null;
  const rmax = p.scale(keep[0]); const labels = keep.map((v) => (p.fmt || fmtCompact)(v));
  return { keep, labels, rmax, w: 2 * rmax + 9 + Math.max(...labels.map((l) => textWidth(l, th.legend))) };
}
/**
 * Key of the sizes: circles one inside the other, standing on the same line, with their
 * values at the right, placed with its right and bottom edges at (right, bottom). With
 * `backing` it sits on a plate of the surface colour, to be read over a map.
 * Returns { w, h }, the room it takes.
 */
export function sizeKey(svg, th, { right, bottom, title, sub = '', scale, values, fmt = fmtCompact, backing = false }) {
  const keep = sizeSteps(values, scale, th); if (!keep.length) return { w: 0, h: 0 };
  const g = svg.append('g').attr('class', 'legend size-key').attr('font-size', th.legend).attr('fill', INK2);
  const rmax = scale(keep[0]); const labels = keep.map((v) => fmt(v)); const lw = Math.max(...labels.map((l) => textWidth(l, th.legend)));
  if (backing) { const bw = Math.max(2 * rmax + lw + 9, textWidth(title, th.legend, 600) + textWidth(' ' + sub, th.legend)) + 16; const bh = 2 * rmax + 9 + th.legend + 12;
    g.append('rect').attr('x', right - bw + 8).attr('y', bottom - bh + 6).attr('width', bw).attr('height', bh).attr('fill', SURFACE).attr('fill-opacity', 0.86); }
  const cx = right - lw - 9 - rmax;
  keep.forEach((v, i) => {
    const r = scale(v); const top = bottom - 2 * r;
    g.append('circle').attr('cx', cx).attr('cy', bottom - r).attr('r', r).attr('fill', 'none').attr('stroke', INK3).attr('stroke-width', 1);
    g.append('line').attr('x1', cx).attr('x2', cx + rmax + 5).attr('y1', top).attr('y2', top).attr('stroke', INK3).attr('stroke-width', 0.6);
    g.append('text').attr('x', cx + rmax + 9).attr('y', top + th.legend * 0.35).text(labels[i]);
  });
  const ty = bottom - 2 * rmax - 9; const t = g.append('text').attr('x', right).attr('y', ty).attr('text-anchor', 'end');
  t.append('tspan').attr('font-weight', 600).attr('fill', INK).text(title); if (sub) t.append('tspan').text(' ' + sub);
  return { w: Math.max(2 * rmax + lw + 9, textWidth(title, th.legend, 600) + textWidth(' ' + sub, th.legend)), h: 2 * rmax + 9 + th.legend + 2 };
}

/* ---------- axes ---------- */
export function axisX(g, scale, { y, th, title, fmtTick, ticks = 6, x0, x1, band = false, values = null, line = true, slot = null }) {
  const ax = g.append('g').attr('class', 'axis-x').attr('font-size', th.tick).attr('fill', INK2);
  if (line) ax.append('line').attr('x1', x0).attr('x2', x1).attr('y1', y + 0.5).attr('y2', y + 0.5).attr('stroke', AXIS).attr('stroke-width', 1);
  const tv = values || (band ? scale.domain() : scale.ticks(ticks));
  const pos = (v) => (band ? scale(v) + scale.bandwidth() / 2 : scale(v));
  // thin out labels that would collide
  const labels = tv.map((v) => (fmtTick ? fmtTick(v) : String(v)));
  const maxLabel = Math.max(0, ...labels.map((l) => textWidth(l, th.tick))); const step = tv.length > 1 ? Math.abs(pos(tv[1]) - pos(tv[0])) : 999;
  const every = Math.max(1, Math.ceil((maxLabel + 10) / Math.max(1, step)));
  tv.forEach((v, i) => {
    const px = pos(v); if (px < x0 - 1 || px > x1 + 1) return;
    if (!band) ax.append('line').attr('x1', px).attr('x2', px).attr('y1', y).attr('y2', y + 4).attr('stroke', AXIS);
    if (i % every === 0) ax.append('text').attr('x', px).attr('y', y + 6 + th.tick).attr('text-anchor', 'middle').text(labels[i]);
  });
  if (title) ax.append('text').attr('x', (x0 + x1) / 2).attr('y', y + 12 + th.tick + th.label * 1.25).attr('text-anchor', 'middle').attr('font-size', th.label).attr('font-weight', 600).attr('fill', INK).attr('data-slot', slot).attr('data-axis', slot ? 'x' : null).text(title);
  return ax;
}
export function axisY(g, scale, { x, th, title, fmtTick, ticks = 5, x1, y0, grid = true, values = null, band = false, labelW = 0, slot = null }) {
  const ax = g.append('g').attr('class', 'axis-y').attr('font-size', th.tick).attr('fill', INK2);
  const tv = values || (band ? scale.domain() : scale.ticks(ticks));
  for (const v of tv) {
    const py = band ? scale(v) + scale.bandwidth() / 2 : scale(v);
    if (grid && !band) ax.append('line').attr('x1', x).attr('x2', x1).attr('y1', py + 0.5).attr('y2', py + 0.5).attr('stroke', GRID).attr('stroke-width', 1);
    const label = fmtTick ? fmtTick(v) : String(v);
    ax.append('text').attr('x', x - 8).attr('y', py + th.tick * 0.35).attr('text-anchor', 'end').text(band && labelW ? fitText(label, labelW, th.tick) : label).append('title').text(label);
  }
  if (title) ax.append('text').attr('x', x - (labelW || 0) - 8 < 8 ? 8 : Math.max(8, x - labelW - 8)).attr('y', (y0 ?? scale.range()[1]) - 12).attr('font-size', th.label).attr('font-weight', 600).attr('fill', INK).attr('data-slot', slot).attr('data-axis', slot ? 'y' : null).text(title);
  return ax;
}
/** Width needed by the tick labels of a left axis. */
export function yLabelWidth(labels, th, max = 220) {
  return Math.min(max, Math.max(18, ...labels.map((l) => textWidth(l, th.tick)))) + 2;
}
/** Linear or log scale that copes with zeros (symlog) and single values. */
export function numScale(values, range, { log = false, zero = true, pad = 0.05, min, max } = {}) {
  const v = values.filter((x) => x != null && Number.isFinite(x));
  let lo = Infinity; let hi = -Infinity; for (const x of v) { if (x < lo) lo = x; if (x > hi) hi = x; }
  if (!v.length) { lo = 0; hi = 1; }
  if (lo === hi) { hi = lo + (Math.abs(lo) || 1); if (zero && lo > 0) lo = 0; }
  // limits set by hand win over what the data ask for, each end on its own
  const set = min != null || max != null;
  const ends = (d) => { if (min != null) d[0] = min; if (max != null) d[1] = max; if (!(d[1] > d[0])) d[1] = d[0] + (Math.abs(d[0]) || 1); return d; };
  if (log) return d3.scaleSymlog().domain(ends([Math.min(0, lo), hi * 1.08])).range(range).constant(1);
  if (zero && lo > 0) lo = 0;
  const span = hi - lo;
  const scale = d3.scaleLinear().domain(ends([zero && lo === 0 ? 0 : lo - span * pad, hi + span * pad])).range(range);
  return set ? scale : scale.nice();
}
export function logTicks(scale, n = 6) {
  const [lo, hi] = scale.domain(); const out = [0]; let p = 1;
  while (p <= hi) { out.push(p); if (p * 3 <= hi && n > 5) out.push(p * 3); p *= 10; }
  return out.filter((v) => v <= hi && v >= lo);
}

/* ---------- tooltip ---------- */
let tipEl = null;
export function showTip(evt, { title, sub, rows = [] }) {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; document.body.appendChild(tipEl); }
  tipEl.innerHTML = `<b>${escapeHtml(title)}</b>${sub ? `<div style="color:#b9c4cc;margin-bottom:3px">${escapeHtml(sub)}</div>` : ''}${rows.map(([k, v]) => `<div class="r"><span>${escapeHtml(k)}</span><span>${escapeHtml(v)}</span></div>`).join('')}`;
  tipEl.style.display = 'block';
  const r = tipEl.getBoundingClientRect(); let x = evt.clientX + 14; let y = evt.clientY + 14;
  if (x + r.width > window.innerWidth - 8) x = evt.clientX - r.width - 12;
  if (y + r.height > window.innerHeight - 8) y = evt.clientY - r.height - 12;
  tipEl.style.left = Math.max(6, x) + 'px'; tipEl.style.top = Math.max(6, y) + 'px';
}
export function hideTip() { if (tipEl) tipEl.style.display = 'none'; }
/** Attaches hover behaviour to a d3 selection. */
export function hover(sel, info) {
  sel.style('cursor', 'pointer').on('mousemove', (e, d) => showTip(e, info(d))).on('mouseleave', hideTip);
  return sel;
}

/* ---------- label placement ---------- */
const boxesOverlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
/**
 * Greedy, collision-free placement of point labels.
 * points: [{ x, y, r, text, priority }] → [{ …point, lx, ly, anchor }] for those that fit.
 * `avoid` lists every mark a label must keep clear of, when there are more than the labelled ones.
 */
export function placeLabels(points, bounds, th, { force = false, maxW = 170, avoid = null } = {}) {
  const placed = []; const boxes = [];
  const obstacles = (avoid || points).map((p) => (p.box ? { ...p.box, p } : { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2, p }));   // a mark may bring its own box
  const sorted = [...points].sort((a, b) => (b.priority || 0) - (a.priority || 0));
  const h = th.mark * 1.2;
  for (const p of sorted) {
    const text = fitText(p.text, maxW, th.mark, th.wMark); const w = textWidth(text, th.mark, th.wMark) + 2; const o = p.r + 4;
    const options = [
      { lx: p.x + o, ly: p.y + h * 0.3, anchor: 'start', bx: p.x + o, by: p.y - h / 2 },
      { lx: p.x - o, ly: p.y + h * 0.3, anchor: 'end', bx: p.x - o - w, by: p.y - h / 2 },
      { lx: p.x, ly: p.y - o - 2, anchor: 'middle', bx: p.x - w / 2, by: p.y - o - h },
      { lx: p.x, ly: p.y + o + h * 0.75, anchor: 'middle', bx: p.x - w / 2, by: p.y + o },
      { lx: p.x + o * 0.75, ly: p.y - o * 0.75, anchor: 'start', bx: p.x + o * 0.75, by: p.y - o * 0.75 - h },
      { lx: p.x - o * 0.75, ly: p.y - o * 0.75, anchor: 'end', bx: p.x - o * 0.75 - w, by: p.y - o * 0.75 - h },
      { lx: p.x + o * 0.75, ly: p.y + o * 0.75 + h * 0.7, anchor: 'start', bx: p.x + o * 0.75, by: p.y + o * 0.75 },
      { lx: p.x - o * 0.75, ly: p.y + o * 0.75 + h * 0.7, anchor: 'end', bx: p.x - o * 0.75 - w, by: p.y + o * 0.75 },
    ];
    let chosen = null;
    for (const opt of options) {
      const box = { x: opt.bx, y: opt.by, w, h };
      if (box.x < bounds.x || box.y < bounds.y || box.x + w > bounds.x + bounds.w || box.y + h > bounds.y + bounds.h) continue;
      if (boxes.some((b) => boxesOverlap(box, b))) continue;
      if (obstacles.some((ob) => ob.p !== p && boxesOverlap(box, ob))) continue;
      chosen = { ...opt, box }; break;
    }
    if (!chosen && force) { const opt = options[0]; chosen = { ...opt, box: { x: opt.bx, y: opt.by, w, h } }; }
    if (chosen) { boxes.push(chosen.box); placed.push({ ...p, text, lx: chosen.lx, ly: chosen.ly, anchor: chosen.anchor }); }
  }
  return placed;
}
export function drawLabels(g, placed, th) {
  const sel = g.append('g').attr('class', 'labels').attr('font-size', th.mark).attr('font-weight', th.wMark).attr('fill', INK).style('pointer-events', 'none');
  for (const p of placed) {
    sel.append('text').attr('x', p.lx).attr('y', p.ly).attr('text-anchor', p.anchor).attr('stroke', SURFACE).attr('stroke-width', 3).attr('stroke-linejoin', 'round').attr('paint-order', 'stroke').text(p.text);
  }
}
/** Which keys get a label under the view's labelling mode. */
export function labelSet(view, items, keyOf, autoN = 12) {
  const mode = view.opts.labels || 'auto';
  if (mode === 'none') return { keys: new Set(), force: false };
  if (mode === 'all') return { keys: new Set(items.map(keyOf)), force: false };
  if (mode === 'manual') return { keys: new Set(view.opts.manualLabels || []), force: true };
  return { keys: new Set(items.slice(0, autoN).map(keyOf)), force: false, auto: true };
}

/* ---------- reference lines ---------- */
export function refValue(ref, values) {
  const v = values.filter((x) => x != null && Number.isFinite(x));
  if (!v.length) return null;
  if (ref.kind === 'mean') return d3.mean(v);
  if (ref.kind === 'median') return d3.median(v);
  return ref.value;
}

/* ---------- annotations ---------- */
/**
 * Draws the view's free annotations over the plot area {x, y, w, h}. Positions are
 * stored relative to the plot (0–1) so they survive resizing. onMove(id, patch) is
 * called while the text is dragged.
 */
export function drawAnnotations(st, view, plot, onMove) {
  const notes = view.opts.annotations || []; if (!notes.length) return;
  const g = st.svg.append('g').attr('class', 'annotations');
  for (const a of notes) {
    const ax = plot.x + a.fx * plot.w; const ay = plot.y + a.fy * plot.h; const tx = plot.x + a.tx * plot.w; const ty = plot.y + a.ty * plot.h;
    const lines = wrapText(a.text || '…', 170, st.th.mark + 0.5, 500, 4); const lh = (st.th.mark + 0.5) * 1.3;
    const tw = Math.max(...lines.map((l) => textWidth(l, st.th.mark + 0.5, 500)));
    const item = g.append('g');
    // leader from the text block to the anchor, shortened so it does not touch either
    const cx = tx + tw / 2; const cy = ty + (lines.length * lh) / 2 - lh * 0.6;
    const dx = ax - cx; const dy = ay - cy; const dist = Math.hypot(dx, dy);
    if (dist > 26) {
      const sx = Math.abs(dx) > Math.abs(dy) * (tw / (lines.length * lh + 6)) ? (dx > 0 ? tx + tw + 5 : tx - 5) : cx;
      const sy = Math.abs(dx) > Math.abs(dy) * (tw / (lines.length * lh + 6)) ? cy : (dy > 0 ? ty + (lines.length - 1) * lh + 6 : ty - lh + 2);
      const ex = ax - (dx / dist) * 7; const ey = ay - (dy / dist) * 7;
      item.append('path').attr('d', `M${sx},${sy}Q${(sx + ex) / 2 + (ey - sy) * 0.12},${(sy + ey) / 2 - (ex - sx) * 0.12} ${ex},${ey}`).attr('fill', 'none').attr('stroke', INK2).attr('stroke-width', 1);
      item.append('circle').attr('cx', ax).attr('cy', ay).attr('r', 2.6).attr('fill', INK2);
    }
    const text = item.append('text').attr('font-size', st.th.mark + 0.5).attr('font-weight', 500).attr('fill', INK).attr('stroke', SURFACE).attr('stroke-width', 3.5).attr('paint-order', 'stroke').attr('stroke-linejoin', 'round').style('cursor', onMove ? 'move' : 'default');
    lines.forEach((l, i) => text.append('tspan').attr('x', tx).attr('y', ty + i * lh).text(l));
    if (onMove) {
      text.call(d3.drag().on('drag', (e) => {
        a.tx = Math.max(-0.1, Math.min(1.05, a.tx + e.dx / plot.w)); a.ty = Math.max(-0.05, Math.min(1.05, a.ty + e.dy / plot.h));
        text.selectAll('tspan').attr('x', plot.x + a.tx * plot.w).attr('y', (d, i) => plot.y + a.ty * plot.h + i * lh);
      }).on('end', () => onMove(a.id)));
    }
  }
}

/* ---------- export ---------- */
export function svgString(svgNode) {
  const clone = svgNode.cloneNode(true);
  clone.removeAttribute('style');
  clone.querySelectorAll('[style*="cursor"]').forEach((n) => { n.style.cursor = ''; if (!n.getAttribute('style')) n.removeAttribute('style'); });
  // what the builder uses to make a title the control of its zone does not travel with the figure
  clone.querySelectorAll('[data-slot]').forEach((n) => { n.removeAttribute('data-slot'); n.removeAttribute('data-axis'); });
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(clone);
}
// A picture drawn from an SVG cannot reach the fonts of the page, so the serif of the titles
// is put inside it. Read once, and only when a figure is turned into a PNG.
let serifFace = null;
async function embeddedSerif() {
  if (serifFace == null) {
    try {
      const bytes = new Uint8Array(await (await fetch(asset('vendor/fonts/SourceSerif4Variable-Roman.otf.woff2'))).arrayBuffer());
      let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      serifFace = `<style>@font-face{font-family:"Source Serif 4";font-weight:200 900;src:url(data:font/woff2;base64,${btoa(bin)}) format("woff2");}</style>`;
    } catch { serifFace = ''; }
  }
  return serifFace;
}
export async function svgToPng(svgNode, scale = 3) {
  let text = svgString(svgNode);
  if (text.includes('Source Serif 4')) { const face = await embeddedSerif(); if (face) text = text.replace(/(<svg[^>]*>)/, '$1' + face); }
  return new Promise((resolve, reject) => {
    const w = +svgNode.getAttribute('width'); const h = +svgNode.getAttribute('height');
    const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml;charset=utf-8' }));
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
      const g = c.getContext('2d'); g.fillStyle = svgNode.querySelector('rect.bg')?.getAttribute('fill') || '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); c.toBlob((b) => (b ? resolve(b) : reject(new Error('png'))), 'image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('svg')); };
    img.src = url;
  });
}
export { INK, INK2, INK3, GRID, AXIS, SURFACE };
