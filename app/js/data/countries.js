// Country recognition and naming. Internally countries are ISO 3166-1 alpha-2 codes.
import { fold } from '../core/util.js';
import { asset } from '../core/asset.js';

let TABLE = [];
const byCode = new Map();
const byName = new Map();

// Spellings used by bibliographic databases that the generic table does not cover.
const EXTRA = {
  US: ['usa', 'u s a', 'united states of america', 'estados unidos', 'ee uu', 'eeuu'],
  GB: ['uk', 'u k', 'england', 'scotland', 'wales', 'north ireland', 'northern ireland', 'great britain', 'reino unido', 'inglaterra', 'escocia'],
  CN: ['peoples r china', 'p r china', 'pr china', 'china mainland', 'people s republic of china'],
  KR: ['south korea', 'republic of korea', 'korea republic of', 'corea del sur'],
  KP: ['north korea', 'dem peoples rep korea'],
  RU: ['russia', 'russian federation', 'rusia'],
  IR: ['iran', 'islamic republic of iran'],
  CZ: ['czech republic', 'czechia', 'republica checa'],
  TR: ['turkey', 'turkiye', 'turquia'],
  VN: ['viet nam', 'vietnam'],
  TW: ['taiwan', 'taiwan roc', 'chinese taipei'],
  CD: ['dem rep congo', 'democratic republic of the congo', 'dr congo'],
  CG: ['rep congo', 'republic of the congo'],
  CI: ['cote ivoire', 'cote d ivoire', 'ivory coast', 'costa de marfil'],
  BO: ['bolivia'], VE: ['venezuela'], TZ: ['tanzania'], SY: ['syria'], LA: ['laos'], MD: ['moldova'],
  MK: ['north macedonia', 'macedonia'], BN: ['brunei'], NL: ['netherlands', 'the netherlands', 'holland', 'paises bajos'],
  AE: ['u arab emirates', 'united arab emirates', 'uae'], BA: ['bosnia herceg', 'bosnia and herzegovina', 'bosnia herzegovina'],
  DO: ['dominican rep', 'dominican republic'], CF: ['cent afr republ'], TT: ['trinid tobago', 'trinidad tobago'],
  PS: ['palestine', 'state of palestine'], HK: ['hong kong'], MO: ['macau', 'macao'], SK: ['slovakia', 'slovak republic'],
  DE: ['fed rep ger', 'germany', 'alemania'], BR: ['brasil'], MX: ['mexico'], PE: ['peru'], ES: ['espana'],
};

export function initCountries(table) {
  TABLE = table;
  byCode.clear(); byName.clear();
  for (const c of table) {
    byCode.set(c.a2, c);
    for (const n of [c.en, c.es, c.a3, ...(c.alt || [])]) {
      const k = nameKey(n);
      if (k && !byName.has(k)) byName.set(k, c.a2);
    }
  }
  for (const [code, names] of Object.entries(EXTRA)) for (const n of names) byName.set(nameKey(n), code);
}
export async function loadCountries() {
  if (TABLE.length) return;
  const res = await fetch(asset('vendor/countries.json'));
  initCountries(await res.json());
}

const nameKey = (s) => fold(s).replace(/[^a-z0-9]+/g, ' ').trim();

/** Resolves a country written any way ("USA", "Peoples R China", "ES", "España") to ISO-2. */
export function countryCode(raw) {
  if (!raw) return '';
  let s = String(raw).trim();
  if (/^[A-Za-z]{2}$/.test(s) && byCode.has(s.toUpperCase())) return s.toUpperCase();
  let k = nameKey(s);
  if (byName.has(k)) return byName.get(k);
  // WoS addresses end like "Phoenix, AZ 85004 USA" or "NY 10027 USA".
  const m = /\busa$/.test(k) ? 'US' : null;
  if (m) return m;
  k = k.replace(/^\d+\s+|\s+\d+$/g, '');
  return byName.get(k) || '';
}
let catalan = null;
export function countryName(code, lang = 'es') {
  const c = byCode.get(code);
  if (!c) return code;
  if (lang === 'ca') { try { return (catalan ||= new Intl.DisplayNames(['ca'], { type: 'region' })).of(code) || c.es; } catch { return c.es; } }
  return lang === 'es' ? c.es : c.en;
}
export const countryInfo = (code) => byCode.get(code) || null;
export const allCountries = () => TABLE;
