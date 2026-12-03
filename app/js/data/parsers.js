// Readers for the export formats of Web of Science, Scopus and OpenAlex, plus RIS,
// BibTeX and generic CSV. Every reader returns records in the unified schema.
import { clean, smartCase, toNum, toYear, uniq, fold, decodeBytes } from '../core/util.js';
import { emptyRecord, normType, normOa, normLang, normDoi, normSourceType, fillSourceType } from './schema.js';
import { countryCode } from './countries.js';

/* ---------- delimited text ---------- */
/**
 * Rows of a delimited text. Fields are cut out of the text as slices: building them one
 * character at a time keeps a chain of fragments alive for every character and runs out of
 * memory with files of a few hundred megabytes.
 */
export function parseDelimited(text, delim = ',', quoted = true, partial = null) {
  const rows = []; let row = []; const n = text.length; const D = delim.charCodeAt(0); let i = 0;
  // `partial` is for a text that is one piece of a longer one: the row it ends in the middle of
  // is left out, and partial.consumed says where it started, to read it again with what follows
  let rowStart = 0;
  const fieldEnd = (k) => { while (k < n) { const c = text.charCodeAt(k); if (c === D || c === 10 || c === 13) break; k++; } return k; };
  while (i < n) {
    let field;
    if (quoted && text.charCodeAt(i) === 34) {
      // quoted field: everything up to the closing quote, with "" standing for one quote
      let parts = null; let start = i + 1; let j = start;
      for (;;) {
        const q = text.indexOf('"', j);
        if (q < 0) { j = n; break; }                                   // never closed: take the rest
        if (text.charCodeAt(q + 1) === 34) { (parts || (parts = [])).push(text.slice(start, q + 1)); start = q + 2; j = start; continue; }
        j = q; break;
      }
      field = parts ? parts.join('') + text.slice(start, j) : text.slice(start, j);
      i = j < n ? j + 1 : n;
      const k = fieldEnd(i); if (k > i) field += text.slice(i, k);     // stray text after the closing quote
      i = k;
    } else { const k = fieldEnd(i); field = text.slice(i, k); i = k; }
    row.push(field);
    if (i >= n) break;
    const c = text.charCodeAt(i);
    if (c === D) { i++; if (i >= n) row.push(''); continue; }
    if (c === 13 && text.charCodeAt(i + 1) === 10) i++;
    i++;
    if (row.length > 1 || row[0] !== '') rows.push(row);
    row = []; rowStart = i;
  }
  if (partial) { partial.consumed = Math.min(rowStart, n); return rows; }
  if (row.length > 1 || (row.length === 1 && row[0] !== '')) rows.push(row);
  return rows;
}
const rowObject = (head, r) => { const o = {}; for (let i = 0; i < head.length; i++) o[head[i]] = r[i] ?? ''; return o; };
function toObjects(rows) {
  if (!rows.length) return [];
  const head = rows[0].map((h) => clean(h));
  return rows.slice(1).map((r) => rowObject(head, r));
}
/**
 * A record that owns its texts. What a reader cuts out of a file is a slice of the whole text,
 * and one slice kept alive keeps the whole file in memory. The copy also stores each text in
 * one byte per character whenever it can.
 */
const own = (r) => JSON.parse(JSON.stringify(r));
const split = (s, sep = ';') => (s ? String(s).split(sep).map(clean).filter(Boolean) : []);

/* ---------- names ---------- */
const PARTICLES = new Set(['de', 'del', 'de la', 'la', 'las', 'los', 'van', 'von', 'der', 'den', 'da', 'das', 'do', 'dos', 'di', 'du', 'le', 'el', 'al', 'bin', 'ibn', 'ter', 'ten', 'san', 'st']);
/** "Wenceslao Arroyo-Machado" → "Arroyo-Machado, Wenceslao" (best effort for given-name-first sources). */
export function invertName(display) {
  const s = clean(display);
  if (!s || s.includes(',')) return s;
  const parts = s.split(' ');
  if (parts.length === 1) return s;
  let i = parts.length - 1;
  while (i > 1 && PARTICLES.has(parts[i - 1].toLowerCase())) i--;
  return `${parts.slice(i).join(' ')}, ${parts.slice(0, i).join(' ')}`;
}
const ORG_RE = /univ|instit|college|school|hospital|cent(er|re|ro)\b|council|academ|laborator|consejo|csic|polit[eé]c|fundaci|foundation|agency|minist|national|nacional|company|\binc\b|\bltd\b|gmbh|corp|observator|museum|clinic|facult/i;
/** Picks the organisation out of "Dept, University, City, Country". */
function orgFromAffiliation(aff) {
  const parts = aff.split(',').map(clean).filter(Boolean);
  if (parts.length <= 1) return parts[0] || '';
  const body = parts.slice(0, -1); // drop country
  const uni = body.find((p) => /univ|polit[eé]c|college|institute of technology|\bcsic\b/i.test(p));
  if (uni) return uni;
  const org = body.find((p) => ORG_RE.test(p));
  return org || body[0];
}
function addCountry(list, raw) { const c = countryCode(raw); if (c && !list.includes(c)) list.push(c); }

/* ====================== Web of Science ====================== */
const WOS_LIST_LINE = new Set(['AU', 'AF', 'CR', 'C1', 'C3', 'BA', 'BF', 'BE', 'CA', 'GP']);
function parseWosTagged(text) {
  const out = []; let rec = null; let tag = null;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('ER')) { if (rec) out.push(rec); rec = null; tag = null; continue; }
    const t = line.slice(0, 2);
    if (t.trim() && line[2] === ' ' && /^[A-Z][A-Z0-9]$/.test(t)) {
      if (t === 'FN' || t === 'VR' || t === 'EF') continue;
      rec = rec || {}; tag = t; rec[tag] = [line.slice(3)];
    } else if (rec && tag && line.startsWith('   ')) rec[tag].push(line.slice(3));
  }
  return out.map((r) => {
    const o = {};
    for (const [k, v] of Object.entries(r)) o[k] = WOS_LIST_LINE.has(k) ? v.join('; ') : v.join(' ');
    return o;
  });
}
function wosAddresses(c1) {
  if (!c1) return [];
  const s = clean(c1);
  return (s.includes('[') ? s.split(/;\s*(?=\[)/) : s.split(/;\s*/)).map((a) => a.replace(/^\[[^\]]*\]\s*/, '').replace(/\.$/, '')).map(clean).filter(Boolean);
}
function wosRecord(t) {
  const r = emptyRecord();
  r.db = ['wos'];
  r.idWos = clean(t.UT);
  r.title = clean(t.TI);
  r.authors = split(t.AF || t.AU).map((a) => a.replace(/\s+/g, ' '));
  r.source = smartCase(t.SO || t.SE || t.BS);
  r.type = normType(t.DT) || (t.PT === 'B' ? 'book' : t.PT === 'C' ? 'proceedings' : '');
  r.sourceType = { J: 'journal', B: 'book', S: 'bookSeries', C: 'conference', P: 'other' }[clean(t.PT).toUpperCase()] || '';
  r.lang = normLang(t.LA);
  r.kwAuthor = split(t.DE);
  r.kwIndex = split(t.ID).map((k) => (k === k.toUpperCase() ? k.toLowerCase() : k));
  r.abstract = clean(t.AB);
  const addrs = wosAddresses(t.C1);
  r.affiliations = addrs;
  for (const a of addrs) addCountry(r.countries, a.split(',').pop());
  if (!r.countries.length && t.RP) for (const a of split(t.RP.replace(/\([^)]*\)/g, ''), ';')) addCountry(r.countries, a.replace(/\.$/, '').split(',').pop());
  const c3 = split(t.C3);
  const c1orgs = uniq(addrs.map((a) => clean(a.split(',')[0])));
  r.institutions = c3.length ? c3 : c1orgs;
  r.x = { c1orgs, c3 };
  r.orcids = split(t.OI).map((x) => x.split('/').pop()).filter((x) => /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(x));
  r.funders = uniq(split(t.FU).map((f) => clean(f.replace(/\[[^\]]*\]/g, ''))).filter(Boolean));
  const cr = split(t.CR);
  if (cr.length) r.refs.wos = cr;
  r.nRefs = toNum(t.NR) ?? (cr.length || null);
  r.citesWos = toNum(t.TC);
  r.publisher = smartCase(t.PU);
  r.issn = uniq([clean(t.SN), clean(t.EI)].filter(Boolean));
  r.year = toYear(t.PY) ?? toYear(t.EA || t.PD || '');
  r.date = clean([t.PD, t.PY].filter(Boolean).join(' '));
  r.volume = clean(t.VL); r.issue = clean(t.IS);
  r.pages = t.BP ? clean(t.BP) + (t.EP && t.EP !== t.BP ? '-' + clean(t.EP) : '') : clean(t.AR);
  r.doi = normDoi(t.DI) || normDoi(t.D2);
  r.categories = split(t.WC);
  r.areas = split(t.SC);
  r.pmid = clean(t.PM);
  r.oa = normOa(t.OA) || (t.OA === '' ? 'closed' : '');
  return r;
}
const wosIsTagged = (head) => /^(\uFEFF)?FN /.test(head) || /^PT [A-Z]\s*$/m.test(head);
const wosRow = (t) => (t.TI || t.UT ? wosRecord(t) : null);
export function parseWos(text) {
  const rows = wosIsTagged(text.slice(0, 400)) ? parseWosTagged(text) : toObjects(parseDelimited(text, '\t', false));
  return rows.map(wosRow).filter(Boolean);
}

/* ====================== Scopus ====================== */
// Scopus separates with a semicolon both the references of a document and the authors of each
// reference ("Adams J.; Gurney K.A.; Marshall S., Title, Source, 72, pp. 325-344, (2007); Alberts
// B., …"). A piece that is only a name with initials is therefore an author of the reference
// that follows, not a reference of its own.
const AUTHOR_ONLY = /^[^,()]{1,60}\s(?:\p{Lu}\.-?)+$/u;
/** Puts back together the references that a plain split on semicolons breaks by author. */
export function joinScopusRefs(parts) {
  const out = []; let authors = [];
  for (const p of parts) {
    if (AUTHOR_ONLY.test(p)) { authors.push(p); continue; }
    out.push(authors.length ? authors.join('; ') + '; ' + p : p); authors = [];
  }
  if (authors.length) out.push(authors.join('; '));
  return out;
}
function scopusRecord(o) {
  const r = emptyRecord();
  r.db = ['scopus'];
  r.idScopus = clean(o.EID);
  r.title = clean(o.Title);
  const full = split(o['Author full names']);
  if (full.length) {
    r.authors = full.map((a) => clean(a.replace(/\s*\(\d+\)\s*$/, '')));
    r.x = { auScopus: full.map((a) => (/\((\d+)\)\s*$/.exec(a) || [])[1] || '') };
  } else {
    r.authors = split(o.Authors).map((a) => a.replace(/^(\S.*?)\s+((?:[A-Z]\.-?\s?)+)$/, '$1, $2').trim());
    r.x = {};
  }
  r.year = toYear(o.Year);
  r.source = clean(o['Source title']);
  r.volume = clean(o.Volume); r.issue = clean(o.Issue);
  r.pages = o['Page start'] ? clean(o['Page start']) + (o['Page end'] ? '-' + clean(o['Page end']) : '') : clean(o['Art. No.']);
  r.citesScopus = toNum(o['Cited by']) ?? 0;
  r.doi = normDoi(o.DOI);
  r.affiliations = split(o.Affiliations);
  for (const a of r.affiliations) { addCountry(r.countries, a.split(',').pop()); }
  r.institutions = uniq(r.affiliations.map(orgFromAffiliation).filter(Boolean));
  r.abstract = /^\[no abstract available\]$/i.test(clean(o.Abstract)) ? '' : clean(o.Abstract);
  r.kwAuthor = split(o['Author Keywords']);
  r.kwIndex = split(o['Index Keywords']);
  r.funders = uniq(split(o['Funding Details']).map((f) => clean(f.replace(/^[^,]*\d[^,]*,\s*/, '').split(',')[0])).filter(Boolean));
  const refs = joinScopusRefs(split(o.References));
  if (refs.length) r.refs.scopus = refs;
  r.nRefs = refs.length || null;
  r.publisher = clean(o.Publisher);
  r.issn = split(o.ISSN).map((s) => (/^\w{8}$/.test(s) ? s.slice(0, 4) + '-' + s.slice(4) : s));
  r.lang = normLang(o['Language of Original Document']);
  r.type = normType(o['Document Type']);
  if (/^retracted$/i.test(clean(o['Document Type']))) r.x.retracted = true;   // Scopus gives a retracted paper a document type of its own
  r.oa = o['Open Access'] ? (normOa(o['Open Access']) || 'closed') : 'closed';
  r.pmid = clean(o['PubMed ID']);
  return r;
}
const scopusRow = (o) => (o.Title || o.EID ? scopusRecord(o) : null);
export function parseScopus(text) {
  return toObjects(parseDelimited(text, ',')).map(scopusRow).filter(Boolean);
}

/* ====================== OpenAlex ====================== */
const pipe = (s) => split(s, '|');
const shortId = (s) => clean(s).replace(/^https?:\/\/openalex\.org\//, '');
function openalexCsvRecord(o) {
  const r = emptyRecord();
  r.db = ['openalex'];
  r.idOpenalex = shortId(o['Work ID'] || o.id);
  r.title = clean(o.Title || o.title || o.display_name);
  r.authors = pipe(o.Author || o['authorships.author.display_name']).map(invertName);
  r.orcids = pipe(o.ORCID || o['authorships.author.orcid']).map((x) => x.replace(/^https?:\/\/orcid\.org\//, ''));
  r.x = { auOpenalex: pipe(o['Author IDs'] || o['authorships.author.id']).map(shortId), ror: uniq(pipe(o['ROR ID']).map((x) => x.replace(/^https?:\/\/ror\.org\//, ''))) };
  r.year = toYear(o.Year || o.publication_year);
  r.date = clean(o.Date || o.publication_date);
  r.citesOpenalex = toNum(o['Citation count'] ?? o.cited_by_count) ?? 0;
  r.source = clean(o.Source || o['primary_location.source.display_name']);
  r.type = normType(o.Type || o.type);
  r.sourceType = normSourceType(o['Source type'] || o['primary_location.source.type']);
  r.x.typeRaw = clean(o.Type || o.type);
  r.lang = normLang(o.Language || o.language);
  r.kwIndex = pipe(o.Keyword || o['keywords.display_name']);
  r.topic = clean(pipe(o.Topic || o['primary_topic.display_name'])[0]);
  r.subfield = clean(pipe(o.Subfield || o['primary_topic.subfield.display_name'])[0]);
  r.field = clean(pipe(o.Field || o['primary_topic.field.display_name'])[0]);
  r.domain = clean(pipe(o.Domain || o['primary_topic.domain.display_name'])[0]);
  r.institutions = uniq(pipe(o.Institution || o['authorships.institutions.display_name']));
  for (const c of pipe(o.Country || o['authorships.countries'])) addCountry(r.countries, c);
  r.funders = uniq(pipe(o.Funder || o['grants.funder_display_name']));
  r.oa = normOa(o['Open Access status'] || o['open_access.oa_status']);
  r.fwci = toNum(o.FWCI ?? o.fwci);
  r.pctile = toNum(o['Citation percentile by subfield'] ?? o['citation_normalized_percentile.value']);
  const cites = pipe(o.Cites || o.referenced_works).map(shortId);
  if (cites.length) r.refs.openalex = cites;
  r.nRefs = toNum(o['Reference count'] ?? o.referenced_works_count) ?? (cites.length || null);
  r.doi = normDoi(o.DOI || o.doi);
  r.issn = pipe(o.ISSN || o['primary_location.source.issn']);
  r.pmid = clean(o.PMID || '').replace(/^https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\//, '');
  r.abstract = clean(o.Abstract || o.abstract);
  if (/^is retracted$/i.test(clean(o.Retracted))) r.x.retracted = true;
  if (/^is paratext$/i.test(clean(o['Is paratext']))) r.x.paratext = true;
  return r;
}
const openalexRow = (o) => (o['Work ID'] || o.id || o.Title ? openalexCsvRecord(o) : null);
export function parseOpenalexCsv(text) {
  return toObjects(parseDelimited(text, ',')).map(openalexRow).filter(Boolean);
}
function abstractFromIndex(inv) {
  if (!inv) return '';
  const words = [];
  for (const [w, pos] of Object.entries(inv)) for (const p of pos) words[p] = w;
  return clean(words.join(' '));
}
/** Maps a work object from the OpenAlex API (or a JSON export) to the unified schema. */
export function openalexWork(w) {
  const r = emptyRecord();
  r.db = ['openalex'];
  r.idOpenalex = shortId(w.id);
  r.title = clean(w.title || w.display_name);
  const au = w.authorships || [];
  r.authors = au.map((a) => invertName(a.author?.display_name || a.raw_author_name || '')).filter(Boolean);
  r.orcids = au.map((a) => (a.author?.orcid || '').replace(/^https?:\/\/orcid\.org\//, ''));
  r.x = { auOpenalex: au.map((a) => shortId(a.author?.id || '')), ror: [], geo: {} };
  for (const a of au) {
    for (const i of a.institutions || []) {
      if (i.display_name && !r.institutions.includes(i.display_name)) r.institutions.push(i.display_name);
      if (i.ror) r.x.ror.push(i.ror.replace(/^https?:\/\/ror\.org\//, ''));
      addCountry(r.countries, i.country_code);
    }
    for (const c of a.countries || []) addCountry(r.countries, c);
    for (const s of a.raw_affiliation_strings || []) if (!r.affiliations.includes(s)) r.affiliations.push(clean(s));
  }
  r.x.ror = uniq(r.x.ror);
  r.year = toYear(w.publication_year);
  r.date = w.publication_date || '';
  r.citesOpenalex = w.cited_by_count ?? 0;
  const src = w.primary_location?.source;
  r.source = clean(src?.display_name);
  r.issn = src?.issn || [];
  r.publisher = clean(src?.host_organization_name);
  r.type = normType(w.type);
  r.sourceType = normSourceType(src?.type);
  r.x.typeRaw = w.type || '';
  r.lang = normLang(w.language);
  r.kwIndex = (w.keywords || []).map((k) => clean(k.display_name)).filter(Boolean);
  const pt = w.primary_topic;
  if (pt) { r.topic = clean(pt.display_name); r.subfield = clean(pt.subfield?.display_name); r.field = clean(pt.field?.display_name); r.domain = clean(pt.domain?.display_name); }
  r.funders = uniq((w.funders || w.grants || []).map((g) => clean(g.display_name || g.funder_display_name)).filter(Boolean));
  r.oa = normOa(w.open_access?.oa_status);
  r.fwci = w.fwci ?? null;
  r.pctile = w.citation_normalized_percentile?.value ?? null;
  const refs = (w.referenced_works || []).map(shortId);
  if (refs.length) r.refs.openalex = refs;
  r.nRefs = w.referenced_works_count ?? (refs.length || null);
  r.doi = normDoi(w.doi);
  r.pmid = clean(w.ids?.pmid || '').replace(/^https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\//, '');
  r.abstract = abstractFromIndex(w.abstract_inverted_index);
  r.volume = clean(w.biblio?.volume); r.issue = clean(w.biblio?.issue);
  r.pages = w.biblio?.first_page ? clean(w.biblio.first_page) + (w.biblio.last_page && w.biblio.last_page !== w.biblio.first_page ? '-' + clean(w.biblio.last_page) : '') : '';
  if (w.is_retracted) r.x.retracted = true;
  if (w.is_paratext) r.x.paratext = true;
  return r;
}
export function parseOpenalexJson(text) {
  const t = text.trim();
  let works;
  try {
    const j = JSON.parse(t);
    works = Array.isArray(j) ? j : j.results || j.works || [j];
  } catch (e) {
    // JSON Lines: one work per line; lines that are not valid JSON are skipped
    works = [];
    for (const l of t.split(/\r?\n/)) { const line = l.trim(); if (line[0] !== '{') continue; try { works.push(JSON.parse(line)); } catch { /* skip */ } }
    if (!works.length) throw e;
  }
  return works.filter((w) => w && typeof w === 'object' && (w.id || w.title)).map(openalexWork);
}

/* ====================== RIS ====================== */
export function parseRis(text) {
  const out = []; let cur = null; let last = null;
  for (const line of text.split(/\r?\n/)) {
    const m = /^([A-Z][A-Z0-9])\s{1,2}-\s?(.*)$/.exec(line);
    if (m) {
      const [, tag, val] = m;
      if (tag === 'TY') { if (cur) out.push(cur); cur = { TY: [val] }; }
      else if (tag === 'ER') { if (cur) out.push(cur); cur = null; } else if (cur) (cur[tag] = cur[tag] || []).push(val);
      last = tag;
    } else if (cur && last && line.trim()) cur[last][cur[last].length - 1] += ' ' + line.trim();
  }
  if (cur) out.push(cur);
  const one = (o, ...tags) => { for (const t of tags) if (o[t]?.[0]) return clean(o[t][0]); return ''; };
  return out.map((o) => {
    const r = emptyRecord();
    r.db = ['ris'];
    r.title = one(o, 'TI', 'T1', 'CT');
    r.authors = [...(o.AU || []), ...(o.A1 || [])].map(clean).filter(Boolean);
    r.year = toYear(one(o, 'PY', 'Y1', 'DA'));
    r.source = one(o, 'JO', 'JF', 'T2', 'JA', 'BT');
    r.type = normType({ JOUR: 'article', CONF: 'proceedings', CPAPER: 'proceedings', CHAP: 'chapter', BOOK: 'book', THES: 'thesis', RPRT: 'report', DATA: 'dataset' }[one(o, 'TY')] || one(o, 'M3') || one(o, 'TY'));
    r.volume = one(o, 'VL'); r.issue = one(o, 'IS');
    r.pages = one(o, 'SP') + (one(o, 'EP') ? '-' + one(o, 'EP') : '');
    r.doi = normDoi(one(o, 'DO')) || normDoi((o.UR || []).find((u) => /doi\.org/.test(u)) || '');
    r.kwAuthor = (o.KW || []).flatMap((k) => split(k)).filter(Boolean);
    r.abstract = one(o, 'AB', 'N2');
    r.issn = split(one(o, 'SN'));
    r.lang = normLang(one(o, 'LA'));
    r.publisher = one(o, 'PB');
    r.affiliations = (o.AD || []).flatMap((a) => split(a));
    for (const a of r.affiliations) addCountry(r.countries, a.split(',').pop());
    r.institutions = uniq(r.affiliations.map(orgFromAffiliation).filter(Boolean));
    r.x = {};
    return r;
  }).filter((r) => r.title);
}

/* ====================== BibTeX ====================== */
function bibEntries(text) {
  const out = []; let i = 0; const n = text.length;
  while (i < n) {
    const at = text.indexOf('@', i); if (at < 0) break;
    const open = text.indexOf('{', at); if (open < 0) break;
    const kind = text.slice(at + 1, open).trim().toLowerCase();
    let depth = 1; let j = open + 1;
    while (j < n && depth > 0) { const c = text[j]; if (c === '{') depth++; else if (c === '}') depth--; j++; }
    if (kind && kind !== 'comment' && kind !== 'string' && kind !== 'preamble') out.push({ kind, body: text.slice(open + 1, j - 1) });
    i = j;
  }
  return out;
}
function bibFields(body) {
  const f = {}; let i = body.indexOf(',') + 1; const n = body.length;
  while (i < n) {
    const eq = body.indexOf('=', i); if (eq < 0) break;
    const name = body.slice(i, eq).trim().toLowerCase().replace(/^,/, '').trim();
    let j = eq + 1; while (j < n && /\s/.test(body[j])) j++;
    let val = '';
    if (body[j] === '{') { let d = 1; let k = j + 1; while (k < n && d > 0) { if (body[k] === '{') d++; else if (body[k] === '}') d--; k++; } val = body.slice(j + 1, k - 1); j = k; } else if (body[j] === '"') { let k = j + 1; while (k < n && body[k] !== '"') k++; val = body.slice(j + 1, k); j = k + 1; } else { let k = j; while (k < n && body[k] !== ',') k++; val = body.slice(j, k); j = k; }
    if (name) f[name] = clean(val.replace(/[{}]/g, '').replace(/\\&/g, '&'));
    const comma = body.indexOf(',', j); if (comma < 0) break; i = comma + 1;
  }
  return f;
}
export function parseBibtex(text) {
  return bibEntries(text).map(({ kind, body }) => {
    const f = bibFields(body); const r = emptyRecord();
    r.db = ['bibtex'];
    r.title = f.title || '';
    r.authors = (f.author || '').split(/\s+and\s+/i).map((a) => invertName(a)).filter(Boolean);
    r.year = toYear(f.year);
    r.source = f.journal || f.booktitle || f.series || '';
    r.type = normType(f.type || kind);
    r.volume = f.volume || ''; r.issue = f.number || ''; r.pages = (f.pages || '').replace(/--/g, '-');
    r.doi = normDoi(f.doi);
    r.kwAuthor = split((f.keywords || f.author_keywords || '').replace(/,/g, ';'));
    r.abstract = f.abstract || '';
    r.issn = split(f.issn || ''); r.publisher = f.publisher || ''; r.lang = normLang(f.language);
    r.affiliations = split(f.affiliation || f.affiliations || '');
    for (const a of r.affiliations) addCountry(r.countries, a.split(',').pop());
    r.institutions = uniq(r.affiliations.map(orgFromAffiliation).filter(Boolean));
    r.x = {};
    return r;
  }).filter((r) => r.title);
}

/* ====================== generic CSV ====================== */
const GENERIC = {
  title: ['title', 'titulo', 'título', 'article title', 'document title'],
  authors: ['authors', 'author', 'autores', 'autor'],
  year: ['year', 'publication year', 'año', 'ano', 'pubyear', 'py'],
  source: ['source', 'source title', 'journal', 'revista', 'publication name', 'fuente'],
  doi: ['doi'], abstract: ['abstract', 'resumen'], type: ['document type', 'type', 'tipo'],
  kwAuthor: ['keywords', 'author keywords', 'palabras clave'], cites: ['cited by', 'citations', 'times cited', 'citas'],
  affiliations: ['affiliations', 'affiliation', 'afiliaciones'], lang: ['language', 'idioma'],
};
const genericDelim = (text) => {
  const firstLine = text.slice(0, text.indexOf('\n') > 0 ? text.indexOf('\n') : 2000);
  return (firstLine.match(/\t/g) || []).length > 2 ? '\t' : (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
};
/** The reader of the rows of a generic table, from its header. Null when no column is a title. */
function genericRow(cols) {
  const map = {};
  for (const [field, names] of Object.entries(GENERIC)) map[field] = cols.find((c) => names.includes(fold(c)));
  if (!map.title) return null;
  return (o) => {
    const r = emptyRecord(); r.db = ['csv']; r.x = {};
    r.title = clean(o[map.title]);
    r.authors = split(map.authors ? o[map.authors] : '', /[;|]/).map(clean);
    r.year = toYear(map.year ? o[map.year] : null);
    r.source = clean(map.source ? o[map.source] : '');
    r.doi = normDoi(map.doi ? o[map.doi] : '');
    r.abstract = clean(map.abstract ? o[map.abstract] : '');
    r.type = normType(map.type ? o[map.type] : '');
    r.kwAuthor = split(map.kwAuthor ? o[map.kwAuthor] : '', /[;|]/);
    r.affiliations = split(map.affiliations ? o[map.affiliations] : '');
    for (const a of r.affiliations) addCountry(r.countries, a.split(',').pop());
    r.institutions = uniq(r.affiliations.map(orgFromAffiliation).filter(Boolean));
    r.lang = normLang(map.lang ? o[map.lang] : '');
    return r.title ? r : null;
  };
}
export function parseGenericCsv(text) {
  const rows = toObjects(parseDelimited(text, genericDelim(text)));
  if (!rows.length) return [];
  const row = genericRow(Object.keys(rows[0]));
  return row ? rows.map(row).filter(Boolean) : [];
}

/* ====================== detection ====================== */
/** Guesses the database/format of a file from its name and first bytes. */
export function detectFormat(name, text) {
  const head = text.slice(0, 3000); const ext = (name.split('.').pop() || '').toLowerCase();
  if (/^(\uFEFF)?FN (Clarivate|Thomson|ISI)/.test(head) || /^PT\tAU\t/.test(head) || /\tUT(\t|\r?\n)/.test(head.split(/\r?\n/)[0] || '')) return 'wos';
  if (/"?Authors"?,"?Author full names"?|"?EID"?\s*$/m.test(head.split(/\r?\n/)[0] || '') || /,"?Source title"?,/.test(head)) return 'scopus';
  const first = head.split(/\r?\n/)[0] || '';
  if (ext === 'json' || ext === 'jsonl' || /^\s*[[{]/.test(head)) return /openalex\.org|abstract_inverted_index|authorships/.test(head) ? 'openalex-json' : 'json';
  if (/(^|,)Work ID(,|$)/.test(first) || /authorships\.author|publication_year/.test(first)) return 'openalex-csv';
  if (ext === 'ris' || /^TY\s{1,2}-\s/m.test(head)) return 'ris';
  if (ext === 'bib' || /^\s*@\w+\s*\{/m.test(head)) return 'bibtex';
  if (ext === 'csv' || ext === 'tsv' || ext === 'txt') return 'csv';
  return 'unknown';
}
export const FORMAT_DB = { wos: 'wos', scopus: 'scopus', 'openalex-csv': 'openalex', 'openalex-json': 'openalex', json: 'openalex', ris: 'ris', bibtex: 'bibtex', csv: 'csv' };

/** Parses one file. Returns { format, db, records, error }. */
export function parseFile(name, text) {
  const format = detectFormat(name, text);
  try {
    const records = {
      wos: parseWos, scopus: parseScopus, 'openalex-csv': parseOpenalexCsv, 'openalex-json': parseOpenalexJson,
      json: parseOpenalexJson, ris: parseRis, bibtex: parseBibtex, csv: parseGenericCsv,
    }[format]?.(text) || [];
    for (let i = 0; i < records.length; i++) records[i] = fillSourceType(own(records[i])); // told from the record where the database does not say it
    return { format, db: FORMAT_DB[format] || null, records, error: records.length ? null : 'empty' };
  } catch (e) {
    return { format, db: FORMAT_DB[format] || null, records: [], error: String(e.message || e) };
  }
}

/* ====================== large files, in pieces ====================== */
// A table is read in pieces, so that a file of hundreds of megabytes never has to fit in one
// text (the limit is about 500 million characters) and the reading can say how far it has got.
const PIECE = 8 * 1024 * 1024;
const TABLES = {
  scopus: { delim: ',', quoted: true, row: () => scopusRow },
  'openalex-csv': { delim: ',', quoted: true, row: () => openalexRow },
  wos: { delim: '\t', quoted: false, row: () => wosRow },
  csv: { quoted: true, row: genericRow },
};
/** The encoding of a file, told from its first bytes as decodeBytes does. */
function encodingOf(b) {
  if (b.length >= 2 && b[0] === 0xff && b[1] === 0xfe) return 'utf-16le';
  if (b.length >= 2 && b[0] === 0xfe && b[1] === 0xff) return 'utf-16be';
  const t = new TextDecoder('utf-8').decode(b.subarray(0, Math.min(b.length, 1 << 20)));
  return (t.match(/\uFFFD/g) || []).length > 5 ? 'windows-1252' : 'utf-8';
}
/**
 * Parses a file given as { name, size, read(pos, len) → Promise<Uint8Array> }, whatever its
 * size. onProgress receives the share already read, from 0 to 1. Returns what parseFile does.
 */
export async function parseSource(src, { onProgress, piece = PIECE } = {}) {
  const say = (x) => { try { onProgress?.(x); } catch { /* the progress is only shown */ } };
  const first = await src.read(0, Math.min(src.size, Math.max(piece, 65536)));
  const enc = encodingOf(first);
  const headText = new TextDecoder(enc).decode(first.subarray(0, Math.min(first.length, 65536))).replace(/^\uFEFF/, '');
  const format = detectFormat(src.name, headText);
  const table = format === 'wos' && wosIsTagged(headText.slice(0, 400)) ? null : TABLES[format];
  try {
    if (!table) {
      // tagged, RIS, BibTeX and JSON files are read whole: their records do not end at a line
      const parts = [first]; for (let pos = first.length; pos < src.size; pos += piece) { parts.push(await src.read(pos, Math.min(piece, src.size - pos))); say(pos / src.size * 0.6); }
      let all = first;
      if (parts.length > 1) { all = new Uint8Array(src.size); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; } }
      const out = parseFile(src.name, decodeBytes(all)); say(1); return out;
    }
    const dec = new TextDecoder(enc); const delim = table.delim || genericDelim(headText);
    let carry = ''; let head = null; let row = null; const records = []; let pos = 0; let bytes = first;
    const take = (rows) => {
      for (const r of rows) {
        if (!head) { head = r.map((h) => clean(h)); row = table.row(head); if (!row) return false; continue; }
        const rec = row(rowObject(head, r)); if (rec) records.push(fillSourceType(own(rec)));
      }
      return true;
    };
    for (;;) {
      pos += bytes.length; const last = pos >= src.size;
      let text = carry + dec.decode(bytes, { stream: !last });
      if (!head && text.charCodeAt(0) === 0xfeff) text = text.slice(1);
      const partial = last ? null : { consumed: 0 };
      const ok = take(parseDelimited(text, delim, table.quoted, partial));
      if (!ok) break;
      carry = partial ? text.slice(partial.consumed) : '';
      say(pos / src.size);
      if (last) break;
      await new Promise((r) => setTimeout(r, 0)); // lets the progress be painted
      bytes = await src.read(pos, Math.min(piece, src.size - pos));
    }
    return { format, db: FORMAT_DB[format] || null, records, error: records.length ? null : 'empty' };
  } catch (e) {
    return { format, db: FORMAT_DB[format] || null, records: [], error: String(e.message || e) };
  }
}
/** A file held in memory, as parseSource wants it. */
export const bytesSource = (name, bytes) => ({ name, size: bytes.length, read: async (pos, len) => bytes.subarray(pos, pos + len) });
