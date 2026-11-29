// Tests of the gender inference with a tiny synthetic dictionary (the real one is not read).
//   node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';

const G = await import('../app/js/data/gender.js');
const { buildEntities, timeSeries, levelCoverage, recordValues } = await import('../app/js/data/entities.js');
const { newWorkspace, setGender, setAuthorGender, clearGender } = await import('../app/js/data/workspace.js');

// Same format as app/vendor/gender/<bucket>.dat: <chr(48 + shared prefix)><suffix>\t<value>
const DICT = {
  a: ['0andrea\tESF99 ITM97', '2na\tF'].join('\n'),
  j: ['0juan\tM', '4 carlos\tM'].join('\n'),
  k: ['0kim\tKRM60 USF85'].join('\n'),
  m: ['0maria\tF', '5 jose\tESF98', '3ta\tINF92'].join('\n'),
};
G.setDictLoader(async (b) => DICT[b] || '');

const rec = (id, year, authors, countries) => ({ id, year, authors, countries, institutions: [], db: ['wos'], title: 't' + id });
const records = () => [
  rec(1, 2020, ['Rossi, Andrea', 'García, María José'], ['IT', 'ES']),
  rec(2, 2020, ['Rossi, Andrea'], ['IT']),
  rec(3, 2021, ['López, Andrea', 'Pérez, Juan Carlos', 'Smith, A. B.'], ['ES']),
  rec(4, 2021, ['Kim, J-H', 'Nowak, Zbyszko', 'Park, Kim'], ['KR']),
];
const workspace = () => { const ws = newWorkspace('project', 't'); ws.records = records(); return ws; };

test('given names are separated from initials', () => {
  assert.deepEqual(G.givenOf('García, María José'), { full: 'maria jose', first: 'maria', display: 'María José' });
  assert.equal(G.givenOf('Pérez, Juan C.').full, 'juan');
  for (const a of ['Smith, A. B.', 'Smith, AB', 'Kim, J-H', 'Kim, J.-H.', 'Smith, A', 'Smith']) assert.equal(G.givenOf(a), null, a);
});

test('the dictionary is read and decisions respect country and threshold', async () => {
  const d = await G.lookupNames(['andrea', 'anna', 'juan carlos', 'maria jose', 'marta', 'kim', 'zzz']);
  assert.deepEqual(d.get('anna'), { all: 'F' }); assert.deepEqual(d.get('juan carlos'), { all: 'M' });
  assert.deepEqual(d.get('maria jose'), { by: { ES: ['F', 0.98] } }); assert.ok(d.get('marta')); assert.equal(d.get('zzz'), undefined);
  assert.equal(G.decide(d.get('andrea'), 'ES').g, 'F'); assert.equal(G.decide(d.get('andrea'), 'IT').g, 'M');
  assert.equal(G.decide(d.get('andrea'), 'DE').g, 'U');                    // unknown country: pooled, ambiguous
  assert.equal(G.decide(d.get('kim'), 'US').g, 'U');                       // 0.85 < 0.90
  assert.equal(G.decide(d.get('kim'), 'US', 0.8).g, 'F');
  assert.equal(G.decide(undefined, 'ES'), null);
});

test('inference over a workspace: country, initials, unknown names and manual values', async () => {
  const ws = workspace();
  const { map, stats } = await G.inferGender(ws);
  assert.equal(map['Rossi, Andrea'].g, 'M'); assert.equal(map['López, Andrea'].g, 'F'); assert.equal(map['García, María José'].g, 'F');
  assert.equal(map['Pérez, Juan Carlos'].g, 'M');
  assert.deepEqual([map['Smith, A. B.'].s, map['Kim, J-H'].s, map['Nowak, Zbyszko'].s, map['Park, Kim'].s], ['i', 'i', 'n', 'a']);
  assert.deepEqual(stats.authors, { F: 2, M: 2, U: 4 }); assert.deepEqual(stats.ships, { F: 2, M: 3, U: 4 });
  setGender(ws, map, { tau: 0.9, useCountry: true, fallback: 'none' });
  assert.deepEqual(ws.records[0].gAuthors, ['M', 'F']);
  setAuthorGender(ws, 'Nowak, Zbyszko', 'M');
  const again = await G.inferGender(ws); assert.deepEqual(again.map['Nowak, Zbyszko'], { g: 'M', p: 1, s: 'm' });  // kept
  const noCountry = await G.inferGender(ws, { useCountry: false }); assert.equal(noCountry.map['Rossi, Andrea'].g, 'U');
  clearGender(ws); assert.equal(ws.records[0].gAuthors, undefined);
});

test('genderize.io fallback sends given names only and respects the threshold', async () => {
  const ws = workspace(); const urls = []; const real = globalThis.fetch;
  globalThis.fetch = async (url) => { urls.push(String(url)); const u = new URL(url);
    return new Response(JSON.stringify(u.searchParams.getAll('name[]').map((name) => ({ name, gender: name === 'zbyszko' ? 'male' : 'female', probability: name === 'zbyszko' ? 0.97 : 0.7, count: 300 }))), { status: 200, headers: { 'content-type': 'application/json' } }); };
  try {
    const { map, asked, error } = await G.inferGender(ws, { fallback: 'genderize', apiKey: 'k' });
    assert.equal(error, null); assert.equal(asked, 2);
    assert.deepEqual(map['Nowak, Zbyszko'], { g: 'M', p: 0.97, s: 'z' }); assert.equal(map['Park, Kim'].g, 'U');   // 0.70 < 0.90
    assert.ok(urls.every((u) => u.startsWith('https://api.genderize.io?') && u.includes('country_id=KR') && u.includes('apikey=k')));
    assert.ok(urls.every((u) => !/nowak|park|rossi|garcia/i.test(u)));                                            // no surnames leave
  } finally { globalThis.fetch = real; }
});

test('gender indicators, levels and team composition', async () => {
  const ws = workspace(); const { map } = await G.inferGender(ws); setGender(ws, map, { tau: 0.9, useCountry: true, fallback: 'none' });
  assert.deepEqual([G.teamOf(['F', 'F']), G.teamOf(['F', 'M', 'U']), G.teamOf(['M']), G.teamOf(['M', 'U']), G.teamOf([])], ['W', 'X', 'N', 'U', 'U']);
  const es = buildEntities(ws.records, 'countries').find((c) => c.key === 'ES');
  assert.equal(es.wShare, 2 / 4); assert.equal(es.gUnknown, 1 / 5);          // docs 1 and 3: F F / M M, one undetermined
  const authors = buildEntities(ws.records, 'authors', { genderMap: ws.gender });
  assert.equal(authors.find((a) => a.key === 'Rossi, Andrea').gender, 'M'); assert.equal(authors.find((a) => a.key === 'Smith, A. B.').gender, 'U');
  assert.deepEqual(recordValues(ws.records[0], 'firstGender'), ['M']); assert.deepEqual(recordValues(ws.records[0], 'teamGender'), ['X']);
  assert.deepEqual(recordValues(ws.records[1], 'lastGender'), []);            // single author: no "last"
  assert.equal(levelCoverage(ws.records, 'gender'), 3 / 4);                   // record 4 has nobody determined
  const ts = timeSeries(ws.records, { measure: 'wShare' }); assert.deepEqual(ts.years, [2020, 2021]);
  assert.deepEqual(ts.series[0].values, [1 / 3, 1 / 2]);                      // pooled authorships per year
  const byFirst = timeSeries(ws.records, { measure: 'docs', split: 'firstGender' });
  assert.deepEqual(byFirst.series.map((s) => s.key), ['F', 'M', 'U']);        // women first, undetermined last
});
