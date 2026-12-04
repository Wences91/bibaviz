// Catalan: every Spanish text of the interface has its Catalan, the marks of what the code
// puts inside a text are kept, and a text is found whether it is fixed or worked out.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { extract } = await import('../scripts/i18n.mjs');
const { CA, CA_PATTERNS } = await import('../app/js/i18n/ca.js');
const C = await import('../app/js/core/ca.js');
const E = await import('../app/js/data/entities.js');

const marks = (s) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join('');
const ends = (s) => [/^\s*/.exec(s)[0], /\s*$/.exec(s)[0]].join('|');

test('every Spanish text of the interface has its Catalan and no entry is left over', () => {
  const { texts, odd } = extract();
  const pats = new Map(CA_PATTERNS);
  const missing = [...texts].filter(([k, e]) => (e.pattern ? !pats.has(k) : CA[k] === undefined)).map(([k]) => k);
  const stale = [...Object.keys(CA), ...pats.keys()].filter((k) => !texts.has(k));
  assert.deepEqual(missing, [], 'texts without Catalan; add them to app/js/i18n/ca.js');
  assert.deepEqual(stale, [], 'entries no text uses any more');
  assert.deepEqual(odd, [], 'texts the scanner cannot read');
  assert.ok(texts.size > 1500);
});

test('a Catalan text keeps the marks, the spaces at its ends and the signs of its Spanish', () => {
  for (const [es, ca] of [...Object.entries(CA), ...CA_PATTERNS]) {
    assert.ok(typeof ca === 'string' && ca.trim(), `empty Catalan for ${JSON.stringify(es)}`);
    assert.equal(marks(ca), marks(es), `marks of ${JSON.stringify(es)}`);
    // an apostrophe joins the next word, so it takes the place of the space at the end
    assert.equal(ends(ca.endsWith("'") ? ca + ' ' : ca), ends(es), `spaces at the ends of ${JSON.stringify(es)}`);
    assert.ok(!/[¿¡]/.test(ca), `opening mark in ${JSON.stringify(ca)}`);
  }
  assert.equal(new Set(CA_PATTERNS.map(([es]) => es)).size, CA_PATTERNS.length, 'a pattern is written once');
});

test('without the dictionary a text stays in Spanish, and with it it is found', () => {
  C.setCatalan(null);
  assert.equal(C.hasCatalan(), false);
  assert.equal(C.toCatalan('Nivel de análisis'), 'Nivel de análisis');
  assert.equal(C.tr('ca', 'Hoja de datos', 'Data sheet'), 'Hoja de datos');
  C.setCatalan(CA, CA_PATTERNS);
  assert.equal(C.hasCatalan(), true);
  assert.equal(C.toCatalan('Nivel de análisis'), "Nivell d'anàlisi");
  assert.equal(C.tr('ca', 'Hoja de datos', 'Data sheet'), 'Full de dades');
  assert.equal(C.tr('es', 'Hoja de datos', 'Data sheet'), 'Hoja de datos');
  assert.equal(C.tr('en', 'Hoja de datos', 'Data sheet'), 'Data sheet');
  assert.equal(C.toCatalan('un texto que no existe'), 'un texto que no existe', 'what has no Catalan is shown as it is');
  assert.equal(C.toCatalan(''), '');
  assert.equal(C.toCatalan(undefined), undefined);
});

test('a text with something worked out inside it is found by its pattern', () => {
  C.setCatalan(CA, CA_PATTERNS);
  assert.equal(C.toCatalan('12 registros únicos'), '12 registres únics');
  assert.equal(C.toCatalan('Se dibujan 40 de los 120 enlaces, los de más peso.'), 'Es dibuixen 40 dels 120 enllaços, els de més pes.');
  assert.equal(C.toCatalan('Fuente: Scopus. 300 documentos'), 'Font: Scopus. 300 documents');
  // the most specific pattern wins over a shorter one that also fits
  assert.equal(C.toCatalan('3 componentes sin enlaces entre sí, todas en la figura'), '3 components sense enllaços entre si, tots a la figura');
  // what goes inside is put into Catalan too, with its first letter as it came
  assert.equal(C.toCatalan('El 12 % de los registros no tiene resumen'), 'El 12 % dels registres no té resum');
  assert.equal(C.toCatalan('Filtro retirado («Solo el periodo 2010–2020»), 5 registros recuperados.'), 'Filtre retirat («Només el període 2010–2020»), 5 registres recuperats.');
});

test('texts written inside another text, and two of them in a row, are found too', () => {
  C.setCatalan(CA, CA_PATTERNS);
  assert.equal(
    C.toCatalan('Importación de a.csv (5), con 5 registros nuevos, 0 duplicados por DOI, 3 por título. En total, 9.'),
    "Importació d'a.csv (5), amb 5 registres nous, 0 duplicats per DOI, 3 per títol. En total, 9.");
  assert.equal(
    C.toCatalan('Importación de b.csv (5), con 5 registros nuevos, 0 duplicados por DOI (sin comparar títulos) y 2 que ya estaban, con el mismo identificador de su base de datos. En total, 9. Consultas enviadas a OpenAlex, title.search:x | y'),
    'Importació de b.csv (5), amb 5 registres nous, 0 duplicats per DOI (sense comparar títols) i 2 que ja hi eren, amb el mateix identificador de la seva base de dades. En total, 9. Consultes enviades a OpenAlex, title.search:x | y');
  assert.equal(
    C.toCatalan('Género inferido por nombre (WGND 2.0 + genderize.io; umbral 0,90, con país) para 86 autores, 70 % determinados (30 mujeres, 30 hombres), 26 sin determinar.'),
    'Gènere inferit pel nom (WGND 2.0 + genderize.io; llindar 0,90, amb país) per a 86 autors, 70 % determinats (30 dones, 30 homes), 26 sense determinar.');
  assert.equal(
    C.toCatalan('Fuente: Scopus. 176 documentos (de 300), 2018–2026'),
    'Font: Scopus. 176 documents (de 300), 2018–2026');
});

test('«el» and «de» take their apostrophe before 1 and 11', () => {
  C.setCatalan(CA, CA_PATTERNS);
  assert.equal(C.toCatalan('El 1 % de los registros no tiene resumen'), "L'1 % dels registres no té resum");
  assert.equal(C.toCatalan('El 11 % de los registros no tiene resumen'), "L'11 % dels registres no té resum");
  assert.equal(C.toCatalan('El 10 % de los registros no tiene resumen'), 'El 10 % dels registres no té resum');
  assert.equal(C.toCatalan('Se muestran 60 de 1.234.'), "Se'n mostren 60 de 1.234.", 'a thousand is not read «u»');
  assert.equal(C.toCatalan('3 autocitas de 1 citas'), "3 autocitacions d'1 citacions");
});

test('«de» loses its vowel before a name that starts with one', () => {
  C.setCatalan(CA, CA_PATTERNS);
  assert.equal(C.toCatalan('Todos los datos proceden de OpenAlex'), "Totes les dades procedeixen d'OpenAlex");
  assert.equal(C.toCatalan('Todos los datos proceden de Scopus'), 'Totes les dades procedeixen de Scopus');
  assert.equal(C.toCatalan('referencias de OpenAlex, Scopus'), "referències d'OpenAlex, Scopus");
  assert.equal(C.toCatalan('lo pone el gráfico, y es de impacte'), "el posa el gràfic, i és d'impacte");
  assert.equal(C.toCatalan('% acumulado de 12'), '% acumulat de 12', 'not before a figure');
});

test('a { es, en } text gives its Catalan, its own or that of its Spanish', () => {
  C.setCatalan(CA, CA_PATTERNS);
  assert.equal(C.inLang({ es: 'Autores', en: 'Authors' }, 'ca'), 'Autors');
  assert.equal(C.inLang({ es: 'Autores', en: 'Authors' }, 'en'), 'Authors');
  assert.equal(C.inLang({ es: 'Autores', en: 'Authors' }, 'es'), 'Autores');
  assert.equal(C.inLang({ es: 'a', en: 'b', ca: 'c' }, 'ca'), 'c');
  assert.equal(C.inLang(null, 'ca'), undefined);
  assert.equal(C.localeOf('ca'), 'ca-ES');
});

test('levels, groups and indicators have a Catalan name', () => {
  C.setCatalan(CA, CA_PATTERNS);
  const named = [...Object.values(E.LEVELS), ...Object.values(E.LEVEL_GROUPS), ...Object.values(E.DIMENSIONS), ...Object.values(E.MEASURES)];
  for (const x of named) {
    const es = x.label?.es; if (!es) continue;
    assert.ok(CA[es] !== undefined, `no Catalan for «${es}»`);
  }
  assert.equal(C.inLang(E.LEVEL_GROUPS.how.label, 'ca'), 'Característiques del document');
});

test('a file that uses the language helpers imports them', async () => {
  const { tokenize } = await import('../scripts/i18n.mjs');
  const { readdirSync, readFileSync, statSync } = await import('node:fs');
  const { join, relative } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  // fileURLToPath, and not the pathname of the URL, which on Windows starts with a bar before the drive
  const root = fileURLToPath(new URL('../app/js/', import.meta.url));
  const files = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? (f === 'vendor' ? [] : files(p)) : f.endsWith('.js') ? [p] : []; });
  const NAMES = ['L', 'tx', 'plural', 'tr', 'inLang', 'toCatalan', 'localeOf'];
  const flat = (tokens) => tokens.flatMap((t) => (t.t === 'tpl' ? [t, ...t.exprs.flatMap(flat)] : [t]));
  const missing = [];
  for (const file of files(root)) {
    const tokens = flat(tokenize(readFileSync(file, 'utf8')));
    const declared = new Set(); let importing = false;
    tokens.forEach((t, i) => {
      if (t.t !== 'id') return;
      if (t.v === 'import') importing = true; else if (t.v === 'from') importing = false;
      const prev = tokens[i - 1]; const next = tokens[i + 1];
      if (importing || (prev?.t === 'id' && ['const', 'let', 'function'].includes(prev.v))) declared.add(t.v);
      // a parameter, as in `(lang, tr) =>` or `{ L }`
      if (prev?.t === 'p' && (prev.v === '(' || prev.v === ',') && next?.t === 'p' && (next.v === ',' || next.v === ')') && NAMES.includes(t.v)) {
        let j = i + 1; while (tokens[j] && !(tokens[j].t === 'p' && tokens[j].v === ')')) j++;
        if (tokens[j + 1]?.v === '=>' || tokens[j + 1]?.v === '{') declared.add(t.v);
      }
    });
    tokens.forEach((t, i) => {
      const prev = tokens[i - 1]; const next = tokens[i + 1];
      if (t.t === 'id' && NAMES.includes(t.v) && next?.t === 'p' && next.v === '(' && !(prev?.t === 'p' && (prev.v === '.' || prev.v === '?.')) && !declared.has(t.v)) missing.push(`app/js/${relative(root, file).replace(/\\/g, '/')} uses ${t.v}`);
    });
  }
  assert.deepEqual([...new Set(missing)], []);
});
