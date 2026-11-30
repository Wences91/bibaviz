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
  for (const type of ['lollipop', 'barRank', 'dumbbell', 'tableRank', 'heatmap', 'histogram']) assert.equal(where(type, 'level'), 'left', type + ' lists its units as rows');
  assert.equal(where('boxplot', 'y'), 'bottom', 'boxes lie flat'); assert.equal(where('boxplot', 'split'), 'left');
  assert.equal(where('barShare', 'level'), 'legend'); assert.equal(where('barShare', 'split'), 'left');
  assert.equal(where('lorenz', 'level'), 'bottom'); assert.equal(where('lorenz', 'y'), 'left');
  assert.equal(where('slope', 'x'), 'left'); assert.equal(where('timeLine', 'y'), 'left');
  for (const t of Object.values(C.TYPES)) for (const f of C.fixedAxes({ type: t.id })) { assert.ok(['left', 'bottom'].includes(f.place)); assert.ok(f.label.es && f.label.en && f.value.es && f.value.en); }
  assert.equal(C.fixedAxes({ type: 'timeBars' })[0].place, 'bottom');
});
