// The Bib-a-Viz mark, drawn once. Two nodes for eyes and one curved edge for the smile, whose
// two arrowheads sit right under the centre of each eye. The edge is thicker under the large
// node and thinner under the small one.
//
//   node scripts/logo.mjs          writes app/favicon.svg, build/icon.png and the two marks of
//                                  the README (docs/img/logo.svg and logo-dark.svg), and prints
//                                  the paths that `Logo` of app/js/core/icons.js carries
//
// No dependencies: the PNG is rasterised here from the same geometry, with signed distances.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TEAL = '#008ea2'; const CORAL = '#e2674a'; const INK = '#0f1419'; const INK_DARK = '#e9ebee';

/* ---------- geometry, on a 32 × 32 grid ---------- */
export const EYES = [{ cx: 8.9, cy: 9.5, r: 5.4, fill: TEAL }, { cx: 24, cy: 7.9, r: 4, fill: CORAL }];
// the smile: a cubic from under the left eye to under the right one, bulging only a little outwards, so that it reaches each arrowhead almost upright
const A = [8.9, 18.4]; const C1 = [8.3, 30.5]; const C2 = [24.9, 29.9]; const B = [24, 15.6];
const W0 = 2.7; const W1 = 1.7;            // width of the edge at its left and right ends
const BARB0 = 3.4; const BARB1 = 3.0;      // length of the barbs of each arrowhead
const SPREAD = 42 * Math.PI / 180;         // half angle of an arrowhead

const at = (t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * A[k] + 3 * u * u * t * C1[k] + 3 * u * t * t * C2[k] + t * t * t * B[k]); };
const width = (t) => W0 + (W1 - W0) * t;
const N = 48;
const spine = Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return { p: at(t), w: width(t) }; });
const r2 = (v) => String(Math.round(v * 100) / 100);
const pt = (p) => r2(p[0]) + ' ' + r2(p[1]);

/** Outline of the tapered edge, as a closed path. */
function ribbon() {
  const left = []; const right = [];
  spine.forEach(({ p, w }, i) => {
    const a = spine[Math.max(0, i - 1)].p; const b = spine[Math.min(N, i + 1)].p; const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
    left.push([p[0] + n[0] * w / 2, p[1] + n[1] * w / 2]); right.push([p[0] - n[0] * w / 2, p[1] - n[1] * w / 2]);
  });
  return 'M' + [...left, ...right.reverse()].map(pt).join('L') + 'Z';
}
/** The two barbs of an arrowhead whose tip is `tip` and that points along `dir`. */
function head(tip, dir, len) {
  const ang = Math.atan2(-dir[1], -dir[0]);
  return [-1, 1].map((s) => [tip[0] + Math.cos(ang + s * SPREAD) * len, tip[1] + Math.sin(ang + s * SPREAD) * len]);
}
const dir0 = [A[0] - C1[0], A[1] - C1[1]]; const dir1 = [B[0] - C2[0], B[1] - C2[1]];
const H0 = head(A, dir0, BARB0); const H1 = head(B, dir1, BARB1);
export const PATHS = {
  spine: `M${pt(A)}C${pt(C1)} ${pt(C2)} ${pt(B)}`,
  ribbon: ribbon(),
  head0: `M${pt(H0[0])}L${pt(A)}L${pt(H0[1])}`, head1: `M${pt(H1[0])}L${pt(B)}L${pt(H1[1])}`,
  w0: r2(W0), w1: r2(W1),
};

/* ---------- favicon ---------- */
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><style>.e{fill:${INK};stroke:${INK}}@media(prefers-color-scheme:dark){.e{fill:${INK_DARK};stroke:${INK_DARK}}}</style>`
  + `<path class="e" d="${PATHS.ribbon}" stroke="none"/>`
  + `<path class="e" d="${PATHS.head0}" style="fill:none" stroke-width="${PATHS.w0}" stroke-linecap="round" stroke-linejoin="round"/>`
  + `<path class="e" d="${PATHS.head1}" style="fill:none" stroke-width="${PATHS.w1}" stroke-linecap="round" stroke-linejoin="round"/>`
  + EYES.map((e) => `<circle cx="${e.cx}" cy="${e.cy}" r="${e.r}" fill="${e.fill}"/>`).join('') + '</svg>\n';

/* ---------- the mark of the README, one for a light page and one for a dark one ---------- */
// The favicon follows the colour scheme of the system. A README is shown in the theme the reader
// chose on GitHub, which picks the file, so here the ink is fixed in each one.
const mark = (ink) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="128" height="128"><path fill="${ink}" d="${PATHS.ribbon}"/>`
  + `<path d="${PATHS.head0}" fill="none" stroke="${ink}" stroke-width="${PATHS.w0}" stroke-linecap="round" stroke-linejoin="round"/>`
  + `<path d="${PATHS.head1}" fill="none" stroke="${ink}" stroke-width="${PATHS.w1}" stroke-linecap="round" stroke-linejoin="round"/>`
  + EYES.map((e) => `<circle cx="${e.cx}" cy="${e.cy}" r="${e.r}" fill="${e.fill}"/>`).join('') + '</svg>\n';

/* ---------- application icon: the mark on a white card, 1024 × 1024 ---------- */
const SIZE = 1024; const CARD = { x: 100, y: 100, w: 824, h: 824, r: 186, line: 3, stroke: '#d8dae2' };
const SCALE = 17.6; const OFF = 230;       // the 32-unit grid on the card
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const seg = (px, py, a, b) => { // distance from a point to a segment, and where along it
  const vx = b[0] - a[0]; const vy = b[1] - a[1]; const t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / (vx * vx + vy * vy || 1)));
  return [Math.hypot(px - a[0] - vx * t, py - a[1] - vy * t), t];
};
/** Signed distance (in grid units) from a point to the black part of the mark. */
function inkDistance(x, y) {
  let d = Infinity;
  for (let i = 0; i < N; i++) { const [dist, t] = seg(x, y, spine[i].p, spine[i + 1].p); d = Math.min(d, dist - (spine[i].w + (spine[i + 1].w - spine[i].w) * t) / 2); }
  for (const [tip, H, w] of [[A, H0, W0], [B, H1, W1]]) for (const h of H) d = Math.min(d, seg(x, y, h, tip)[0] - w / 2);
  return d;
}
function icon() {
  const px = new Uint8Array(SIZE * SIZE * 4);
  const over = (i, [r, g, b], a) => { if (a <= 0) return; const o = px[i + 3] / 255; const out = a + o * (1 - a); px[i] = (r * a + px[i] * o * (1 - a)) / out; px[i + 1] = (g * a + px[i + 1] * o * (1 - a)) / out; px[i + 2] = (b * a + px[i + 2] * o * (1 - a)) / out; px[i + 3] = out * 255; };
  const cover = (d) => Math.max(0, Math.min(1, 0.5 - d)); // d in pixels, negative inside
  const white = [255, 255, 255]; const line = rgb(CARD.stroke); const ink = rgb(INK);
  const cx = CARD.x + CARD.w / 2; const cy = CARD.y + CARD.h / 2;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = (y * SIZE + x) * 4; const X = x + 0.5; const Y = y + 0.5;
    const qx = Math.abs(X - cx) - (CARD.w / 2 - CARD.r); const qy = Math.abs(Y - cy) - (CARD.h / 2 - CARD.r);
    const card = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - CARD.r;
    if (card > 2) continue;
    over(i, white, cover(card)); over(i, line, cover(Math.abs(card) - CARD.line / 2));
    const gx = (X - OFF) / SCALE; const gy = (Y - OFF) / SCALE; if (gx < 0 || gx > 32 || gy < 0 || gy > 32) continue;
    for (const e of EYES) over(i, rgb(e.fill), cover((Math.hypot(gx - e.cx, gy - e.cy) - e.r) * SCALE));
    if (gy > 12) over(i, ink, cover(inkDistance(gx, gy) * SCALE));
  }
  return png(px, SIZE, SIZE);
}
function png(rgba, w, h) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(join(ROOT, 'app', 'favicon.svg'), favicon);
  writeFileSync(join(ROOT, 'build', 'icon.png'), icon());
  mkdirSync(join(ROOT, 'docs', 'img'), { recursive: true });
  writeFileSync(join(ROOT, 'docs', 'img', 'logo.svg'), mark(INK));
  writeFileSync(join(ROOT, 'docs', 'img', 'logo-dark.svg'), mark(INK_DARK));
  console.log('app/favicon.svg, build/icon.png and docs/img/logo.svg and logo-dark.svg written. Paths for Logo in app/js/core/icons.js:\n');
  for (const [k, v] of Object.entries(PATHS)) console.log(k + ': ' + v + '\n');
}
