// Shared primitives of the network algorithms: seeded random numbers, adjacency in
// compressed rows, link normalisation and the final standardisation of a layout.
// Layouts live in layout.js, community detection in cluster.js, centrality and the
// aggregation of clusters in metrics.js.

export function rng(seed) {
  let a = ((seed | 0) ^ 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function permutation(n, rand) {
  const p = new Int32Array(n);
  for (let i = 0; i < n; i++) p[i] = i;
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
  return p;
}
/** Undirected adjacency in compressed rows: neighbours of v are nbr[start[v] .. start[v + 1]). */
export function csr(n, src, dst, w) {
  const deg = new Int32Array(n + 1);
  for (let i = 0; i < src.length; i++) { deg[src[i] + 1]++; deg[dst[i] + 1]++; }
  for (let i = 0; i < n; i++) deg[i + 1] += deg[i];
  const pos = deg.slice(0, n); const nbr = new Int32Array(deg[n]); const ww = new Float64Array(deg[n]);
  for (let i = 0; i < src.length; i++) { nbr[pos[src[i]]] = dst[i]; ww[pos[src[i]]++] = w[i]; nbr[pos[dst[i]]] = src[i]; ww[pos[dst[i]]++] = w[i]; }
  return { start: deg, nbr, w: ww };
}

/* ---------- normalisation ---------- */
/** Link similarities for layout and clustering. method: 'association' | 'none'. */
export function similarities(n, src, dst, w, method) {
  const k = new Float64Array(n); let m = 0;
  for (let i = 0; i < src.length; i++) { k[src[i]] += w[i]; k[dst[i]] += w[i]; m += w[i]; }
  const s = new Float64Array(w.length);
  for (let i = 0; i < w.length; i++) {
    const a = src[i]; const b = dst[i];
    s[i] = method === 'association' ? (k[a] > 0 && k[b] > 0 ? (2 * m * w[i]) / (k[a] * k[b]) : 0) : w[i];
  }
  return { s, k, m };
}

/** Centres a layout, turns its principal axis horizontal (unless `rotate` is false) and scales it so the mean distance to the centre is 1. */
export function standardize(x, y, rotate = true) {
  const n = x.length; if (!n) return;
  let mx = 0; let my = 0; for (let i = 0; i < n; i++) { mx += x[i]; my += y[i]; } mx /= n; my /= n;
  let sxx = 0; let syy = 0; let sxy = 0;
  for (let i = 0; i < n; i++) { x[i] -= mx; y[i] -= my; sxx += x[i] * x[i]; syy += y[i] * y[i]; sxy += x[i] * y[i]; }
  const ang = rotate ? 0.5 * Math.atan2(2 * sxy, sxx - syy) : 0; const c = Math.cos(-ang); const s = Math.sin(-ang); let md = 0;
  for (let i = 0; i < n; i++) { const nx = c * x[i] - s * y[i]; const ny = s * x[i] + c * y[i]; x[i] = nx; y[i] = ny; md += Math.sqrt(nx * nx + ny * ny); }
  md /= n; if (md > 0) for (let i = 0; i < n; i++) { x[i] /= md; y[i] /= md; }
}
/**
 * Connected components of an undirected network, numbered from the largest (0) to the
 * smallest; ties keep the order of their first node. Returns { count, comp, sizes }.
 */
export function components(n, src, dst) {
  const p = new Int32Array(n); for (let i = 0; i < n; i++) p[i] = i;
  const find = (i) => { while (p[i] !== i) { p[i] = p[p[i]]; i = p[i]; } return i; };
  for (let i = 0; i < src.length; i++) { const a = find(src[i]); const b = find(dst[i]); if (a !== b) p[Math.max(a, b)] = Math.min(a, b); }
  const id = new Int32Array(n).fill(-1); const size = []; const raw = new Int32Array(n);
  for (let i = 0; i < n; i++) { const r = find(i); if (id[r] < 0) { id[r] = size.length; size.push(0); } raw[i] = id[r]; size[id[r]]++; }
  const order = size.map((_, c) => c).sort((a, b) => size[b] - size[a] || a - b);
  const rank = new Int32Array(size.length); order.forEach((c, r) => { rank[c] = r; });
  const comp = new Int32Array(n); for (let i = 0; i < n; i++) comp[i] = rank[raw[i]];
  return { count: size.length, comp, sizes: Int32Array.from(order, (c) => size[c]) };
}
export const countComponents = (n, src, dst) => components(n, src, dst).count;
/**
 * The links of a network as an undirected one: both directions of a pair, when a directed
 * network has them, become a single link with the sum of their weights. `of[i]` says which
 * undirected link the i-th original link went to.
 */
export function undirected(n, links) {
  const at = new Map(); const src = []; const dst = []; const w = []; const of = new Int32Array(links.length);
  links.forEach((l, i) => {
    const a = Math.min(l.s, l.t); const b = Math.max(l.s, l.t); const k = a * n + b; let e = at.get(k);
    if (e === undefined) { e = src.length; at.set(k, e); src.push(a); dst.push(b); w.push(0); }
    w[e] += l.w; of[i] = e;
  });
  return { src: Int32Array.from(src), dst: Int32Array.from(dst), w: Float64Array.from(w), of };
}
