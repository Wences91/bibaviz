// Basic cleaning: detection of name variants for authors, institutions, keywords and
// sources. Each detector proposes groups; nothing is changed until the user accepts.
import { fold, key } from '../core/util.js';

function counts(records, field) {
  const m = new Map();
  for (const r of records) {
    const v = r[field];
    if (Array.isArray(v)) for (const x of v) m.set(x, (m.get(x) || 0) + 1);
    else if (v) m.set(v, (m.get(v) || 0) + 1);
  }
  return m;
}
function pickCanonical(variants, prefer) {
  return [...variants].sort((a, b) => (prefer ? prefer(b) - prefer(a) : 0) || b.n - a.n || b.value.length - a.value.length)[0].value;
}
function finish(groups, limit) {
  groups.sort((a, b) => b.total - a.total);
  return limit ? groups.slice(0, limit) : groups;
}

/* ---------- authors ---------- */
function parseAuthor(name) {
  const [sur, ...rest] = name.split(',');
  const surname = fold(sur).replace(/[^a-z]+/g, ' ').trim();
  const givenRaw = rest.join(' ').trim();
  const given = [];
  for (const tok of givenRaw.split(/[\s.]+/).filter(Boolean)) {
    const t = fold(tok).replace(/[^a-z-]/g, '');
    if (!t) continue;
    // "JH" (run-together initials) → j, h
    if (/^[A-Z]{2,3}$/.test(tok)) for (const ch of t) given.push(ch);
    else for (const part of t.split('-').filter(Boolean)) given.push(part);
  }
  return { name, surname, given, full: given.some((g) => g.length > 1), tokens: [...surname.split(' '), ...given].filter(Boolean) };
}
function givenCompatible(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const x = a[i]; const y = b[i];
    if (x === y) continue;
    if (x.length === 1 && y.startsWith(x)) continue;
    if (y.length === 1 && x.startsWith(y)) continue;
    return false;
  }
  return true;
}
const info = (p) => p.given.join('').length + p.given.length;
const surnameWords = (name) => name.split(',')[0].trim().split(/[\s-]+/).length;
const accents = (name) => (name.normalize('NFD').match(/[\u0300-\u036f]/g) || []).length;

/** Groups of author names that probably refer to the same person. */
export function authorVariants(records, { limit = 0 } = {}) {
  const cnt = counts(records, 'authors');
  const parsed = [...cnt.keys()].map(parseAuthor).filter((p) => p.surname);
  const groups = [];
  const used = new Set();

  // 1. Same words in a different order ("Frías, Esteban Romero" / "Romero Frías, Esteban").
  const bySet = new Map();
  for (const p of parsed) {
    if (p.tokens.length < 3 || !p.tokens.every((t) => t.length > 1)) continue;
    const k = [...p.tokens].sort().join(' ');
    let g = bySet.get(k); if (!g) bySet.set(k, g = []); g.push(p);
  }
  for (const g of bySet.values()) {
    if (g.length < 2) continue;
    const variants = g.map((p) => ({ value: p.name, n: cnt.get(p.name) }));
    groups.push({ field: 'authors', variants, total: variants.reduce((s, v) => s + v.n, 0), confidence: 'high', canonical: [...variants].sort((a, b) => b.n - a.n || surnameWords(b.value) - surnameWords(a.value) || accents(b.value) - accents(a.value) || b.value.length - a.value.length)[0].value });
    for (const p of g) used.add(p.name);
  }

  // 2. Same surname, compatible given names (initials vs. full name).
  const bySurname = new Map();
  for (const p of parsed) {
    if (used.has(p.name) || !p.given.length) continue;
    const k = p.surname + '|' + p.given[0][0];
    let g = bySurname.get(k); if (!g) bySurname.set(k, g = []); g.push(p);
  }
  for (const bucket of bySurname.values()) {
    if (bucket.length < 2) continue;
    const clusters = [];
    const fulls = bucket.filter((p) => p.full).sort((a, b) => info(b) - info(a));
    for (const p of fulls) {
      const c = clusters.find((cl) => cl.every((q) => givenCompatible(p.given, q.given)));
      if (c) c.push(p); else clusters.push([p]);
    }
    const nFullClusters = clusters.length;
    for (const p of bucket.filter((q) => !q.full).sort((a, b) => info(b) - info(a))) {
      const fits = clusters.filter((cl) => cl.every((q) => givenCompatible(p.given, q.given)));
      if (fits.length === 1) fits[0].push(p);
      else if (fits.length === 0) clusters.push([p]);
      // several candidates: ambiguous initials, left untouched
    }
    for (const c of clusters) {
      if (c.length < 2) continue;
      const variants = c.map((p) => ({ value: p.name, n: cnt.get(p.name) }));
      groups.push({ field: 'authors', variants, total: variants.reduce((s, v) => s + v.n, 0), confidence: nFullClusters <= 1 ? 'high' : 'mid', canonical: pickCanonical(variants, (v) => v.value.length) });
    }
  }
  return finish(groups, limit);
}

/* ---------- institutions ---------- */
const ORG_MAP = {
  univ: 'university', universidad: 'university', universitat: 'university', universite: 'university', universita: 'university', universidade: 'university', universitaet: 'university', universiteit: 'university', uniwersytet: 'university', universitet: 'university',
  inst: 'institute', instituto: 'institute', institut: 'institute', istituto: 'institute',
  politecn: 'polytechnic', politecnica: 'polytechnic', politecnico: 'polytechnic', polytech: 'polytechnic', polytechnique: 'polytechnic', politecnic: 'polytechnic',
  technol: 'technology', tecnologia: 'technology', tecnol: 'technology', tech: 'technology', technological: 'technology', tecnologico: 'technology',
  sci: 'science', sciences: 'science', ciencias: 'science', ciencia: 'science', cienc: 'science', scientific: 'science', cientificas: 'science',
  ctr: 'center', centre: 'center', centro: 'center', cent: 'center',
  natl: 'national', nacional: 'national', nacl: 'national', nat: 'national',
  coll: 'college', hosp: 'hospital', lab: 'laboratory', labs: 'laboratory', laboratorio: 'laboratory',
  res: 'research', investigacion: 'research', investigaciones: 'research', invest: 'research', recherche: 'research',
  med: 'medical', medicine: 'medical', medicina: 'medical', acad: 'academy', academia: 'academy',
  autonoma: 'autonomous', autonomous: 'autonomous', auton: 'autonomous', state: 'state', estatal: 'state',
  super: 'superior', consejo: 'council', council: 'council', fdn: 'foundation', fundacion: 'foundation', fundacio: 'foundation',
  st: 'saint', saint: 'saint', san: 'saint', sch: 'school', escuela: 'school', fac: 'faculty', facultad: 'faculty', dept: 'department',
};
const ORG_STOP = new Set(['of', 'the', 'de', 'del', 'la', 'el', 'los', 'las', 'y', 'and', 'at', 'in', 'da', 'do', 'dos', 'di', 'des', 'du', 'le', 'for', 'fur', 'van', 'e', 'i', 'a', 'd', 'l']);
export function orgKey(name) {
  const base = key(name.replace(/\([^)]*\)/g, ' '));
  const toks = base.split(' ').filter((t) => t && !ORG_STOP.has(t)).map((t) => ORG_MAP[t] || t);
  return [...new Set(toks)].sort().join(' ');
}
export function institutionVariants(records, { limit = 0 } = {}) {
  const cnt = counts(records, 'institutions');
  const byKey = new Map();
  for (const [name, n] of cnt) { const k = orgKey(name); if (!k) continue; let g = byKey.get(k); if (!g) byKey.set(k, g = []); g.push({ value: name, n }); }
  const groups = [];
  for (const variants of byKey.values()) {
    if (variants.length < 2) continue;
    // Prefer complete, unabbreviated forms: more characters per word.
    groups.push({ field: 'institutions', variants, total: variants.reduce((s, v) => s + v.n, 0), confidence: 'high', canonical: pickCanonical(variants, (v) => (/\b(univ|inst|ctr|natl|politecn|technol)\b/i.test(v.value) ? 0 : 1)) });
  }
  return finish(groups, limit);
}

/* ---------- keywords ---------- */
function singular(t) {
  if (t.length <= 3) return t;
  if (t.endsWith('ies') && t.length > 4) return t.slice(0, -3) + 'y';
  if (/(ss|us|is|ics)$/.test(t)) return t;
  if (/(ches|shes|xes|sses)$/.test(t)) return t.slice(0, -2);
  if (t.endsWith('s')) return t.slice(0, -1);
  return t;
}
export function keywordKey(k) {
  return key(k.replace(/[-_/]/g, ' ')).split(' ').map(singular).join(' ');
}
export function keywordVariants(records, { field = null, limit = 0 } = {}) {
  const fields = field ? [field] : ['kwAuthor', 'kwIndex'];
  const groups = [];
  for (const f of fields) {
    const cnt = counts(records, f); const byKey = new Map();
    for (const [name, n] of cnt) { const k = keywordKey(name); if (!k) continue; let g = byKey.get(k); if (!g) byKey.set(k, g = []); g.push({ value: name, n }); }
    for (const variants of byKey.values()) {
      if (new Set(variants.map((v) => fold(v.value))).size < 2) continue; // case-only differences are handled at analysis time
      groups.push({ field: f, variants, total: variants.reduce((s, v) => s + v.n, 0), confidence: 'high', canonical: pickCanonical(variants) });
    }
  }
  return finish(groups, limit);
}

/* ---------- sources ---------- */
export function sourceVariants(records, { limit = 0 } = {}) {
  const cnt = counts(records, 'source'); const byKey = new Map();
  const norm = (x) => key(x).replace(/^the /, '').replace(/ and /g, ' ');
  for (const [name, n] of cnt) { const k = norm(name); if (!k) continue; let g = byKey.get(k); if (!g) byKey.set(k, g = []); g.push({ value: name, n }); }
  const groups = [];
  for (const variants of byKey.values()) {
    if (variants.length < 2) continue;
    groups.push({ field: 'source', variants, total: variants.reduce((s, v) => s + v.n, 0), confidence: 'high', canonical: pickCanonical(variants, (v) => (v.value === v.value.toUpperCase() ? 0 : 1)) });
  }
  return finish(groups, limit);
}

export const DETECTORS = { authors: authorVariants, institutions: institutionVariants, keywords: keywordVariants, sources: sourceVariants };
