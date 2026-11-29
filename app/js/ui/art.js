// Small illustrations for the choice blocks: modes, chart families and chart types.
// All share one 120×76 canvas and the Bib-a-Viz palette, so the blocks read as a family.
import { html } from '../core/ui.js';

const T = '#008ea2'; const C = '#e2674a'; const O = '#e0a82e'; const G = '#3f9a5a'; const V = '#6c56b8'; const B = '#4a8fd1';
const INK = 'var(--art-ink)'; const AX = 'var(--art-axis)'; const SOFT = 'var(--art-soft)'; const PAPER = 'var(--art-paper)';
const svg = (body, w = 120, h = 76) => html`<svg width=${w} height=${h} viewBox="0 0 120 76" fill="none" aria-hidden="true">${body}</svg>`;
const axes = html`<path d="M14 10v54h96" stroke=${AX} stroke-width="1.2" stroke-linecap="round"/>`;
const dots = (pts, fill, r = 3) => pts.map(([x, y, rr]) => html`<circle cx=${x} cy=${y} r=${rr || r} fill=${fill} stroke=${PAPER} stroke-width="1.2"/>`);
const net = (nodes, links) => html`${links.map(([a, b]) => html`<path d=${`M${nodes[a][0]} ${nodes[a][1]}L${nodes[b][0]} ${nodes[b][1]}`} stroke=${AX} stroke-width="1.1"/>`)}
  ${nodes.map(([x, y, r, c]) => html`<circle cx=${x} cy=${y} r=${r} fill=${c} stroke=${PAPER} stroke-width="1.3"/>`)}`;

export const ART = {
  /* modes */
  guided: () => svg(html`<path d="M16 58C34 58 30 34 48 34s14 16 30 14 14-28 28-30" stroke=${SOFT} stroke-width="2" stroke-dasharray="1 6" stroke-linecap="round"/>
    ${dots([[16, 58, 5]], T)}${dots([[48, 34, 5]], O)}${dots([[78, 48, 5]], V)}
    <circle cx="106" cy="18" r="8" fill=${C} stroke=${PAPER} stroke-width="1.5"/><path d="M102.500 18.200l2.500 2.500 4.500-5" stroke=${PAPER} stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`),
  project: () => svg(html`<rect x="18" y="14" width="84" height="50" rx="7" fill=${PAPER} stroke=${SOFT} stroke-width="1.3"/>
    <path d="M18 26h84M44 26v38" stroke=${SOFT} stroke-width="1.3"/>
    <rect x="24" y="32" width="14" height="3.500" rx="1.700" fill=${AX}/><rect x="24" y="40" width="14" height="3.500" rx="1.700" fill=${SOFT}/><rect x="24" y="48" width="14" height="3.500" rx="1.700" fill=${SOFT}/>
    <rect x="52" y="46" width="7" height="12" rx="2" fill=${T}/><rect x="63" y="38" width="7" height="20" rx="2" fill=${T}/><rect x="74" y="42" width="7" height="16" rx="2" fill=${C}/><rect x="85" y="33" width="7" height="25" rx="2" fill=${O}/>
    <circle cx="25" cy="20" r="1.800" fill=${C}/><circle cx="31" cy="20" r="1.800" fill=${O}/><circle cx="37" cy="20" r="1.800" fill=${G}/>`),
  quick: () => svg(html`${axes}<path d="M20 54c14-2 18-22 32-22s14 12 26 8 16-22 28-26" stroke=${T} stroke-width="2.400" stroke-linecap="round"/>
    ${dots([[52, 32], [78, 40], [106, 14]], T, 3.400)}<path d="M92 40l-9 13h7l-2 11 10-14h-7z" fill=${O} stroke=${PAPER} stroke-width="1.2" stroke-linejoin="round"/>`),

  /* families */
  trend: () => svg(html`${axes}<path d="M20 56l15-8 15 3 15-14 15-4 15-12 12-6" stroke=${T} stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M20 60l15-3 15-4 15 1 15-8 15-2 12-7" stroke=${C} stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/>${dots([[107, 15]], T)}${dots([[107, 37]], C)}`),
  compare: () => svg(html`${axes}<path d="M14 40h96" stroke=${SOFT} stroke-width="1" stroke-dasharray="3 3"/>
    ${dots([[30, 52, 4], [44, 46, 3], [58, 50, 5]], AX)}${dots([[52, 30, 5], [70, 24, 7], [88, 18, 4], [96, 32, 5]], T)}${dots([[78, 52, 6]], C)}`),
  distribution: () => svg(html`${axes}<path d="M18 62c14 0 16-44 32-44s14 30 26 34 18 8 32 10" fill=${T} fill-opacity=".16" stroke=${T} stroke-width="2.200"/>
    <path d="M50 18v44" stroke=${C} stroke-width="1.400" stroke-dasharray="3 3"/>`),
  network: () => svg(net([[30, 30, 7, T], [52, 18, 4, T], [48, 46, 5, T], [22, 54, 3.500, T], [80, 36, 8, C], [98, 22, 4, C], [96, 54, 5, C], [68, 60, 3.500, O], [66, 16, 3, O]],
    [[0, 1], [0, 2], [0, 3], [1, 2], [2, 4], [4, 5], [4, 6], [4, 7], [1, 8], [8, 4], [5, 6], [2, 7]])),
  map: () => svg(html`<path d="M12 30c6-10 20-14 30-10s10 8 20 6 14-10 26-6 18 10 20 18-6 14-16 16-16-4-26-2-14 8-26 6-22-8-26-14-4-10-2-14z" fill=${SOFT}/>
    <path d="M30 26c6-4 14-3 18 2s2 12-4 14-14 0-16-6 0-8 2-10z" fill=${T} fill-opacity=".85"/><path d="M62 30c6-2 12 0 14 6s-2 10-8 10-10-4-10-9 2-6 4-7z" fill=${T} fill-opacity=".45"/>
    <path d="M86 36c5-2 11 1 12 6s-3 9-8 9-8-3-8-8 2-6 4-7z" fill=${T} fill-opacity=".25"/>${dots([[40, 34, 3]], C)}${dots([[68, 38, 2.400]], C)}`),
  table: () => svg(html`<rect x="16" y="12" width="88" height="52" rx="6" fill=${PAPER} stroke=${SOFT} stroke-width="1.300"/><path d="M16 24h88M16 37h88M16 50h88" stroke=${SOFT} stroke-width="1.200"/>
    <rect x="22" y="16.500" width="20" height="3.200" rx="1.600" fill=${INK} fill-opacity=".55"/><rect x="62" y="16.500" width="12" height="3.200" rx="1.600" fill=${INK} fill-opacity=".55"/>
    ${[28.500, 41.500, 54.500].map((y, i) => html`<rect x="22" y=${y} width=${[26, 20, 23][i]} height="3.200" rx="1.600" fill=${AX}/><rect x="62" y=${y - 1} width=${[36, 24, 14][i]} height="5.200" rx="2.600" fill=${T} fill-opacity=${[1, 0.7, 0.45][i]}/>`)}`),

  /* trend types */
  timeBars: () => svg(html`${axes}${[[22, 44], [34, 36], [46, 40], [58, 28], [70, 30], [82, 20], [94, 14]].map(([x, y]) => html`<rect x=${x} y=${y} width="8" height=${64 - y} rx="2" fill=${T}/>`)}`),
  timeStacked: () => svg(html`${axes}${[[22, 44, 8], [34, 36, 10], [46, 40, 9], [58, 28, 14], [70, 30, 12], [82, 20, 16], [94, 14, 18]].map(([x, y, h]) => html`<rect x=${x} y=${y + h + 1} width="8" height=${64 - y - h - 1} fill=${T}/><rect x=${x} y=${y} width="8" height=${h} rx="2" fill=${C}/>`)}`),
  timeLine: () => ART.trend(),
  timeArea: () => svg(html`${axes}<path d="M16 64V50l15-6 15 2 15-12 15-2 15-10 14-4v36z" fill=${T} fill-opacity=".85"/><path d="M16 64v-6l15-2 15-3 15 1 15-6 15-1 14-5v22z" fill=${C} fill-opacity=".9"/>`),
  timeStream: () => svg(html`<path d="M12 38c16-4 22-18 38-16s20 10 34 6 14-8 26-8v20c-12 2-14 12-28 12s-18-10-34-8-20 6-36 2z" fill=${T} fill-opacity=".9"/>
    <path d="M12 44c16 4 20-2 36-4s18 8 34 8 16-12 28-14v10c-12 4-14 20-28 20s-18-12-34-10-20 4-36 0z" fill=${C} fill-opacity=".9"/>
    <path d="M12 54c16 4 20 0 36-2s18 12 34 10 16-18 28-18v8c-12 4-14 22-28 22s-18-10-34-8-20-2-36-6z" fill=${O} fill-opacity=".9"/>`),
  timeBump: () => svg(html`<path d="M18 18c20 0 20 22 42 22s22-22 42-22" stroke=${T} stroke-width="2.600" stroke-linecap="round"/><path d="M18 40c20 0 20-22 42-22s22 40 42 40" stroke=${C} stroke-width="2.600" stroke-linecap="round"/>
    <path d="M18 58c20 0 20 0 42 0s22-18 42-18" stroke=${O} stroke-width="2.600" stroke-linecap="round"/>${dots([[18, 18], [60, 40], [102, 18]], T, 3.600)}${dots([[18, 40], [60, 18], [102, 58]], C, 3.600)}${dots([[18, 58], [60, 58], [102, 40]], O, 3.600)}`),
  timeHeat: () => svg(html`${[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3, 4, 5, 6].map((c) => html`<rect x=${18 + c * 13} y=${12 + r * 13} width="11.500" height="11.500" rx="2.500" fill=${T} fill-opacity=${[0.12, 0.3, 0.5, 0.75, 1][(r * 3 + c * 2 + (r === 2 ? 1 : 0)) % 5]}/>`))}`),

  /* compare types */
  scatter: () => ART.compare(),
  lollipop: () => svg(html`${[[16, 86], [28, 70], [40, 58], [52, 44], [64, 34]].map(([y, x]) => html`<path d=${`M22 ${y}H${x}`} stroke=${SOFT} stroke-width="2" stroke-linecap="round"/><circle cx=${x} cy=${y} r="4.500" fill=${T} stroke=${PAPER} stroke-width="1.200"/>`)}<path d="M22 8v62" stroke=${AX} stroke-width="1.200"/>`),
  barRank: () => svg(html`${[[12, 78], [25, 60], [38, 50], [51, 34], [64, 22]].map(([y, w]) => html`<rect x="22" y=${y} width=${w} height="8" rx="2.500" fill=${T}/>`)}<path d="M22 8v66" stroke=${AX} stroke-width="1.200"/>`),
  heatmap: () => ART.timeHeat(),
  dumbbell: () => svg(html`${[[16, 40, 86], [30, 34, 66], [44, 48, 74], [58, 30, 52]].map(([y, a, b]) => html`<path d=${`M${a} ${y}H${b}`} stroke=${SOFT} stroke-width="2.400"/><circle cx=${a} cy=${y} r="4.500" fill=${C} stroke=${PAPER} stroke-width="1.200"/><circle cx=${b} cy=${y} r="4.500" fill=${T} stroke=${PAPER} stroke-width="1.200"/>`)}<path d="M22 8v62" stroke=${AX} stroke-width="1.200"/>`),
  slope: () => svg(html`<path d="M34 10v56M86 10v56" stroke=${SOFT} stroke-width="1.300"/><path d="M34 22L86 14M34 38l52 16M34 52l52-20" stroke=${AX} stroke-width="1.800"/><path d="M34 30l52-6" stroke=${T} stroke-width="2.600"/>
    ${dots([[34, 30], [86, 24]], T, 3.800)}${dots([[34, 22], [86, 14], [34, 38], [86, 54], [34, 52], [86, 32]], AX, 3)}`),

  /* distribution types */
  histogram: () => svg(html`${axes}${[[18, 22], [30, 40], [42, 48], [54, 30], [66, 18], [78, 10], [90, 5]].map(([x, h]) => html`<rect x=${x} y=${64 - h} width="11" height=${h} fill=${T} stroke=${PAPER} stroke-width="1"/>`)}`),
  boxplot: () => svg(html`${axes}${[[32, 18, 28, 40, 52, T], [60, 26, 34, 44, 58, C], [88, 12, 20, 30, 46, O]].map(([x, a, q1, q3, b, c]) => html`<path d=${`M${x} ${a}V${q1}M${x} ${q3}V${b}`} stroke=${c} stroke-width="1.600"/><rect x=${x - 8} y=${q1} width="16" height=${q3 - q1} rx="2.500" fill=${c} fill-opacity=".22" stroke=${c} stroke-width="1.600"/><path d=${`M${x - 8} ${(q1 + q3) / 2}h16`} stroke=${c} stroke-width="2.200"/>`)}`),
  density: () => ART.distribution(),
  treemap: () => svg(html`<rect x="16" y="10" width="46" height="56" rx="4" fill=${T}/><rect x="64" y="10" width="40" height="30" rx="4" fill=${C}/><rect x="64" y="42" width="22" height="24" rx="4" fill=${O}/><rect x="88" y="42" width="16" height="13" rx="3.500" fill=${V}/><rect x="88" y="57" width="16" height="9" rx="3" fill=${G}/>`),
  lorenz: () => svg(html`${axes}<path d="M14 64L110 10" stroke=${SOFT} stroke-width="1.300" stroke-dasharray="3 3"/><path d="M14 64c40-2 76-10 96-54" stroke=${T} stroke-width="2.400" stroke-linecap="round"/><path d="M14 64c40-2 76-10 96-54L14 64z" fill=${T} fill-opacity=".12"/>`),
  barShare: () => svg(html`<rect x="14" y="30" width="44" height="16" rx="4" fill=${T}/><rect x="60" y="30" width="26" height="16" rx="4" fill=${C}/><rect x="88" y="30" width="12" height="16" rx="4" fill=${O}/><rect x="102" y="30" width="6" height="16" rx="3" fill=${V}/>`),
  pictogram: () => svg(html`${[0, 1, 2].flatMap((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((c) => { const i = r * 8 + c; const x = 20 + c * 10.500; const y = 9 + r * 20; return html`<g fill=${i < 9 ? V : i < 21 ? G : SOFT}><circle cx=${x + 3} cy=${y + 2.400} r="2.400"/><rect x=${x} y=${y + 5.600} width="6" height="10.500" rx="2.200"/></g>`; }))}`),
  upset: () => svg(html`${[[26, 40], [44, 26], [62, 18], [80, 10]].map(([x, h]) => html`<rect x=${x - 5} y=${38 - h} width="10" height=${h} rx="2.500" fill=${T}/>`)}
    ${[[26, [1, 0, 0]], [44, [1, 1, 0]], [62, [0, 0, 1]], [80, [1, 1, 1]]].map(([x, on]) => html`${on.map((o, i) => html`<circle cx=${x} cy=${48 + i * 9} r="3.200" fill=${o ? INK : SOFT}/>`)}`)}<path d="M44 48v9M80 48v18" stroke=${INK} stroke-width="1.600"/>`),

  /* network types */
  netCollab: () => ART.network(),
  netCooc: () => svg(net([[36, 38, 10, T], [60, 22, 6, T], [22, 20, 4, T], [20, 58, 5, O], [58, 54, 7, O], [86, 40, 9, V], [102, 22, 4, V], [100, 58, 5, V], [78, 14, 3.500, T]],
    [[0, 1], [0, 2], [0, 3], [0, 4], [1, 8], [1, 5], [4, 5], [5, 6], [5, 7], [3, 4], [4, 7]])),
  netCitation: () => svg(html`<path d="M26 20L58 38M26 56L58 38M58 38l34-18M58 38l34 18M26 20v36" stroke=${AX} stroke-width="1.200"/>
    <path d="M52 34.500l6 3.500-6.800 1.200M86.500 20.500L92 20l-3.200 4.500M88.800 51.500L92 56l-5.500-.500" stroke=${AX} stroke-width="1.200" stroke-linecap="round" stroke-linejoin="round"/>
    ${dots([[26, 20, 5], [26, 56, 5]], O)}${dots([[58, 38, 8]], T)}${dots([[92, 20, 6], [92, 56, 6]], C)}`),
  netCocit: () => svg(html`<path d="M60 14L30 54M60 14l30 40" stroke=${AX} stroke-width="1.200"/><path d="M30 54h60" stroke=${T} stroke-width="2.600" stroke-dasharray="1 5" stroke-linecap="round"/>${dots([[60, 14, 5.500]], AX)}${dots([[30, 54, 8], [90, 54, 8]], T)}`),
  netCoupling: () => svg(html`<path d="M30 22l30 40M90 22L60 62" stroke=${AX} stroke-width="1.200"/><path d="M30 22h60" stroke=${C} stroke-width="2.600" stroke-dasharray="1 5" stroke-linecap="round"/>${dots([[60, 62, 5.500]], AX)}${dots([[30, 22, 8], [90, 22, 8]], C)}`),

  /* map types */
  mapChoro: () => ART.map(),
  mapBubbles: () => svg(html`<path d="M12 30c6-10 20-14 30-10s10 8 20 6 14-10 26-6 18 10 20 18-6 14-16 16-16-4-26-2-14 8-26 6-22-8-26-14-4-10-2-14z" fill=${SOFT}/>
    ${[[38, 34, 11, T], [70, 38, 7, T], [92, 44, 4.500, T], [56, 52, 3.500, T]].map(([x, y, r, c]) => html`<circle cx=${x} cy=${y} r=${r} fill=${c} fill-opacity=".8" stroke=${PAPER} stroke-width="1.300"/>`)}`),
  mapFlows: () => svg(html`<path d="M12 30c6-10 20-14 30-10s10 8 20 6 14-10 26-6 18 10 20 18-6 14-16 16-16-4-26-2-14 8-26 6-22-8-26-14-4-10-2-14z" fill=${SOFT}/>
    <path d="M36 36c10-22 44-22 56 6" stroke=${C} stroke-width="2.400" stroke-linecap="round"/><path d="M36 36c8-10 24-10 32 4" stroke=${C} stroke-width="1.500" stroke-linecap="round"/><path d="M68 40c8 10 18 10 24 2" stroke=${C} stroke-width="1.200" stroke-linecap="round"/>${dots([[36, 36, 5], [68, 40, 4], [92, 42, 4]], T)}`),
  mapPoints: () => svg(html`<path d="M12 30c6-10 20-14 30-10s10 8 20 6 14-10 26-6 18 10 20 18-6 14-16 16-16-4-26-2-14 8-26 6-22-8-26-14-4-10-2-14z" fill=${SOFT}/>
    ${dots([[30, 30, 3], [36, 38, 4.500], [44, 32, 2.500], [62, 36, 3.500], [70, 44, 2.500], [88, 40, 4], [96, 48, 2.500], [54, 54, 2.500]], C)}`),

  tableRank: () => ART.table(),
};

export function Art({ name, w, h }) {
  const fn = ART[name] || ART.compare;
  const v = fn();
  if (w) { v.props.width = w; v.props.height = h || Math.round(w * 76 / 120); }
  return v;
}
