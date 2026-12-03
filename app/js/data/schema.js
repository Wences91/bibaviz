// The unified record every database is mapped to, and the vocabulary shared by the
// parsers, the data sheet and the analysis layer.

export const DBS = {
  wos: { name: 'Web of Science', short: 'WoS' },
  scopus: { name: 'Scopus', short: 'Scopus' },
  openalex: { name: 'OpenAlex', short: 'OpenAlex' },
  ris: { name: 'RIS', short: 'RIS' },
  bibtex: { name: 'BibTeX', short: 'BibTeX' },
  csv: { name: 'CSV', short: 'CSV' },
};
export const DB_ORDER = ['wos', 'scopus', 'openalex', 'ris', 'bibtex', 'csv'];

/** Fields whose value is taken from the priority database when sources disagree. */
export const PRIORITY_FIELDS = ['title', 'year', 'date', 'source', 'sourceType', 'type', 'lang', 'authors', 'affiliations', 'institutions', 'countries', 'kwAuthor', 'abstract', 'oa', 'publisher', 'volume', 'issue', 'pages'];
/** Fields where every database contributes (union of values). */
export const UNION_FIELDS = ['kwIndex', 'funders', 'issn', 'categories', 'areas'];

// type: text | num | list | cat ; group drives the column chooser of the data sheet.
export const FIELDS = [
  { id: 'title', type: 'text', w: 340, group: 'core', label: { es: 'Título', en: 'Title' } },
  { id: 'authors', type: 'list', w: 240, group: 'core', label: { es: 'Autores', en: 'Authors' } },
  { id: 'year', type: 'num', w: 62, group: 'core', label: { es: 'Año', en: 'Year' } },
  { id: 'source', type: 'text', w: 210, group: 'core', label: { es: 'Fuente', en: 'Source' } },
  { id: 'type', type: 'cat', w: 118, group: 'core', label: { es: 'Tipo', en: 'Type' } },
  { id: 'sourceType', type: 'cat', w: 124, group: 'core', label: { es: 'Tipo de fuente', en: 'Source type' } },
  { id: 'db', type: 'list', w: 132, group: 'core', readonly: true, label: { es: 'Bases de datos', en: 'Databases' } },
  { id: 'doi', type: 'text', w: 180, group: 'core', label: { es: 'DOI', en: 'DOI' } },
  { id: 'citesWos', type: 'num', w: 84, group: 'impact', db: 'wos', label: { es: 'Citas WoS', en: 'WoS citations' } },
  { id: 'citesScopus', type: 'num', w: 96, group: 'impact', db: 'scopus', label: { es: 'Citas Scopus', en: 'Scopus citations' } },
  { id: 'citesOpenalex', type: 'num', w: 106, group: 'impact', db: 'openalex', label: { es: 'Citas OpenAlex', en: 'OpenAlex citations' } },
  { id: 'fwci', type: 'num', w: 70, group: 'impact', db: 'openalex', label: { es: 'FWCI', en: 'FWCI' } },
  { id: 'pctile', type: 'num', w: 86, group: 'impact', db: 'openalex', label: { es: 'Percentil', en: 'Percentile' } },
  { id: 'institutions', type: 'list', w: 240, group: 'affil', label: { es: 'Instituciones', en: 'Institutions' } },
  { id: 'countries', type: 'list', w: 110, group: 'affil', label: { es: 'Países', en: 'Countries' } },
  { id: 'gAuthors', type: 'list', w: 150, group: 'affil', readonly: true, label: { es: 'Género inferido (por autor)', en: 'Inferred gender (per author)' } },
  { id: 'affiliations', type: 'list', w: 260, group: 'affil', label: { es: 'Afiliaciones (texto original)', en: 'Affiliations (raw)' } },
  { id: 'kwAuthor', type: 'list', w: 240, group: 'content', label: { es: 'Palabras clave de autor', en: 'Author keywords' } },
  { id: 'kwIndex', type: 'list', w: 240, group: 'content', label: { es: 'Palabras clave indexadas', en: 'Index keywords' } },
  { id: 'categories', type: 'list', w: 200, group: 'content', label: { es: 'Categorías', en: 'Categories' } },
  { id: 'areas', type: 'list', w: 200, group: 'content', label: { es: 'Áreas de investigación', en: 'Research areas' } },
  { id: 'topic', type: 'cat', w: 200, group: 'content', db: 'openalex', label: { es: 'Topic (OpenAlex)', en: 'Topic (OpenAlex)' } },
  { id: 'subfield', type: 'cat', w: 170, group: 'content', db: 'openalex', label: { es: 'Subcampo (OpenAlex)', en: 'Subfield (OpenAlex)' } },
  { id: 'field', type: 'cat', w: 160, group: 'content', db: 'openalex', label: { es: 'Campo (OpenAlex)', en: 'Field (OpenAlex)' } },
  { id: 'domain', type: 'cat', w: 140, group: 'content', db: 'openalex', label: { es: 'Dominio (OpenAlex)', en: 'Domain (OpenAlex)' } },
  { id: 'abstract', type: 'text', w: 320, group: 'content', label: { es: 'Resumen', en: 'Abstract' } },
  { id: 'oa', type: 'cat', w: 100, group: 'pub', label: { es: 'Acceso abierto', en: 'Open access' } },
  { id: 'lang', type: 'cat', w: 80, group: 'pub', label: { es: 'Idioma', en: 'Language' } },
  { id: 'funders', type: 'list', w: 220, group: 'pub', label: { es: 'Financiadores', en: 'Funders' } },
  { id: 'publisher', type: 'text', w: 160, group: 'pub', label: { es: 'Editorial', en: 'Publisher' } },
  { id: 'issn', type: 'list', w: 110, group: 'pub', label: { es: 'ISSN', en: 'ISSN' } },
  { id: 'volume', type: 'text', w: 60, group: 'pub', label: { es: 'Vol.', en: 'Vol.' } },
  { id: 'issue', type: 'text', w: 60, group: 'pub', label: { es: 'Núm.', en: 'Issue' } },
  { id: 'pages', type: 'text', w: 80, group: 'pub', label: { es: 'Páginas', en: 'Pages' } },
  { id: 'date', type: 'text', w: 96, group: 'pub', label: { es: 'Fecha', en: 'Date' } },
  { id: 'nRefs', type: 'num', w: 72, group: 'impact', readonly: true, label: { es: 'Referencias', en: 'References' } },
  { id: 'citesIn', type: 'num', w: 132, group: 'impact', readonly: true, label: { es: 'Citas desde el conjunto', en: 'Citations from the dataset' } },
  { id: 'selfIn', type: 'num', w: 84, group: 'impact', readonly: true, label: { es: 'Autocitas', en: 'Self-citations' } },
  { id: 'orcids', type: 'list', w: 180, group: 'ids', label: { es: 'ORCID', en: 'ORCID' } },
  { id: 'idWos', type: 'text', w: 160, group: 'ids', readonly: true, label: { es: 'ID WoS', en: 'WoS ID' } },
  { id: 'idScopus', type: 'text', w: 150, group: 'ids', readonly: true, label: { es: 'ID Scopus', en: 'Scopus ID' } },
  { id: 'idOpenalex', type: 'text', w: 110, group: 'ids', readonly: true, label: { es: 'ID OpenAlex', en: 'OpenAlex ID' } },
  { id: 'pmid', type: 'text', w: 90, group: 'ids', label: { es: 'PMID', en: 'PMID' } },
];
export const FIELD = Object.fromEntries(FIELDS.map((f) => [f.id, f]));
export const FIELD_GROUPS = {
  core: { es: 'Esenciales', en: 'Essentials' },
  impact: { es: 'Impacto', en: 'Impact' },
  affil: { es: 'Afiliación', en: 'Affiliation' },
  content: { es: 'Contenido y temática', en: 'Content & topics' },
  pub: { es: 'Publicación', en: 'Publication' },
  ids: { es: 'Identificadores', en: 'Identifiers' },
};
export const DEFAULT_COLUMNS = ['title', 'authors', 'year', 'source', 'type', 'sourceType', 'db', 'doi', 'citesWos', 'citesScopus', 'citesOpenalex', 'institutions', 'countries', 'kwAuthor', 'oa'];

/* ---------- document types ---------- */
export const DOC_TYPES = {
  article: { es: 'Artículo', en: 'Article', citable: true },
  review: { es: 'Revisión', en: 'Review', citable: true },
  proceedings: { es: 'Comunicación de congreso', en: 'Conference paper', citable: true },
  book: { es: 'Libro', en: 'Book', citable: true },
  chapter: { es: 'Capítulo de libro', en: 'Book chapter', citable: true },
  datapaper: { es: 'Artículo de datos', en: 'Data paper', citable: true },
  preprint: { es: 'Preprint', en: 'Preprint' },
  editorial: { es: 'Editorial', en: 'Editorial' },
  letter: { es: 'Carta', en: 'Letter' },
  note: { es: 'Nota', en: 'Note' },
  correction: { es: 'Corrección', en: 'Correction' },
  abstract: { es: 'Resumen de congreso', en: 'Meeting abstract' },
  dataset: { es: 'Conjunto de datos', en: 'Dataset' },
  report: { es: 'Informe', en: 'Report' },
  thesis: { es: 'Tesis', en: 'Thesis' },
  other: { es: 'Otro', en: 'Other' },
};
const TYPE_RULES = [
  [/retract/, 'correction'], [/errat|correction|corrigend/, 'correction'], [/data ?paper/, 'datapaper'],
  [/review/, 'review'], [/proceeding|conference ?paper|conference-paper|inproceedings/, 'proceedings'],
  [/meeting abstract|conference-abstract|conference abstract/, 'abstract'],
  [/book[ -]?chapter|chapter|incollection|inbook/, 'chapter'], [/^book|monograph/, 'book'],
  [/editorial/, 'editorial'], [/letter/, 'letter'], [/^note|short survey/, 'note'],
  [/preprint|posted-content/, 'preprint'], [/dataset/, 'dataset'], [/report/, 'report'], [/thesis|dissertation/, 'thesis'],
  [/article|^j$|jour|journal/, 'article'],
];
export function normType(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (!s) return '';
  // WoS can list several ("Article; Proceedings Paper"): the first one is the primary type.
  const first = s.split(';')[0].trim();
  for (const [re, t] of TYPE_RULES) if (re.test(first)) return t;
  return 'other';
}

/* ---------- source types ---------- */
// Where a record sits: a journal, the proceedings of a conference, a book, a repository… It is
// the "source type" of OpenAlex and the publication type (PT) of Web of Science. A repository
// holds preprints, datasets and deposited copies, which is where much of the noise of OpenAlex
// comes from, whatever the document type says.
export const SOURCE_TYPES = {
  journal: { es: 'Revista', en: 'Journal' },
  conference: { es: 'Congreso', en: 'Conference' },
  book: { es: 'Libro', en: 'Book' },
  bookSeries: { es: 'Serie de libros', en: 'Book series' },
  repository: { es: 'Repositorio', en: 'Repository' },
  ebook: { es: 'Plataforma de libros electrónicos', en: 'Ebook platform' },
  other: { es: 'Otro', en: 'Other' },
};
export function normSourceType(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (!s) return '';
  if (/repositor/.test(s)) return 'repository';
  if (/conference|proceeding|congres/.test(s)) return 'conference';
  if (/e-?book/.test(s)) return 'ebook';
  if (/series/.test(s)) return 'bookSeries';
  if (/book|libro/.test(s)) return 'book';
  if (/journal|revista/.test(s)) return 'journal';
  return 'other';
}
/** Names of sources that are deposits of preprints, data or copies rather than a journal or a publisher. */
export const DEPOSIT_SOURCE = /zenodo|figshare|arxiv|ssrn|rxiv\b|\bosf\b|open science framework|research ?square|preprints?\b|dryad|dataverse|mendeley data|authorea|qeios|\bhal\b|repec|europe pmc|pubmed central|digital\.?csic|repositor|dspace|e-?prints?\b|researchgate|academia\.edu|github|datacite/i;
/** The source type when the database does not give it, told from the name of the source and the document type. */
export function guessSourceType(r) {
  if (DEPOSIT_SOURCE.test(r.source || '')) return 'repository';
  if (r.type === 'dataset' || r.type === 'preprint') return 'repository';
  if (r.type === 'proceedings' || r.type === 'abstract') return 'conference';
  if (r.type === 'book' || r.type === 'chapter') return 'book';
  if (!r.source) return '';
  return ['article', 'review', 'editorial', 'letter', 'note', 'correction', 'datapaper'].includes(r.type) ? 'journal' : '';
}
/** Gives a record its source type when it has none. The guess is marked (x.stGuess) so that a database can replace it later. */
export function fillSourceType(r) {
  if (r.sourceType) return r;
  const g = guessSourceType(r); if (g) { r.sourceType = g; r.x = { ...(r.x || {}), stGuess: true }; }
  return r;
}

/* ---------- open access ---------- */
export const OA = {
  gold: { es: 'Dorada', en: 'Gold', color: '#e0a82e' },
  diamond: { es: 'Diamante', en: 'Diamond', color: '#4a8fd1' },
  hybrid: { es: 'Híbrida', en: 'Hybrid', color: '#a86a3c' },
  bronze: { es: 'Bronce', en: 'Bronze', color: '#d86a8c' },
  green: { es: 'Verde', en: 'Green', color: '#3f9a5a' },
  closed: { es: 'Cerrado', en: 'Closed', color: '#b9b3a6' },
};
export function normOa(raw) {
  const s = String(raw || '').toLowerCase();
  if (!s) return '';
  // hybrid comes before gold: Scopus writes it as "Hybrid Gold Open Access"
  for (const k of ['diamond', 'hybrid', 'gold', 'bronze', 'green']) if (s.includes(k)) return k;
  if (/closed|not open|^no$|false/.test(s)) return 'closed';
  return '';
}

/* ---------- languages ---------- */
const LANG = { english: 'en', spanish: 'es', portuguese: 'pt', french: 'fr', german: 'de', italian: 'it', chinese: 'zh', russian: 'ru', japanese: 'ja', catalan: 'ca', korean: 'ko', turkish: 'tr', polish: 'pl', dutch: 'nl', arabic: 'ar' };
export function normLang(raw) {
  const s = String(raw || '').toLowerCase().split(/[;,]/)[0].trim();
  if (!s) return '';
  if (s.length <= 3) return s.slice(0, 2);
  return LANG[s] || s;
}

export function emptyRecord() {
  return {
    id: '', db: [], doi: '', title: '', year: null, date: '', source: '', sourceType: '', type: '', lang: '',
    authors: [], orcids: [], affiliations: [], institutions: [], countries: [],
    kwAuthor: [], kwIndex: [], categories: [], areas: [], topic: '', subfield: '', field: '', domain: '',
    abstract: '', citesWos: null, citesScopus: null, citesOpenalex: null, fwci: null, pctile: null,
    oa: '', funders: [], publisher: '', issn: [], volume: '', issue: '', pages: '',
    refs: {}, nRefs: null, idWos: '', idScopus: '', idOpenalex: '', pmid: '',
  };
}

export function normDoi(raw) {
  let s = String(raw || '').trim().toLowerCase();
  if (!s) return '';
  s = s.replace(/^https?:\/\/(dx\.)?doi\.org\//, '').replace(/^doi:\s*/, '').replace(/[.,;]+$/, '');
  return /^10\.\d{4,9}\/\S+$/.test(s) ? s : '';
}

/** Preferred citation count following a database order, with fallback. */
export function prefCites(r, order = ['wos', 'scopus', 'openalex']) {
  for (const db of order) {
    const v = db === 'wos' ? r.citesWos : db === 'scopus' ? r.citesScopus : db === 'openalex' ? r.citesOpenalex : null;
    if (v != null) return v;
  }
  return null;
}
