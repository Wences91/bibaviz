// Tests of the network algorithms against published results on Zachary's karate club
// (Zachary, 1977: 34 members, 78 ties) and against cases that can be worked out by hand.
//   node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';

const { detectCommunities, modularity } = await import('../app/js/net/cluster.js');
const { runLayout, LAYOUTS } = await import('../app/js/net/layout.js');
const { centralities, aggregateClusters } = await import('../app/js/net/metrics.js');
const { similarities, components, undirected } = await import('../app/js/net/engine.js');
const { computeNetwork, refOverlap, refChoice, refDbsFor, linkEvidence } = await import('../app/js/net/build.js');
const { pathfinder, spanningTree } = await import('../app/js/net/prune.js');
const { emptyRecord } = await import('../app/js/data/schema.js');
const { parseDelimited } = await import('../app/js/data/parsers.js');
const { toYear } = await import('../app/js/core/util.js');

const KARATE = `1-2 1-3 1-4 1-5 1-6 1-7 1-8 1-9 1-11 1-12 1-13 1-14 1-18 1-20 1-22 1-32 2-3 2-4 2-8 2-14 2-18 2-20 2-22 2-31 3-4 3-8 3-9 3-10 3-14 3-28 3-29 3-33 4-8 4-13 4-14 5-7 5-11 6-7 6-11 6-17 7-17 9-31 9-33 9-34 10-34 14-34 15-33 15-34 16-33 16-34 19-33 19-34 20-34 21-33 21-34 23-33 23-34 24-26 24-28 24-30 24-33 24-34 25-26 25-28 25-32 26-32 27-30 27-34 28-34 29-32 29-34 30-33 30-34 31-33 31-34 32-33 32-34 33-34`
  .split(/\s+/).map((e) => e.split('-').map((v) => +v - 1));
const n = 34; const src = Int32Array.from(KARATE, (e) => e[0]); const dst = Int32Array.from(KARATE, (e) => e[1]); const w = new Float64Array(KARATE.length).fill(1);
const near = (a, b, tol = 5e-4) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);

test('Leiden and Louvain reach the best known modularity of the karate club (Q = 0.4198, 4 communities)', () => {
  assert.equal(KARATE.length, 78);
  for (const algorithm of ['leiden', 'louvain']) {
    const c = detectCommunities(n, src, dst, w, { algorithm, method: 'none', starts: 10 });
    assert.equal(c.nClusters, 4, algorithm); near(c.modularity, 0.4198);
    near(modularity(n, src, dst, w, c.membership), c.modularity, 1e-12);
    // Leiden guarantees connected communities; check it for both
    for (let k = 0; k < c.nClusters; k++) {
      const members = new Set([...c.membership.keys()].filter((i) => c.membership[i] === k)); const seen = new Set([[...members][0]]); const stack = [...seen];
      while (stack.length) { const v = stack.pop(); for (const [a, b] of KARATE) for (const [x, y] of [[a, b], [b, a]]) if (x === v && members.has(y) && !seen.has(y)) { seen.add(y); stack.push(y); } }
      assert.equal(seen.size, members.size, `${algorithm}: community ${k} is connected`);
    }
  }
  assert.equal(modularity(n, src, dst, w, new Int32Array(n)), 0);                       // everything in one community
  near(modularity(n, src, dst, w, Int32Array.from({ length: n }, (_, i) => i)), -0.0498); // every node on its own
});

test('resolution, minimum size and seeds behave as documented', () => {
  const lo = detectCommunities(n, src, dst, w, { method: 'none', resolution: 0.2 }); const hi = detectCommunities(n, src, dst, w, { method: 'none', resolution: 3 });
  assert.ok(lo.nClusters < 4 && hi.nClusters > 4);
  const big = detectCommunities(n, src, dst, w, { method: 'none', resolution: 3, minSize: 5 }); const size = new Array(big.nClusters).fill(0); big.membership.forEach((c) => size[c]++);
  assert.ok(big.merged > 0 && Math.min(...size) >= 5); assert.deepEqual([...size].sort((a, b) => b - a), size);     // 0 is the largest
  const a = detectCommunities(n, src, dst, w, { seed: 3 }); const b = detectCommunities(n, src, dst, w, { seed: 3 }); assert.deepEqual([...a.membership], [...b.membership]); // reproducible
  assert.equal(detectCommunities(0, new Int32Array(0), new Int32Array(0), new Float64Array(0)).nClusters, 0);
  assert.equal(detectCommunities(3, new Int32Array(0), new Int32Array(0), new Float64Array(0)).nClusters, 3);       // no links: nothing to join
});

test('centrality matches the reference values of the karate club and of a star', () => {
  const c = centralities(n, src, dst, w);
  assert.deepEqual([c.degree[0], c.degree[33], c.degree[32]], [16, 17, 12]);
  [[0, 0.4376], [33, 0.3041], [32, 0.1452], [2, 0.1437], [31, 0.1383]].forEach(([i, v]) => near(c.betweenness[i], v));
  [[33, 1], [0, 0.952], [2, 0.8496], [32, 0.8267]].forEach(([i, v]) => near(c.eigenvector[i], v, 1e-3));
  const m = 6; const s = centralities(m, new Int32Array(m - 1), Int32Array.from({ length: m - 1 }, (_, i) => i + 1), new Float64Array(m - 1).fill(1));
  assert.equal(s.betweenness[0], 1); assert.equal(s.betweenness[1], 0); assert.equal(s.closeness[0], 1); near(s.closeness[1], 0.6, 1e-12); near(s.eigenvector[1], 1 / Math.sqrt(5), 1e-6);
  const iso = centralities(3, Int32Array.of(0), Int32Array.of(1), Float64Array.of(2)); assert.equal(iso.eigenvector[2], 0); assert.equal(iso.strength[0], 2); near(iso.closeness[0], 0.5, 1e-12);
});

test('every layout returns finite, standardised coordinates and keeps communities together', () => {
  const { s } = similarities(n, src, dst, w, 'association'); const mem = detectCommunities(n, src, dst, w, { method: 'none' }).membership;
  for (const layout of Object.keys(LAYOUTS)) {
    const p = runLayout(n, src, dst, s, { layout, seed: 1 }); assert.ok([...p.x, ...p.y].every(Number.isFinite), layout);
    let mx = 0; let md = 0; for (let i = 0; i < n; i++) { mx += p.x[i]; md += Math.hypot(p.x[i], p.y[i]); } near(mx / n, 0, 1e-9); near(md / n, 1, 1e-9);
    let intra = 0; let inter = 0; let ni = 0; let ne = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const d = Math.hypot(p.x[i] - p.x[j], p.y[i] - p.y[j]); if (mem[i] === mem[j]) { intra += d; ni++; } else { inter += d; ne++; } }
    assert.ok(intra / ni < 0.6 * (inter / ne), `${layout}: members of a community sit closer together`);
    const again = runLayout(n, src, dst, s, { layout, seed: 1 }); assert.deepEqual([...again.x], [...p.x]);          // same seed, same map
  }
  for (const layout of Object.keys(LAYOUTS)) { assert.equal(runLayout(0, src, dst, new Float64Array(0), { layout }).x.length, 0); assert.ok(Number.isFinite(runLayout(1, new Int32Array(0), new Int32Array(0), new Float64Array(0), { layout }).x[0])); }
});

test('aggregation by cluster keeps totals and applies the chosen summaries', () => {
  const nodes = [0, 1, 2, 3, 4].map((i) => ({ key: 'k' + i, name: 'n' + i, occ: [10, 20, 30, 4, 6][i] })); const mem = Int32Array.of(0, 0, 0, 1, 1);
  const links = [{ s: 0, t: 1, w: 5 }, { s: 1, t: 2, w: 1 }, { s: 0, t: 3, w: 2 }, { s: 1, t: 4, w: 4 }, { s: 2, t: 4, w: 9 }, { s: 3, t: 4, w: 7 }];
  const by = (nodeAgg, edgeAgg) => aggregateClusters(nodes, links, mem, 2, { nodeAgg, edgeAgg });
  assert.deepEqual(by('sum', 'sum').nodes.map((x) => x.occ), [60, 10]); assert.deepEqual(by('mean', 'sum').nodes.map((x) => x.occ), [20, 5]);
  assert.deepEqual(by('median', 'sum').nodes.map((x) => x.occ), [20, 5]); assert.deepEqual(by('count', 'sum').nodes.map((x) => [x.occ, x.members, x.total]), [[3, 3, 60], [2, 2, 10]]);
  assert.deepEqual([by('sum', 'sum').links[0].w, by('sum', 'mean').links[0].w, by('sum', 'median').links[0].w, by('sum', 'sum').links[0].n], [15, 5, 4, 3]);
  assert.deepEqual(by('sum', 'sum').nodes.map((x) => x.internal), [6, 7]); assert.equal(by('sum', 'sum').nodes[0].name, 'n2 | n1 +1');
});

test('delimited text and years are read robustly', () => {
  assert.deepEqual(parseDelimited('a,"b ""q"" c",d\r\n"x\ny",,z\n\n1,2,3'), [['a', 'b "q" c', 'd'], ['x\ny', '', 'z'], ['1', '2', '3']]);
  assert.deepEqual(parseDelimited('a\t"b\tc\n', '\t', false), [['a', '"b', 'c']]); assert.deepEqual(parseDelimited('a,b,'), [['a', 'b', '']]); assert.deepEqual(parseDelimited(''), []);
  assert.deepEqual(['2021', 2019, '2021-03-01', 'c2019', '20x1', 'abcd', '', null, 99999999, '0', 1499].map(toYear), [2021, 2019, 2021, 2019, null, null, null, null, null, null, null]);
});

/* ---------- networks in several pieces, direction of the links and what the records give ---------- */
// two triangles joined by nothing, a pair and a node on its own: 0-1-2, 3-4-5-6 (a path), 7-8, 9
const PIECES = [[3, 4], [4, 5], [5, 6], [0, 1], [1, 2], [0, 2], [7, 8]];
test('connected components are found and numbered from the largest', () => {
  const s2 = Int32Array.from(PIECES, (e) => e[0]); const d2 = Int32Array.from(PIECES, (e) => e[1]);
  const cc = components(10, s2, d2);
  assert.equal(cc.count, 4); assert.deepEqual([...cc.sizes], [4, 3, 2, 1]);
  assert.deepEqual([...cc.comp], [1, 1, 1, 0, 0, 0, 0, 2, 2, 3]);
  assert.equal(components(34, src, dst).count, 1); assert.equal(components(0, s2.subarray(0, 0), d2.subarray(0, 0)).count, 0);
  // both directions of a pair become one undirected link with the sum of the weights
  const u = undirected(3, [{ s: 0, t: 1, w: 1 }, { s: 1, t: 0, w: 2 }, { s: 2, t: 1, w: 5 }]);
  assert.deepEqual([[...u.src], [...u.dst], [...u.w], [...u.of]], [[0, 1], [1, 2], [3, 5], [0, 0, 1]]);
});

test('a network in several pieces is laid out piece by piece, the largest in the middle', () => {
  const s2 = Int32Array.from(PIECES, (e) => e[0]); const d2 = Int32Array.from(PIECES, (e) => e[1]); const w2 = new Float64Array(PIECES.length).fill(1);
  const cc = components(10, s2, d2);
  for (const layout of Object.keys(LAYOUTS)) {
    const p = runLayout(10, s2, d2, w2, { layout, seed: 1 }); assert.ok([...p.x, ...p.y].every(Number.isFinite), layout);
    const box = (c) => { const m = [...cc.comp.keys()].filter((i) => cc.comp[i] === c); return { x0: Math.min(...m.map((i) => p.x[i])), x1: Math.max(...m.map((i) => p.x[i])), y0: Math.min(...m.map((i) => p.y[i])), y1: Math.max(...m.map((i) => p.y[i])) }; };
    const b = [0, 1, 2, 3].map(box);
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) assert.ok(b[i].x1 < b[j].x0 || b[j].x1 < b[i].x0 || b[i].y1 < b[j].y0 || b[j].y1 < b[i].y0, `${layout}: pieces ${i} and ${j} do not overlap`);
    // the others go at its two sides (or below and above it), with the largest in between
    const beside = b[1].x0 > b[0].x1 && b[2].x1 < b[0].x0; const stacked = b[1].y0 > b[0].y1 && b[2].y1 < b[0].y0;
    assert.ok(beside || stacked, `${layout}: the largest piece is in the middle`);
    // no piece is flung away: those next to the largest are closer to it than it is wide
    const span = b[0].x1 - b[0].x0; const gap = beside ? Math.max(b[1].x0 - b[0].x1, b[0].x0 - b[2].x1) : Math.max(b[1].y0 - b[0].y1, b[0].y0 - b[2].y1);
    assert.ok(gap < span, `${layout}: the map stays compact`);
    assert.deepEqual([...runLayout(10, s2, d2, w2, { layout, seed: 1 }).x], [...p.x]);
  }
});

const doc = (id, o = {}) => ({ ...emptyRecord(), id, db: ['wos'], title: `A long enough title for document ${id}`, year: 2020, authors: [`Author${id}, A.`], ...o });
const netOf = (records, type, level, opts = {}) => computeNetwork({ id: 'v' + Math.random(), type, level, filters: {}, opts: { maxNodes: 150, starts: 3, ...opts } }, { ws: { dataVersion: Math.random() }, records, lang: 'en', citeOrder: ['wos', 'scopus', 'openalex'] });

test('direct citation keeps the direction, reads every database and can keep the main component', () => {
  const records = [
    doc('A', { doi: '10.1/a', idOpenalex: 'W1', year: 2018, authors: ['Van Eck, Nees Jan'], volume: '7', pages: '10-20' }),
    doc('B', { doi: '10.1/b', idOpenalex: 'W2', year: 2019, title: 'The second document of the little set', refs: { openalex: ['W1', 'W999'] } }),
    doc('C', { year: 2020, refs: { wos: ['Van Eck NJ, 2018, J TEST, V7, P10', 'Nobody X, 2001, NOWHERE, V1, P1'], scopus: ['Smith J.; Jones K., The second document of the little set, Journal of Testing, 3, pp. 1-9, (2019)'] } }),
    doc('D', { doi: '10.1/d', year: 2021 }), doc('E', { year: 2022, refs: { wos: ['Authord A, 2021, J TEST, V2, P3, DOI 10.1/D'] } }),
    doc('F', { year: 2022 }),
  ];
  const net = netOf(records, 'netCitation', null);
  const name = (i) => net.nodes[i].key; const links = net.links.map((l) => `${name(l.s)}>${name(l.t)}`).sort();
  assert.deepEqual(links, ['B>A', 'C>A', 'C>B', 'E>D']);           // from the citing document to the cited one
  assert.equal(net.directed, true); assert.equal(net.refDb, 'several'); assert.deepEqual(net.refDbs, ['wos', 'scopus', 'openalex']);
  const A = net.nodes.find((n) => n.key === 'A'); const C = net.nodes.find((n) => n.key === 'C'); assert.deepEqual([A.occ, A.out, C.occ, C.out], [2, 0, 0, 2]);
  assert.equal(net.nodes.length, 5); assert.equal(net.components, 2); assert.equal(net.dropped, 0);     // F neither cites nor is cited
  assert.deepEqual(netOf(records, 'netCitation', null, { refDb: 'openalex' }).links.length, 1);
  const main = netOf(records, 'netCitation', null, { giant: true });
  assert.deepEqual(main.nodes.map((n) => n.key).sort(), ['A', 'B', 'C']); assert.equal(main.links.length, 3); assert.deepEqual([main.components, main.dropped], [2, 2]);
  // with resolution 0 every component is one cluster
  assert.equal(netOf(records, 'netCitation', null, { resolution: 0, minCluster: 1 }).clusters.length, 2);
  // aggregated by cluster, links between two clusters keep their direction
  const two = aggregateClusters([{ key: 'a', name: 'a', occ: 1 }, { key: 'b', name: 'b', occ: 1 }, { key: 'c', name: 'c', occ: 1 }], [{ s: 0, t: 2, w: 1 }, { s: 2, t: 1, w: 1 }, { s: 1, t: 2, w: 1 }], Int32Array.of(0, 0, 1), 2, { directed: true });
  assert.deepEqual(two.links.map((l) => [l.s, l.t, l.w]).sort(), [[0, 1, 2], [1, 0, 1]]);
});

test('bibliographic coupling counts shared references, never a document with itself', () => {
  const refs = (...ids) => ({ openalex: ids.map((i) => 'W' + i) });
  const records = [
    doc('P', { authors: ['Ana, A.', 'Blas, B.'], refs: refs(1, 2, 3, 4) }),
    doc('Q', { authors: ['Ana, A.'], refs: refs(1, 2, 9) }),
    doc('R', { authors: ['Carla, C.'], refs: refs(2, 3, 4, 8) }),
    doc('S', { authors: ['Dora, D.'], refs: refs(50, 51) }),
  ];
  const docs = netOf(records, 'netCoupling', 'documents', { normalize: 'none' });
  const w = Object.fromEntries(docs.links.map((l) => [[docs.nodes[l.s].key, docs.nodes[l.t].key].sort().join(''), l.w]));
  assert.deepEqual(w, { PQ: 2, PR: 3, QR: 1 });                    // S shares nothing and has no link
  assert.equal(docs.components, 2);
  const au = netOf(records, 'netCoupling', 'authors', { normalize: 'none', minOcc: 1 });
  const wa = Object.fromEntries(au.links.map((l) => [[au.nodes[l.s].name, au.nodes[l.t].name].sort().join(' + '), l.w]));
  // Ana (P, Q) and Blas (P) are coupled through Q and P only, not through the paper they share
  assert.deepEqual(wa, { 'Ana, A. + Blas, B.': 2, 'Ana, A. + Carla, C.': 4, 'Blas, B. + Carla, C.': 3 });
});

test('reference lists of several databases: what overlaps is counted and no document is read twice', () => {
  const records = [
    doc('A', { doi: '10.1/a', idOpenalex: 'W1', year: 2018 }),
    // the same three references in two formats: W1 is document A, the others are outside the set
    doc('B', { refs: { wos: ['Authora A, 2018, J TEST, V1, P1, DOI 10.1/A', 'Smith J, 2001, NATURE, V5, P9, DOI 10.5/x', 'Doe J, 1999, SCIENCE, V2, P3'], openalex: ['W1', 'W70', 'W71'] } }),
    doc('C', { refs: { openalex: ['W1', 'W70', 'W99'] } }),
    doc('D', { refs: { wos: ['Smith J, 2001, NATURE, V5, P9, DOI 10.5/x', 'Doe J, 1999, SCIENCE, V2, P3'] } }),
    doc('E'),
  ];
  const ov = refOverlap(records, 'netCitation');
  assert.deepEqual([ov.total, ov.withRefs, ov.several, ov.single, ov.repeated], [5, 3, 1, 2, 3]);
  assert.deepEqual([ov.dbs.wos, ov.dbs.scopus, ov.dbs.openalex], [{ docs: 2, only: 1, refs: 5 }, { docs: 0, only: 0, refs: 0 }, { docs: 2, only: 1, refs: 6 }]);
  assert.deepEqual(ov.links, { all: 2, by: { wos: 1, scopus: 0, openalex: 2 }, shared: 1, single: 1 });      // B→A in both lists, C→A in one
  assert.deepEqual(refChoice(records, 'netCitation', ['wos']), { docs: 2, links: 1 }); assert.deepEqual(refChoice(records, 'netCoupling', ['wos', 'openalex']), { docs: 3, links: null });
  // by default direct citation takes every database and coupling the one that covers most
  assert.deepEqual(refDbsFor(records, 'netCitation', {}), ['wos', 'openalex']); assert.equal(refDbsFor(records, 'netCoupling', {}).length, 1);
  assert.deepEqual(refDbsFor(records, 'netCoupling', { refDbs: ['openalex', 'wos'] }, ['openalex', 'wos', 'scopus']), ['openalex', 'wos']);
  const pair = (net) => Object.fromEntries(net.links.map((l) => [[net.nodes[l.s].key, net.nodes[l.t].key].sort().join(''), l.w]));
  // one database: only the documents it covers
  assert.deepEqual(pair(netOf(records, 'netCoupling', 'documents', { normalize: 'none', refDbs: ['wos'] })), { BD: 2 });
  assert.deepEqual(pair(netOf(records, 'netCoupling', 'documents', { normalize: 'none', refDbs: ['openalex'] })), { BC: 2 });
  // both: B gives its WoS list only (three references, not six). It meets D in two of them and
  // C in the one known across formats, the document of the set; W70 and Smith 2001 are the
  // same work written in two ways and stay apart.
  const both = netOf(records, 'netCoupling', 'documents', { normalize: 'none', refDbs: ['wos', 'openalex'] });
  assert.deepEqual(pair(both), { BD: 2, BC: 1 }); assert.deepEqual(both.refDbs, ['wos', 'openalex']); assert.equal(both.refDb, 'several');
});

test('clusters as the unit carry their centrality and density', () => {
  // two triangles joined by one link: each cluster has 3 internal links and 1 external
  const kw = [['a', 'b'], ['b', 'c'], ['a', 'c'], ['x', 'y'], ['y', 'z'], ['x', 'z'], ['c', 'x']];
  const records = kw.map((k, i) => doc('K' + i, { kwAuthor: k }));
  const items = netOf(records, 'netCooc', 'kwAuthor', { normalize: 'none', minOcc: 1, minCluster: 1 });
  assert.equal(items.clusters.length, 2); assert.deepEqual(items.clusters.map((c) => [c.size, c.ext, c.dens]), [[3, 1, 1], [3, 1, 1]]);
  assert.ok(items.clusters.every((c) => items.nodes.some((n) => n.key === c.key)));                    // known by its first member
  const units = netOf(records, 'netCooc', 'kwAuthor', { normalize: 'none', minOcc: 1, minCluster: 1, unit: 'clusters' });
  assert.equal(units.aggregated, true); assert.deepEqual(units.nodes.map((n) => [n.members, n.ext, n.dens]), [[3, 1, 1], [3, 1, 1]]); assert.equal(units.links.length, 1);
  assert.equal(netOf(records, 'netCooc', 'kwAuthor', { minOcc: 1, aggregate: true }).aggregated, true); // views saved before the unit existed
});

/* ---------- pruning and what is behind a link ---------- */
test('Pathfinder keeps a link only when no other path between its ends is stronger', () => {
  // a triangle: the weakest side has a stronger way round and goes
  assert.deepEqual([...pathfinder(3, Int32Array.of(0, 1, 0), Int32Array.of(1, 2, 2), Float64Array.of(3, 2, 1))], [1, 1, 0]);
  // links that weigh the same are all kept, as each of them is in some maximum spanning tree
  assert.deepEqual([...pathfinder(3, Int32Array.of(0, 1, 0), Int32Array.of(1, 2, 2), Float64Array.of(1, 1, 1))], [1, 1, 1]);
  assert.deepEqual([...pathfinder(4, Int32Array.of(0, 1, 2, 3, 0), Int32Array.of(1, 2, 3, 0, 2), Float64Array.of(2, 2, 2, 2, 1))], [1, 1, 1, 1, 0]);
  assert.equal(pathfinder(0, new Int32Array(0), new Int32Array(0), new Float64Array(0)).length, 0);
  // against the definition, on the karate club with weights that repeat: the strength of the
  // best path between two nodes is the largest, over all paths, of the weakest link of the path
  const ws = Float64Array.from(KARATE, (_, i) => 1 + ((i * 7) % 5)); const keep = pathfinder(n, src, dst, ws);
  const best = Array.from({ length: n }, () => new Float64Array(n));
  KARATE.forEach(([a, b], i) => { best[a][b] = best[b][a] = ws[i]; });
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const via = Math.min(best[i][k], best[k][j]); if (via > best[i][j]) best[i][j] = via; }
  KARATE.forEach(([a, b], i) => assert.equal(keep[i], ws[i] >= best[a][b] ? 1 : 0, `link ${a}-${b}`));
  const kept = [...keep.keys()].filter((i) => keep[i]);
  assert.ok(kept.length < KARATE.length && kept.length >= n - 1);
  assert.equal(components(n, Int32Array.from(kept, (i) => src[i]), Int32Array.from(kept, (i) => dst[i])).count, 1);   // nothing is cut off
});

test('the pruned links of a network come from the strengths it works with', () => {
  // a triangle of keywords seen 3, 2 and 1 times together, and a pair apart
  const kw = [['a', 'b'], ['a', 'b'], ['a', 'b'], ['b', 'c'], ['b', 'c'], ['a', 'c'], ['x', 'y']];
  const records = kw.map((k, i) => doc('K' + i, { kwAuthor: k }));
  const net = netOf(records, 'netCooc', 'kwAuthor', { normalize: 'none', minOcc: 1, minCluster: 1 });
  const pair = (l) => [net.nodes[l.s].key, net.nodes[l.t].key].sort().join('');
  assert.deepEqual(net.links.map(pair).sort(), ['ab', 'ac', 'bc', 'xy']); assert.equal(net.pruned, null);
  // pruning changes the network: what is left is what gets clustered, laid out and measured
  const pf = netOf(records, 'netCooc', 'kwAuthor', { normalize: 'none', minOcc: 1, minCluster: 1, prune: 'pathfinder' });
  const pairOf = (n2) => (l) => [n2.nodes[l.s].key, n2.nodes[l.t].key].sort().join('');
  assert.deepEqual(pf.links.map(pairOf(pf)).sort(), ['ab', 'bc', 'xy']);
  assert.deepEqual(pf.pruned, { kind: 'pathfinder', kept: 3, of: 4 }); assert.equal(pf.base.links, 4);
  assert.equal(pf.nodes.length, net.nodes.length);                  // no node is cut off
  const deg = Object.fromEntries(pf.nodes.map((nd) => [nd.key, nd.degree])); assert.deepEqual([deg.a, deg.b, deg.c], [1, 2, 1]);   // centrality on what is left
  assert.equal(net.links.length, 4);                                // the network without pruning is untouched
});

test('the maximum spanning tree leaves one link fewer than nodes in each part', () => {
  // every link of a triangle weighs the same: Pathfinder keeps the three, the tree keeps two
  assert.deepEqual([...pathfinder(3, Int32Array.of(0, 1, 0), Int32Array.of(1, 2, 2), Float64Array.of(1, 1, 1))], [1, 1, 1]);
  assert.deepEqual([...spanningTree(3, Int32Array.of(0, 1, 0), Int32Array.of(1, 2, 2), Float64Array.of(1, 1, 1))], [1, 1, 0]);
  // among links of the same strength the one with more weight stays
  assert.deepEqual([...spanningTree(3, Int32Array.of(0, 1, 0), Int32Array.of(1, 2, 2), Float64Array.of(1, 1, 1), Float64Array.of(1, 5, 9))], [0, 1, 1]);
  // on the karate club: n − 1 links, everything still joined, and every one of them is in the Pathfinder network
  const ws = Float64Array.from(KARATE, (_, i) => 1 + ((i * 7) % 5)); const tree = spanningTree(n, src, dst, ws); const pfn = pathfinder(n, src, dst, ws);
  const kept = [...tree.keys()].filter((i) => tree[i]);
  assert.equal(kept.length, n - 1);
  assert.equal(components(n, Int32Array.from(kept, (i) => src[i]), Int32Array.from(kept, (i) => dst[i])).count, 1);
  for (const i of kept) assert.equal(pfn[i], 1);
  // its total strength is the largest a spanning tree can have: no link left out could replace a weaker one on its path
  const total = kept.reduce((a, i) => a + ws[i], 0); const sorted = [...ws].sort((a, b) => b - a);
  assert.ok(total <= sorted.slice(0, n - 1).reduce((a, b) => a + b, 0));
  const netRecords = [['a', 'b'], ['a', 'b'], ['b', 'c'], ['a', 'c'], ['c', 'd']].map((k, i) => doc('T' + i, { kwAuthor: k }));
  const t = netOf(netRecords, 'netCooc', 'kwAuthor', { normalize: 'none', minOcc: 1, minCluster: 1, prune: 'mst' });
  assert.equal(t.links.length, t.nodes.length - 1); assert.equal(t.pruned.kind, 'mst');
});

test('what is behind a link is read again from the records', () => {
  const ctxOf = (records) => ({ ws: { dataVersion: Math.random() }, records, lang: 'en', citeOrder: ['wos', 'scopus', 'openalex'] });
  const build = (records, type, level, opts = {}) => { const view = { id: 'v' + Math.random(), type, level, filters: {}, opts: { maxNodes: 150, starts: 3, ...opts } }; const ctx = ctxOf(records); const net = computeNetwork(view, ctx);
    return { net, ev: (a, b) => { const l = net.links.find((x) => [net.nodes[x.s].key, net.nodes[x.t].key].sort().join('|') === [a, b].sort().join('|')); return l ? linkEvidence(view, ctx, net, l) : null; } }; };
  // co-authorship: the documents the two sign together, newest first
  const papers = [doc('P1', { year: 2019, authors: ['Ana, A.', 'Blas, B.'] }), doc('P2', { year: 2021, authors: ['Ana, A.', 'Blas, B.', 'Carla, C.'] }), doc('P3', { authors: ['Carla, C.'] })];
  const co = build(papers, 'netCollab', 'authors', { minOcc: 1 }).ev('Ana, A.', 'Blas, B.');
  assert.equal(co.kind, 'docs'); assert.deepEqual(co.rows.map((r) => r.id), ['P2', 'P1']); assert.equal(co.weight, 2); assert.equal(co.rows[0].by, 'Ana et al.');
  // keywords: folded forms meet, excluded terms do not count
  const words = [doc('W1', { kwAuthor: ['Open Access', 'Altmetrics'] }), doc('W2', { kwAuthor: ['open access', 'altmetrics', 'twitter'] }), doc('W3', { kwAuthor: ['twitter'] })];
  assert.deepEqual(build(words, 'netCooc', 'kwAuthor', { minOcc: 1 }).ev('open access', 'altmetrics').rows.map((r) => r.id).sort(), ['W1', 'W2']);
  // direct citation: the document that cites, then the one cited
  const cites = [doc('A', { doi: '10.1/a', idOpenalex: 'W1', year: 2018 }), doc('B', { year: 2020, refs: { openalex: ['W1'] } })];
  const dc = build(cites, 'netCitation', null).ev('A', 'B');
  assert.equal(dc.kind, 'citation'); assert.deepEqual(dc.rows.map((r) => r.id), ['B', 'A']); assert.equal(dc.directed, true);
  // co-citation: the documents that cite the two references
  const refs = (...ids) => ({ openalex: ids.map((i) => 'W' + i) });
  const citing = [doc('C1', { refs: refs(10, 11) }), doc('C2', { refs: refs(10, 11, 12) }), doc('C3', { refs: refs(11, 12) })];
  const cc = build(citing, 'netCocit', 'refs', { minOcc: 1 }).ev('W10', 'W11');
  assert.equal(cc.kind, 'docs'); assert.deepEqual(cc.rows.map((r) => r.id).sort(), ['C1', 'C2']);
  // coupling: the references in common, and for units the pairs of documents that share each one
  const coupled = [doc('P', { authors: ['Ana, A.', 'Blas, B.'], refs: refs(1, 2, 3, 4) }), doc('Q', { authors: ['Ana, A.'], refs: refs(1, 2, 9) }), doc('R', { authors: ['Carla, C.'], refs: refs(2, 3, 4, 8) })];
  const bd = build(coupled, 'netCoupling', 'documents', { normalize: 'none' });
  assert.deepEqual(bd.ev('P', 'R').rows, [{ label: 'W2', n: 1 }, { label: 'W3', n: 1 }, { label: 'W4', n: 1 }]);
  const ba = build(coupled, 'netCoupling', 'authors', { normalize: 'none', minOcc: 1 });
  const ac = ba.ev('ana, a.', 'carla, c.') || ba.ev('Ana, A.', 'Carla, C.');
  assert.equal(ac.kind, 'refs'); assert.equal(ac.rows.reduce((t, r) => t + r.n, 0), ac.weight);         // the pairs add up to the weight of the link
  assert.deepEqual(ac.rows[0], { label: 'W2', n: 2 });
  const ab = ba.ev('ana, a.', 'blas, b.') || ba.ev('Ana, A.', 'Blas, B.');
  assert.equal(ab.rows.reduce((t, r) => t + r.n, 0), 2);            // the paper they share is not coupled with itself
  // between two clusters: the links of their items
  const kw = [['a', 'b'], ['b', 'c'], ['a', 'c'], ['x', 'y'], ['y', 'z'], ['x', 'z'], ['c', 'x']];
  const cl = build(kw.map((k, i) => doc('K' + i, { kwAuthor: k })), 'netCooc', 'kwAuthor', { normalize: 'none', minOcc: 1, minCluster: 1, unit: 'clusters' });
  const between = linkEvidence({ type: 'netCooc', level: 'kwAuthor', opts: { unit: 'clusters' } }, ctxOf([]), cl.net, cl.net.links[0]);
  assert.equal(between.kind, 'pairs'); assert.equal(between.clusters, true); assert.deepEqual(between.rows.map((r) => [r.a, r.b].sort().join('')), ['cx']);
});
