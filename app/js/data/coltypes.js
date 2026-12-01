// What each column of the data sheet holds, the values that do not fit it and how to mend
// them. The kind of a column comes from the unified record; a text column can also be read as
// a category (and back), which makes it countable in the facets of the summary.
import { FIELD, DOC_TYPES, OA, SOURCE_TYPES, normDoi } from './schema.js';
import { countryInfo } from './countries.js';
import { touchData, logAction } from './workspace.js';
import { toCatalan } from '../core/ca.js';

export const KINDS = {
  text: { glyph: 'Abc', label: { es: 'Texto', en: 'Text' }, desc: { es: 'Texto libre, como un título o un resumen.', en: 'Free text, such as a title or an abstract.' } },
  num: { glyph: '#', label: { es: 'Número', en: 'Number' }, desc: { es: 'Una cifra con la que se puede sumar y promediar.', en: 'A figure that can be added up and averaged.' } },
  list: { icon: 'list', label: { es: 'Lista de valores', en: 'List of values' }, desc: { es: 'Varios valores por registro, separados con punto y coma.', en: 'Several values per record, separated by semicolons.' } },
  cat: { icon: 'tag', label: { es: 'Categoría', en: 'Category' }, desc: { es: 'Un valor de un conjunto limitado, que se puede contar y usar para agrupar.', en: 'One value out of a limited set, which can be counted and used to group.' } },
  time: { icon: 'calendar', label: { es: 'Año o fecha', en: 'Year or date' }, desc: { es: 'Sitúa el registro en el tiempo.', en: 'Places the record in time.' } },
  geo: { icon: 'globe', label: { es: 'País', en: 'Country' }, desc: { es: 'Códigos de país, que se pueden llevar a un mapa.', en: 'Country codes, which can be put on a map.' } },
  id: { icon: 'key', label: { es: 'Identificador', en: 'Identifier' }, desc: { es: 'Una clave única, como el DOI, que sirve para enlazar y detectar duplicados.', en: 'A unique key, such as the DOI, used to link and to find duplicates.' } },
};
const BASE = { year: 'time', date: 'time', countries: 'geo', doi: 'id', orcids: 'id', idWos: 'id', idScopus: 'id', idOpenalex: 'id', pmid: 'id', issn: 'id' };

/** The kind a column is read as. */
export function kindOf(ws, f) {
  const own = ws?.settings?.kinds?.[f];
  return own && kindsFor(f).includes(own) ? own : (BASE[f] || FIELD[f].type);
}
/** The kinds a column may be given. Only free text and categories can be swapped. */
export function kindsFor(f) {
  const base = BASE[f] || FIELD[f].type;
  return (base === 'text' || base === 'cat') && !FIELD[f].readonly ? ['text', 'cat'] : [base];
}
export function setKind(ws, f, kind) {
  const kinds = { ...(ws.settings.kinds || {}) };
  if (kind === (BASE[f] || FIELD[f].type)) delete kinds[f]; else kinds[f] = kind;
  ws.settings.kinds = kinds; ws.dirty.meta = true;
}
/** Text columns the user reads as categories, on top of those that already are. */
export const categoryFields = (ws) => Object.keys(FIELD).filter((f) => kindOf(ws, f) === 'cat');

const isEmpty = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
const JOINED = /[;|]/;
// one test per kind of problem: why it does not fit and, when there is a safe way, how to mend it
const CHECKS = {
  num: { bad: (v) => typeof v !== 'number' || !Number.isFinite(v) || v < 0, why: { es: 'no son un número válido', en: 'are not a valid number' },
    fix: { label: { es: 'Convertir a número', en: 'Convert to number' }, run: (v) => { const n = Number(String(v).replace(/[^\d.-]/g, '')); return Number.isFinite(n) && n >= 0 && String(v).match(/\d/) ? n : null; } } },
  year: { bad: (v, now) => !Number.isInteger(v) || v < 1500 || v > now + 1, why: { es: 'no son un año posible', en: 'are not a possible year' },
    fix: { label: { es: 'Vaciar esos años', en: 'Empty those years' }, run: () => null } },
  date: { bad: (v) => !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(String(v)), why: { es: 'no tienen forma de fecha (AAAA-MM-DD)', en: 'do not look like a date (YYYY-MM-DD)' } },
  list: { bad: (v) => !Array.isArray(v) || v.some((x) => JOINED.test(x) || String(x).length > 240), why: { es: 'parecen varios valores unidos en uno', en: 'look like several values joined into one' },
    fix: { label: { es: 'Separar los valores unidos', en: 'Split the joined values' }, run: (v) => [...new Set((Array.isArray(v) ? v : [String(v)]).flatMap((x) => String(x).split(/\s*[;|]\s*/)).map((x) => x.trim()).filter(Boolean))] } },
  countries: { bad: (v) => v.some((c) => !countryInfo(c)), why: { es: 'tienen un código de país que no se reconoce', en: 'hold a country code that is not recognised' } },
  doi: { bad: (v) => !/^10\.\d{4,9}\/\S+$/.test(String(v)), why: { es: 'no tienen forma de DOI', en: 'do not look like a DOI' },
    fix: { label: { es: 'Normalizar o vaciar esos DOI', en: 'Normalise or empty those DOIs' }, run: (v) => normDoi(v) } },
  type: { bad: (v) => !DOC_TYPES[v], why: { es: 'tienen un tipo documental que no se reconoce', en: 'hold a document type that is not recognised' } },
  sourceType: { bad: (v) => !SOURCE_TYPES[v], why: { es: 'tienen un tipo de fuente que no se reconoce', en: 'hold a source type that is not recognised' } },
  oa: { bad: (v) => !OA[v], why: { es: 'tienen una vía de acceso abierto que no se reconoce', en: 'hold an open access route that is not recognised' } },
  lang: { bad: (v) => String(v).length > 3, why: { es: 'no son un código de idioma', en: 'are not a language code' } },
};
function checkFor(f) {
  if (CHECKS[f]) return CHECKS[f];
  const t = FIELD[f].type; if (f === 'issn' || f === 'orcids') return null;
  return t === 'num' ? CHECKS.num : t === 'list' && f !== 'db' && f !== 'gAuthors' ? CHECKS.list : null;
}
/**
 * How a column is doing: { filled, empty, distinct, bad: [ids], why, fix } — `bad` are the
 * records whose value does not fit the kind of the column, `why` says it in words and `fix`,
 * when there is one, is the label of the repair fixColumn applies.
 */
export function checkColumn(records, f, now = new Date().getFullYear()) {
  const c = checkFor(f); const bad = []; let filled = 0; const seen = new Set(); const count = FIELD[f].type !== 'text' || records.length <= 20000;
  for (const r of records) {
    const v = r[f]; if (isEmpty(v)) continue;
    filled++;
    if (count && seen.size < 5000) { if (Array.isArray(v)) for (const x of v) seen.add(x); else seen.add(v); }
    if (c && c.bad(v, now)) bad.push(r.id);
  }
  return { filled, empty: records.length - filled, distinct: count && seen.size < 5000 ? seen.size : null, bad, why: bad.length ? c.why : null, fix: bad.length && c.fix ? c.fix.label : null };
}
/** Mends the values of a column that do not fit its kind. Undoable. Returns how many changed. */
export function fixColumn(ws, f) {
  const c = checkFor(f); if (!c?.fix) return 0;
  const now = new Date().getFullYear(); const old = [];
  for (const r of ws.records) {
    const v = r[f]; if (isEmpty(v) || !c.bad(v, now)) continue;
    old.push([r, v]); r[f] = c.fix.run(v); r.edited = { ...(r.edited || {}), [f]: true };
  }
  if (!old.length) return 0;
  const name = FIELD[f].label;
  logAction(ws, `Columna «${name.es}», ${c.fix.label.es.toLowerCase()} en ${old.length} registros.`, `Column "${name.en}", ${c.fix.label.en.toLowerCase()} in ${old.length} records.`);
  ws.undo.push({ label: { es: `${c.fix.label.es} (${name.es})`, en: `${c.fix.label.en} (${name.en})`, get ca() { return `${toCatalan(c.fix.label.es)} (${toCatalan(name.es)})`; } }, run: () => { for (const [r, v] of old) r[f] = v; } });
  touchData(ws);
  return old.length;
}
