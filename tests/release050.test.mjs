// What version 0.5.0 added or changed in the data layer: files read in pieces, years gathered
// in periods, hybrid open access, the retracted papers of Scopus, problems in groups, counting
// units without building them, documents left out of a network and the search of OpenAlex with
// conditions that include, add up or leave out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { initCountries } = await import('../app/js/data/countries.js');
initCountries(JSON.parse(readFileSync(root + 'app/vendor/countries.json', 'utf8')));
const P = await import('../app/js/data/parsers.js');
const { emptyRecord, normOa } = await import('../app/js/data/schema.js');
const { timeSeries, buildEntities, countUnits, LEVELS } = await import('../app/js/data/entities.js');
const { newWorkspace, importBatch } = await import('../app/js/data/workspace.js');
const { findIssues, ISSUE_GROUPS } = await import('../app/js/data/issues.js');
const { computeNetwork, MAX_PER_DOC } = await import('../app/js/net/build.js');
const S = await import('../app/js/data/strategy.js');
const OA = await import('../app/js/data/openalex-api.js');

const doc = (id, over = {}) => ({ ...emptyRecord(), id, db: ['wos'], title: 'T ' + id, ...over });
const enc = (text) => new TextEncoder().encode(text);

const SCOPUS = ['"Authors","Author full names","Title","Year","Source title","Cited by","DOI","Affiliations","Author Keywords","References","Document Type","Open Access","EID"',
  '"Pérez J.; Ruiz A.","Pérez, Juana (1); Ruiz, Ana (2)","A first paper, with a comma; and a semicolon",2020,"Journal of Tests",5,"10.1/a","Univ A, Granada, Spain; Univ B, Paris, France","open science; ""quoted"" keyword","Smith J., A cited work, Journal, 1, pp. 1-2, (2001); Lee K., Another, Journal, 2, (2002)","Article","All Open Access; Green Open Access; Hybrid Gold Open Access","2-s2.0-1"',
  '"Ruiz A.","Ruiz, Ana (2)","A second paper\nwith a line break inside its title",2021,"Journal of Tests",0,"10.1/b","Univ B, Paris, France","open science","","Retracted","","2-s2.0-2"',
  '"López M.","López, María (3)","Tercer artículo, con acentos y eñes: año, niño",2021,"Revista de Pruebas",2,"","Univ C, Lima, Peru","ciencia abierta","","Review","All Open Access; Gold Open Access","2-s2.0-3"'].join('\r\n') + '\r\n';

// a file large enough to be read in several pieces (the first one is never under 64 KB, to tell the format)
const [HEAD, ...ROWS] = SCOPUS.trimEnd().split('\r\n');
const BIG = [HEAD, ...Array.from({ length: 1200 }, (_, i) => ROWS[i % 3].replace(/2-s2\.0-\d/, '2-s2.0-' + (100 + i)).replace(/10\.1\/[ab]/, '10.1/x' + i).replace('paper', 'paper número ' + i + ' ñ'))].join('\r\n') + '\r\n';

test('a file read in pieces gives the same records as the file read whole, whatever the size of the pieces', async () => {
  const whole = P.parseFile('scopus.csv', BIG); assert.equal(whole.db, 'scopus'); assert.equal(whole.records.length, 1200);
  const bytes = enc(BIG); assert.ok(bytes.length > 3 * 65536);
  for (const piece of [65536, 70001, 99991, 131072, 1 << 20]) {
    const got = await P.parseSource(P.bytesSource('scopus.csv', bytes), { piece });
    assert.equal(got.format, whole.format); assert.equal(got.error, null); assert.deepEqual(got.records, whole.records, `pieces of ${piece} bytes`);
  }
  // a character of two bytes cut by the edge of a piece is put back together
  let at = 70000; while (bytes[at] !== 0xc3) at++;
  assert.deepEqual((await P.parseSource(P.bytesSource('scopus.csv', bytes), { piece: at + 1 })).records, whole.records);
  // the reading says how far it has got, and ends at the whole file
  const seen = []; await P.parseSource(P.bytesSource('scopus.csv', bytes), { piece: 65536, onProgress: (x) => seen.push(x) });
  assert.ok(seen.length > 2); assert.ok(seen.every((x, i) => i === 0 || x >= seen[i - 1])); assert.equal(seen.at(-1), 1);
  // a small file, and one that is not a table, go through the reader of their format
  assert.deepEqual((await P.parseSource(P.bytesSource('scopus.csv', enc(SCOPUS)))).records, P.parseFile('scopus.csv', SCOPUS).records);
  const ris = 'TY  - JOUR\nTI  - A title\nAU  - Doe, J.\nPY  - 2020\nER  - \n'; const r = await P.parseSource(P.bytesSource('x.ris', enc(ris)), { piece: 16 });
  assert.equal(r.records.length, 1); assert.equal(r.records[0].title, 'A title');
  const small = P.parseFile('scopus.csv', SCOPUS).records;
  assert.equal(small[0].title, 'A first paper, with a comma; and a semicolon'); assert.equal(small[1].title, 'A second paper with a line break inside its title');
});

test('Scopus: hybrid is not gold, a retracted paper is flagged, and what was read is kept', () => {
  const [a, b, c] = P.parseFile('scopus.csv', SCOPUS).records;
  assert.equal(a.oa, 'hybrid'); assert.equal(c.oa, 'gold'); assert.equal(b.oa, 'closed');
  assert.equal(normOa('All Open Access; Bronze Open Access; Green Open Access'), 'bronze'); assert.equal(normOa('All Open Access; Green Open Access'), 'green'); assert.equal(normOa('diamond'), 'diamond');
  assert.equal(b.type, 'correction'); assert.equal(b.x.retracted, true); assert.ok(!a.x.retracted);
  assert.deepEqual(a.authors, ['Pérez, Juana', 'Ruiz, Ana']); assert.deepEqual(a.countries, ['ES', 'FR']); assert.equal(a.citesScopus, 5); assert.equal(a.refs.scopus.length, 2);
  assert.deepEqual(a.kwAuthor, ['open science', '"quoted" keyword']); assert.equal(c.title, 'Tercer artículo, con acentos y eñes: año, niño');
  const ws = newWorkspace('project', 't'); importBatch(ws, [{ name: 'scopus.csv', db: 'scopus', format: 'scopus', records: [a, b, c] }]);
  assert.ok(findIssues(ws).some((i) => i.id === 'retracted' && i.n === 1));
});

test('years can be gathered in periods, and every document still counts once', () => {
  const recs = [2015, 2015, 2016, 2017, 2018, 2018, 2018, 2019, 2021].map((y, i) => doc('Y' + i, { year: y, citesWos: i }));
  const one = timeSeries(recs, { measure: 'docs' }); assert.deepEqual(one.years, [2015, 2016, 2017, 2018, 2019, 2020, 2021]); assert.deepEqual(one.series[0].values, [2, 1, 1, 3, 1, 0, 1]);
  const two = timeSeries(recs, { measure: 'docs', bin: 2 }); assert.deepEqual(two.years, ['2015–16', '2017–18', '2019–20', '2021']); assert.deepEqual(two.series[0].values, [3, 4, 1, 1]); assert.equal(two.bin, 2);
  const three = timeSeries(recs, { measure: 'docs', bin: 3 }); assert.deepEqual(three.years, ['2015–17', '2018–20', '2021']); assert.deepEqual(three.series[0].values, [4, 4, 1]);
  for (const t of [one, two, three]) assert.equal(t.series[0].values.reduce((a, b) => a + b, 0), recs.length);
  // an average over a period is the average of its documents, not of its years
  const cpd = timeSeries(recs, { measure: 'cpd', bin: 3, citeOrder: ['wos'] }); assert.equal(cpd.series[0].values[0], (0 + 1 + 2 + 3) / 4);
  const cum = timeSeries(recs, { measure: 'docs', bin: 2, cumulative: true }); assert.deepEqual(cum.series[0].values, [3, 7, 8, 9]);
});

test('units are counted without building them, and every level has its icon and its place in the wheel of colours', () => {
  const recs = [doc('A', { authors: ['Ana', 'Blas'], kwAuthor: ['Open Science', 'open science', 'Data'], source: 'J1', countries: ['ES', 'FR'] }), doc('B', { authors: ['Ana'], kwAuthor: ['data'], source: 'J2', countries: ['ES'] }), doc('C', { authors: [], source: 'J1' })];
  for (const level of ['authors', 'kwAuthor', 'sources', 'countries', 'years']) assert.equal(countUnits(recs, level), buildEntities(recs, level).length, level);
  assert.equal(countUnits(recs, 'kwAuthor'), 2); assert.equal(countUnits(recs, 'documents'), 3); assert.equal(countUnits(recs, 'nope'), 0);
  for (const [id, L] of Object.entries(LEVELS)) { assert.ok(L.icon, id); if (id !== 'documents') assert.ok(L.hue >= 0 && L.hue < 360, id + ' has a hue'); }
  const seen = new Map(); for (const [id, L] of Object.entries(LEVELS)) { if (L.hue == null) continue; assert.ok(!seen.has(L.hue), `${id} shares its hue with ${seen.get(L.hue)}`); seen.set(L.hue, id); }
});

test('problems come in groups, and the same question is not worked out twice', () => {
  const ws = newWorkspace('project', 't');
  importBatch(ws, [{ name: 'a', db: 'wos', format: 'wos', records: [doc('', { year: 2020, authors: ['García, J.'], type: 'article' }), doc('', { year: 2021, authors: ['García, Juan'], title: 'Otro', type: 'editorial' })] }]);
  const issues = findIssues(ws); assert.ok(issues.length > 2);
  const groups = new Set(ISSUE_GROUPS.map((g) => g.id)); for (const i of issues) assert.ok(groups.has(i.group), i.id + ' has a group');
  assert.equal(issues.find((i) => i.id === 'small').group, 'coverage'); assert.equal(issues.find((i) => i.id === 'missing-doi').group, 'missing');
  for (const g of ISSUE_GROUPS) assert.ok(g.label.es && g.label.en && g.text.es && g.text.en);
  assert.equal(findIssues(ws), issues);                       // kept while the data stay the same
  ws.records[0].year = null; ws.dataVersion++; assert.notEqual(findIssues(ws), issues);
});

test('a document with too many authors is left out of the network, and that is told', () => {
  const crowd = Array.from({ length: MAX_PER_DOC + 5 }, (_, i) => 'Author ' + i);
  const recs = [doc('H1', { authors: crowd }), doc('P1', { authors: ['Author 1', 'Author 2'] }), doc('P2', { authors: ['Author 1', 'Author 2', 'Author 3'] })];
  const ctx = { ws: { dataVersion: 1 }, records: recs, lang: 'en', citeOrder: ['wos'] };
  const view = (opts) => ({ id: 'v' + JSON.stringify(opts), type: 'netCollab', level: 'authors', filters: {}, opts: { maxNodes: 50, minOcc: 1, minCluster: 1, normalize: 'none', starts: 2, ...opts } });
  const net = computeNetwork(view({}), ctx); assert.equal(net.skipped, 1); assert.equal(net.cap, MAX_PER_DOC); assert.equal(net.nodes.length, 3);
  assert.equal(net.links.find((l) => [net.nodes[l.s].key, net.nodes[l.t].key].sort().join() === 'Author 1,Author 2').w, 2);
  const all = computeNetwork(view({ maxPerDoc: 1000 }), ctx); assert.equal(all.skipped, 0); assert.equal(all.nodes.length, 50);
});

test('an OpenAlex search joins kinds of condition, and within a kind includes, adds up or leaves out', () => {
  const A = { id: 'https://openalex.org/A1', name: 'a' }; const B = { id: 'A2', name: 'b' }; const J = { id: 'S9', name: 'j' }; const I1 = { id: 'I1' }; const I2 = { id: 'I2' };
  const f = (q) => OA.searchParams(q).filter;
  assert.equal(f({ authors: [A, B] }), 'authorships.author.id:A1|A2');
  assert.equal(f({ authors: [A, B], all: ['authors'] }), 'authorships.author.id:A1,authorships.author.id:A2');
  assert.equal(f({ authors: [A, { ...B, not: true }] }), 'authorships.author.id:A1,authorships.author.id:!A2');
  assert.equal(f({ authors: [A], sources: [J], institutions: [I1, I2], all: ['institutions'], yearFrom: 2020, yearTo: 2021 }), 'authorships.author.id:A1,primary_location.source.id:S9,authorships.institutions.id:I1,authorships.institutions.id:I2,publication_year:2020-2021');
  assert.equal(f({ topics: [{ id: 'T1' }], topicMain: true }), 'primary_topic.id:T1'); assert.equal(f({ topics: [{ id: 'T1' }] }), 'topics.id:T1');
  assert.deepEqual(OA.searchParams({ text: ' open science ', scope: 'title' }), { 'search.title': 'open science' });
  assert.ok(OA.hasQuery({ sources: [J] })); assert.ok(!OA.hasQuery({ sources: [{ ...J, not: true }] })); assert.ok(!OA.hasQuery({ text: ' ' }));
  const url = new URL(OA.webUrl({ text: '"open science" AND data', authors: [A] })); assert.equal(url.origin + url.pathname, 'https://openalex.org/works');
  assert.equal(url.searchParams.get('search.title_abstract_keywords'), '"open science" AND data'); assert.equal(url.searchParams.get('filter'), 'authorships.author.id:A1');
});

test('a topic says whether it is written in English, and other sources are offered with their limits', () => {
  assert.equal(S.topicLanguage('La colaboración entre universidades españolas en inteligencia artificial'), 'other');
  assert.equal(S.topicLanguage('The impact of open access on the citations of journals'), 'en');
  assert.equal(S.topicLanguage('L\'ús de la intel·ligència artificial a les biblioteques'), 'other'); assert.equal(S.topicLanguage(''), ''); assert.equal(S.topicLanguage('bibliometrics'), '');
  const st = S.searchStrategy([['open science', 'ciencia abierta'], ['libraries']]); const u = new URL(st.openalexUrl);
  assert.equal(u.searchParams.get('search.title_abstract_keywords'), st.openalex); assert.equal(st.openalex, '("open science" OR "ciencia abierta") AND libraries');
  assert.deepEqual(S.otherSources({ doc: 'articles', areas: ['hum'], exhaustive: false }), ['dialnet', 'scielo']);
  assert.deepEqual(S.otherSources({ doc: 'articles', areas: ['sci'], exhaustive: false }), []); assert.ok(S.otherSources({ doc: 'all', areas: [] }).includes('dimensions'));
  for (const id of ['dialnet', 'scielo', 'dimensions']) { const o = S.OTHER_SOURCES[id]; assert.ok(o.name && /^https:\/\//.test(o.url) && o.why.es && o.why.en); }
});
