// Tests of what is worked out on the records after import: active cleaning filters, the
// type of each column, self-citations, leadership indicators and the empty figure.
//   node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { initCountries } = await import('../app/js/data/countries.js');
initCountries(JSON.parse(readFileSync(root + 'app/vendor/countries.json', 'utf8')));
const { emptyRecord, normSourceType, guessSourceType, fillSourceType } = await import('../app/js/data/schema.js');
const { parseFile } = await import('../app/js/data/parsers.js');
const { newWorkspace, removeRecords, restoreRemoved, canRestore, activeCleaning, undoLast, addRules, touchData } = await import('../app/js/data/workspace.js');
const { kindOf, kindsFor, setKind, checkColumn, fixColumn } = await import('../app/js/data/coltypes.js');
const { selfCitations, annotateSelfCitations, refreshSelfCitations, clearSelfCitations } = await import('../app/js/data/selfcite.js');
const { buildEntities, MEASURES, DOC_MEASURES, DIMENSIONS } = await import('../app/js/data/entities.js');
const { newView, blankView, missingSlot, profile, TYPES } = await import('../app/js/viz/catalog.js');

const rec = (id, o = {}) => ({ ...emptyRecord(), id, db: ['openalex'], title: 'Title of ' + id, year: 2020, type: 'article', ...o });
function workspace(records) { const ws = newWorkspace('project', 'T'); ws.records = records; ws.nextId = records.length + 1; return ws; }

test('a removal stays listed as an active filter and can be taken away', () => {
  const ws = workspace([rec('a'), rec('b', { type: 'editorial' }), rec('c', { type: 'letter' }), rec('d', { year: 1990 })]);
  removeRecords(ws, ['b', 'c'], 'Tipos excluidos', 'Types excluded', 'types');
  removeRecords(ws, ['d'], 'Periodo acotado', 'Period bounded', 'period');
  let act = activeCleaning(ws);
  assert.deepEqual(act.map((x) => [x.kind, x.sub, x.n]), [['filter', 'types', 2], ['filter', 'period', 1]]);
  assert.equal(ws.records.length, 1);
  // the first filter is taken away while the second stays
  const id = act[0].id; assert.ok(canRestore(ws, id));
  assert.equal(restoreRemoved(ws, id), 2);
  assert.deepEqual(ws.records.map((r) => r.id).sort(), ['a', 'b', 'c']);
  act = activeCleaning(ws); assert.equal(act.length, 1); assert.equal(act[0].sub, 'period');
  // undo brings back the period filter only, and nothing is duplicated
  undoLast(ws);
  assert.deepEqual(ws.records.map((r) => r.id).sort(), ['a', 'b', 'c', 'd']); assert.equal(activeCleaning(ws).length, 0);
  assert.equal(undoLast(ws), null);
});

test('undoing a removal drops its filter, and rules are listed with their size', () => {
  const ws = workspace([rec('a', { authors: ['Smith, A.'] }), rec('b', { authors: ['Smith, Anna'] })]);
  removeRecords(ws, ['b'], 'Quitado', 'Removed');
  assert.equal(activeCleaning(ws).length, 1);
  undoLast(ws);
  assert.equal(activeCleaning(ws).length, 0); assert.deepEqual(ws.records.map((r) => r.id), ['a', 'b']);
  addRules(ws, 'authors', [['Smith, A.', 'Smith, Anna']]);
  assert.deepEqual(activeCleaning(ws).map((x) => [x.kind, x.field, x.n]), [['rules', 'authors', 1]]);
  // a filter saved by an earlier session has no records to give back
  ws.flags.cleaning = [{ id: 'old', kind: 'types', es: 'x', en: 'x', n: 3, at: '2026-01-01T00:00:00Z' }];
  assert.equal(canRestore(ws, 'old'), false); assert.equal(restoreRemoved(ws, 'old'), 0);
});

test('column types: what does not fit is found and mended, and it can be undone', () => {
  const ws = workspace([
    rec('a', { year: 2021, doi: '10.1000/abc', kwAuthor: ['open science', 'libraries'], countries: ['ES'] }),
    rec('b', { year: 3021, doi: 'https://doi.org/10.1000/XYZ.', kwAuthor: ['altmetrics; twitter | social media'], countries: ['ES', 'ZZ'] }),
    rec('c', { year: null, doi: 'not a doi', kwAuthor: [], citesWos: '12' }),
  ]);
  assert.equal(kindOf(ws, 'year'), 'time'); assert.equal(kindOf(ws, 'countries'), 'geo'); assert.equal(kindOf(ws, 'doi'), 'id'); assert.equal(kindOf(ws, 'kwAuthor'), 'list');
  assert.deepEqual(kindsFor('publisher'), ['text', 'cat']); assert.deepEqual(kindsFor('year'), ['time']);
  setKind(ws, 'publisher', 'cat'); assert.equal(kindOf(ws, 'publisher'), 'cat'); setKind(ws, 'publisher', 'text'); assert.equal(ws.settings.kinds.publisher, undefined);
  const y = checkColumn(ws.records, 'year', 2026); assert.deepEqual([y.filled, y.empty, y.bad], [2, 1, ['b']]); assert.ok(y.fix);
  assert.deepEqual(checkColumn(ws.records, 'kwAuthor').bad, ['b']);
  assert.deepEqual(checkColumn(ws.records, 'countries').bad, ['b']); assert.equal(checkColumn(ws.records, 'countries').fix, null);
  assert.deepEqual(checkColumn(ws.records, 'doi').bad, ['b', 'c']);
  assert.deepEqual(checkColumn(ws.records, 'citesWos').bad, ['c']);
  assert.equal(fixColumn(ws, 'kwAuthor'), 1); assert.deepEqual(ws.records[1].kwAuthor, ['altmetrics', 'twitter', 'social media']);
  assert.equal(fixColumn(ws, 'doi'), 2); assert.equal(ws.records[1].doi, '10.1000/xyz'); assert.equal(ws.records[2].doi, '');
  assert.equal(fixColumn(ws, 'citesWos'), 1); assert.equal(ws.records[2].citesWos, 12);
  assert.equal(fixColumn(ws, 'year'), 1); assert.equal(ws.records[1].year, null);
  assert.equal(fixColumn(ws, 'year'), 0);
  undoLast(ws); assert.equal(ws.records[1].year, 3021);
});

test('self-citations are read against the total citations, with a criterion that can change', () => {
  const ws = workspace([
    rec('a', { idOpenalex: 'W1', authors: ['García, Juan', 'Smith, Anna'], institutions: ['UGR'], source: 'Journal A', citesOpenalex: 10 }),
    rec('b', { idOpenalex: 'W2', authors: ['Smith, Anna'], institutions: ['ASU'], source: 'Journal B', citesOpenalex: 0, refs: { openalex: ['W1', 'W9'] } }),   // b → a, shared author
    rec('c', { idOpenalex: 'W3', authors: ['Lee, Min'], institutions: ['UGR'], source: 'Journal A', refs: { openalex: ['W1', 'W2'] } }),                    // c → a and c → b, no shared author
    rec('d', { idOpenalex: 'W4', authors: ['GARCIA, JUAN'], institutions: [], source: 'Journal C', refs: { openalex: ['W1', 'W4'] } }),                     // d → a, same name in another case and without accent
  ]);
  const s = selfCitations(ws.records);
  assert.equal(s.pairs, 4); assert.equal(s.self, 2); assert.equal(s.cited, 2);
  assert.deepEqual([...s.citesIn], [3, 1, 0, 0]); assert.deepEqual([...s.selfIn], [2, 0, 0, 0]);
  // other criteria over the same links
  assert.equal(selfCitations(ws.records, 0, 'set').self, 4);
  assert.deepEqual([...selfCitations(ws.records, 0, 'institutions').selfIn], [1, 0, 0, 0]);   // only c → a shares UGR
  assert.deepEqual([...selfCitations(ws.records, 0, 'source').selfIn], [1, 0, 0, 0]);         // only c → a sits in the same journal
  const info = annotateSelfCitations(ws);
  assert.equal(info.by, 'authors'); assert.equal(info.stale, false); assert.equal(ws.records[0].citesIn, 3); assert.equal(ws.records[0].selfIn, 2);
  // totals come from the documents with a citation count: a has 10, b has 0 but one is seen, c and d have none
  assert.deepEqual([info.counted, info.total, info.inside, info.self], [2, 11, 4, 2]);
  const docs = buildEntities(ws.records, 'documents');
  assert.equal(docs[0].selfShare, 2 / 10); assert.equal(docs[1].selfShare, 0); assert.equal(docs[2].selfShare, null);
  const anna = buildEntities(ws.records, 'authors').find((e) => e.key === 'Smith, Anna');
  assert.equal(anna.citesIn, 4); assert.equal(anna.selfShare, 2 / 11);
  // the whole dataset as the unit: every citation seen is its own
  const whole = annotateSelfCitations(ws, 'set'); assert.deepEqual([whole.by, whole.self, whole.total], ['set', 4, 11]);
  assert.equal(buildEntities(ws.records, 'documents')[0].selfShare, 3 / 10);
  // a change in the data marks the count as out of date, and it is brought up to date with the same criterion
  ws.records = ws.records.filter((r) => r.id !== 'd'); touchData(ws);
  assert.equal(ws.selfInfo.stale, true);
  refreshSelfCitations(ws); assert.equal(ws.selfInfo.stale, false); assert.equal(ws.selfInfo.by, 'set'); assert.equal(ws.records[0].citesIn, 2); assert.equal(ws.records[0].selfIn, 2);
  clearSelfCitations(ws); assert.equal(ws.selfInfo, null); assert.equal(ws.records[0].citesIn, undefined);
  assert.equal(profile(ws.records).self, 0);
});

test('source type: read from the database or told from the record', () => {
  assert.equal(normSourceType('repository'), 'repository'); assert.equal(normSourceType('ebook platform'), 'ebook'); assert.equal(normSourceType('book series'), 'bookSeries'); assert.equal(normSourceType('Journal'), 'journal'); assert.equal(normSourceType(''), '');
  assert.equal(guessSourceType({ source: 'Zenodo (CERN European Organization for Nuclear Research)', type: 'article' }), 'repository');
  assert.equal(guessSourceType({ source: 'Scientometrics', type: 'article' }), 'journal');
  assert.equal(guessSourceType({ source: 'Proceedings of ISSI', type: 'proceedings' }), 'conference');
  assert.equal(guessSourceType({ source: '', type: 'article' }), '');
  const r = fillSourceType({ source: 'arXiv', type: 'preprint', sourceType: '' }); assert.equal(r.sourceType, 'repository'); assert.equal(r.x.stGuess, true);
  assert.equal(fillSourceType({ source: 'arXiv', type: 'preprint', sourceType: 'journal' }).x, undefined);
  const wos = parseFile('wos.txt', 'PT\tAU\tTI\tSO\tDT\tPY\tUT\nJ\tGarcia, J\tA title for the test\tJOURNAL OF TESTING\tArticle\t2021\tWOS:1\nC\tGarcia, J\tAnother title for the test\tPROCEEDINGS OF TEST\tProceedings Paper\t2020\tWOS:2\n');
  assert.deepEqual(wos.records.map((x) => x.sourceType), ['journal', 'conference']); assert.equal(wos.records[0].x?.stGuess, undefined);
  assert.equal(buildEntities([rec('a', { sourceType: 'repository' }), rec('b', { sourceType: 'repository' }), rec('c', { sourceType: 'journal' })], 'sourceTypes', { lang: 'es' })[0].name, 'Repositorio');
});

test('leadership: documents signed in first place, for authors only', () => {
  const recs = [rec('a', { authors: ['García, Juan', 'Smith, Anna'], institutions: ['UGR'] }), rec('b', { authors: ['Smith, Anna', 'García, Juan'], institutions: ['UGR'] }), rec('c', { authors: ['Smith, Anna'] })];
  const au = buildEntities(recs, 'authors'); const by = Object.fromEntries(au.map((e) => [e.key, e]));
  assert.equal(by['Smith, Anna'].firstDocs, 2); assert.equal(by['Smith, Anna'].firstShare, 2 / 3); assert.equal(by['García, Juan'].firstDocs, 1);
  assert.equal(buildEntities(recs, 'institutions')[0].firstShare, null);
});

test('every indicator belongs to a dimension', () => {
  for (const [id, m] of [...Object.entries(MEASURES), ...Object.entries(DOC_MEASURES)]) assert.ok(DIMENSIONS[m.dim], id + ' has no dimension');
  assert.deepEqual(Object.keys(DIMENSIONS), ['output', 'impact', 'collab', 'social', 'open', 'lead', 'gender']);
});

test('a new figure starts empty and keeps what was proposed aside', () => {
  const p = profile([rec('a', { authors: ['García, Juan'], citesOpenalex: 3 })]);
  const full = newView('scatter', p); assert.equal(full.enc.x, 'docs');
  const v = blankView(newView('scatter', p));
  assert.equal(v.level, null); assert.deepEqual(v.enc, { x: null, y: null, size: null, color: null }); assert.equal(v.proposal.enc.x, 'docs');
  assert.equal(missingSlot(v).kind, 'level');
  for (const id of Object.keys(TYPES)) { const b = blankView(newView(id, p)); for (const s of TYPES[id].slots) assert.ok(s.kind === 'level' ? b.level == null : b.enc[s.id] == null, id); }
});
