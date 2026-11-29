// Copies the third-party libraries Bib-a-Viz ships with into app/vendor and builds the
// compact country table. The app itself has no build step: this only needs to run
// when a vendored library is updated.
//
//   node scripts/vendor.mjs [path/to/node_modules]
//
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const nm = resolve(process.argv[2] || join(root, 'node_modules'));
const out = join(root, 'app', 'vendor');
mkdirSync(out, { recursive: true });

const copies = [
  ['d3/dist/d3.min.js', 'd3.min.js'],
  ['topojson-client/dist/topojson-client.min.js', 'topojson-client.min.js'],
  ['htm/preact/standalone.module.js', 'preact-htm.js'],
  ['world-atlas/countries-110m.json', 'world-110m.json'],
  ['world-atlas/countries-50m.json', 'world-50m.json'],
];
for (const [from, to] of copies) {
  copyFileSync(join(nm, from), join(out, to));
  console.log('vendored', to);
}

// Compact country table: ISO codes, English and Spanish names, centroid, region and
// alternative spellings used to recognise countries written in affiliations.
const src = JSON.parse(readFileSync(join(nm, 'world-countries/countries.json'), 'utf8'));
const table = src.map((c) => {
  const alt = new Set([c.name.official, ...(c.altSpellings || [])]);
  for (const k of ['spa', 'fra', 'por', 'deu', 'ita']) {
    const tr = c.translations?.[k];
    if (tr) { alt.add(tr.common); alt.add(tr.official); }
  }
  for (const n of Object.values(c.name.native || {})) { alt.add(n.common); alt.add(n.official); }
  alt.delete(c.name.common); alt.delete(c.cca2); alt.delete(c.cca3);
  return {
    a2: c.cca2, a3: c.cca3, num: c.ccn3 || '',
    en: c.name.common, es: c.translations?.spa?.common || c.name.common,
    lat: c.latlng?.[0] ?? null, lng: c.latlng?.[1] ?? null,
    region: c.region || '', sub: c.subregion || '',
    alt: [...alt].filter((s) => s && s.length > 2),
  };
});
writeFileSync(join(out, 'countries.json'), JSON.stringify(table));
console.log('vendored countries.json', table.length, 'countries');

const versions = {};
for (const p of ['d3', 'topojson-client', 'htm', 'world-atlas', 'world-countries']) {
  versions[p] = JSON.parse(readFileSync(join(nm, p, 'package.json'), 'utf8')).version;
}
writeFileSync(join(out, 'VERSIONS.json'), JSON.stringify(versions, null, 2) + '\n');
console.log(versions);
