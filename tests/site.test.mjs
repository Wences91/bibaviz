// The page that is published: the interface goes in the folder of its version and only the
// page stays at the root, and the interface finds its own files wherever the page is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { buildSite, ownFiles } = await import('../scripts/site.mjs');
const { tokenize } = await import('../scripts/i18n.mjs');
const { asset } = await import('../app/js/core/asset.js');

const root = fileURLToPath(new URL('..', import.meta.url));
const app = join(root, 'app');
const under = (dir, base = '') => readdirSync(dir).filter((f) => !f.startsWith('.')).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? under(join(dir, f), base + f + '/') : [base + f])).sort();

test('the published page keeps the interface in the folder of its version', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'bibaviz-site-'));
  try {
    const out = join(tmp, 'bibaviz');
    const made = buildSite({ out, id: 'aaa1111' });
    assert.deepEqual(readdirSync(out).sort(), ['index.html', 'v'], 'only the page is at the root');
    assert.deepEqual(readdirSync(join(out, 'v')), ['aaa1111']);
    const page = readFileSync(join(out, 'index.html'), 'utf8');
    const files = ownFiles(page);
    assert.ok(files.length >= 4, 'styles, the two libraries and the script');
    for (const f of files) { assert.ok(f.startsWith('v/aaa1111/'), f); assert.ok(existsSync(join(out, f)), f); }
    // the page is the one of the interface, with nothing changed but those addresses
    assert.equal(page.replaceAll('v/aaa1111/', ''), readFileSync(join(app, 'index.html'), 'utf8'));
    // and the interface is there whole and as it is, without its page
    assert.deepEqual(under(made.home), under(app).filter((f) => f !== 'index.html'));
    assert.equal(made.files, under(made.home).length);
    for (const f of ['js/main.js', 'css/app.css', 'vendor/countries.json', 'img/ec3metrics.png']) assert.ok(readFileSync(join(made.home, f)).equals(readFileSync(join(app, f))), f);

    // the next version takes the place of this one, and the page names it
    buildSite({ out, id: 'bbb2222' });
    assert.deepEqual(readdirSync(join(out, 'v')), ['bbb2222']);
    assert.ok(ownFiles(readFileSync(join(out, 'index.html'), 'utf8')).every((f) => f.startsWith('v/bbb2222/')));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('the page is never written inside the repository nor over something else', () => {
  assert.throws(() => buildSite({ out: join(root, 'site'), id: 'x' }), /outside the repository/);
  assert.throws(() => buildSite({ out: root, id: 'x' }), /outside the repository/);
  assert.ok(!existsSync(join(root, 'site')));
  assert.throws(() => buildSite({ id: 'x' }), /Say where/);
  const tmp = mkdtempSync(join(tmpdir(), 'bibaviz-site-'));
  try {
    writeFileSync(join(tmp, 'notes.txt'), 'mine');
    assert.throws(() => buildSite({ out: tmp, id: 'x' }), /not a page written by this script/);
    assert.equal(readFileSync(join(tmp, 'notes.txt'), 'utf8'), 'mine');
    assert.throws(() => buildSite({ out: join(tmp, 'page'), id: '../x' }), /cannot name a folder/);
    assert.ok(!existsSync(join(tmp, 'page')));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('a file of the interface is found next to its code', () => {
  const url = asset('vendor/countries.json');
  assert.ok(url.endsWith('/app/vendor/countries.json'), url);
  assert.ok(existsSync(fileURLToPath(url)));
  assert.ok(existsSync(fileURLToPath(asset('img/ec3metrics.png'))));
});

test('the interface asks for its own files through asset(), not next to the page', () => {
  const files = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? (f === 'vendor' ? [] : files(p)) : f.endsWith('.js') ? [p] : []; });
  const flat = (tokens) => tokens.flatMap((t) => (t.t === 'tpl' ? [t, ...t.exprs.flatMap(flat)] : [t]));
  const PATH = /^(?:\.\/)?(?:vendor|img|css|js|manual|sample)\//;                             // 'vendor/…' as a text of the code
  const ATTR = /\b(?:src|href)=["']?(?![a-z][a-z0-9+.-]*:|#|\/\/)[\w.]/i;        // src="img/…" written in the markup
  const wrong = [];
  for (const file of files(join(app, 'js'))) {
    const src = readFileSync(file, 'utf8'); const name = file.slice(file.indexOf('app/js'));
    const tokens = flat(tokenize(src));
    tokens.forEach((t, i) => {
      const text = t.t === 'str' ? t.v : t.t === 'tpl' ? t.quasis[0] : null;
      const given = tokens[i - 1]?.v === '(' && tokens[i - 2]?.t === 'id' && tokens[i - 2].v === 'asset';
      if (text && PATH.test(text) && !given) wrong.push(`${name} asks for ${text}`);
      if (t.t === 'tpl') for (const q of t.quasis) if (ATTR.test(q)) wrong.push(`${name} writes ${ATTR.exec(q)[0]}… in its markup`);
    });
    const uses = tokens.some((t, i) => t.t === 'id' && t.v === 'asset' && tokens[i + 1]?.v === '(' && tokens[i - 1]?.v !== '.');
    if (uses && !name.endsWith('core/asset.js') && !/import\s*\{[^}]*\basset\b[^}]*\}\s*from\s*'[^']*core\/asset\.js'/.test(src)) wrong.push(`${name} uses asset without importing it`);
  }
  assert.deepEqual(wrong, []);
});
