// Node centrality and the aggregation of a clustered network into a network of clusters.
//
// Centrality (the network is taken as undirected):
//  · Degree and strength — Freeman (1978); Barrat, Barthélemy, Pastor-Satorras &
//    Vespignani (2004) for the weighted version.
//  · Betweenness — Freeman (1977), computed with the algorithm of Brandes (2001) on
//    shortest paths counted in links (unweighted), normalised by (n − 1)(n − 2) / 2.
//  · Closeness — in its harmonic form, the mean of 1 / distance to every other node, which
//    stays defined when the network is disconnected (Marchiori & Latora, 2000).
//  · Eigenvector centrality — Bonacich (1972), on the matrix of link weights, by power
//    iteration; the largest value is scaled to 1.
import { csr } from './engine.js';

export const CENTRALITY = {
  degree: { label: { es: 'Grado (n.º de enlaces)', en: 'Degree (no. of links)' }, tip: { es: 'Con cuántos elementos distintos está enlazado.', en: 'How many different items it is linked to.' } },
  strength: { label: { es: 'Fuerza total de enlace', en: 'Total link strength' }, tip: { es: 'Suma del peso de sus enlaces (grado ponderado).', en: 'Sum of the weights of its links (weighted degree).' } },
  betweenness: { label: { es: 'Intermediación', en: 'Betweenness' }, tip: { es: 'Proporción de caminos más cortos entre otros pares que pasan por él. Identifica puentes entre grupos.', en: 'Share of shortest paths between other pairs that pass through it. Identifies bridges between groups.' } },
  closeness: { label: { es: 'Cercanía (armónica)', en: 'Closeness (harmonic)' }, tip: { es: 'Lo cerca que está, de media, del resto de la red.', en: 'How close it is, on average, to the rest of the network.' } },
  eigenvector: { label: { es: 'Vector propio', en: 'Eigenvector' }, tip: { es: 'Está bien conectado con elementos que a su vez lo están. Mide influencia, no solo actividad.', en: 'It is well connected to items that are themselves well connected. Measures influence, not just activity.' } },
};

/** Returns { degree, strength, betweenness, closeness, eigenvector } as typed arrays of length n. */
export function centralities(n, src, dst, w) {
  const degree = new Int32Array(n); const strength = new Float64Array(n);
  for (let e = 0; e < src.length; e++) { degree[src[e]]++; degree[dst[e]]++; strength[src[e]] += w[e]; strength[dst[e]] += w[e]; }
  const betweenness = new Float64Array(n); const closeness = new Float64Array(n); const eigenvector = new Float64Array(n);
  if (n === 0) return { degree, strength, betweenness, closeness, eigenvector };
  const g = csr(n, src, dst, w);

  // Brandes (2001): one breadth-first search per source, then dependencies are accumulated
  // from the farthest nodes back. The same search gives the distances for closeness.
  const dist = new Int32Array(n); const sigma = new Float64Array(n); const delta = new Float64Array(n); const stack = new Int32Array(n); const queue = new Int32Array(n);
  for (let s = 0; s < n; s++) {
    dist.fill(-1); sigma.fill(0); delta.fill(0);
    dist[s] = 0; sigma[s] = 1; let qh = 0; let qt = 0; let sp = 0; queue[qt++] = s; let harm = 0;
    while (qh < qt) {
      const v = queue[qh++]; stack[sp++] = v; if (v !== s) harm += 1 / dist[v];
      for (let k = g.start[v]; k < g.start[v + 1]; k++) {
        const u = g.nbr[k];
        if (dist[u] < 0) { dist[u] = dist[v] + 1; queue[qt++] = u; }
        if (dist[u] === dist[v] + 1) sigma[u] += sigma[v];
      }
    }
    closeness[s] = n > 1 ? harm / (n - 1) : 0;
    while (sp > 0) {
      const u = stack[--sp];
      for (let k = g.start[u]; k < g.start[u + 1]; k++) { const v = g.nbr[k]; if (dist[v] === dist[u] - 1) delta[v] += (sigma[v] / sigma[u]) * (1 + delta[u]); }
      if (u !== s) betweenness[u] += delta[u];
    }
  }
  // every pair was counted from both ends; then normalise by the number of other pairs
  const norm = n > 2 ? 1 / ((n - 1) * (n - 2)) : 0;
  for (let i = 0; i < n; i++) betweenness[i] *= norm;

  // Power iteration on A + I (the shift avoids oscillation in bipartite networks and does
  // not change the eigenvectors).
  let x = new Float64Array(n).fill(1); let y = new Float64Array(n);
  for (let it = 0; it < 300; it++) {
    let max = 0;
    for (let v = 0; v < n; v++) { let sum = x[v]; for (let k = g.start[v]; k < g.start[v + 1]; k++) sum += g.w[k] * x[g.nbr[k]]; y[v] = sum; if (sum > max) max = sum; }
    if (max <= 0) break;
    let diff = 0; for (let v = 0; v < n; v++) { y[v] /= max; diff += Math.abs(y[v] - x[v]); }
    const t = x; x = y; y = t;
    if (diff < 1e-9 * n) break;
  }
  // nodes without links carry no eigenvector centrality
  let max = 0; for (let v = 0; v < n; v++) { if (!degree[v]) x[v] = 0; if (x[v] > max) max = x[v]; }
  for (let v = 0; v < n; v++) eigenvector[v] = max > 0 ? x[v] / max : 0;
  return { degree, strength, betweenness, closeness, eigenvector };
}

/* ---------- aggregation by cluster ---------- */
const median = (a) => { if (!a.length) return 0; const s = Float64Array.from(a).sort(); const h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const sum = (a) => { let t = 0; for (const v of a) t += v; return t; };
const AGG = { sum, mean: (a) => (a.length ? sum(a) / a.length : 0), median, count: (a) => a.length };
export const EDGE_AGG = { sum: { es: 'Suma', en: 'Sum' }, mean: { es: 'Media', en: 'Mean' }, median: { es: 'Mediana', en: 'Median' } };
export const NODE_AGG = { sum: { es: 'Total', en: 'Total' }, mean: { es: 'Media', en: 'Mean' }, median: { es: 'Mediana', en: 'Median' }, count: { es: 'N.º de elementos', en: 'No. of items' } };

/**
 * Collapses each cluster into one node.
 *  · nodeAgg ('sum' | 'mean' | 'median' | 'count') says how the value of the members
 *    (`occ`) becomes the value of the cluster; `members` always holds how many there are.
 *  · edgeAgg ('sum' | 'mean' | 'median') says how the links between the members of two
 *    clusters become one link; mean and median are taken over the links that exist.
 *  · directed keeps the links from one cluster to another apart from those that come back.
 * Returns { nodes, links } in the same shape as a built network; nodes keep `cluster`.
 */
export function aggregateClusters(nodes, links, membership, nClusters, { nodeAgg = 'sum', edgeAgg = 'sum', directed = false } = {}) {
  const groups = Array.from({ length: nClusters }, () => []);
  nodes.forEach((nd, i) => groups[membership[i]].push(nd));
  const internal = new Float64Array(nClusters); const between = new Map();
  for (const l of links) {
    const a = membership[l.s]; const b = membership[l.t];
    if (a === b) { internal[a] += l.w; continue; }
    const k = directed || a < b ? a * nClusters + b : b * nClusters + a; let list = between.get(k); if (!list) between.set(k, list = []); list.push(l.w);
  }
  const out = groups.map((members, c) => {
    const top = [...members].sort((p, q) => q.occ - p.occ || String(p.name).localeCompare(String(q.name)));
    const node = { i: c, key: 'cluster:' + (top[0]?.key ?? c), cluster: c, members: members.length, top: top.slice(0, 5).map((m) => m.name),
      name: top.slice(0, 2).map((m) => m.name).join(' · ') + (members.length > 2 ? ` +${members.length - 2}` : ''),
      occ: AGG[nodeAgg](members.map((m) => m.occ)), total: sum(members.map((m) => m.occ)), internal: internal[c], ys: 0, yn: 0, cs: 0, cn: 0 };
    for (const m of members) { node.ys += m.ys || 0; node.yn += m.yn || 0; node.cs += m.cs || 0; node.cn += m.cn || 0; }
    return node;
  });
  const outLinks = [...between.entries()].map(([k, list]) => ({ s: Math.floor(k / nClusters), t: k % nClusters, w: AGG[edgeAgg](list), n: list.length }));
  return { nodes: out, links: outLinks };
}
