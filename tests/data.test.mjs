// Tests of the data layer with small synthetic records (no real database exports).
//   node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { initCountries, countryCode } = await import('../app/js/data/countries.js');
initCountries(JSON.parse(readFileSync(root + 'app/vendor/countries.json', 'utf8')));
const { parseFile, invertName, joinScopusRefs } = await import('../app/js/data/parsers.js');
const { repairScopusRefs } = await import('../app/js/data/projectio.js');
const { parseRef } = await import('../app/js/net/build.js');
const { mergeRecords, findDuplicates, reprioritize } = await import('../app/js/data/merge.js');
const { newWorkspace, importBatch, addRules, undoLast, editCell, applyFilters, resetToImported, removeRecords } = await import('../app/js/data/workspace.js');
const { authorVariants, institutionVariants, keywordVariants } = await import('../app/js/data/clean.js');
const { buildEntities, timeSeries } = await import('../app/js/data/entities.js');
const { findIssues } = await import('../app/js/data/issues.js');

const WOS = ['PT\tAU\tAF\tTI\tSO\tLA\tDT\tDE\tID\tAB\tC1\tC3\tCR\tNR\tTC\tPY\tVL\tBP\tEP\tDI\tWC\tSC\tUT\tOA',
  'J\tGarcia, J; Smith, A\tGarcia, Juan; Smith, Anna\tMapping open science in libraries\tJOURNAL OF TESTING\tEnglish\tArticle\topen science; libraries\tIMPACT\tAn abstract.\t[Garcia, Juan] Univ Granada, Granada, Spain; [Smith, Anna] Arizona State Univ, Phoenix, AZ 85004 USA\tUniversity of Granada; Arizona State University\tDoe J, 2015, SCIENCE, V1, P5, DOI 10.1000/ref1; Roe R, 2018, NATURE, V2, P9\t2\t12\t2021\t5\t10\t20\t10.1000/abc1\tInformation Science\tInformation Science\tWOS:0001\tgold',
  'C\tGarcia, J\tGarcia, Juan\tA conference paper with a shared title here\tPROCEEDINGS OF TEST\tEnglish\tProceedings Paper\t\t\t\t[Garcia, Juan] Univ Granada, Granada, Spain\tUniversity of Granada\t\t0\t1\t2020\t\t\t\t\tInformation Science\tInformation Science\tWOS:0002\t',
].join('\n');
const SCOPUS = ['"Authors","Author full names","Title","Year","Source title","Cited by","DOI","Affiliations","Abstract","Author Keywords","Index Keywords","References","Document Type","Open Access","EID"',
  '"Garcia J.; Smith A.","Garcia, Juan (1); Smith, Anna (2)","Mapping Open Science in Libraries","2021","Journal of Testing","15","10.1000/ABC1","Department of X, University of Granada, Granada, Spain; School of Y, Arizona State University, Phoenix, United States","An abstract.","Open-Science; library","Humans","Doe J., A classic paper, Science, 1, 1, pp. 5-9, (2015)","Article","All Open Access; Gold Open Access","2-s2.0-1"',
  '"Garcia J.","Garcia, Juan (1)","A conference paper with a shared title here","2020","Proceedings of Test","2","","University of Granada, Granada, Spain","","","","","Conference paper","","2-s2.0-2"',
  '"Garcia J.","Garcia, Juan (1)","A conference paper with a shared title here","2021","Journal of Testing","4","10.1000/abc2","University of Granada, Granada, Spain","","","","","Article","","2-s2.0-3"',
].join('\n');
const OPENALEX = ['Title,Author,Year,Citation count,Source,Topic,Field,Keyword,Institution,Country,Open Access status,Cites,FWCI,DOI,Work ID,Type,Language',
  'Mapping open science in libraries,Juan García|Anna Smith,2021,20,Journal of Testing,Open science,Social Sciences,open science|libraries,Universidad de Granada|Arizona State University,ES|US,gold,W1|W2,1.5,https://doi.org/10.1000/abc1,W100,article,en',
  'An OpenAlex only dataset,Anna Smith,2022,0,Zenodo,Open science,Social Sciences,,Arizona State University,US,green,,,https://doi.org/10.5281/zenodo.1,W101,dataset,en',
].join('\n');

const parse = (name, text) => ({ name, ...parseFile(name, text) });

test('formats are detected and parsed into the unified schema', () => {
  const w = parse('wos.txt', WOS); const s = parse('scopus.csv', SCOPUS); const o = parse('openalex.csv', OPENALEX);
  assert.deepEqual([w.db, s.db, o.db], ['wos', 'scopus', 'openalex']);
  assert.equal(w.records.length, 2); assert.equal(s.records.length, 3); assert.equal(o.records.length, 2);
  const r = w.records[0];
  assert.equal(r.source, 'Journal of Testing'); assert.equal(r.type, 'article'); assert.deepEqual(r.countries, ['ES', 'US']);
  assert.deepEqual(r.authors, ['Garcia, Juan', 'Smith, Anna']); assert.equal(r.citesWos, 12); assert.equal(r.refs.wos.length, 2);
  assert.equal(s.records[0].doi, '10.1000/abc1'); assert.equal(s.records[0].oa, 'gold'); assert.deepEqual(s.records[0].institutions, ['University of Granada', 'Arizona State University']);
  assert.deepEqual(o.records[0].authors, ['García, Juan', 'Smith, Anna']); assert.equal(o.records[0].fwci, 1.5); assert.equal(o.records[0].idOpenalex, 'W100');
  assert.equal(parse('x.ris', 'TY  - JOUR\nAU  - Roe, R.\nTI  - A RIS record\nPY  - 2019\nJO  - Some Journal\nDO  - 10.1/x\nER  - \n').records[0].year, 2019);
  assert.equal(parse('x.bib', '@article{k, author = {Roe, R. and Doe, J.}, title = {A BibTeX record}, year = {2018}, journal = {Some Journal}}').records[0].authors.length, 2);
});

test('names and countries are normalised', () => {
  assert.equal(invertName('Wenceslao Arroyo-Machado'), 'Arroyo-Machado, Wenceslao');
  assert.equal(invertName('Rodrigo de la Fuente'), 'de la Fuente, Rodrigo');
  assert.equal(countryCode('Peoples R China'), 'CN'); assert.equal(countryCode('AZ 85004 USA'), 'US'); assert.equal(countryCode('España'), 'ES');
});

test('duplicates: DOI always merges; titles only across databases and for the same kind of work', () => {
  const w = parse('wos.txt', WOS).records; const s = parse('scopus.csv', SCOPUS).records; const o = parse('openalex.csv', OPENALEX).records;
  const m = mergeRecords([], [...w, ...s, ...o], { priority: ['wos', 'scopus', 'openalex'] });
  // article (3 dbs, by DOI) · proceedings (WoS+Scopus, by title) · journal version of the proceedings (Scopus) · dataset (OpenAlex)
  assert.equal(m.records.length, 4);
  assert.equal(m.stats.mergedDoi, 2); assert.equal(m.stats.mergedTitle, 1);
  const art = m.records.find((r) => r.doi === '10.1000/abc1');
  assert.deepEqual(art.db, ['wos', 'scopus', 'openalex']);
  assert.deepEqual([art.citesWos, art.citesScopus, art.citesOpenalex], [12, 15, 20]);   // all citation counts are kept
  assert.equal(art.prov.title, 'wos'); assert.equal(art.topic, 'Open science');
  assert.deepEqual(art.alt.openalex.institutions, ['Universidad de Granada', 'Arizona State University']); // alternative values are stored
  assert.equal(art.alt.openalex.authors, undefined);                                      // accent-only differences are not alternatives
  const proc = m.records.find((r) => r.type === 'proceedings'); assert.deepEqual(proc.db, ['wos', 'scopus']);
  assert.equal(findDuplicates(m.records).conflicts.length, 1);                            // proceedings vs. later article: flagged, not merged
  assert.equal(mergeRecords([], [...w, ...s, ...o], { useTitle: false }).records.length, 5);
  assert.ok(reprioritize(m.records, ['openalex', 'scopus', 'wos']) > 0);
  assert.deepEqual(m.records.find((r) => r.doi === '10.1000/abc1').institutions, ['Universidad de Granada', 'Arizona State University']);
});

test('workspace: import, rules, edits, undo and filters', () => {
  const ws = newWorkspace('project', 't');
  importBatch(ws, [parse('wos.txt', WOS), parse('scopus.csv', SCOPUS), parse('openalex.csv', OPENALEX)]);
  assert.equal(ws.records.length, 4); assert.equal(ws.log.length, 1);
  const variants = institutionVariants(ws.records);
  assert.ok(variants.length >= 0);
  const n = addRules(ws, 'institutions', [['University of Granada', 'Universidad de Granada']]);
  assert.ok(n >= 1); assert.ok(ws.records.every((r) => !r.institutions.includes('University of Granada')));
  undoLast(ws); assert.ok(ws.records.some((r) => r.institutions.includes('University of Granada')));
  const id = ws.records[0].id; assert.ok(editCell(ws, id, 'year', '2019')); assert.equal(ws.records[0].year, 2019); assert.equal(ws.records[0].prov.year, 'manual');
  assert.equal(applyFilters(ws.records, { yearFrom: 2021 }).length, 2);
  assert.ok(findIssues(ws).some((i) => i.id === 'small'));
});

test('variant detectors propose sensible groups', () => {
  const recs = [{ authors: ['García, Juan', 'Garcia, J.', 'Smith, Anna'], institutions: ['Univ Granada', 'University of Granada'], kwAuthor: ['open access', 'Open-Access', 'network'], kwIndex: ['networks'] },
    { authors: ['Frías, Esteban Romero', 'Romero Frías, Esteban'], institutions: ['Universidad de Granada'], kwAuthor: [], kwIndex: [] }];
  const au = authorVariants(recs); assert.equal(au.length, 2);
  assert.ok(au.some((g) => g.canonical === 'García, Juan'));
  assert.equal(institutionVariants(recs)[0].variants.length, 3);
  assert.ok(keywordVariants(recs, { field: 'kwAuthor' }).some((g) => g.variants.length === 2));
});

test('units, indicators and time series', () => {
  const ws = newWorkspace('project', 't');
  importBatch(ws, [parse('wos.txt', WOS), parse('scopus.csv', SCOPUS), parse('openalex.csv', OPENALEX)]);
  const authors = buildEntities(ws.records, 'authors', { citeOrder: ['wos', 'scopus', 'openalex'] });
  const garcia = authors.find((a) => a.name.startsWith('Garcia')); assert.equal(garcia.docs, 3);
  assert.equal(buildEntities(ws.records, 'countries', { lang: 'en' })[0].name, 'Spain');
  const ts = timeSeries(ws.records, { measure: 'docs' }); assert.deepEqual(ts.years, [2020, 2021, 2022]); assert.deepEqual(ts.series[0].values, [1, 2, 1]);
});

test('Scopus references stay whole although their authors are separated like the references', () => {
  const field = 'Adams J.; Gurney K.A.; Marshall S., Profiling citation impact: A new methodology, Scientometrics, 72, pp. 325-344, (2007); Alberts B., Impact factor distortions, Science, 340, (2013); San Francisco Declaration on Research Assessment, (2012); Li X.-Y.; van Eck N.J., A title, with a comma, Journal of Things, 5, 2, pp. 1-9, (2020)';
  const cut = field.split(/;\s*/); assert.equal(cut.length, 7);
  const whole = joinScopusRefs(cut);
  assert.equal(whole.length, 4); assert.equal(whole[0], 'Adams J.; Gurney K.A.; Marshall S., Profiling citation impact: A new methodology, Scientometrics, 72, pp. 325-344, (2007)');
  assert.deepEqual(joinScopusRefs(whole), whole);                   // doing it twice changes nothing
  const first = parseRef(whole[0], 'scopus'); assert.deepEqual([first.author, first.year, first.source, first.title], ['Adams J.', 2007, 'Scientometrics', 'Profiling citation impact: A new methodology']);
  assert.equal(parseRef(whole[3], 'scopus').source, 'Journal of Things'); assert.equal(parseRef('(2015)', 'scopus').key, '');
  // the reader
  const csv = ['"Authors","Title","Year","Source title","DOI","References","Document Type","EID"', `"Garcia J.","A paper","2021","Journal of Testing","10.1000/x1","${field}","Article","2-s2.0-9"`].join('\n');
  const r = parseFile('scopus.csv', csv).records[0]; assert.equal(r.refs.scopus.length, 4); assert.equal(r.nRefs, 4);
  // a project saved with the references cut by author is repaired on opening, and it says so
  const ws = newWorkspace('project', 'old'); ws.records = [{ ...r, id: 'R1', refs: { scopus: cut }, nRefs: 7 }, { ...r, id: 'R2', refs: { scopus: whole }, nRefs: 4 }]; ws.dirty = { meta: false, data: false, views: new Set() };
  assert.equal(repairScopusRefs(ws), 1); assert.deepEqual([ws.records[0].refs.scopus.length, ws.records[0].nRefs, ws.dirty.data, ws.log.length], [4, 4, true, 1]);
  assert.equal(repairScopusRefs(ws), 0);
});

test('figures of an import add up, and the same export imported again adds nothing', () => {
  const files = [parse('wos.txt', WOS), parse('scopus.csv', SCOPUS), parse('openalex.csv', OPENALEX)];
  const ws = newWorkspace('project', 'p'); const st = importBatch(ws, files);
  assert.equal(st.incoming, st.added + st.mergedId + st.mergedDoi + st.mergedTitle); assert.equal(st.after, ws.records.length); assert.equal(st.mergedId, 0);
  const before = ws.records.length; const noDoi = ws.records.filter((r) => !r.doi).length; assert.ok(noDoi > 0);
  // records without a DOI are known by the identifier of their database
  for (const f of files) {
    const again = importBatch(ws, [parse(f.name, { 'wos.txt': WOS, 'scopus.csv': SCOPUS, 'openalex.csv': OPENALEX }[f.name])]);
    assert.equal(again.added, 0, f.name); assert.equal(again.incoming, again.mergedId + again.mergedDoi + again.mergedTitle, f.name); assert.ok(again.mergedId > 0, f.name);
  }
  assert.equal(ws.records.length, before); assert.deepEqual(ws.records.map((r) => r.db.length).sort(), ws.records.map((r) => new Set(r.db).size).sort());
});

test('a project goes back to what was imported, and that can be undone', () => {
  const texts = { 'wos.txt': WOS, 'scopus.csv': SCOPUS, 'openalex.csv': OPENALEX };
  const ws = newWorkspace('project', 'p'); importBatch(ws, Object.keys(texts).map((n) => parse(n, texts[n])));
  const fresh = JSON.stringify(ws.records); const n = ws.records.length; const views = [{ id: 'v1' }]; ws.views = views;
  // cleaning, an edit, a removal and an inferred gender
  addRules(ws, 'authors', [['Smith, Anna', 'Smith, A.']]); editCell(ws, ws.records[0].id, 'title', 'Another title'); removeRecords(ws, [ws.records[1].id], 'Quitado', 'Removed');
  ws.gender = { 'Garcia, Juan': { g: 'M', p: 1, s: 'm' } }; ws.geo = { X: { lat: 1, lng: 2 } };
  const dirty = JSON.stringify(ws.records); assert.notEqual(dirty, fresh); assert.equal(ws.records.length, n - 1);
  const logged = ws.log.length; const again = Object.keys(texts).map((name) => ({ name, records: parse(name, texts[name]).records }));
  assert.equal(resetToImported(ws, again), n);
  assert.equal(JSON.stringify(ws.records), fresh);                 // same records, same identifiers
  assert.deepEqual([ws.rules, ws.gender, ws.geo, ws.genderInfo], [{}, {}, {}, null]);
  assert.equal(ws.views, views); assert.equal(ws.sources.length, 3); assert.equal(ws.log.length, logged + 1); assert.match(ws.log[ws.log.length - 1].es, /restablecido/);
  undoLast(ws); assert.deepEqual(ws.records.map((r) => [r.id, r.title, r.authors.join()]), JSON.parse(dirty).map((r) => [r.id, r.title, r.authors.join()])); assert.ok(ws.rules.authors); assert.ok(ws.gender['Garcia, Juan']);
});
