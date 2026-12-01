// Catalan, the third language of the interface.
//
// Texts are written in the code in Spanish and English, as L('…', '…'), tr(lang, '…', '…') or
// { es, en }. Their Catalan lives in one dictionary, app/js/i18n/ca.js, keyed by the Spanish
// text, and is loaded the first time Catalan is chosen. A text with something worked out
// inside it, as in `Quedan ${n} registros`, is found by its pattern, 'Quedan {0} registros'.
// What has no Catalan yet is shown in Spanish. `node scripts/i18n.mjs` says what is missing.
//
// This module depends on nothing, so that data and drawing code can use it too.

let exact = null;            // Spanish text → Catalan
let patterns = [];           // [{ re, ca }], the most specific first
const cache = new Map();     // what the patterns already gave

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Sets the dictionary: { 'texto': 'text' } and [['Quedan {0}', 'En queden {0}'], …]. */
export function setCatalan(dict, pats = []) {
  exact = dict || null; cache.clear();
  patterns = (pats || []).map(([es, ca]) => {
    const parts = es.split(/\{\d+\}/); const order = [...es.matchAll(/\{(\d+)\}/g)].map((m) => +m[1]);
    // `glued` are the marks with nothing between them and the next one, as in `…${a}${b}`
    const glued = order.map((k, i) => i + 1 < order.length && parts[i + 1] === '');
    return { re: new RegExp('^' + parts.map(escapeRe).join('([\\s\\S]*?)') + '$'), ca, order, glued, weight: parts.join('').length };
  }).sort((a, b) => b.weight - a.weight);
}
/** Loads the dictionary, once. */
export async function loadCatalan() {
  if (exact) return;
  const m = await import('../i18n/ca.js'); setCatalan(m.CA, m.CA_PATTERNS);
}
export const hasCatalan = () => !!exact;

// A piece set inside a longer text, such as the name of a level: as it is, with its first
// letter turned to lower case, as a list of such pieces or as a text with pieces of its own.
function piece(s) {
  if (exact[s] !== undefined) return exact[s];
  const up = s.charAt(0).toUpperCase() + s.slice(1);
  if (up !== s && exact[up] !== undefined) { const c = exact[up]; return c.charAt(0).toLowerCase() + c.slice(1); }
  const c = toCatalan(s); if (c !== s) return c;
  return s.includes(', ') ? s.split(', ').map(piece).join(', ') : s;
}
// Two things worked out one after the other, as in `…${a}${b}`, come out of a text as a single
// run. It is cut where the most of it has its Catalan, and what has none is left as it is.
function pair(s) {
  let best = null;
  for (let i = 0; i <= s.length && s.length <= 400; i++) {
    const a = s.slice(0, i); const b = s.slice(i); const ca = a && piece(a); const cb = b && piece(b);
    const score = (ca !== a ? a.length : 0) + (cb !== b ? b.length : 0);
    if (score && (!best || score > best.score)) best = { score, a: ca, b: cb };
  }
  return best ? [best.a, best.b] : [s, ''];
}
// «de» before a name set inside a text loses its vowel when the name starts with one, as in
// «d'OpenAlex» or «d'autors». Not before i or u followed by a vowel, nor before a capital H,
// which in the names that reach here is usually sounded. Before a figure, «de» and «el» lose
// it only with 1 and 11, which are read «u» and «onze», as in «l'1 %».
const ONE = /^1{1,2}(?![\d.\u00a0\u202f])/;
const ELIDES = /^(?![iu][aeiouàèéíòóú])(?:[aeiouàèéíòóú]|h[aeiouàèéíòóú]|[AEIOUÀÈÉÍÒÓÚ])/;
function joined(word, v) {
  const de = word[0] === 'd' || word[0] === 'D';
  if (ONE.test(v) || (de && ELIDES.test(v))) return (de ? word[0] : word[0] === 'E' ? 'L' : 'l') + "'" + v;
  return word + v;
}
/** The Catalan of a Spanish text of the interface, or the text itself when it has none. */
export function toCatalan(es) {
  if (typeof es !== 'string' || !exact || !es) return es;
  const hit = exact[es]; if (hit !== undefined) return hit;
  let c = cache.get(es); if (c !== undefined) return c;
  c = es;
  for (const p of patterns) {
    const m = p.re.exec(es); if (!m) continue;
    const got = {};
    for (let i = 0; i < p.order.length; i++) {
      if (p.glued[i]) { [got[p.order[i]], got[p.order[i + 1]]] = pair(m[i + 1] + m[i + 2]); i++; } else got[p.order[i]] = piece(m[i + 1]);
    }
    c = p.ca.replace(/(\b(?:[dD]e|[eE]l) )?\{(\d+)\}/g, (all, word, k) => { const v = got[k] ?? ''; return word ? joined(word, v) : v; }); break;
  }
  if (cache.size > 4000) cache.clear();
  cache.set(es, c); return c;
}
/** The text of a { es, en } object in a language. In Catalan, its own `ca` or that of its Spanish. */
export function inLang(obj, lang) {
  if (obj == null) return undefined;
  if (lang !== 'ca') return obj[lang];
  if (Object.prototype.hasOwnProperty.call(obj, 'ca')) return obj.ca;
  return typeof obj.es === 'string' ? toCatalan(obj.es) : obj.es;
}
/** One of two texts by language, or the Catalan of the Spanish one. */
export const tr = (lang, es, en) => (lang === 'es' ? es : lang === 'ca' ? toCatalan(es) : en);
/** The locale numbers and dates are written in. */
export const localeOf = (lang) => (lang === 'es' ? 'es-ES' : lang === 'ca' ? 'ca-ES' : 'en-GB');
