// The languages of the interface: Spanish, English and Catalan. UI literals are written
// inline in Spanish and English, as L('texto', 'text'), next to where they are used; content
// objects use { es, en }. Catalan comes from one dictionary keyed by the Spanish text (see
// ca.js), so the code carries no third string.
import { state, setState } from './store.js';
import { prefs } from './platform.js';
import { setLocale } from './util.js';
import { toCatalan, inLang, loadCatalan, localeOf } from './ca.js';

export const LANGS = ['es', 'en', 'ca'];

export function L(es, en, vars) {
  let s = state.lang === 'en' ? en : state.lang === 'ca' ? toCatalan(es) : es;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}
/** Resolves a { es, en } content object (or passes plain strings through). */
export function tx(obj, vars) {
  if (obj == null) return '';
  if (typeof obj === 'string') return obj;
  let s = inLang(obj, state.lang) ?? obj.es ?? '';
  if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}
/** Spanish plural helper: n(3, 'documento', 'documentos', 'document', 'documents'). */
export function plural(count, es1, esN, en1, enN) {
  return count === 1 ? L(es1, en1) : L(esN, enN);
}

/** Uses the saved choice, or the language of the system the first time. */
export function initLang() {
  const saved = prefs.get('lang');
  const nav = (navigator.language || 'en').toLowerCase(); const sys = nav.startsWith('ca') ? 'ca' : nav.startsWith('es') ? 'es' : 'en';
  return applyLang(saved || sys, false);
}
/** Changes the language. Catalan loads its dictionary first, so the change waits for it. */
export async function applyLang(lang, persist = true) {
  if (!LANGS.includes(lang)) lang = 'en';
  if (lang === 'ca') { try { await loadCatalan(); } catch (e) { console.error(e); lang = 'es'; } }
  setLocale(localeOf(lang));
  document.documentElement.lang = lang;
  if (persist) prefs.set('lang', lang);
  setState({ lang });
}
