// Community detection.
//
//  · Louvain — Blondel, Guillaume, Lambiotte & Lefebvre (2008): local moving of nodes in
//    repeated sweeps, then aggregation of the communities, level after level.
//  · Leiden — Traag, Waltman & van Eck (2019): fast local moving with a queue, a refinement
//    phase that only merges well-connected nodes (chosen at random with probability
//    ∝ exp(ΔH / θ), θ = 0.01), and aggregation on the refined partition, which guarantees
//    connected communities.
//
// Both optimise the same quality function, written in a general form
//     H = Σ_{i,j in the same community} W_ij − γ·Σ_C A_C·B_C
// which is
//  · modularity with a resolution parameter (Newman & Girvan, 2004; Newman, 2004 for
//    weighted networks; Reichardt & Bornholdt, 2006 for γ) when links keep their raw
//    weight: W = w, A = B = node strength and γ is divided by 2m; and
//  · the clustering counterpart of the VOS mapping technique (Waltman, van Eck & Noyons,
//    2010) when links are normalised by association strength: W = s_ij, A = B = 1.
//
// The modularity Q reported for every result is always the standard one (γ = 1, raw link
// weights), whatever function was optimised, so that results can be compared.
//
// Not part of either algorithm, and applied afterwards only if asked for: merging the
// communities below a minimum size into the neighbour they are most strongly linked to.
import { rng, permutation, similarities } from './engine.js';

/* ---------- the network as the algorithms see it ---------- */
function clusteringNetwork(n, src, dst, w, method, resolution) {
  const { s, k, m } = similarities(n, src, dst, w, method);
  const deg = new Int32Array(n + 1);
  for (let i = 0; i < src.length; i++) { deg[src[i] + 1]++; deg[dst[i] + 1]++; }
  for (let i = 0; i < n; i++) deg[i + 1] += deg[i];
  const start = deg.slice(); const pos = deg.slice(0, n); const nbr = new Int32Array(deg[n]); const ww = new Float64Array(deg[n]);
  const a = new Float64Array(n); let gamma;
  for (let i = 0; i < src.length; i++) {
    const u = 2 * (method === 'association' ? s[i] : w[i]);
    nbr[pos[src[i]]] = dst[i]; ww[pos[src[i]]++] = u; nbr[pos[dst[i]]] = src[i]; ww[pos[dst[i]]++] = u;
  }
  if (method === 'association') { a.fill(1); gamma = resolution; } else { for (let i = 0; i < n; i++) a[i] = k[i]; gamma = m > 0 ? resolution / (2 * m) : resolution; } // modularity
  return { n, start, nbr, w: ww, a, b: Float64Array.from(a), self: new Float64Array(n), gamma };
}
function renumber(mem) {
  const map = new Map(); let k = 0;
  for (let i = 0; i < mem.length; i++) { let c = map.get(mem[i]); if (c === undefined) { c = k++; map.set(mem[i], c); } mem[i] = c; }
  return k;
}
function moveNodesFast(cn, mem, rand) {
  const { n, start, nbr, w, a, b, gamma: g } = cn;
  const cA = new Float64Array(n); const cB = new Float64Array(n); const cN = new Int32Array(n);
  for (let v = 0; v < n; v++) { const c = mem[v]; cA[c] += a[v]; cB[c] += b[v]; cN[c]++; }
  const unused = new Int32Array(n); let nUnused = 0;
  for (let c = n - 1; c >= 0; c--) if (cN[c] === 0) unused[nUnused++] = c;
  const queue = permutation(n, rand); let qHead = 0; let qLen = n;
  const inQ = new Uint8Array(n).fill(1); const wTo = new Float64Array(n); const touched = new Int32Array(n);
  while (qLen > 0) {
    const v = queue[qHead]; qHead = qHead + 1 === n ? 0 : qHead + 1; qLen--; inQ[v] = 0;
    const cur = mem[v];
    cA[cur] -= a[v]; cB[cur] -= b[v]; cN[cur]--;
    if (cN[cur] === 0) unused[nUnused++] = cur;
    let nT = 0;
    for (let k = start[v]; k < start[v + 1]; k++) { const c = mem[nbr[k]]; if (wTo[c] === 0) touched[nT++] = c; wTo[c] += w[k]; }
    let best = unused[nUnused - 1]; let bestGain = 0;
    for (let i = 0; i < nT; i++) {
      const c = touched[i]; const gain = wTo[c] - g * (a[v] * cB[c] + b[v] * cA[c]);
      if (gain > bestGain || (gain === bestGain && c === cur)) { best = c; bestGain = gain; }
    }
    for (let i = 0; i < nT; i++) wTo[touched[i]] = 0;
    cA[best] += a[v]; cB[best] += b[v]; cN[best]++;
    if (cN[best] === 1 && nUnused > 0 && unused[nUnused - 1] === best) nUnused--;
    if (best !== cur) {
      mem[v] = best;
      for (let k = start[v]; k < start[v + 1]; k++) {
        const u = nbr[k];
        if (!inQ[u] && mem[u] !== best) { inQ[u] = 1; let p = qHead + qLen; if (p >= n) p -= n; queue[p] = u; qLen++; }
      }
    }
  }
}
function refine(cn, mem, K, rand, theta) {
  const { n, start, nbr, w, a, b, gamma: g } = cn;
  const CA = new Float64Array(K); const CB = new Float64Array(K);
  for (let v = 0; v < n; v++) { CA[mem[v]] += a[v]; CB[mem[v]] += b[v]; }
  const extV = new Float64Array(n);
  for (let v = 0; v < n; v++) for (let k = start[v]; k < start[v + 1]; k++) if (mem[nbr[k]] === mem[v]) extV[v] += w[k];
  const ref = new Int32Array(n); for (let i = 0; i < n; i++) ref[i] = i;
  const rA = Float64Array.from(a); const rB = Float64Array.from(b); const rExt = Float64Array.from(extV);
  const nonSingleton = new Uint8Array(n); const order = permutation(n, rand);
  const wTo = new Float64Array(n); const touched = new Int32Array(n); const candC = new Int32Array(n + 1); const candP = new Float64Array(n + 1);
  for (let oi = 0; oi < n; oi++) {
    const v = order[oi];
    if (nonSingleton[v] || ref[v] !== v) continue;
    const c = mem[v];
    if (rExt[v] < g * (a[v] * (CB[c] - b[v]) + b[v] * (CA[c] - a[v])) - 1e-12) continue;
    rA[v] = 0; rB[v] = 0; rExt[v] = 0;
    let nT = 0;
    for (let k = start[v]; k < start[v + 1]; k++) { const u = nbr[k]; if (mem[u] !== c) continue; const T = ref[u]; if (wTo[T] === 0) touched[nT++] = T; wTo[T] += w[k]; }
    let nc = 0; let maxGain = 0;
    candC[nc] = v; candP[nc] = 0; nc++;
    for (let i = 0; i < nT; i++) {
      const T = touched[i];
      if (rExt[T] < g * (rA[T] * (CB[c] - rB[T]) + rB[T] * (CA[c] - rA[T])) - 1e-12) continue;
      const gain = wTo[T] - g * (a[v] * rB[T] + b[v] * rA[T]);
      if (gain >= 0) { candC[nc] = T; candP[nc] = gain; nc++; if (gain > maxGain) maxGain = gain; }
    }
    let chosen = v;
    if (nc > 1) {
      let tot = 0;
      for (let i = 0; i < nc; i++) { candP[i] = Math.exp((candP[i] - maxGain) / theta); tot += candP[i]; }
      let r = rand() * tot; chosen = candC[nc - 1];
      for (let i = 0; i < nc; i++) { r -= candP[i]; if (r <= 0) { chosen = candC[i]; break; } }
    }
    const wChosen = chosen === v ? 0 : wTo[chosen];
    for (let i = 0; i < nT; i++) wTo[touched[i]] = 0;
    ref[v] = chosen; rA[chosen] += a[v]; rB[chosen] += b[v];
    rExt[chosen] = rExt[chosen] + extV[v] - 2 * wChosen;
    if (chosen !== v) nonSingleton[chosen] = 1;
  }
  return ref;
}
function aggregate(cn, part, K) {
  const { n, start, nbr, w } = cn;
  const A = new Float64Array(K); const B = new Float64Array(K); const self = new Float64Array(K); const cnt = new Int32Array(K + 1);
  for (let v = 0; v < n; v++) { const c = part[v]; A[c] += cn.a[v]; B[c] += cn.b[v]; self[c] += cn.self[v]; cnt[c + 1]++; }
  for (let c = 0; c < K; c++) cnt[c + 1] += cnt[c];
  const members = new Int32Array(n); const fill = cnt.slice(0, K);
  for (let v = 0; v < n; v++) members[fill[part[v]]++] = v;
  const wTo = new Float64Array(K); const touched = new Int32Array(K); const nStart = new Int32Array(K + 1); const nbrL = []; const wL = [];
  for (let c = 0; c < K; c++) {
    let nT = 0;
    for (let mm = cnt[c]; mm < cnt[c + 1]; mm++) {
      const v = members[mm];
      for (let k = start[v]; k < start[v + 1]; k++) { const d = part[nbr[k]]; if (d === c) { self[c] += w[k] / 2; continue; } if (wTo[d] === 0) touched[nT++] = d; wTo[d] += w[k]; }
    }
    for (let i = 0; i < nT; i++) { const d = touched[i]; nbrL.push(d); wL.push(wTo[d]); wTo[d] = 0; }
    nStart[c + 1] = nbrL.length;
  }
  return { n: K, start: nStart, nbr: Int32Array.from(nbrL), w: Float64Array.from(wL), a: A, b: B, self, gamma: cn.gamma };
}
function quality(cn, mem) {
  let q = 0; let K = 0; for (let i = 0; i < mem.length; i++) if (mem[i] + 1 > K) K = mem[i] + 1;
  const A = new Float64Array(K); const B = new Float64Array(K);
  for (let v = 0; v < cn.n; v++) {
    q += cn.self[v]; A[mem[v]] += cn.a[v]; B[mem[v]] += cn.b[v];
    for (let k = cn.start[v]; k < cn.start[v + 1]; k++) if (mem[cn.nbr[k]] === mem[v]) q += cn.w[k] / 2;
  }
  let pen = 0; for (let c = 0; c < K; c++) pen += A[c] * B[c];
  return q - cn.gamma * pen;
}
function leidenRun(cn0, initial, rand, theta) {
  const n0 = cn0.n; let cn = cn0;
  let mem = initial ? Int32Array.from(initial) : Int32Array.from({ length: n0 }, (_, i) => i);
  renumber(mem);
  const map = new Int32Array(n0); for (let i = 0; i < n0; i++) map[i] = i;
  for (let level = 0; level < 100; level++) {
    moveNodesFast(cn, mem, rand);
    const K = renumber(mem);
    if (K === cn.n) break;
    let ref = refine(cn, mem, K, rand, theta); let K2 = renumber(ref); let aggMem;
    if (K2 === cn.n) { ref = Int32Array.from(mem); K2 = K; aggMem = new Int32Array(K); for (let i = 0; i < K; i++) aggMem[i] = i; } else { aggMem = new Int32Array(K2); for (let v = 0; v < cn.n; v++) aggMem[ref[v]] = mem[v]; }
    const agg = aggregate(cn, ref, K2);
    for (let o = 0; o < n0; o++) map[o] = ref[map[o]];
    cn = agg; mem = aggMem;
  }
  const out = new Int32Array(n0);
  for (let o = 0; o < n0; o++) out[o] = mem[map[o]];
  renumber(out);
  return out;
}

/* ---------- Louvain ---------- */
/**
 * Phase 1 of Louvain: nodes are visited in a random order; each is taken out of its community
 * and put into the neighbouring community with the largest gain, or back into its own when
 * no move improves the quality. Sweeps are repeated until a whole sweep moves nothing.
 */
function louvainMove(cn, mem, rand) {
  const { n, start, nbr, w, a, b, gamma: g } = cn;
  const cA = new Float64Array(n); const cB = new Float64Array(n);
  for (let v = 0; v < n; v++) { cA[mem[v]] += a[v]; cB[mem[v]] += b[v]; }
  const wTo = new Float64Array(n); const seen = new Uint8Array(n); const touched = new Int32Array(n);
  let moved = false;
  for (let sweep = 0; sweep < 1000; sweep++) {
    let improved = false; const order = permutation(n, rand);
    for (let oi = 0; oi < n; oi++) {
      const v = order[oi]; const cur = mem[v];
      cA[cur] -= a[v]; cB[cur] -= b[v];
      let nT = 0;
      for (let k = start[v]; k < start[v + 1]; k++) { const c = mem[nbr[k]]; if (!seen[c]) { seen[c] = 1; touched[nT++] = c; } wTo[c] += w[k]; }
      let best = cur; let bestGain = wTo[cur] - g * (a[v] * cB[cur] + b[v] * cA[cur]);
      for (let i = 0; i < nT; i++) {
        const c = touched[i]; if (c === cur) continue;
        const gain = wTo[c] - g * (a[v] * cB[c] + b[v] * cA[c]);
        if (gain > bestGain + 1e-12) { best = c; bestGain = gain; }
      }
      for (let i = 0; i < nT; i++) { wTo[touched[i]] = 0; seen[touched[i]] = 0; }
      wTo[cur] = 0;
      cA[best] += a[v]; cB[best] += b[v];
      if (best !== cur) { mem[v] = best; improved = true; moved = true; }
    }
    if (!improved) break;
  }
  return moved;
}
/** One complete Louvain run: phase 1 and aggregation, repeated until nothing changes. */
function louvainRun(cn0, rand) {
  const n0 = cn0.n; let cn = cn0;
  const out = new Int32Array(n0); for (let i = 0; i < n0; i++) out[i] = i;
  for (let level = 0; level < 100; level++) {
    const mem = new Int32Array(cn.n); for (let i = 0; i < cn.n; i++) mem[i] = i;
    const moved = louvainMove(cn, mem, rand);
    const K = renumber(mem);
    for (let o = 0; o < n0; o++) out[o] = mem[out[o]];
    if (!moved || K === cn.n || K === 1) break;
    cn = aggregate(cn, mem, K);
  }
  renumber(out);
  return out;
}

/* ---------- results ---------- */
/** Standard weighted modularity Q of a partition (γ = 1, raw link weights). */
export function modularity(n, src, dst, w, membership) {
  let m = 0; let K = 0; for (let i = 0; i < n; i++) if (membership[i] + 1 > K) K = membership[i] + 1;
  const inside = new Float64Array(K); const tot = new Float64Array(K);
  for (let e = 0; e < src.length; e++) {
    m += w[e]; tot[membership[src[e]]] += w[e]; tot[membership[dst[e]]] += w[e];
    if (membership[src[e]] === membership[dst[e]]) inside[membership[src[e]]] += w[e];
  }
  if (m <= 0) return 0;
  let q = 0; for (let c = 0; c < K; c++) q += inside[c] / m - (tot[c] / (2 * m)) ** 2;
  return q;
}
/**
 * Merges every community with fewer than `minSize` nodes into the neighbouring community it
 * is most strongly linked to, relative to that community's weight, smallest first.
 * Communities with no links to the rest are left as they are.
 */
function mergeSmall(cn, mem, minSize) {
  const n = cn.n; let merged = 0;
  for (let guard = 0; guard < n; guard++) {
    let K = 0; for (let i = 0; i < n; i++) if (mem[i] + 1 > K) K = mem[i] + 1;
    const size = new Int32Array(K); const A = new Float64Array(K); for (let i = 0; i < n; i++) { size[mem[i]]++; A[mem[i]] += cn.a[i]; }
    const U = new Float64Array(K); let done = true;
    const smalls = []; for (let c = 0; c < K; c++) if (size[c] > 0 && size[c] < minSize) smalls.push(c);
    smalls.sort((p, q) => size[p] - size[q] || p - q);
    for (const small of smalls) {
      U.fill(0);
      for (let v = 0; v < n; v++) if (mem[v] === small) for (let k = cn.start[v]; k < cn.start[v + 1]; k++) { const d = mem[cn.nbr[k]]; if (d !== small) U[d] += cn.w[k]; }
      let target = -1; let bv = 0; for (let c = 0; c < K; c++) if (c !== small && U[c] > 0 && A[c] > 0 && U[c] / A[c] > bv) { bv = U[c] / A[c]; target = c; }
      if (target < 0) continue;                                        // isolated: keep it
      for (let i = 0; i < n; i++) if (mem[i] === small) mem[i] = target;
      merged++; done = false; break;                                   // sizes changed: start over
    }
    if (done) break;
  }
  return merged;
}

export const ALGORITHMS = {
  leiden: { label: { es: 'Leiden', en: 'Leiden' }, tip: { es: 'Mejora a Louvain, garantiza comunidades bien conectadas y suele alcanzar mejores particiones.', en: 'Improves on Louvain, guarantees well-connected communities and usually finds better partitions.' } },
  louvain: { label: { es: 'Louvain', en: 'Louvain' }, tip: { es: 'El método clásico de optimización de la modularidad. Puede dejar comunidades mal conectadas internamente.', en: 'The classic modularity optimisation method. It can leave communities that are poorly connected inside.' } },
};
/**
 * Detects communities in an undirected weighted network.
 * opts: { algorithm: 'leiden' | 'louvain', method: 'association' | 'none', resolution,
 *         seed, starts (random starts, the best is kept), minSize }
 * Returns { membership (0 = largest), nClusters, modularity, quality, merged }.
 */
export function detectCommunities(n, src, dst, w, { algorithm = 'leiden', method = 'association', resolution = 1, seed = 1, starts = 10, minSize = 1 } = {}) {
  if (n === 0) return { membership: new Int32Array(0), nClusters: 0, modularity: 0, quality: 0, merged: 0 };
  const cn = clusteringNetwork(n, src, dst, w, method, resolution);
  let best = null; let bestQ = -Infinity;
  for (let s = 0; s < Math.max(1, starts); s++) {
    const rand = rng(seed * 7919 + s * 104729 + 1); let mem = null; let q = -Infinity;
    if (algorithm === 'louvain') { mem = louvainRun(cn, rand); q = quality(cn, mem); } else {
      // Leiden is iterated from its own result until the partition stops improving
      for (let it = 0; it < 10; it++) {
        const m2 = leidenRun(cn, mem, rand, 0.01); const q2 = quality(cn, m2);
        if (mem && q2 <= q + 1e-12) break;
        mem = m2; q = q2;
      }
    }
    if (q > bestQ) { bestQ = q; best = mem; }
  }
  const mem = best; const merged = minSize > 1 ? mergeSmall(cn, mem, minSize) : 0;
  // renumber by decreasing size
  let K = 0; for (let i = 0; i < n; i++) if (mem[i] + 1 > K) K = mem[i] + 1;
  const size = new Int32Array(K); for (let i = 0; i < n; i++) size[mem[i]]++;
  const order = Array.from({ length: K }, (_, i) => i).filter((c) => size[c] > 0).sort((p, q) => size[q] - size[p] || p - q);
  const rank = new Int32Array(K); order.forEach((c, r) => { rank[c] = r; });
  const membership = Int32Array.from(mem, (c) => rank[c]);
  return { membership, nClusters: order.length, modularity: modularity(n, src, dst, w, membership), quality: quality(cn, membership), merged };
}
