// The texts of the interface, read from the code, and how much of them has its Catalan.
//
//   node scripts/i18n.mjs            says which Spanish texts of app/js have no Catalan yet,
//                                    and which entries of the dictionary no text uses any more
//   node scripts/i18n.mjs --json     prints every text found, as JSON
//
// Texts are written in the code in Spanish and English, as L('…', '…'), tr(lang, '…', '…') or
// { es: '…', en: '…' }. Their Catalan lives in app/js/i18n/ca.js, keyed by the Spanish text. A
// text with something worked out inside it, as in `Quedan ${n} registros`, is kept as a
// pattern, 'Quedan {0} registros', and its Catalan carries the same marks.
//
// No dependencies: the code is read with a small scanner of its own, which knows strings,
// template literals with code inside them, comments and regular expressions.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, relative } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// Functions that take a Spanish text, and the place of that text among their arguments.
const CALLS = { L: [0], tr: [1], T: [0], H: [0, 2], plural: [1, 2], logAction: [1], removeRecords: [2], del: [1] };
const BEFORE_REGEX = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^']);
const WORD_BEFORE_REGEX = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await']);

/**
 * The tokens of a piece of JavaScript: { t: 'id' | 'str' | 'tpl' | 'num' | 're' | 'p', v, at }.
 * A string carries its value; a template literal, its fixed parts (`quasis`) and the tokens
 * of each piece of code between them (`exprs`). Comments are left out.
 */
export function tokenize(src, from = 0, inTemplate = false) {
  const out = []; let i = from; const n = src.length;
  const last = () => out[out.length - 1];
  while (i < n) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2); i = i < 0 ? n : i + 2; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1; while (j < n && src[j] !== c) j += src[j] === '\\' ? 2 : 1;
      out.push({ t: 'str', v: (0, eval)(src.slice(i, j + 1)), at: i }); i = j + 1; continue;
    }
    if (c === '`') {
      const quasis = []; const exprs = []; let j = i + 1; let start = j;
      while (j < n && src[j] !== '`') {
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === '$' && src[j + 1] === '{') {
          quasis.push(src.slice(start, j)); const inner = tokenize(src, j + 2, true); exprs.push(inner.tokens); j = inner.end + 1; start = j; continue;
        }
        j++;
      }
      quasis.push(src.slice(start, j));
      out.push({ t: 'tpl', quasis: quasis.map((q) => (0, eval)('`' + q + '`')), exprs, at: i }); i = j + 1; continue;
    }
    if (c === '/') {
      const p = last(); const regex = !p || (p.t === 'p' && BEFORE_REGEX.has(p.v)) || (p.t === 'id' && WORD_BEFORE_REGEX.has(p.v));
      if (regex) {
        let j = i + 1; let cls = false;
        while (j < n && (cls || src[j] !== '/')) { if (src[j] === '\\') { j += 2; continue; } if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; else if (src[j] === '\n') break; j++; }
        j++; while (j < n && /[a-z]/i.test(src[j])) j++;
        out.push({ t: 're', v: src.slice(i, j), at: i }); i = j; continue;
      }
    }
    if (/[A-Za-z_$]/.test(c)) { let j = i + 1; while (j < n && /[\w$]/.test(src[j])) j++; out.push({ t: 'id', v: src.slice(i, j), at: i }); i = j; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) { let j = i + 1; while (j < n && /[\w.]/.test(src[j])) j++; out.push({ t: 'num', v: src.slice(i, j), at: i }); i = j; continue; }
    if (inTemplate && c === '}') {
      // the brace that closes the code of a template, unless it closes one opened inside that code
      let depth = 0; for (const t of out) if (t.t === 'p') { if (t.v === '{') depth++; else if (t.v === '}') depth--; }
      if (depth === 0) return { tokens: out, end: i };
    }
    const three = src.slice(i, i + 3); const two = src.slice(i, i + 2);
    const v = ['===', '!==', '...', '**=', '<<=', '>>=', '&&=', '||=', '??='].includes(three) ? three : ['=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '**'].includes(two) ? two : c;
    out.push({ t: 'p', v, at: i }); i += v.length;
  }
  return inTemplate ? { tokens: out, end: n } : out;
}

const OPEN = { '(': ')', '[': ']', '{': '}' };
/** The tokens from `i` up to the comma or the closing bracket that ends them: [tokens, index after]. */
function upTo(tokens, i) {
  const out = []; let depth = 0;
  for (; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.t === 'p') { if (OPEN[t.v]) depth++; else if (t.v === ')' || t.v === ']' || t.v === '}') { if (depth === 0) break; depth--; } else if (t.v === ',' && depth === 0) break; }
    out.push(t);
  }
  return [out, i];
}
/** A text as it is kept in the dictionary: the string, or the template with {0}, {1}… where code goes. */
function textOf(arg) {
  if (arg.length !== 1) return null; const t = arg[0];
  if (t.t === 'str') return { key: t.v, pattern: false };
  if (t.t === 'tpl') return t.exprs.length ? { key: t.quasis.map((q, i) => (i ? `{${i - 1}}` : '') + q).join(''), pattern: true } : { key: t.quasis[0], pattern: false };
  return null;
}
/**
 * The texts written inside the code of a text, as in `… ${n ? `, ${n} por título` : ' (sin comparar)'}`.
 * They reach the screen as pieces of the outer text, so they need their Catalan too. Only what
 * reads as a phrase counts, with a letter and a space, which leaves out keys and separators.
 */
function nested(tok, found, at) {
  if (tok.t !== 'tpl') return;
  for (const expr of tok.exprs) for (const t of expr) {
    if (t.t !== 'str' && t.t !== 'tpl') continue;
    const text = textOf([t]);
    if (text && /\p{L}/u.test(text.key.replace(/\{\d+\}/g, '')) && text.key.trim().includes(' ')) found(text, at);
    nested(t, found, at);
  }
}
/** Walks the tokens of a file and calls `found(text, token)` for every Spanish text, `odd(token, why)` for what it cannot read. */
function walk(tokens, found, odd) {
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.t === 'tpl') { for (const e of t.exprs) walk(e, found, odd); continue; }
    if (t.t !== 'id') continue; const next = tokens[i + 1]; const prev = tokens[i - 1];
    if (CALLS[t.v] && next?.t === 'p' && next.v === '(' && !(prev?.t === 'p' && (prev.v === '.' || prev.v === '?.')) && !(prev?.t === 'id' && prev.v === 'function')) {
      let j = i + 2; const args = [];
      while (j < tokens.length) { const [arg, end] = upTo(tokens, j); args.push(arg); j = end; if (tokens[j]?.v === ',') { j++; continue; } break; }
      // a definition, as in `const tr = (lang, es, en) =>`, is not a call
      if (tokens[j + 1]?.t === 'p' && tokens[j + 1].v === '=>') continue;
      for (const k of CALLS[t.v]) { const arg = args[k]; if (!arg || !arg.length) continue; const text = textOf(arg); if (text) { found(text, t); nested(arg[0], found, t); } else if (!(arg.length === 1 && arg[0].t === 'id') && !arg.some((x) => x.t === 'p' && x.v === '.')) odd(t, `${t.v}(…) with a text that is not a single literal`); }
      continue;
    }
    if (t.v === 'es' && next?.t === 'p' && next.v === ':' && prev?.t === 'p' && (prev.v === '{' || prev.v === ',')) {
      const [arg] = upTo(tokens, i + 2); const text = textOf(arg);
      if (text) { found(text, t); nested(arg[0], found, t); } else if (arg.some((x) => x.t === 'str' || x.t === 'tpl')) odd(t, '{ es: … } with a text that is not a single literal');
    }
  }
}
const lineOf = (src, at) => src.slice(0, at).split('\n').length;
function filesUnder(dir) { return readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? (f === 'vendor' || f === 'i18n' ? [] : filesUnder(p)) : /\.js$/.test(f) ? [p] : []; }); }

/**
 * Every Spanish text of the interface: { texts: Map(key → { pattern, where: ['file:line'] }), odd: [] }.
 */
export function extract(root = join(ROOT, 'app', 'js')) {
  const texts = new Map(); const odd = [];
  for (const file of filesUnder(root).sort()) {
    const src = readFileSync(file, 'utf8'); const rel = relative(ROOT, file);
    walk(tokenize(src), (text, tok) => {
      if (!text.key.trim() || !/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(text.key.replace(/\{\d+\}/g, ''))) return;   // nothing to translate in a number or a sign
      let e = texts.get(text.key); if (!e) texts.set(text.key, e = { pattern: text.pattern, where: [] });
      e.where.push(`${rel}:${lineOf(src, tok.at)}`);
    }, (tok, why) => odd.push(`${rel}:${lineOf(src, tok.at)} ${why}`));
  }
  return { texts, odd };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { texts, odd } = extract();
  if (process.argv.includes('--json')) { console.log(JSON.stringify([...texts].map(([key, e]) => ({ key, pattern: e.pattern, where: e.where })), null, 1)); process.exit(0); }
  let CA = {}; let CA_PATTERNS = [];
  try { ({ CA, CA_PATTERNS } = await import(pathToFileURL(join(ROOT, 'app', 'js', 'i18n', 'ca.js')).href)); } catch { /* no dictionary yet */ }
  const pats = new Map(CA_PATTERNS); const missing = [...texts].filter(([k, e]) => (e.pattern ? !pats.has(k) : CA[k] === undefined));
  const stale = [...Object.keys(CA).filter((k) => !texts.has(k)), ...[...pats.keys()].filter((k) => !texts.has(k))];
  console.log(`${texts.size} textos en español, ${[...texts.values()].filter((e) => e.pattern).length} de ellos con algo calculado dentro.`);
  console.log(`${missing.length} sin catalán, ${stale.length} entradas del diccionario que ya no usa ningún texto.`);
  for (const [k, e] of missing.slice(0, 40)) console.log(`  falta   ${e.where[0]}  ${JSON.stringify(k).slice(0, 110)}`);
  for (const k of stale.slice(0, 40)) console.log(`  sobra   ${JSON.stringify(k).slice(0, 110)}`);
  for (const o of odd) console.log(`  revisar ${o}`);
  process.exit(missing.length ? 1 : 0);
}
