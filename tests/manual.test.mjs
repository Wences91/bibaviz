// The manual and the example: every chapter is there in the three languages with the same
// shape, what a chapter puts in bold is something the interface says, its pictures and clips
// exist, and the example dataset reads as the manual says it does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const manual = join(root, 'app', 'manual');
const { CHAPTERS, MANUAL_LANGS, EXAMPLE } = await import('../app/js/data/learn.js');
const { tokenize, extract } = await import('../scripts/i18n.mjs');
const { CA } = await import('../app/js/i18n/ca.js');
const { markdown, slugOf } = await import('../app/js/ui/md.js');

const chapter = (lang, id) => readFileSync(join(manual, lang, id + '.md'), 'utf8');
/** A chapter without what is written as code, where ** means nothing. */
const prose = (text) => text.replace(/^```[\s\S]*?^```/gm, '').replace(/`[^`\n]*`/g, '');
const all = (text, re) => [...text.matchAll(re)].map((m) => m[1]);

test('every chapter is written in the three languages, with the same shape', () => {
  assert.deepEqual(MANUAL_LANGS, ['es', 'en', 'ca']);
  for (const c of CHAPTERS) {
    const shape = (lang) => {
      const t = prose(chapter(lang, c.id));   // a heading written as an example of Markdown is not a heading
      return { h1: all(t, /^(# )/gm).length, h2: all(t, /^(## )/gm).length, h3: all(t, /^(### )/gm).length,
        media: all(t, /\]\(\.\.\/(?:img|clips)\/[a-z]+\/([\w-]+\.\w+)\)/g).sort().join(' '), slots: all(t, /^<!--\s*([\w-]+)\s*-->$/gm).join(' '),
        links: all(t, /\]\(([\w-]+\.md)\)/g).sort().join(' '), tables: all(t, /^(\|[-| ]+\|)$/gm).length };
    };
    const es = shape('es'); assert.equal(es.h1, 1, `${c.id} has one title`);
    for (const lang of ['en', 'ca']) assert.deepEqual(shape(lang), es, `${lang}/${c.id}.md does not have the shape of the Spanish one`);
  }
  // nothing else in the folders: a chapter that is not listed would never be shown
  for (const lang of MANUAL_LANGS) assert.deepEqual(readdirSync(join(manual, lang)).filter((f) => f.endsWith('.md') && f !== 'README.md').sort(), CHAPTERS.map((c) => c.id + '.md').sort());
});

test('what a chapter puts in bold is what the interface says, in that language', () => {
  const files = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? (f === 'vendor' || f === 'i18n' ? [] : files(p)) : f.endsWith('.js') ? [p] : []; });
  const flat = (tokens) => tokens.flatMap((t) => (t.t === 'tpl' ? [t, ...t.exprs.flatMap(flat)] : [t]));
  const said = new Set();   // every text written in the code, Spanish or English
  for (const file of files(join(root, 'app', 'js'))) for (const t of flat(tokenize(readFileSync(file, 'utf8')))) { if (t.t === 'str') said.add(t.v); else if (t.t === 'tpl' && t.quasis.length === 1) said.add(t.quasis[0]); }
  const spanish = new Set(extract().texts.keys());
  const catalan = new Set(Object.values(CA));
  const wrong = [];
  for (const lang of MANUAL_LANGS) for (const c of CHAPTERS) {
    for (const b of all(prose(chapter(lang, c.id)), /\*\*([^*\n]+)\*\*/g)) {
      const ok = lang === 'ca' ? catalan.has(b) || (said.has(b) && !spanish.has(b)) || CA[b] === b : said.has(b);
      if (!ok) wrong.push(`${lang}/${c.id}.md: «${b}»`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('the pictures, the clips and the links of a chapter lead somewhere', () => {
  const lost = [];
  for (const lang of MANUAL_LANGS) for (const c of CHAPTERS) {
    const t = chapter(lang, c.id);
    for (const m of t.matchAll(/\]\((\.\.\/(img|clips)\/([a-z]+)\/[\w-]+\.(\w+))\)/g)) {
      if (m[3] !== lang) lost.push(`${lang}/${c.id}.md takes ${m[1]} from another language`);
      if (m[4] !== (m[2] === 'img' ? 'webp' : 'webm')) lost.push(`${lang}/${c.id}.md: ${m[1]} is not a ${m[2] === 'img' ? 'webp' : 'webm'}`);
      if (!existsSync(join(manual, lang, m[1]))) lost.push(`${lang}/${c.id}.md: ${m[1]} is missing`);
    }
    for (const id of all(t, /\]\(([\w-]+)\.md(?:#[\w-]+)?\)/g)) if (!CHAPTERS.some((x) => x.id === id)) lost.push(`${lang}/${c.id}.md links to ${id}.md`);
    for (const url of all(t, /\]\((https?:[^)\s]+)\)/g)) if (!/^https:\/\/github\.com\/Wences91\/bibaviz\//.test(url)) lost.push(`${lang}/${c.id}.md links outside the project, ${url}`);
  }
  assert.deepEqual(lost, []);
  // no picture or clip is left that no chapter uses
  for (const lang of MANUAL_LANGS) for (const kind of ['img', 'clips']) {
    const used = new Set(CHAPTERS.flatMap((c) => all(chapter(lang, c.id), new RegExp(`\\]\\(\\.\\./${kind}/${lang}/([\\w-]+\\.\\w+)\\)`, 'g'))));
    const there = existsSync(join(manual, kind, lang)) ? readdirSync(join(manual, kind, lang)).filter((f) => !f.startsWith('.')) : [];
    assert.deepEqual(there.filter((f) => !used.has(f)), [], `${kind}/${lang} keeps files no chapter shows`);
  }
  const videos = JSON.parse(readFileSync(join(manual, 'videos.json'), 'utf8'));
  assert.ok(Array.isArray(videos)); for (const v of videos) assert.match(v.url, /^https:\/\//);
});

test('each language has an index of its chapters, to be read on GitHub', () => {
  for (const lang of MANUAL_LANGS) {
    const index = readFileSync(join(manual, lang, 'README.md'), 'utf8');
    assert.deepEqual(all(index, /\]\(([\w-]+)\.md\)/g), CHAPTERS.map((c) => c.id), `the index of ${lang} lists the chapters in their order`);
  }
});

test('the example dataset is the search the manual describes', async () => {
  const P = await import('../app/js/data/parsers.js'); const W = await import('../app/js/data/workspace.js');
  const packed = readFileSync(fileURLToPath(EXAMPLE.file)); assert.equal(packed[0], 0x1f); assert.equal(packed[1], 0x8b);
  const parsed = await P.parseSource(P.bytesSource(EXAMPLE.source, new Uint8Array(gunzipSync(packed))));
  assert.equal(parsed.format, 'openalex-json'); assert.equal(parsed.records.length, EXAMPLE.records);
  const ws = W.newWorkspace('example', 'x'); W.importBatch(ws, [{ name: EXAMPLE.source, ...parsed, note: EXAMPLE.query }]);
  assert.equal(ws.records.length, EXAMPLE.records, 'no record of the example is merged with another');
  const years = ws.records.map((r) => r.year); assert.equal(Math.min(...years), 2012); assert.equal(Math.max(...years), 2025);
  assert.ok(ws.records.every((r) => r.sourceType === 'journal' && (r.type === 'article' || r.type === 'review') && /altm[eé]tr/i.test(r.title)))   // OpenAlex also finds the word in its Portuguese forms;
  assert.match(ws.log[0].es, /search\.title=altmetrics/, 'the query is kept with the decision');
  for (const lang of MANUAL_LANGS) assert.match(chapter(lang, 'tutorials'), new RegExp(`\\b${EXAMPLE.records}\\b`), `${lang}/tutorials.md says how many records the example has`);
});

test('a text reads as a dashboard block or as a chapter of the manual', () => {
  const kinds = (nodes) => nodes.map((n) => n.type);
  // a dashboard: a new line is a new line, # is a heading of the second level, a link that is not a web address stays as text
  const board = markdown('# Uno\ndos\ntres\n\n[x](otro.md) y [y](https://example.org)');
  assert.deepEqual(kinds(board), ['h2', 'p', 'p']);
  assert.equal(board[1].props.children.filter((c) => c?.type === 'br').length, 1);
  assert.equal(board[2].props.children.filter((c) => c?.type === 'a').length, 1);
  assert.ok(board[2].props.children.some((c) => typeof c === 'string' && c.includes('[x](otro.md)')));
  // a chapter: lines wrap, # is the title, headings can be linked, and pictures, clips, links and slots are handed over
  const seen = [];
  const page = markdown(['# Título uno', '', 'Una línea', 'que sigue.', '', '![alt](../img/es/a.webp)', '', '[clip](../clips/es/b.webm)', '', '<!-- example -->', '', '1. Uno', '   sigue', '2. Dos', '', '> Nota', '> larga', '', '| A | B |', '|---|---|', '| 1 | 2 |', '', '```', '**no**', '```', '', 'Ir a [redes](networks.md).'].join('\n'),
    { wrap: true, h1: true, ids: true, image: (src, alt) => { seen.push(['image', src, alt]); return { type: 'figure' }; }, clip: (src) => { seen.push(['clip', src]); return { type: 'figure' }; }, slot: (name) => { seen.push(['slot', name]); return { type: 'div' }; }, link: (target) => { seen.push(['link', target]); return { type: 'a' }; } });
  assert.deepEqual(kinds(page), ['h1', 'p', 'figure', 'figure', 'div', 'ol', 'blockquote', 'div', 'pre', 'p']);
  assert.equal(page[0].props.id, 'titulo-uno'); assert.equal(slugOf('Qué países colaboran'), 'que-paises-colaboran');
  assert.ok(!page[1].props.children.some((c) => c?.type === 'br'), 'the lines of a paragraph are one paragraph');
  assert.deepEqual(seen, [['image', '../img/es/a.webp', 'alt'], ['clip', '../clips/es/b.webm'], ['slot', 'example'], ['link', 'networks.md']]);
  assert.equal(page[5].props.children.length, 2, 'a line set in goes on with its item');
  // nothing written in a text becomes a link that runs code
  const bad = markdown('[x](javascript:alert(1))', { link: () => null });
  assert.ok(!JSON.stringify(bad).includes('"href"'));
});
