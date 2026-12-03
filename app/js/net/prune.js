// Pruning: which links of a network are worth drawing when there are too many to read.
//
// Pathfinder network, PFNET(r = ∞, q = n − 1) — Schvaneveldt, Durso & Dearholt (1989). The
// strength of a path is that of its weakest link, and a link stays only when no other path
// between its two ends is stronger than the link itself. What is left are the strongest paths
// of the network, and every node that was connected stays connected.
//
// It is computed with the MST-Pathfinder algorithm of Quirin, Cordón, Guerrero-Bote,
// Vargas-Quesada & Moya-Anegón (2008). The links are taken from the strongest to the weakest,
// as in the spanning tree algorithm of Kruskal (1956), and a link is kept when stronger links
// have not joined its two ends yet. Links of the same strength are judged together, before any
// of them joins anything, so the result is the union of all the maximum spanning trees.

//
// The maximum spanning tree — Kruskal (1956) — goes one step further: of the links that are as
// strong as each other it keeps only the ones needed to hold the network together, so what is
// left has one link fewer than nodes in each connected part. Pathfinder keeps every link that
// is in some maximum spanning tree, which in a network full of links of the same strength (a
// co-authorship network where most pairs sign once together) is nearly all of them.
//
// Pruning changes the network: clusters, layout and centrality are worked out on what is left.

export const PRUNING = {
  none: { label: { es: 'Ninguna', en: 'None' } },
  pathfinder: { label: { es: 'Pathfinder', en: 'Pathfinder' } },
  mst: { label: { es: 'Árbol', en: 'Tree' } },
};

/**
 * Which links stay in the Pathfinder network. `sim[e]` is the strength of link e, higher the
 * stronger, between nodes src[e] and dst[e] of an undirected network with n nodes.
 * Returns a Uint8Array with 1 for the links that stay.
 */
export function pathfinder(n, src, dst, sim) {
  const m = src.length; const keep = new Uint8Array(m);
  const order = new Int32Array(m); for (let e = 0; e < m; e++) order[e] = e;
  order.sort((a, b) => sim[b] - sim[a]);
  const parent = new Int32Array(n); for (let i = 0; i < n; i++) parent[i] = i;
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  let i = 0;
  while (i < m) {
    const top = sim[order[i]]; const tol = 1e-12 * Math.max(1, Math.abs(top)); let j = i;
    while (j < m && sim[order[j]] >= top - tol) j++;                       // links that are as strong as this one
    for (let k = i; k < j; k++) { const e = order[k]; if (find(src[e]) !== find(dst[e])) keep[e] = 1; }
    for (let k = i; k < j; k++) { const e = order[k]; if (keep[e]) { const a = find(src[e]); const b = find(dst[e]); if (a !== b) parent[a] = b; } }
    i = j;
  }
  return keep;
}

/**
 * Which links stay in a maximum spanning tree (a forest, when the network has several parts).
 * Links are taken from the strongest to the weakest, and among those of the same strength
 * first the ones with more weight `w` (documents in common, say) and then as they come, so the
 * result is always the same. Returns a Uint8Array with 1 for the links that stay.
 */
export function spanningTree(n, src, dst, sim, w = null) {
  const m = src.length; const keep = new Uint8Array(m);
  const order = Array.from({ length: m }, (_, e) => e).sort((a, b) => sim[b] - sim[a] || (w ? w[b] - w[a] : 0) || a - b);
  const parent = new Int32Array(n); for (let i = 0; i < n; i++) parent[i] = i;
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (const e of order) { const a = find(src[e]); const b = find(dst[e]); if (a !== b) { parent[a] = b; keep[e] = 1; } }
  return keep;
}
