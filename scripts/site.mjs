#!/usr/bin/env node
// Puts together the page that is published at https://bibaviz.com/ (GitHub Pages, with its own domain).
//
// The interface runs in a browser as it is, so the page is app/ and nothing else. But a browser
// keeps every file of the page for some minutes, and the address of a module is the same in one
// version and in the next. Right after publishing, a browser that already had the page shows
// the old interface, or the new one with some old modules, and reloading does not help, because
// a reload asks again for the page and not for what the page brings in.
//
// So the interface goes into a folder named after the commit, v/<id>/, and at the root only
// index.html is left, with its addresses pointing into that folder. A reload asks for the page
// again, the page names a folder the browser has never seen, and everything in it is new. The
// address people share stays the same. Nothing in app/ is changed and nothing is compiled.
//
//   node scripts/site.mjs <folder> [id]
//
// The folder has to be outside the repository, where nothing is ever built. Without an id, the
// commit is taken from GITHUB_SHA, which is how the workflow runs it, or asked to Git.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VERSIONS = 'v';

const commit = () => (process.env.GITHUB_SHA || execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' })).trim().slice(0, 7);
const inside = (dir, parent) => { const r = relative(parent, dir); return r === '' || (r !== '..' && !r.startsWith('..' + sep) && !isAbsolute(r)); };
const count = (dir) => readdirSync(dir).reduce((n, f) => { const p = join(dir, f); return n + (statSync(p).isDirectory() ? count(p) : 1); }, 0);
// Addresses a page writes in href and src that are files of its own, not links to elsewhere.
const OWN = /\b(href|src)="(?![a-z][a-z0-9+.-]*:|\/|#)([^"]+)"/gi;

/** The files a page asks for by itself, as written in it. */
export const ownFiles = (html) => [...html.matchAll(OWN)].map((m) => m[2]);

/**
 * Writes the page in `out` from the interface in `app`, with the interface in v/<id>/.
 * A page left there by an earlier run is replaced. Any other content stops it.
 */
export function buildSite({ out, id = commit(), app = join(ROOT, 'app'), repo = ROOT } = {}) {
  if (!out) throw new Error('Say where to write the page, as in node scripts/site.mjs ~/.bibaviz-dev/site/bibaviz');
  out = resolve(out.replace(/^~(?=$|[\\/])/, homedir()));
  if (!/^[\w.-]+$/.test(id)) throw new Error(`«${id}» cannot name a folder`);
  if (inside(out, repo)) throw new Error('The page is written outside the repository, where nothing is built');
  if (existsSync(out)) {
    const left = readdirSync(out).filter((f) => !f.startsWith('.'));
    if (left.some((f) => f !== 'index.html' && f !== VERSIONS)) throw new Error(`${out} holds something that is not a page written by this script`);
    rmSync(join(out, 'index.html'), { force: true }); rmSync(join(out, VERSIONS), { recursive: true, force: true });
  }
  const home = join(out, VERSIONS, id); mkdirSync(home, { recursive: true });
  // the interface, without its page and without what the system leaves in a folder
  cpSync(app, home, { recursive: true, filter: (src) => { const r = relative(app, src); return r !== 'index.html' && !r.split(sep).some((part) => part.startsWith('.')); } });
  const page = readFileSync(join(app, 'index.html'), 'utf8');
  const files = ownFiles(page);
  const lost = files.filter((f) => !existsSync(join(home, f)));
  if (!files.some((f) => f.endsWith('.js')) || !files.some((f) => f.endsWith('.css'))) throw new Error('index.html does not bring in its script or its styles as this script expects');
  if (lost.length) throw new Error(`index.html asks for files that are not in the interface, ${lost.join(', ')}`);
  writeFileSync(join(out, 'index.html'), page.replace(OWN, (all, attr, file) => `${attr}="${VERSIONS}/${id}/${file}"`));
  return { out, id, home, files: count(home) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { out, id, files } = buildSite({ out: process.argv[2], id: process.argv[3] });
    console.log(`Page written in ${out}, with the ${files} files of the interface in ${VERSIONS}/${id}/`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
