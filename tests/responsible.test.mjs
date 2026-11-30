// Tests of the responsible-use layer: the retired h-index, the checks on a view (people, raw
// citations) and the method note that goes with a figure.
//   node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { initCountries } = await import('../app/js/data/countries.js');
initCountries(JSON.parse(readFileSync(root + 'app/vendor/countries.json', 'utf8')));
const { parseFile } = await import('../app/js/data/parsers.js');
const { newWorkspace, importBatch } = await import('../app/js/data/workspace.js');
const { buildEntities, MEASURES, DOC_MEASURES, RETIRED } = await import('../app/js/data/entities.js');
const { TYPES, newView, profile } = await import('../app/js/viz/catalog.js');
const R = await import('../app/js/data/responsible.js');
const { methodNote } = await import('../app/js/viz/methodnote.js');

const SCOPUS = ['"Authors","Author full names","Title","Year","Source title","Cited by","DOI","Affiliations","Abstract","Author Keywords","Index Keywords","References","Document Type","Open Access","EID"',
  '"Garcia J.; Smith A.","Garcia, Juan (1); Smith, Anna (2)","Mapping Open Science in Libraries","2021","Journal of Testing","15","10.1000/ABC1","University of Granada, Granada, Spain; Arizona State University, Tempe, United States","An abstract.","open science; libraries","","","Article","","2-s2.0-1"',
  '"Garcia J.","Garcia, Juan (1)","Another study of open science","2020","Journal of Testing","4","10.1000/abc2","University of Granada, Granada, Spain","","open science","","","Article","","2-s2.0-2"',
].join('\n');
function workspace() {
  const ws = newWorkspace('project', 'Test');
  importBatch(ws, [{ name: 'scopus.csv', ...parseFile('scopus.csv', SCOPUS) }]);
  return ws;
}

test('the h-index is gone, and a view saved with it gets an explanation', () => {
  assert.equal(MEASURES.h, undefined); assert.equal(DOC_MEASURES.h, undefined);
  assert.ok(RETIRED.h.es && RETIRED.h.en);
  const authors = buildEntities(workspace().records, 'authors');
  assert.ok(authors.length > 0); assert.ok(authors.every((e) => !('h' in e)));
  assert.ok(!newView('tableRank', profile(workspace().records)).opts.columns.includes('h'));
});

test('the statement is complete in both languages and honest about its gaps', () => {
  for (const p of R.PRINCIPLES) {
    assert.ok(p.asks.es && p.asks.en, p.ref); assert.ok(R.STATUS[p.status], p.ref);
    assert.ok(p.does || p.gap, p.ref);
    for (const k of ['does', 'gap']) if (p[k]) assert.ok(p[k].es && p[k].en, p.ref + ' ' + k);
    if (p.status !== 'yes') assert.ok(p.gap, p.ref + ' says what is left out');
  }
  assert.ok(R.PRINCIPLES.some((p) => p.status === 'no'), 'what is not covered is said');
  assert.deepEqual(Object.keys(R.USES), ['explore', 'study', 'report', 'assess']);
});

test('people and raw citations are recognised on a view', () => {
  const ws = workspace(); const p = profile(ws.records);
  const rank = newView('barRank', p); rank.level = 'authors'; rank.enc.x = 'cites';
  assert.ok(R.comparesPeople(rank)); assert.ok(R.comparesOnRawCites(rank));
  rank.level = 'countries'; assert.ok(!R.comparesPeople(rank)); assert.ok(R.comparesOnRawCites(rank));
  rank.enc.x = 'docs'; assert.ok(!R.comparesOnRawCites(rank));
  const hist = newView('histogram', p); assert.ok(!R.comparesOnRawCites(hist), 'single documents are not units being compared');
  const db = newView('dumbbell', p); db.level = 'authors'; assert.ok(!R.comparesOnRawCites(db), 'one database against another is the point of that chart');
  const line = newView('timeLine', p); line.enc = { y: 'cites', split: 'authors' }; assert.ok(R.comparesPeople(line) && R.comparesOnRawCites(line));
});

test('raw citations give way to normalised indicators where the slot accepts them', () => {
  const p = profile(workspace().records);
  const sc = newView('scatter', p); sc.level = 'institutions'; sc.enc = { x: 'cites', y: 'cpd', size: 'docs', color: null };
  assert.ok(R.useNormalised(sc, TYPES.scatter.slots, () => true));
  assert.deepEqual([sc.enc.x, sc.enc.y, sc.enc.size], ['fwci', 'top10', 'docs']);
  assert.ok(!R.comparesOnRawCites(sc));
  const no = newView('barRank', p); no.level = 'authors'; no.enc.x = 'cites';
  assert.ok(!R.useNormalised(no, TYPES.barRank.slots, () => false)); assert.equal(no.enc.x, 'cites');
  const tb = newView('tableRank', p); tb.level = 'authors';
  assert.ok(R.useNormalised(tb, TYPES.tableRank.slots, () => true));
  assert.deepEqual(tb.opts.columns.slice(0, 5), ['docs', 'cites', 'cpd', 'fwci', 'top10']);
  assert.ok(!R.comparesOnRawCites(tb), 'raw citations next to normalised ones are context');
});

test('the method note says where the data come from, what was counted and what limits it', () => {
  const ws = workspace(); ws.use = 'assess'; ws.question = '¿Cómo ha cambiado el campo?';
  const v = newView('barRank', profile(ws.records)); v.level = 'authors'; v.enc.x = 'cites';
  const now = new Date('2026-11-29T10:00:00Z');
  const es = methodNote(ws, v, { lang: 'es', version: '0.1.0', now });
  for (const s of ['# Ficha de método', 'scopus.csv', 'Scopus', 'Autores', 'Citas', '2 registros únicos', '¿Cómo ha cambiado el campo?', 'Apoyar una evaluación', 'Esta figura compara personas', 'no están normalizadas', '## Decisiones registradas', '## Uso responsable', 'DORA', 'CoARA', 'versión 0.1.0']) assert.ok(es.includes(s), s);
  assert.ok(!/undefined|\[object|NaN/.test(es));
  const en = methodNote(ws, v, { lang: 'en', version: '0.1.0', now });
  for (const s of ['# Method note', 'Authors', 'This figure compares people', 'Support an assessment', '## Responsible use', 'Version 0.1.0']) assert.ok(en.includes(s), s);
  assert.ok(!/undefined|\[object|NaN/.test(en));
  // a network adds its own parameters, with the algorithms cited
  const net = newView('netCollab', profile(ws.records));
  const nn = methodNote(ws, net, { lang: 'es', now, out: { net: { nodes: 2, links: 1, clusters: 1, modularity: 0, minOcc: 1 } } });
  for (const s of ['Leiden', 'Traag', 'VOS', 'Fuerza de asociación', 'Q = 0.000', '2 nodos y 1 enlaces']) assert.ok(nn.includes(s), s);
});
