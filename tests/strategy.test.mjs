// From a topic to a search strategy, from what is needed to the sources to start from, and the
// parameters of an OpenAlex search.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const S = await import('../app/js/data/strategy.js');
const OA = await import('../app/js/data/openalex-api.js');

test('the concepts of a topic are the runs of words between stop words, and what is quoted', () => {
  assert.deepEqual(S.topicConcepts('El uso de la inteligencia artificial en las bibliotecas universitarias'), ['inteligencia artificial', 'bibliotecas universitarias']);
  assert.deepEqual(S.topicConcepts('Impact of open access on citations, "article processing charges"'), ['article processing charges', 'open access', 'citations']);
  assert.deepEqual(S.topicConcepts(''), []);
  assert.ok(S.topicConcepts('uno dos tres. cuatro cinco, seis siete; ocho nueve (diez once) doce trece / catorce quince').length <= 6);
});

test('a strategy joins the alternatives of a concept with OR and the concepts with AND, in the syntax of each database', () => {
  const st = S.searchStrategy([['inteligencia artificial', 'artificial intelligence', 'AI'], ['bibliotecas universitarias']]);
  assert.equal(st.boolean, '("inteligencia artificial" OR "artificial intelligence" OR AI) AND "bibliotecas universitarias"');
  assert.equal(st.wos, `TS=(${st.boolean})`); assert.equal(st.scopus, `TITLE-ABS-KEY(${st.boolean})`); assert.equal(st.openalex, st.boolean);
  assert.equal(S.searchStrategy([]), null); assert.equal(S.searchStrategy([[' ']]), null);
  assert.match(S.synonymsPrompt('tema', [['a', 'b']], 'es'), /1\. a, b/); assert.match(S.synonymsPrompt('topic', [['a']], 'en'), /Web of Science \(TS=\)/);
});

test('the sources advised follow the document type, the areas, the exhaustiveness and the access', () => {
  const r = (need) => { const x = S.recommendSources(need); for (const why of x.reasons) assert.ok(why.es && why.en); return [x.main.join('+'), x.extra.join('+')]; };
  assert.deepEqual(r({ doc: 'articles', areas: ['sci'] }), ['wos+scopus', '']);
  assert.deepEqual(r({ doc: 'articles', areas: ['soc'] }), ['wos+scopus', 'openalex']);
  assert.deepEqual(r({ doc: 'proceedings', areas: ['eng'] }), ['scopus+wos', 'openalex']);
  assert.deepEqual(r({ doc: 'books', areas: ['hum'] }), ['openalex', '']);
  assert.deepEqual(r({ doc: 'articles', areas: ['hum', 'soc'], exhaustive: true }), ['openalex', 'wos+scopus']);
  assert.deepEqual(r({ doc: 'articles', areas: ['sci'], exhaustive: true }), ['wos+scopus', 'openalex']);
  assert.deepEqual(r({ doc: 'articles', areas: ['sci'], exhaustive: true, noAccess: true }), ['openalex', '']);
  for (const k of Object.values(S.DOC_KINDS)) assert.ok(k.label.es && k.label.en && k.desc.es && k.desc.en);
  for (const d of ['wos', 'scopus', 'openalex']) assert.ok(S.SOURCE_WHY[d].es && S.SOURCE_WHY[d].en);
});

test('an OpenAlex search combines terms, people, topics and the filters on the source', () => {
  assert.deepEqual(OA.searchParams({ text: ' bibliometrics ', scope: 'title' }), { 'search.title': 'bibliometrics' });
  assert.deepEqual(OA.searchParams({ text: 'x y', scope: 'full' }), { search: 'x y' });
  const p = OA.searchParams({ text: 'altmetrics', authors: [{ id: 'A1' }, { id: 'https://openalex.org/A2' }], topics: [{ id: 'T10102' }], topicMain: true, yearFrom: 2015, yearTo: 2024, types: ['article', 'review'], sourceTypes: ['journal', 'conference'], core: true, doaj: true, lang: 'en' });
  assert.equal(p['search.title_abstract_keywords'], 'altmetrics');
  assert.equal(p.filter, 'authorships.author.id:A1|A2,primary_topic.id:T10102,publication_year:2015-2024,type:article|review,primary_location.source.type:journal|conference,primary_location.source.is_core:true,primary_location.source.is_in_doaj:true,language:en');
  assert.equal(OA.searchParams({ topics: [{ id: 'T1' }] }).filter, 'topics.id:T1');
  assert.ok(OA.hasQuery({ authors: [{ id: 'A1' }] })); assert.ok(!OA.hasQuery({ text: ' a ' }));
  assert.match(OA.describeQuery({ text: 'x', types: ['article'] }), /^search\.title_abstract_keywords=x & filter=type:article$/);
});
