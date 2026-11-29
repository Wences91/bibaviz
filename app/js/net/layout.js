// Network layouts. Each one takes the links with their (normalised) strengths and returns
// node coordinates, standardised afterwards: centred, principal axis horizontal and mean
// distance to the centre equal to 1.
//
//  · VOS mapping technique — van Eck, Waltman, Dekker & van den Berg (2010); Waltman,
//    van Eck & Noyons (2010).
//  · LinLog energy model, edge-repulsion variant — Noack (2007, 2009).
//  · ForceAtlas2 — Jacomy, Venturini, Heymann & Bastian (2014).
//  · Fruchterman & Reingold (1991).
//
// The energy models and force laws follow the publications. What is Bib-a-Viz's own is noted
// where it happens: the minimiser used for VOS and LinLog, the scaling of link strengths to a
// mean of 1 and what is done with a network that is not connected. None of these methods
// says where to put parts with no link between them, so each connected component is laid
// out on its own and the components are then placed around the largest (see runLayout).
import { rng, permutation, csr, standardize, components } from './engine.js';

export const LAYOUTS = {
  vos: { label: { es: 'VOS', en: 'VOS' }, tip: { es: 'Los elementos afines se atraen con el cuadrado de la distancia y todos se repelen por igual. Reparte bien el espacio y es la opción habitual en mapas bibliométricos.', en: 'Similar items attract with the square of the distance and all repel equally. Spreads items evenly; the usual choice for bibliometric maps.' } },
  linlog: { label: { es: 'LinLog', en: 'LinLog' }, tip: { es: 'Atracción lineal y repulsión logarítmica ponderada por el grado. Separa los grupos con mucha nitidez, porque sus mínimos coinciden con los de la modularidad.', en: 'Linear attraction and logarithmic repulsion weighted by degree. Separates groups very sharply, because its minima match those of modularity.' } },
  fa2: { label: { es: 'ForceAtlas2', en: 'ForceAtlas2' }, tip: { es: 'El algoritmo continuo de Gephi, con repulsión según el grado, atracción lineal y gravedad. Bueno para ver núcleo y periferia.', en: "Gephi's continuous algorithm, with degree-dependent repulsion, linear attraction and gravity. Good at showing core and periphery." } },
  fr: { label: { es: 'Fruchterman–Reingold', en: 'Fruchterman–Reingold' }, tip: { es: 'El clásico de fuerzas, con distancias homogéneas dentro de un marco. Adecuado para redes pequeñas.', en: 'The force-directed classic, with even distances inside a frame. Suited to small networks.' } },
};

/** Link strengths rescaled so that their mean is 1 (keeps force constants comparable). */
function meanOne(sim) {
  let tot = 0; for (let i = 0; i < sim.length; i++) tot += sim[i];
  const w = new Float64Array(sim.length); const f = tot > 0 ? sim.length / tot : 0;
  for (let i = 0; i < sim.length; i++) w[i] = sim[i] * f;
  return w;
}
function randomStart(n, rand, r = 1) {
  const x = new Float64Array(n); const y = new Float64Array(n);
  for (let i = 0; i < n; i++) { x[i] = r * (2 * rand() - 1); y[i] = r * (2 * rand() - 1); }
  return { x, y };
}

/* ---------- VOS mapping technique ---------- */
/**
 * Minimises V = Σ_{i<j} s_ij·d_ij² − Σ_{i<j} d_ij (van Eck, Waltman, Dekker & van den Berg,
 * 2010; Waltman, van Eck & Noyons, 2010): similar items attract with the square of their
 * distance, every pair repels linearly. Solved by moving one node at a time along its
 * gradient with an adaptive step. The network is expected to be connected: runLayout calls
 * it once per component.
 */
export function vosLayout(n, src, dst, sim, { seed = 1, maxIterations = 600 } = {}) {
  const x = new Float64Array(n); const y = new Float64Array(n);
  if (n === 0) return { x, y };
  if (n === 1) return { x, y };
  // scale similarities so their mean over all pairs is 1
  const pairs = (n * (n - 1)) / 2; let tot = 0; for (let i = 0; i < sim.length; i++) tot += sim[i];
  const w = new Float64Array(sim.length); if (tot > 0) for (let i = 0; i < sim.length; i++) w[i] = (sim[i] * pairs) / tot;
  const g = csr(n, src, dst, w); const rand = rng(seed);
  for (let i = 0; i < n; i++) { x[i] = 2 * rand() - 1; y[i] = 2 * rand() - 1; }
  let step = 1; let nImp = 0; let prevQ = Infinity;
  const iters = n > 500 ? Math.min(maxIterations, 220) : n > 250 ? Math.min(maxIterations, 400) : maxIterations;
  for (let it = 0; it < iters && step >= 0.001; it++) {
    const order = permutation(n, rand); let Q = 0;
    for (let oi = 0; oi < n; oi++) {
      const i = order[oi]; let gx = 0; let gy = 0; let q = 0; const xi = x[i]; const yi = y[i];
      for (let k = g.start[i]; k < g.start[i + 1]; k++) {
        const j = g.nbr[k]; const dx = xi - x[j]; const dy = yi - y[j]; const d2 = dx * dx + dy * dy;
        gx += g.w[k] * dx; gy += g.w[k] * dy; q += (g.w[k] * d2) / 2;
      }
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const dx = xi - x[j]; const dy = yi - y[j]; const d2 = dx * dx + dy * dy; if (d2 <= 1e-24) continue;
        const d = Math.sqrt(d2);
        gx -= dx / d; gy -= dy / d; q -= d;
      }
      const gl = Math.sqrt(gx * gx + gy * gy);
      if (gl > 0) { x[i] -= (step * gx) / gl; y[i] -= (step * gy) / gl; }
      Q += q;
    }
    if (Q < prevQ) { nImp++; if (nImp >= 5) { step /= 0.75; nImp = 0; } } else { step *= 0.75; nImp = 0; }
    prevQ = Q;
  }
  standardize(x, y);
  return { x, y };
}

/* ---------- LinLog ---------- */
/**
 * Edge-repulsion LinLog energy model (Noack, 2007):
 *   U = Σ_{ij ∈ E} w_ij·d_ij − Σ_{i<j} k_i·k_j·ln d_ij,   k_i = Σ_j w_ij (weighted degree),
 * plus the weak gravitation of Noack's own implementation, g·Σ_i k_i·d(i, barycentre), which
 * keeps components together (g = 0.05). Isolated nodes get the smallest positive degree so
 * that they are still placed. Minimised like the VOS layout: one node at a time along its
 * gradient, with an adaptive step.
 */
export function linlogLayout(n, src, dst, sim, { seed = 1, maxIterations = 500, gravity = 0.05 } = {}) {
  const rand = rng(seed); const { x, y } = randomStart(n, rand);
  if (n < 2) return { x, y };
  let tot = 0; for (let i = 0; i < sim.length; i++) tot += sim[i];
  const w = new Float64Array(sim.length); if (tot > 0) for (let i = 0; i < sim.length; i++) w[i] = sim[i] / tot;
  const k = new Float64Array(n); for (let i = 0; i < w.length; i++) { k[src[i]] += w[i]; k[dst[i]] += w[i]; }
  let kMin = Infinity; for (let i = 0; i < n; i++) if (k[i] > 0 && k[i] < kMin) kMin = k[i];
  if (!Number.isFinite(kMin)) kMin = 1 / n;
  let kSum = 0; for (let i = 0; i < n; i++) { if (k[i] <= 0) k[i] = kMin; kSum += k[i]; }
  const g = csr(n, src, dst, w);
  let step = 0.5; let nImp = 0; let prevU = Infinity;
  const iters = n > 500 ? Math.min(maxIterations, 200) : n > 250 ? Math.min(maxIterations, 350) : maxIterations;
  for (let it = 0; it < iters && step >= 0.0005; it++) {
    let bx = 0; let by = 0; for (let i = 0; i < n; i++) { bx += k[i] * x[i]; by += k[i] * y[i]; } bx /= kSum; by /= kSum;
    const order = permutation(n, rand); let U = 0;
    for (let oi = 0; oi < n; oi++) {
      const i = order[oi]; const xi = x[i]; const yi = y[i]; const ki = k[i]; let gx = 0; let gy = 0; let u = 0;
      for (let e = g.start[i]; e < g.start[i + 1]; e++) {            // attraction: linear in the distance
        const j = g.nbr[e]; const dx = xi - x[j]; const dy = yi - y[j]; const d = Math.sqrt(dx * dx + dy * dy); if (d <= 1e-12) continue;
        gx += (g.w[e] * dx) / d; gy += (g.w[e] * dy) / d; u += g.w[e] * d;
      }
      for (let j = 0; j < n; j++) {                                   // repulsion: logarithmic, weighted by degrees
        if (j === i) continue;
        const dx = xi - x[j]; const dy = yi - y[j]; const d2 = dx * dx + dy * dy; if (d2 <= 1e-24) continue;
        const f = (ki * k[j]) / d2; gx -= f * dx; gy -= f * dy; u -= 0.5 * ki * k[j] * Math.log(d2);
      }
      const cx = xi - bx; const cy = yi - by; const cd = Math.sqrt(cx * cx + cy * cy);
      if (cd > 1e-12) { gx += (gravity * ki * cx) / cd; gy += (gravity * ki * cy) / cd; u += gravity * ki * cd; }
      const gl = Math.sqrt(gx * gx + gy * gy);
      if (gl > 0) { x[i] -= (step * gx) / gl; y[i] -= (step * gy) / gl; }
      U += u;
    }
    if (U < prevU) { nImp++; if (nImp >= 5) { step /= 0.75; nImp = 0; } } else { step *= 0.75; nImp = 0; }
    prevU = U;
  }
  standardize(x, y);
  return { x, y };
}

/* ---------- ForceAtlas2 ---------- */
/**
 * ForceAtlas2 (Jacomy, Venturini, Heymann & Bastian, 2014), with the forces and the adaptive
 * speed of the paper:
 *   repulsion   F_r(n1, n2) = k_r·(deg(n1) + 1)·(deg(n2) + 1) / d
 *   attraction  F_a(n1, n2) = w^δ·d            (LinLog mode: w^δ·log(1 + d))
 *   gravity     F_g(n) = k_g·(deg(n) + 1)       (strong gravity: k_g·(deg(n) + 1)·d)
 *   swinging    swg(n) = |F(n, t) − F(n, t−1)|,  traction tra(n) = |F(n, t) + F(n, t−1)| / 2
 *   global speed s(G) = τ·tra(G) / swg(G), each weighted by (deg + 1), rising at most 50 % per step
 *   local speed  s(n) = k_s·s(G) / (1 + s(G)·√swg(n)),  capped at k_smax / |F(n)|
 * with Gephi's defaults: k_r = 10 below 100 nodes and 2 from there on, k_g = 1, δ = 1, τ = 1,
 * k_s = 0.1, k_smax = 10. deg is the number of links of a node. All pairs are computed (no
 * Barnes–Hut approximation), which is exact and fast enough for the sizes drawn here.
 */
export function forceAtlas2(n, src, dst, sim, { seed = 1, iterations = null, scaling = null, gravity = 1, strongGravity = false, linLog = false, edgeWeightInfluence = 1, jitterTolerance = 1 } = {}) {
  const rand = rng(seed); const { x, y } = randomStart(n, rand, 100);
  if (n < 2) return { x, y };
  const kr = scaling ?? (n >= 100 ? 2 : 10); const ks = 0.1; const ksMax = 10;
  const w0 = meanOne(sim); const w = Float64Array.from(w0, (v) => (edgeWeightInfluence === 1 ? v : edgeWeightInfluence === 0 ? 1 : v ** edgeWeightInfluence));
  const mass = new Float64Array(n).fill(1); for (let e = 0; e < src.length; e++) { mass[src[e]]++; mass[dst[e]]++; }
  const fx = new Float64Array(n); const fy = new Float64Array(n); const px = new Float64Array(n); const py = new Float64Array(n);
  const iters = iterations ?? (n > 600 ? 300 : n > 250 ? 500 : 800); let speed = 1;
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < n; i++) { px[i] = fx[i]; py[i] = fy[i]; fx[i] = 0; fy[i] = 0; }
    for (let i = 0; i < n; i++) {                                     // repulsion
      const xi = x[i]; const yi = y[i]; const mi = mass[i];
      for (let j = i + 1; j < n; j++) {
        let dx = xi - x[j]; let dy = yi - y[j]; let d2 = dx * dx + dy * dy;
        if (d2 <= 1e-18) { dx = (rand() - 0.5) * 1e-3; dy = (rand() - 0.5) * 1e-3; d2 = dx * dx + dy * dy; }
        const f = (kr * mi * mass[j]) / d2;                            // (k_r·m_i·m_j / d) along the unit vector
        fx[i] += dx * f; fy[i] += dy * f; fx[j] -= dx * f; fy[j] -= dy * f;
      }
    }
    for (let i = 0; i < n; i++) {                                     // gravity, towards the origin
      const d = Math.sqrt(x[i] * x[i] + y[i] * y[i]); if (d <= 1e-12) continue;
      const f = strongGravity ? gravity * mass[i] : (gravity * mass[i]) / d;
      fx[i] -= x[i] * f; fy[i] -= y[i] * f;
    }
    for (let e = 0; e < src.length; e++) {                            // attraction along the links
      const a = src[e]; const b = dst[e]; const dx = x[a] - x[b]; const dy = y[a] - y[b];
      let f = w[e];
      if (linLog) { const d = Math.sqrt(dx * dx + dy * dy); f = d > 1e-12 ? (w[e] * Math.log(1 + d)) / d : 0; }
      fx[a] -= dx * f; fy[a] -= dy * f; fx[b] += dx * f; fy[b] += dy * f;
    }
    let swgG = 0; let traG = 0;
    for (let i = 0; i < n; i++) {
      const sx = fx[i] - px[i]; const sy = fy[i] - py[i]; const tx = fx[i] + px[i]; const ty = fy[i] + py[i];
      swgG += mass[i] * Math.sqrt(sx * sx + sy * sy); traG += (mass[i] * Math.sqrt(tx * tx + ty * ty)) / 2;
    }
    const target = swgG > 0 ? (jitterTolerance * traG) / swgG : speed;
    speed = Math.min(target, speed * 1.5);
    for (let i = 0; i < n; i++) {
      const sx = fx[i] - px[i]; const sy = fy[i] - py[i]; const swg = Math.sqrt(sx * sx + sy * sy);
      const fl = Math.sqrt(fx[i] * fx[i] + fy[i] * fy[i]); if (fl <= 0) continue;
      const sn = Math.min((ks * speed) / (1 + speed * Math.sqrt(swg)), ksMax / fl);
      x[i] += fx[i] * sn; y[i] += fy[i] * sn;
    }
  }
  standardize(x, y);
  return { x, y };
}

/* ---------- Fruchterman–Reingold ---------- */
/**
 * Fruchterman & Reingold (1991): in a frame of area A, with k = √(A / n),
 *   attraction f_a(d) = d² / k along the links (times the link strength), repulsion f_r(d) = k² / d
 * between every pair; each displacement is limited by a temperature that starts at a tenth
 * of the frame width and cools linearly to zero, and nodes cannot leave the frame.
 */
export function fruchtermanReingold(n, src, dst, sim, { seed = 1, iterations = null } = {}) {
  const rand = rng(seed); const { x, y } = randomStart(n, rand, 0.5);
  if (n < 2) return { x, y };
  const W = 1; const k = Math.sqrt((W * W) / n); const k2 = k * k; const w = meanOne(sim);
  const dx = new Float64Array(n); const dy = new Float64Array(n);
  const iters = iterations ?? (n > 600 ? 250 : n > 250 ? 400 : 600); const t0 = W / 10;
  for (let it = 0; it < iters; it++) {
    const t = t0 * (1 - it / iters); dx.fill(0); dy.fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let ux = x[i] - x[j]; let uy = y[i] - y[j]; let d2 = ux * ux + uy * uy;
        if (d2 <= 1e-18) { ux = (rand() - 0.5) * 1e-4; uy = (rand() - 0.5) * 1e-4; d2 = ux * ux + uy * uy; }
        const f = k2 / d2;                                             // (k² / d) along the unit vector
        dx[i] += ux * f; dy[i] += uy * f; dx[j] -= ux * f; dy[j] -= uy * f;
      }
    }
    for (let e = 0; e < src.length; e++) {
      const a = src[e]; const b = dst[e]; const ux = x[a] - x[b]; const uy = y[a] - y[b]; const d = Math.sqrt(ux * ux + uy * uy);
      const f = (w[e] * d) / k;                                        // (d² / k) along the unit vector
      dx[a] -= ux * f; dy[a] -= uy * f; dx[b] += ux * f; dy[b] += uy * f;
    }
    for (let i = 0; i < n; i++) {
      const dl = Math.sqrt(dx[i] * dx[i] + dy[i] * dy[i]); if (dl <= 0) continue;
      const m = Math.min(dl, t) / dl;
      x[i] = Math.min(W / 2, Math.max(-W / 2, x[i] + dx[i] * m)); y[i] = Math.min(W / 2, Math.max(-W / 2, y[i] + dy[i] * m));
    }
  }
  standardize(x, y);
  return { x, y };
}

function layoutConnected(n, src, dst, sim, opts) {
  switch (opts.layout) {
    case 'linlog': return linlogLayout(n, src, dst, sim, opts);
    case 'fa2': return forceAtlas2(n, src, dst, sim, opts);
    case 'fr': return fruchtermanReingold(n, src, dst, sim, opts);
    default: return vosLayout(n, src, dst, sim, opts);
  }
}

/* ---------- networks that are not connected ---------- */
// Room left around a component, in units of the typical gap between neighbouring nodes, and
// the shape the whole arrangement aims at (figures are usually wider than tall).
const ROOM = 0.7; const SHAPE = 1.5;
/**
 * Lays out each connected component with the chosen method and arranges the components.
 * This arrangement is Bib-a-Viz's own, because the published methods do not define it:
 *  · every component gets an area in proportion to its number of nodes, so nodes are about
 *    as far from their neighbours everywhere on the map;
 *  · the largest component sits in the middle and the rest go around it, from the largest,
 *    next to it, to the smallest: stacked in columns at its two sides or, when it is much
 *    wider than tall, lined up in rows below and above it.
 * Distances between components therefore carry no meaning; distances inside one do.
 */
function layoutByComponent(n, src, dst, sim, opts, cc) {
  const { count, comp, sizes } = cc; const x = new Float64Array(n); const y = new Float64Array(n);
  const local = new Int32Array(n); const members = Array.from({ length: count }, () => []);
  for (let i = 0; i < n; i++) { local[i] = members[comp[i]].length; members[comp[i]].push(i); }
  const own = Array.from({ length: count }, () => ({ s: [], t: [], w: [] }));
  for (let e = 0; e < src.length; e++) { const o = own[comp[src[e]]]; o.s.push(local[src[e]]); o.t.push(local[dst[e]]); o.w.push(sim[e]); }
  // a disc of n nodes at a mean distance of 1 from its centre has them about 2.66 / √n apart
  const room = ROOM * 2.66 / Math.sqrt(sizes[0]);
  const hw = new Float64Array(count); const hh = new Float64Array(count); const cx = new Float64Array(count); const cy = new Float64Array(count); let area = 0;
  for (let c = 0; c < count; c++) {
    const m = members[c]; let p;
    if (m.length === 1) p = { x: [0], y: [0] };
    else if (m.length === 2) p = { x: [-1, 1], y: [0, 0] };
    else p = layoutConnected(m.length, Int32Array.from(own[c].s), Int32Array.from(own[c].t), Float64Array.from(own[c].w), { ...opts, seed: (opts.seed || 1) + c * 7919 });
    const k = Math.sqrt(m.length / sizes[0]); let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
    for (let i = 0; i < m.length; i++) { const qx = p.x[i] * k; const qy = p.y[i] * k; x[m[i]] = qx; y[m[i]] = qy; if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy; }
    // from here on each component is a box around its nodes, centred on the origin
    for (let i = 0; i < m.length; i++) { x[m[i]] -= (x0 + x1) / 2; y[m[i]] -= (y0 + y1) / 2; }
    hw[c] = (x1 - x0) / 2 + room; hh[c] = (y1 - y0) / 2 + room; area += 4 * hw[c] * hh[c];
  }
  // Bands at the two sides of the largest component, filled in turns: columns at its right
  // and left or, when it is wider than the shape aimed at, rows below and above. `along` is
  // the direction in which a band is filled and `across` the one in which bands pile up.
  const rows = hw[0] / hh[0] > SHAPE; const along = rows ? hw : hh; const across = rows ? hh : hw;
  const limit = Math.max(2 * along[0], Math.sqrt(rows ? area * SHAPE : area / SHAPE)); const sides = [[], []];
  for (let c = 1; c < count; c++) {
    const bands = sides[(c - 1) % 2]; let band = bands[bands.length - 1];
    if (!band || band.len + 2 * along[c] > limit) bands.push(band = { items: [], len: 0, thick: 0 });
    band.items.push(c); band.len += 2 * along[c]; if (2 * across[c] > band.thick) band.thick = 2 * across[c];
  }
  sides.forEach((bands, side) => {
    let edge = across[0];
    for (const band of bands) {
      let from = -band.len / 2;
      for (const c of band.items) {
        const a = from + along[c]; const b = (side ? -1 : 1) * (edge + band.thick / 2); from += 2 * along[c];
        cx[c] = rows ? a : b; cy[c] = rows ? b : a;
      }
      edge += band.thick;
    }
  });
  for (let i = 0; i < n; i++) { x[i] += cx[comp[i]]; y[i] += cy[comp[i]]; }
  standardize(x, y, false);
  return { x, y };
}

/**
 * Runs the layout chosen in `opts.layout` ('vos' | 'linlog' | 'fa2' | 'fr'). A network in
 * several pieces is laid out piece by piece (see layoutByComponent).
 */
export function runLayout(n, src, dst, sim, opts = {}) {
  if (n === 0) return { x: new Float64Array(0), y: new Float64Array(0) };
  const cc = components(n, src, dst);
  return cc.count === 1 ? layoutConnected(n, src, dst, sim, opts) : layoutByComponent(n, src, dst, sim, opts, cc);
}
