// Minimal line icons (24×24 grid, 1.7 stroke), drawn for Bib-a-Viz.
import { html } from './ui.js';

const P = {
  compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M15.5 8.5l-2 5-5 2 2-5z',
  folder: 'M3.5 7.5a2 2 0 0 1 2-2h3.6l2 2.2h7.4a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z',
  bolt: 'M13 3L5 13.5h6L10 21l8.5-11H12.5z',
  plus: 'M12 5v14 M5 12h14',
  minus: 'M5 12h14',
  x: 'M6 6l12 12 M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  boxOff: 'M5 5h14v14H5z',
  boxOn: 'M5 5h14v14H5z M8.500 12.300l2.500 2.500 4.500-5.300',
  chevR: 'M9 5l7 7-7 7', chevL: 'M15 5l-7 7 7 7', chevD: 'M5 9l7 7 7-7', chevU: 'M5 15l7-7 7 7',
  arrowR: 'M4 12h16 M14 6l6 6-6 6', arrowL: 'M20 12H4 M10 6l-6 6 6 6',
  upload: 'M12 16V4 M7 9l5-5 5 5 M4 16v2.5a1.5 1.5 0 0 0 1.5 1.5h13a1.5 1.5 0 0 0 1.5-1.5V16',
  download: 'M12 4v12 M7 11l5 5 5-5 M4 16v2.5a1.5 1.5 0 0 0 1.5 1.5h13a1.5 1.5 0 0 0 1.5-1.5V16',
  table: 'M4 5.5h16v13H4z M4 10h16 M4 14.2h16 M9.5 5.5v13',
  database: 'M5 6.5c0-1.4 3.1-2.5 7-2.5s7 1.1 7 2.5-3.1 2.5-7 2.5-7-1.1-7-2.5z M5 6.5v11c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-11 M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5',
  summary: 'M5 19V11 M10 19V5 M15 19v-6 M20 19V8',
  alert: 'M12 4l9 15.5H3z M12 10v4.5 M12 17.2v.3',
  sparkle: 'M12 3.5l1.7 5 5 1.7-5 1.7-1.7 5-1.7-5-5-1.7 5-1.7z M18.5 15.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.400 5.6 12 3z',
  network: 'M6 7.500a2 2 0 1 0 0-.01z M18 6a2 2 0 1 0 0-.01z M12 18.500a2.300 2.300 0 1 0 0-.01z M7.800 8.300l3 8 M16.500 7.500l-3.500 8.800 M8 6.800l8-.600',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v5.500 M12 7.800v.300',
  bulb: 'M9 18h6 M10 21h4 M8.200 14.500A6 6 0 1 1 15.800 14.500c-.700.700-.800 1.400-.800 2.300H9c0-.900-.100-1.600-.800-2.300z',
  gear: 'M12 15.200a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400z M19 12a7 7 0 0 0-.100-1.200l2-1.500-2-3.400-2.300.900a7 7 0 0 0-2-1.200L14.200 3h-4.400l-.400 2.600a7 7 0 0 0-2 1.200l-2.300-.900-2 3.400 2 1.500A7 7 0 0 0 5 12c0 .400 0 .800.100 1.200l-2 1.500 2 3.400 2.300-.900c.600.500 1.300.900 2 1.200l.400 2.600h4.400l.400-2.600c.700-.300 1.400-.700 2-1.200l2.300.900 2-3.400-2-1.500c.100-.400.100-.800.100-1.200z',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13z M15.500 15.500L20 20',
  filter: 'M4 5.500h16l-6.200 7.300v5.200l-3.600 1.500v-6.700z',
  trash: 'M5 7h14 M9.500 7V4.500h5V7 M7 7l.800 12.500h8.400L17 7 M10.200 10.500v6 M13.800 10.500v6',
  edit: 'M4 20h4l10.500-10.500-4-4L4 16z M13 7l4 4',
  eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z M12 14.800a2.800 2.800 0 1 0 0-5.600 2.800 2.800 0 0 0 0 5.600z',
  link: 'M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1 M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1',
  layers: 'M12 4l8.500 4.500L12 13 3.500 8.500z M3.500 12.500L12 17l8.500-4.500 M3.500 16L12 20.500 20.500 16',
  tag: 'M4 4.500h7.500l8.500 8.500-7 7-8.500-8.500z M8.200 8.500v.200',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4.500 20c.800-3.500 3.800-5.500 7.500-5.500s6.700 2 7.500 5.500',
  building: 'M5 20V5.500h9V20 M14 10h5v10 M3 20h18 M8 9h3 M8 12.500h3 M8 16h3',
  flag: 'M5 21V4 M5 5h11l-2 3.500 2 3.500H5',
  book: 'M5 4.500h10.500a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z M5 17a3 3 0 0 1 3-3h10.500',
  calendar: 'M4.500 6.500h15v13h-15z M4.500 10.500h15 M8.500 4v4 M15.500 4v4',
  undo: 'M8 5L4 9l4 4 M4 9h10a5.500 5.500 0 0 1 0 11h-3',
  external: 'M14 4.500h5.500V10 M19.500 4.500L11 13 M17.500 13.500v5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1h5',
  drag: 'M9 6v.01 M9 12v.01 M9 18v.01 M15 6v.01 M15 12v.01 M15 18v.01',
  note: 'M5 5.500h14v9.500H12.500L8 19.500V15H5z',
  line: 'M4 12h16',
  palette: 'M12 3.500a8.500 8.500 0 1 0 0 17c1.400 0 2-.800 2-1.700 0-1.500-1.300-1.800-1.300-3 0-1 .800-1.800 2-1.800h1.800a4 4 0 0 0 4-4c0-3.600-3.800-6.500-8.500-6.500z M8 11v.01 M11 7.500v.01 M15.500 8.500v.01',
  sliders: 'M5 7h9 M18 7h1 M5 12h2 M11 12h8 M5 17h7 M16 17h3 M16 5.200v3.600 M9 10.200v3.600 M14 15.200v3.600',
  merge: 'M6 4v5.500a5 5 0 0 0 5 5h2.500 M6 20v-5 M13.500 11l3.500 3.500-3.500 3.500 M17 14.500H13',
  copy: 'M9 9h10.500v10.500H9z M5 15H4.500V4.500H15V5',
  home: 'M4 11l8-7 8 7 M6 9.500V20h12V9.500',
  image: 'M4 5.500h16v13H4z M4 15.500l4.500-4.500 4 4 2.500-2.500 5 5 M15.500 9.500v.01',
  refresh: 'M19.500 12a7.500 7.500 0 1 1-2.200-5.300 M19.500 4.500v4.500H15',
  pin: 'M12 21s6.500-6.200 6.500-11A6.500 6.500 0 0 0 5.500 10c0 4.800 6.500 11 6.500 11z M12 12.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400z',
  text: 'M5 6.500V5h14v1.500 M12 5v14.500 M9.500 19.500h5',
  hash: 'M9 4L7 20 M17 4l-2 16 M4.500 9h16 M3.500 15h16',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.500 9.300a2.600 2.600 0 1 1 3.700 2.400c-.800.400-1.200 1-1.200 1.800v.500 M12 16.800v.300',
  save: 'M5 4.500h11.500L19.500 7.500V19.500H5z M8 4.500v5h7.500v-5 M8 19.500v-6h8v6',
  play: 'M7 4.500l12 7.500-12 7.500z',
  cursor: 'M6 4l12 7-5.200 1.300L16 18.500l-2.200 1-3-6.200L7 17z',
  fit: 'M4.500 9V4.500H9 M15 4.500h4.500V9 M19.500 15v4.500H15 M9 19.500H4.500V15 M12 12v.01',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 3v2 M12 19v2 M3 12h2 M19 12h2 M5.600 5.600l1.400 1.400 M17 17l1.400 1.400 M5.600 18.400L7 17 M17 7l1.400-1.400',
  moon: 'M19.500 14.500A8 8 0 0 1 9.500 4.500a7.500 7.500 0 1 0 10 10z',
  iTrend: 'M4 18l5-6 4 3 7-9 M4 20.500h16',
  iScatter: 'M4 20.500h16 M4 20.500V4 M9 15v.01 M12.500 10.500v.01 M16 13v.01 M17.500 7v.01 M8 9.500v.01',
  iDist: 'M4 19.500h16 M5 19.500c4 0 4-13 7-13s3 13 7 13',
  scale: 'M12 4v16 M8 20h8 M5 7h14 M5 7l-2.500 6 M5 7l2.500 6 M2.500 13a2.500 2.500 0 0 0 5 0z M19 7l-2.500 6 M19 7l2.500 6 M16.500 13a2.500 2.500 0 0 0 5 0z',
  chip: 'M7 7h10v10H7z M10 10h4v4h-4z M9.500 3.500V7 M14.500 3.500V7 M9.500 17v3.500 M14.500 17v3.500 M3.500 9.500H7 M3.500 14.500H7 M17 9.500h3.500 M17 14.500h3.500',
  list: 'M9 7h10 M9 12h10 M9 17h10 M5 7v.01 M5 12v.01 M5 17v.01',
  abc: 'M3 16l3-8 3 8 M4.100 13.500h3.800 M11.500 8v8 M11.500 12.500a2 2 0 1 1 0 3.500 M20.500 13a2.200 2.200 0 1 0 0 2.500',
  key: 'M14.500 9.500a4 4 0 1 0-3.700 4L4 20.300V17h2.500v-2.500H9l1.800-1.800',
  quote: 'M5 17c2.500-1 4-3 4-6V7H5v4h2.500 M14 17c2.500-1 4-3 4-6V7h-4v4h2.500',
  // the GitHub mark, filled
  github: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.800 8.205 11.385.600.113.820-.258.820-.577 0-.285-.010-1.040-.015-2.040-3.338.724-4.042-1.610-4.042-1.610C4.422 18.070 3.633 17.700 3.633 17.700c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.070 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.760-1.605-2.665-.300-5.466-1.332-5.466-5.930 0-1.310.465-2.380 1.235-3.220-.135-.303-.540-1.523.105-3.176 0 0 1.005-.322 3.300 1.230.960-.267 1.980-.399 3-.405 1.020.006 2.040.138 3 .405 2.280-1.552 3.285-1.230 3.285-1.230.645 1.653.240 2.873.120 3.176.765.840 1.230 1.910 1.230 3.220 0 4.610-2.805 5.625-5.475 5.920.420.360.810 1.096.810 2.220 0 1.606-.015 2.896-.015 3.286 0 .315.210.690.825.570C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
};
const FILLED = new Set(['github']);

export function Icon({ name, size = 18, stroke = 1.7, style, cls = '' }) {
  const d = P[name] || P.info;
  if (FILLED.has(name)) return html`<svg class=${'ico ' + cls} width=${size} height=${size} viewBox="0 0 24 24" fill="currentColor" style=${style} aria-hidden="true"><path d=${d} /></svg>`;
  return html`<svg class=${'ico ' + cls} width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width=${stroke} stroke-linecap="round" stroke-linejoin="round" style=${style} aria-hidden="true">
    ${d.split(' M').map((seg, i) => html`<path d=${(i ? 'M' : '') + seg} />`)}
  </svg>`;
}

/**
 * The Bib-a-Viz mark: two nodes for eyes, the right one smaller and a little higher, and one
 * curved edge that links them without touching them. Its two arrowheads are the corners of the
 * smile and sit right under the centre of each eye; the edge is thicker under the large node
 * and thinner under the small one. The edge takes the text colour, so it follows the day and
 * night themes. The paths come from scripts/logo.mjs, which also draws the favicon and the
 * application icon with the same strokes. With `intro` the mark can be animated (see app.css):
 * the eyes open with a blink and the smile is drawn from one arrowhead to the other.
 */
const SMILE = 'M7.55 18.37L7.55 19.15L7.59 19.94L7.67 20.69L7.81 21.42L7.98 22.11L8.2 22.77L8.46 23.39L8.75 23.98L9.09 24.53L9.45 25.05L9.85 25.52L10.28 25.95L10.73 26.35L11.21 26.7L11.7 27.02L12.22 27.29L12.75 27.52L13.29 27.71L13.84 27.85L14.4 27.96L14.97 28.03L15.54 28.06L16.11 28.05L16.68 27.99L17.25 27.9L17.81 27.77L18.37 27.6L18.91 27.39L19.45 27.15L19.97 26.86L20.48 26.54L20.97 26.18L21.44 25.78L21.89 25.34L22.31 24.87L22.71 24.36L23.09 23.81L23.43 23.23L23.74 22.62L24.02 21.96L24.26 21.28L24.47 20.56L24.63 19.81L24.76 19.02L24.85 18.2L24.89 17.35L24.89 16.46L24.85 15.57L23.15 15.63L23.17 16.49L23.15 17.28L23.09 18.04L23 18.76L22.87 19.44L22.7 20.09L22.51 20.69L22.29 21.26L22.04 21.8L21.77 22.29L21.47 22.76L21.16 23.18L20.83 23.58L20.48 23.94L20.11 24.27L19.73 24.56L19.35 24.83L18.95 25.06L18.54 25.26L18.13 25.43L17.71 25.57L17.29 25.68L16.87 25.76L16.45 25.81L16.03 25.83L15.61 25.82L15.2 25.78L14.79 25.71L14.4 25.62L14.01 25.5L13.64 25.35L13.28 25.17L12.93 24.97L12.6 24.74L12.29 24.48L11.99 24.2L11.71 23.89L11.45 23.55L11.21 23.19L10.99 22.79L10.8 22.37L10.63 21.91L10.48 21.42L10.37 20.9L10.29 20.34L10.24 19.75L10.22 19.13L10.25 18.43Z';
const SPINE = 'M8.9 18.4C8.3 30.5 24.9 29.9 24 15.6';
export function Logo({ size = 22, intro = false }) {
  return html`<svg class=${'logo' + (intro ? ' logo-intro' : '')} width=${size} height=${size} viewBox="0 0 32 32" aria-hidden="true">
    ${intro && html`<mask id="logo-draw" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32"><path class="lg-draw" d=${SPINE} pathLength="1" fill="none" stroke="#fff" stroke-width="4"/></mask>`}
    <path class="lg-smile" d=${SMILE} fill="currentColor" mask=${intro ? 'url(#logo-draw)' : null}/>
    <path class="lg-tip a" d="M11.05 21.04L8.9 18.4L6.5 20.81" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>
    <path class="lg-tip b" d="M26.14 17.7L24 15.6L22.14 17.95" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    <circle class="lg-eye a" cx="8.9" cy="9.5" r="5.4" fill="#008ea2"/><circle class="lg-eye b" cx="24" cy="7.9" r="4" fill="#e2674a"/>
  </svg>`;
}
/** The name as it is written: the middle "-a-" lighter, so it reads "from Bib to Viz". */
export function Wordmark() {
  return html`<span class="wordmark">Bib<i>-a-</i>Viz</span>`;
}
