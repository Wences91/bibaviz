// Bib-a-Viz visual language for charts: palettes, colour scales and typography, in a light
// and a dark variant.
//
// The categorical order was chosen with a colour-vision-deficiency validator so that
// neighbouring colours stay apart for protan/deutan readers in BOTH modes (worst adjacent
// pair ΔE 10.5 light / 8.3 dark, OKLab ×100). Keep the order when extending.
const d3 = window.d3;

const TOKENS = {
  light: { INK: '#14181d', INK2: '#4a5360', INK3: '#8a929e', GRID: '#e8eaed', AXIS: '#a0a7b1', SURFACE: '#ffffff', NEUTRAL: '#c4c9d0', OTHER: '#bcc2c9', EMPTY: '#f2f3f5', LAND: '#e4e7ea', TRACK: '#eceef1' },
  dark: { INK: '#e9ebee', INK2: '#a9b0b9', INK3: '#727a85', GRID: '#262a30', AXIS: '#4b525b', SURFACE: '#181b1f', NEUTRAL: '#4a5059', OTHER: '#596069', EMPTY: '#1f2328', LAND: '#272c32', TRACK: '#262a30' },
};
export let MODE = 'light';
export let INK; export let INK2; export let INK3; export let GRID; export let AXIS; export let SURFACE; export let NEUTRAL; export let OTHER; export let EMPTY; export let LAND; export let TRACK;
/** Switches every chart colour token between the light and the dark variant. */
export function setChartMode(mode) {
  MODE = mode === 'dark' ? 'dark' : 'light';
  ({ INK, INK2, INK3, GRID, AXIS, SURFACE, NEUTRAL, OTHER, EMPTY, LAND, TRACK } = TOKENS[MODE]);
}
setChartMode('light');

export const PALETTES = {
  biba: { label: { es: 'Bib-a-Viz', en: 'Bib-a-Viz' },
    light: ['#008ea2', '#e2674a', '#6c56b8', '#3f9a5a', '#e0a82e', '#d86a8c', '#4a8fd1', '#a86a3c'],
    dark: ['#1a9fb3', '#e2674a', '#8a78d6', '#4aa868', '#a67a00', '#d96b90', '#4f90d8', '#b9794a'] },
  ocean: { label: { es: 'Océano', en: 'Ocean' },
    light: ['#008ea2', '#e2674a', '#4a8fd1', '#a86a3c', '#6c56b8', '#3f9a5a', '#e0a82e', '#d86a8c'],
    dark: ['#1a9fb3', '#e2674a', '#4f90d8', '#b9794a', '#8a78d6', '#4aa868', '#a67a00', '#d96b90'] },
};
export const paletteColors = (id) => (PALETTES[id] || PALETTES.biba)[MODE];
export function palette(view) {
  if (view.opts?.palette === 'custom' && view.opts.customPalette?.length) return view.opts.customPalette;
  return paletteColors(view.opts?.palette);
}

// Inferred gender wears violet (women) and green (men), the colours of the British suffrage
// movement that The Telegraph adopted for its gender charts, instead of the pink/blue
// stereotype. "Mixed" teams take ochre and anything undetermined a neutral grey.
// Both pairs were checked for colour-vision deficiency (ΔE ≥ 18 light, ≥ 8 dark).
const GENDER_COLORS = {
  light: { F: '#6c56b8', W: '#6c56b8', M: '#3f9a5a', N: '#3f9a5a', X: '#e0a82e' },
  dark: { F: '#8a78d6', W: '#8a78d6', M: '#4aa868', N: '#4aa868', X: '#a67a00' },
};
const GENDER_KEYS = new Set(['gender', 'firstGender', 'lastGender', 'teamGender']);
export const isGenderKey = (levelOrDim) => GENDER_KEYS.has(levelOrDim);
export const genderColor = (k) => GENDER_COLORS[MODE][k] || NEUTRAL;
const G_ORDER = ['F', 'W', 'X', 'M', 'N', 'U', ''];
/** Women first, undetermined last. */
export const genderSort = (keys) => [...keys].sort((a, b) => G_ORDER.indexOf(a) - G_ORDER.indexOf(b));

const ZISSOU = ['#3b9ab2', '#78b7c5', '#ebcc2a', '#e1af00', '#f21a00'];
const seq = (stops) => d3.interpolateRgbBasis(stops);
// Sequential ramps run from "little" to "much": light → dark on a light surface, and
// dark → light on a dark one, so that more always stands out more.
export const RAMPS = {
  teal: { label: { es: 'Turquesa Bib-a-Viz', en: 'Bib-a-Viz teal' }, light: seq(['#eef7f8', '#bfe1e6', '#7cc4cf', '#2fa3b4', '#00798c', '#004e5f']), dark: seq(['#12343c', '#0d5a68', '#0f8394', '#35aabb', '#86d3de', '#d8f2f5']) },
  coral: { label: { es: 'Coral Bib-a-Viz', en: 'Bib-a-Viz coral' }, light: seq(['#fdf1ed', '#f8cfc2', '#f0a48f', '#e2674a', '#b8452b', '#7e2c1a']), dark: seq(['#3d1c14', '#7a3120', '#b54a31', '#e2674a', '#f0a48f', '#fbe3db']) },
  viridis: { label: { es: 'Viridis', en: 'Viridis' }, credit: 'van der Walt, Smith & Firing (matplotlib)', light: (t) => d3.interpolateViridis(1 - t), dark: (t) => d3.interpolateViridis(0.08 + t * 0.92) },
  zissou: { label: { es: 'Zissou', en: 'Zissou' }, credit: 'Ram & Wickham (wesanderson)', light: seq(ZISSOU), dark: seq(ZISSOU) },
  reds: { label: { es: 'Blanco a rojo', en: 'White to red' }, light: seq(['#ffffff', '#fbd5cc', '#f29a86', '#dc4f3a', '#a81f16']), dark: seq(['#2a1a18', '#6e231b', '#b53a2b', '#ec7f6c', '#fde4de']) },
  blues: { label: { es: 'Blanco a azul', en: 'White to blue' }, light: seq(['#ffffff', '#d4e4f5', '#94bde6', '#4a8fd1', '#1f5a9a']), dark: seq(['#17212c', '#1f4a7a', '#3a7cc0', '#86b6e6', '#e3eefa']) },
  grey: { label: { es: 'Grises', en: 'Greys' }, light: seq(['#f2f3f5', '#cfd3d8', '#8f959d', '#4d535b', '#1c2025']), dark: seq(['#23272c', '#4a5059', '#7d848e', '#b9bfc7', '#f0f2f4']) },
};
export const rampFn = (id) => (RAMPS[id] || RAMPS.teal)[MODE];
export const ramp = (view) => rampFn(view.opts?.seq);

/**
 * Stable colour assignment: colour follows the category, in order of first appearance;
 * the 9th and later fold into the neutral "other" colour (never a generated hue).
 */
export function colorScale(keys, view, levelOrDim = null) {
  if (isGenderKey(levelOrDim)) return genderColor;
  const cols = palette(view); const custom = view.opts?.colors || {};
  const m = new Map();
  keys.forEach((k, i) => m.set(k, custom[k] || (i < cols.length ? cols[i] : OTHER)));
  return (k) => m.get(k) ?? OTHER;
}

export const SERIF = '"Source Serif 4", Charter, "Iowan Old Style", Cambria, Georgia, serif';
export function typography(view) {
  const o = view.opts || {}; const s = o.textScale || 1;
  return {
    font: '"Helvetica Neue", Helvetica, Arial, sans-serif', s,
    // titles are set in Source Serif 4 (bundled); the rest of a figure stays in the sans
    serif: SERIF,
    tick: 11 * s, label: 12 * s, legend: 11.5 * s, title: 17 * s, subtitle: 12 * s, mark: 10.5 * s, note: 10.5 * s,
    // weights. The names written next to the marks are regular, lighter than the titles of the
    // clusters and of the axes; the title, the source note and those names can be set bold or not
    wTitle: o.titleBold === false ? 430 : 620, wNote: o.noteBold ? 620 : 400, wMark: o.labelBold ? 620 : 400,
    // scale of points, bubbles and nodes, next to the scale of the text
    k: Math.max(0.4, Math.min(2.5, o.markScale || 1)),
  };
}
/** White or dark text for a label printed inside a coloured fill. */
export function textOn(fill) {
  const c = d3.rgb(fill); const lum = (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
  return lum > 0.6 ? '#14181d' : '#ffffff';
}
