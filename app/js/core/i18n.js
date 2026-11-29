// Bilingual strings (Spanish / English). UI literals are written inline as
// L('texto', 'text') next to where they are used; content objects use { es, en }.
import { state, setState } from './store.js';
import { prefs } from './platform.js';
import { setLocale } from './util.js';

export const LANGS = ['es', 'en'];

export function L(es, en, vars) {
  let s = state.lang === 'en' ? en : es;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}
/** Resolves a { es, en } content object (or passes plain strings through). */
export function tx(obj, vars) {
  if (obj == null) return '';
  if (typeof obj === 'string') return obj;
  return L(obj.es, obj.en ?? obj.es, vars);
}
/** Spanish plural helper: n(3, 'documento', 'documentos', 'document', 'documents'). */
export function plural(count, es1, esN, en1, enN) {
  return count === 1 ? L(es1, en1) : L(esN, enN);
}

export function initLang() {
  const saved = prefs.get('lang');
  const sys = (navigator.language || 'en').toLowerCase().startsWith('es') ? 'es' : 'en';
  applyLang(saved || sys, false);
}
export function applyLang(lang, persist = true) {
  if (!LANGS.includes(lang)) lang = 'en';
  setLocale(lang === 'es' ? 'es-ES' : 'en-GB');
  document.documentElement.lang = lang;
  if (persist) prefs.set('lang', lang);
  setState({ lang });
}
