// What the builder offers: levels in groups that are the same in every chart, indicators in
// categories, and each zone of a chart where the chart draws what it holds.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const E = await import('../app/js/data/entities.js');
const C = await import('../app/js/viz/catalog.js');

test('every level belongs to one group and the lists follow the order of the groups', () => {
  const grouped = Object.values(E.LEVEL_GROUPS).flatMap((g) => g.levels);
  assert.deepEqual([...grouped].sort(), Object.keys(E.LEVELS).sort(), 'the groups hold every level, once');
  for (const g of Object.values(E.LEVEL_GROUPS)) assert.ok(g.label.es && g.label.en);
  for (const list of [E.MAIN_LEVELS, E.SPLIT_LEVELS, E.UNIT_LEVELS]) {
    assert.deepEqual(E.inGroupOrder(list), list, 'in the order of the groups');
    for (const l of list) assert.ok(E.LEVELS[l] && E.levelGroup(l), l);
  }
  assert.equal(E.MAIN_LEVELS[E.MAIN_LEVELS.length - 1], 'documents');
  assert.ok(!E.UNIT_LEVELS.includes('documents'));
  // an attribute for colour holds for the same units everywhere
  assert.deepEqual(E.DIMS.mainCountry.levels, E.UNIT_LEVELS.filter((l) => l !== 'countries'));
  assert.deepEqual(E.DIMS.mainField.levels, E.UNIT_LEVELS.filter((l) => l !== 'fields'));
});

test('every indicator has a dimension, and a category that exists when it shares its kind', () => {
  const all = { ...E.MEASURES, ...E.DOC_MEASURES }; const members = {};
  for (const [id, m] of Object.entries(all)) {
    assert.ok(E.DIMENSIONS[m.dim], id + ' has a dimension');
    if (m.cat) { assert.ok(E.MEASURE_CATS[m.cat], id + ' has a known category'); (members[m.cat] ||= new Set()).add(id); }
  }
  for (const [cat, C2] of Object.entries(E.MEASURE_CATS)) { assert.ok(C2.label.es && C2.label.en); assert.ok(members[cat]?.size >= 2, cat + ' gathers at least two indicators'); }
  // the indicators of a category share its dimension
  for (const cat of Object.keys(E.MEASURE_CATS)) assert.equal(new Set([...members[cat]].map((id) => all[id].dim)).size, 1, cat);
  assert.deepEqual([...members.cites].sort(), ['cites', 'citesOpenalex', 'citesScopus', 'citesWos', 'cpd', 'uncited']);
});

test('each zone of a chart sits where the chart draws what it holds', () => {
  const where = (type, id, kind) => C.TYPES[type].slots.find((s) => s.id === id && (!kind || s.kind === kind))?.place;
  for (const t of Object.values(C.TYPES)) for (const s of t.slots) assert.ok(['top', 'left', 'bottom', 'legend'].includes(s.place), `${t.id} ${s.id}`);
  assert.equal(where('scatter', 'y'), 'left'); assert.equal(where('scatter', 'x'), 'bottom'); assert.equal(where('scatter', 'level'), 'top');
  for (const type of ['lollipop', 'barRank', 'dumbbell', 'heatmap', 'histogram']) assert.equal(where(type, 'level'), 'left', type + ' lists its units as rows');
  assert.equal(where('tableRank', 'level'), 'top', 'the rows of a table are set beside its columns, above it');
  assert.equal(where('boxplot', 'y'), 'bottom', 'boxes lie flat'); assert.equal(where('boxplot', 'split'), 'left');
  assert.equal(where('barShare', 'level'), 'legend'); assert.equal(where('barShare', 'split'), 'left');
  assert.equal(where('lorenz', 'level'), 'bottom'); assert.equal(where('lorenz', 'y'), 'left');
  assert.equal(where('slope', 'x'), 'left'); assert.equal(where('timeLine', 'y'), 'left');
  for (const t of Object.values(C.TYPES)) for (const f of C.fixedAxes({ type: t.id })) { assert.ok(['left', 'bottom'].includes(f.place)); assert.ok(f.label.es && f.label.en && f.value.es && f.value.en); }
  assert.equal(C.fixedAxes({ type: 'timeBars' })[0].place, 'bottom');
});

test('every chart says its level and what it measures, asked for or set by the chart', () => {
  // the levels of a pile go from the one that gathers most to the finest
  assert.deepEqual(E.LEVEL_GROUPS.who.levels, ['countries', 'funders', 'institutions', 'authors']); assert.equal(E.LEVEL_GROUPS.what.levels[0], 'fields'); assert.equal(E.LEVEL_GROUPS.what.levels.at(-1), 'kwAuthor');
  for (const g of ['who', 'where', 'what']) assert.ok(E.LEVEL_GROUPS[g].graded, g); for (const g of ['how', 'gender', 'docs']) assert.ok(!E.LEVEL_GROUPS[g].graded, g);
  for (const t of Object.values(C.TYPES)) {
    for (const s of t.slots) assert.ok(['level', 'measure', 'extra'].includes(C.layerOf(s)), `${t.id} ${s.id}`);
    const given = C.givenBy({ type: t.id, enc: {} });
    // the level is asked for or set by the chart, never left unsaid, and so is what is measured
    const level = t.slots.filter((s) => C.layerOf(s) === 'level');
    assert.ok(level.length <= 1, t.id); assert.ok(level.length === 1 ? !given.level : !!E.LEVELS[given.level], t.id + ' has a level');
    if (level.length) assert.ok(C.slotNeeded(level[0]), t.id + ' asks for its level before anything else');
    const measure = t.slots.filter((s) => C.layerOf(s) === 'measure');
    assert.ok(measure.length ? !given.measure : E.DIMENSIONS[given.measure.dim] && given.measure.label.es && given.measure.label.en, t.id + ' says what it measures');
    for (const s of measure) assert.ok(s.required, `${t.id} ${s.id}`);
  }
  // in a trend the series are the level of analysis, named as everywhere else
  for (const id of ['timeBars', 'timeLine', 'timeArea', 'timeStream', 'timeBump', 'timeHeat']) { const s = C.TYPES[id].slots[0]; assert.equal(C.layerOf(s), 'level', id); assert.ok(s.label.es.startsWith('Nivel de análisis'), id); }
  assert.equal(C.givenBy({ type: 'pictogram', enc: { color: 'gender' } }).measure.dim, 'gender');
  assert.equal(C.givenBy({ type: 'mapChoro', enc: {} }).level, 'countries'); assert.equal(C.givenBy({ type: 'netCollab', enc: {} }).measure.dim, 'collab');
});

test('the level may be the whole dataset where the chart allows it, and that is a choice too', () => {
  const p = C.profile([]); const series = C.TYPES.timeBars.slots[0];
  const v = C.blankView(C.newView('timeBars', p));
  assert.equal(v.whole, false); assert.equal(C.slotValue(v, series), null);
  assert.deepEqual(C.missingSlots(v).map((s) => s.id), ['split', 'y'], 'the level is asked for first, then the indicator');
  v.whole = true; assert.equal(C.slotValue(v, series), C.WHOLE); assert.deepEqual(C.missingSlots(v).map((s) => s.id), ['y']);
  v.enc.split = 'countries'; assert.equal(C.slotValue(v, series), 'countries');
  // a figure saved before the level was asked for has its indicator and no series: the whole dataset
  const old = C.newView('timeLine', p); assert.equal(old.whole, undefined); assert.equal(C.slotValue(old, C.TYPES.timeLine.slots[0]), C.WHOLE); assert.deepEqual(C.missingSlots(old), []);
  // where the series are required there is no whole dataset to choose
  const bump = C.blankView(C.newView('timeBump', p)); assert.equal(C.slotValue(bump, C.TYPES.timeBump.slots[0]), null); assert.equal(bump.whole, undefined);
  // a chart with nothing to choose lacks nothing
  for (const id of ['upset', 'netCitation', 'mapFlows']) assert.deepEqual(C.missingSlots(C.blankView(C.newView(id, p))), [], id);
});

test('the columns of a table say how each one is shown', () => {
  const p = C.profile([]); const v = C.blankView(C.newView('tableRank', p));
  assert.deepEqual(C.tableColumns(v), []); assert.deepEqual(C.missingSlots(v).map((s) => s.id), ['level', 'columns']);
  assert.ok(v.proposal.columns.includes('docs'));
  v.level = 'countries'; v.opts.columns = ['docs', 'cites', 'cpd', 'nope', 'docs']; v.opts.colShow = { docs: { as: 'trend', value: false }, cites: { as: 'heat' }, cpd: { as: 'density' } };
  assert.deepEqual(C.tableColumns(v), [{ id: 'docs', as: 'trend', value: false }, { id: 'cites', as: 'heat', value: true }, { id: 'cpd', as: 'density', value: true }]);
  assert.deepEqual(C.missingSlots(v), []);
  // a form that does not fit the indicator or the level falls back to the figure
  v.opts.columns = ['oaShare']; v.opts.colShow = { oaShare: { as: 'density' } }; assert.equal(C.tableColumns(v)[0].as, 'num');
  assert.ok(C.formFits('density', 'cpd', 'countries') && !C.formFits('density', 'oaShare', 'countries') && C.formFits('trend', 'docs', 'authors') && !C.formFits('trend', 'cpd', 'authors'));
  for (const f of Object.keys(C.COLUMN_FORMS)) { assert.ok(C.COLUMN_FORMS[f].label.es && C.COLUMN_FORMS[f].label.en && C.COLUMN_FORMS[f].tip.es && C.COLUMN_FORMS[f].tip.en); assert.equal(C.formFits(f, 'cites', 'documents'), !['density', 'trend'].includes(f), f); }
  v.level = 'documents'; v.opts.columns = ['year', 'cites', 'docs']; v.opts.colShow = { cites: { as: 'trend' } };
  assert.deepEqual(C.tableColumns(v), [{ id: 'year', as: 'num', value: true }, { id: 'cites', as: 'num', value: true }]);     // 'docs' is no figure of a single document
  // a table from before each column had a form shows a bar where it sorts and figures elsewhere
  const old = C.newView('tableRank', p); old.level = 'authors'; delete old.opts.colShow; old.opts.columns = ['docs', 'cites']; old.opts.sortCol = 'cites';
  assert.deepEqual(C.tableColumns(old).map((c) => c.as), ['num', 'bar']);
  const older = { type: 'tableRank', level: 'authors', enc: {}, opts: {} }; assert.deepEqual(C.tableColumns(older).map((c) => c.id), ['docs', 'cites', 'cpd']);
  // every indicator that has a density or a trend names a figure of the documents that exists
  for (const id of Object.keys(E.MEASURES)) { const d = C.docFigure(id); if (d) assert.ok(E.DOC_MEASURES[d] || d === 'year', id); const y = C.yearlyFigure(id); if (y) assert.ok(y === 'docs' || E.DOC_MEASURES[y], id); }
});
