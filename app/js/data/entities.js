// From records to analysis units. A "level" is the unit a visualisation talks about
// (authors, institutions, countries, keywords…); each unit gets a set of indicators.
import { fold, uniq } from '../core/util.js';
import { prefCites, DOC_TYPES, OA, DBS, SOURCE_TYPES } from './schema.js';
import { countryName, countryInfo } from './countries.js';
import { GENDER, TEAM, GENDER_ORDER, teamOf } from './gender.js';
import { inLang, tr } from '../core/ca.js';

// Each level has an icon and a hue of its own (`hue`, an angle of the colour wheel), the same
// wherever the level shows, so that it is told at a glance in every figure.
export const LEVELS = {
  documents: { icon: 'doc', desc: { es: 'Cada publicación es una unidad, con un punto o una fila por documento.', en: 'Each publication is a unit, with one point or row per document.' }, label: { es: 'Documentos', en: 'Documents' }, one: { es: 'documento', en: 'document' } },
  authors: { icon: 'user', hue: 30, desc: { es: 'Cada persona firmante. Conviene unificar antes las variantes de nombre.', en: 'Each signing person. Unify name variants first.' }, field: 'authors', label: { es: 'Autores', en: 'Authors' }, one: { es: 'autor', en: 'author' } },
  institutions: { icon: 'building', hue: 300, desc: { es: 'Cada organización que aparece en las afiliaciones de los firmantes.', en: "Each organisation found in the authors' affiliations." }, field: 'institutions', label: { es: 'Instituciones', en: 'Institutions' }, one: { es: 'institución', en: 'institution' } },
  countries: { icon: 'flag', hue: 215, desc: { es: 'El país de las instituciones firmantes de cada documento.', en: 'The country of the institutions signing each document.' }, field: 'countries', label: { es: 'Países', en: 'Countries' }, one: { es: 'país', en: 'country' } },
  sources: { icon: 'book', hue: 255, desc: { es: 'Cada revista, actas de congreso, libro o repositorio donde se publica.', en: 'Each journal, proceedings, book or repository of publication.' }, field: 'source', label: { es: 'Fuentes (revistas)', en: 'Sources (journals)' }, one: { es: 'fuente', en: 'source' } },
  kwAuthor: { icon: 'edit', hue: 85, desc: { es: 'Los términos con los que los propios autores describen su trabajo.', en: 'The terms authors themselves use to describe their work.' }, field: 'kwAuthor', fold: true, label: { es: 'Palabras clave de autor', en: 'Author keywords' }, one: { es: 'palabra clave', en: 'keyword' } },
  kwIndex: { icon: 'key', hue: 110, desc: { es: 'Los términos que asigna la base de datos (Keywords Plus, Index Keywords…).', en: 'The terms assigned by the database (Keywords Plus, Index Keywords…).' }, field: 'kwIndex', fold: true, label: { es: 'Palabras clave indexadas', en: 'Index keywords' }, one: { es: 'palabra clave', en: 'keyword' } },
  keywords: { icon: 'tag', hue: 100, desc: { es: 'Las de autor y las indexadas juntas, con más cobertura y un vocabulario más heterogéneo.', en: 'Author and index keywords together, with more coverage and a more mixed vocabulary.' }, fields: ['kwAuthor', 'kwIndex'], fold: true, label: { es: 'Palabras clave (todas)', en: 'Keywords (all)' }, one: { es: 'palabra clave', en: 'keyword' } },
  categories: { icon: 'folder', hue: 180, desc: { es: 'La categoría temática de la revista en Web of Science.', en: 'The subject category of the journal in Web of Science.' }, field: 'categories', label: { es: 'Categorías WoS', en: 'WoS categories' }, one: { es: 'categoría', en: 'category' } },
  areas: { icon: 'grid', hue: 165, desc: { es: 'Áreas de investigación de Web of Science, más amplias que las categorías.', en: 'Web of Science research areas, broader than categories.' }, field: 'areas', label: { es: 'Áreas de investigación', en: 'Research areas' }, one: { es: 'área', en: 'area' } },
  topics: { icon: 'bulb', hue: 120, desc: { es: 'El tema que OpenAlex asigna automáticamente a cada documento (muy detallado).', en: 'The topic OpenAlex assigns automatically to each document (very detailed).' }, field: 'topic', label: { es: 'Topics (OpenAlex)', en: 'Topics (OpenAlex)' }, one: { es: 'topic', en: 'topic' } },
  subfields: { icon: 'fork', hue: 135, desc: { es: 'Nivel intermedio de la clasificación de OpenAlex.', en: 'Middle level of the OpenAlex classification.' }, field: 'subfield', label: { es: 'Subcampos (OpenAlex)', en: 'Subfields (OpenAlex)' }, one: { es: 'subcampo', en: 'subfield' } },
  fields: { icon: 'tree', hue: 150, desc: { es: 'Las 26 grandes áreas de la clasificación de OpenAlex.', en: 'The 26 broad areas of the OpenAlex classification.' }, field: 'field', label: { es: 'Campos (OpenAlex)', en: 'Fields (OpenAlex)' }, one: { es: 'campo', en: 'field' } },
  funders: { icon: 'coin', hue: 75, desc: { es: 'Los organismos que financian los trabajos, según los agradecimientos.', en: 'The bodies funding the works, from the acknowledgements.' }, field: 'funders', label: { es: 'Financiadores', en: 'Funders' }, one: { es: 'financiador', en: 'funder' } },
  types: { icon: 'copy', hue: 350, desc: { es: 'Artículo, revisión, comunicación de congreso, libro, capítulo…', en: 'Article, review, conference paper, book, chapter…' }, field: 'type', label: { es: 'Tipos documentales', en: 'Document types' }, one: { es: 'tipo', en: 'type' } },
  sourceTypes: { icon: 'shelf', hue: 235, desc: { es: 'Dónde está cada registro, sea una revista, un congreso, un libro o un repositorio.', en: 'Where each record sits, be it a journal, a conference, a book or a repository.' }, field: 'sourceType', label: { es: 'Tipos de fuente', en: 'Source types' }, one: { es: 'tipo de fuente', en: 'source type' } },
  oa: { icon: 'link', hue: 55, desc: { es: 'La vía de acceso abierto de cada documento (dorada, verde, híbrida…).', en: 'The open access route of each document (gold, green, hybrid…).' }, field: 'oa', label: { es: 'Vías de acceso abierto', en: 'Open access routes' }, one: { es: 'vía', en: 'route' } },
  years: { icon: 'calendar', hue: 195, desc: { es: 'El año de publicación.', en: 'The year of publication.' }, field: 'year', label: { es: 'Años', en: 'Years' }, one: { es: 'año', en: 'year' } },
  dbs: { icon: 'database', hue: 270, desc: { es: 'La base de datos de la que procede cada registro.', en: 'The database each record comes from.' }, field: 'db', label: { es: 'Bases de datos', en: 'Databases' }, one: { es: 'base de datos', en: 'database' } },
  gender: { icon: 'scale', hue: 315, gender: true, byCount: true, get: (r) => r.gAuthors || [], label: { es: 'Género inferido (autorías)', en: 'Inferred gender (authorships)' }, one: { es: 'género', en: 'gender' },
    desc: { es: 'El género inferido por nombre de cada firma. Es una estimación estadística y binaria, no la identidad de las personas.', en: 'The gender inferred from the name of each signature. A statistical, binary estimate, not people\'s identity.' } },
  firstGender: { icon: 'scale', hue: 325, gender: true, get: (r) => (r.gAuthors?.length ? [r.gAuthors[0]] : []), label: { es: 'Género de la primera autoría', en: 'Gender of the first author' }, one: { es: 'género', en: 'gender' },
    desc: { es: 'Género inferido de quien firma en primer lugar.', en: 'Inferred gender of whoever signs first.' } },
  lastGender: { icon: 'scale', hue: 340, gender: true, get: (r) => (r.gAuthors?.length > 1 ? [r.gAuthors[r.gAuthors.length - 1]] : []), label: { es: 'Género de la última autoría', en: 'Gender of the last author' }, one: { es: 'género', en: 'gender' },
    desc: { es: 'Género inferido de quien firma en último lugar (documentos con varios firmantes).', en: 'Inferred gender of whoever signs last (documents with several authors).' } },
  teamGender: { icon: 'scale', hue: 5, gender: true, get: (r) => (r.gAuthors?.length ? [teamOf(r.gAuthors)] : []), label: { es: 'Composición del equipo', en: 'Team composition' }, one: { es: 'composición', en: 'composition' },
    desc: { es: 'Solo mujeres, mixto o solo hombres, cuando se conoce el género inferido de todas las firmas.', en: 'Women only, mixed or men only, when the inferred gender of every signature is known.' } },
  langs: { icon: 'text', hue: 330, desc: { es: 'El idioma del documento.', en: 'The language of the document.' }, field: 'lang', label: { es: 'Idiomas', en: 'Languages' }, one: { es: 'idioma', en: 'language' } },
};
/**
 * The levels by what they answer. Every list of levels the application offers is cut out of
 * these groups and keeps their order, so that a level sits in the same place in every chart.
 * Where a group is `graded` its levels go from the one that gathers most (a country, a field)
 * to the finest (an author, a keyword), which is how the builder stacks them: the largest
 * layer on top and, under them all, each document on its own. Each group has an icon and a
 * line that says what it answers, for its tab.
 */
export const LEVEL_GROUPS = {
  who: { icon: 'user', graded: true, label: { es: 'Quién', en: 'Who' }, desc: { es: 'Quién firma o financia los documentos.', en: 'Who signs or funds the documents.' }, levels: ['countries', 'funders', 'institutions', 'authors'] },
  where: { icon: 'book', graded: true, label: { es: 'Dónde se publica', en: 'Where it is published' }, desc: { es: 'La revista, el congreso, el libro o el repositorio donde salen los documentos.', en: 'The journal, conference, book or repository the documents come out in.' }, levels: ['sourceTypes', 'sources'] },
  what: { icon: 'tag', graded: true, label: { es: 'Sobre qué', en: 'About what' }, desc: { es: 'De qué tratan los documentos, del campo más amplio a la palabra clave.', en: 'What the documents are about, from the broadest field to the keyword.' }, levels: ['fields', 'areas', 'subfields', 'categories', 'topics', 'keywords', 'kwIndex', 'kwAuthor'] },
  docs: { icon: 'copy', label: { es: 'Documento a documento', en: 'Document by document' }, levels: ['documents'] },
  how: { icon: 'list', label: { es: 'Características del documento', en: 'Document characteristics' }, desc: { es: 'Un rasgo de cada documento, como su tipo, su vía de acceso abierto o su idioma. La figura se divide en esos grupos.', en: 'A trait of each document, such as its type, its open access route or its language. The figure is divided into those groups.' }, levels: ['types', 'oa', 'langs', 'dbs', 'years'] },
  gender: { icon: 'scale', label: { es: 'Género inferido', en: 'Inferred gender' }, desc: { es: 'El género inferido de quienes firman, estimado a partir del nombre.', en: 'The inferred gender of those who sign, estimated from the name.' }, levels: ['gender', 'firstGender', 'lastGender', 'teamGender'] },
};
const GROUP_OF = Object.fromEntries(Object.entries(LEVEL_GROUPS).flatMap(([g, G]) => G.levels.map((l) => [l, g])));
const LEVEL_ORDER = Object.values(LEVEL_GROUPS).flatMap((G) => G.levels);
/** The group a level belongs to, or '' for the levels of the networks of references. */
export const levelGroup = (id) => GROUP_OF[id] || '';
/** A list of levels in the order of the groups. */
export const inGroupOrder = (ids) => [...ids].sort((p, q) => LEVEL_ORDER.indexOf(p) - LEVEL_ORDER.indexOf(q));
/** Units that can be compared with each other: who signs, where it is published and what it is about. */
export const UNIT_LEVELS = inGroupOrder(['authors', 'institutions', 'countries', 'funders', 'sources', 'kwAuthor', 'kwIndex', 'keywords', 'categories', 'areas', 'topics', 'subfields', 'fields']);
/** Traits of a document that take a few values, into which a set can be divided. */
export const PART_LEVELS = ['sourceTypes', 'types', 'oa', 'langs', 'dbs'];
export const GENDER_LEVELS = ['gender', 'firstGender', 'lastGender', 'teamGender'];
/** Levels offered when choosing "who or what is compared": the units and, last, each document on its own. */
export const MAIN_LEVELS = [...UNIT_LEVELS, 'documents'];
/** Levels that can break a figure down into series, groups or parts. */
export const SPLIT_LEVELS = inGroupOrder([...UNIT_LEVELS, ...PART_LEVELS, 'firstGender', 'lastGender', 'teamGender']);

export function recordValues(r, level) {
  const L = LEVELS[level]; if (!L) return [];
  if (L.get) return L.get(r);
  let v;
  if (L.fields) v = L.fields.flatMap((f) => r[f] || []);
  else { v = r[L.field]; v = Array.isArray(v) ? v : v == null || v === '' ? [] : [v]; }
  return v;
}
export function displayName(level, k, lang = 'es') {
  if (k == null || k === '') return '';
  if (level === 'countries') return countryName(k, lang);
  if (level === 'types') return inLang(DOC_TYPES[k], lang) || k;
  if (level === 'sourceTypes') return inLang(SOURCE_TYPES[k], lang) || k;
  if (level === 'oa') return inLang(OA[k], lang) || k;
  if (level === 'dbs') return DBS[k]?.short || k;
  if (level === 'teamGender') return inLang(TEAM[k], lang) || k;
  if (LEVELS[level]?.gender) return inLang(GENDER[k], lang) || k;
  return String(k);
}
/** Does the dataset have data for this level? Returns the share of records covered. */
export function levelCoverage(records, level) {
  if (level === 'documents') return records.length ? 1 : 0;
  if (!records.length) return 0;
  const known = LEVELS[level]?.gender ? (v) => v.some((x) => x !== 'U') : (v) => v.length > 0;
  let n = 0; for (const r of records) if (known(recordValues(r, level))) n++;
  return n / records.length;
}

/* ---------- dimensions ---------- */
// What an analysis looks at, whatever the entity it is about. The six dimensions and their
// order follow Arroyo-Machado (2024), Fuentes bibliométricas, section on indicators; inferred
// gender is added as one of its own. Each indicator belongs to one dimension (`dim`).
export const DIMENSIONS = {
  output: { icon: 'book', label: { es: 'Producción científica', en: 'Scientific output' }, desc: { es: 'El volumen de trabajos publicados, su reparto y su evolución.', en: 'The volume of published works, how it is shared out and how it evolves.' } },
  impact: { icon: 'quote', label: { es: 'Impacto científico', en: 'Scientific impact' }, desc: { es: 'Las citas recibidas y los indicadores que derivan de ellas.', en: 'Citations received and the indicators derived from them.' } },
  collab: { icon: 'network', label: { es: 'Colaboración', en: 'Collaboration' }, desc: { es: 'La coautoría entre personas, instituciones y países.', en: 'Co-authorship among people, institutions and countries.' } },
  social: { icon: 'globe', label: { es: 'Impacto social', en: 'Societal impact' }, desc: { es: 'La atención fuera de la academia, medida con altmétricas.', en: 'Attention beyond academia, measured with altmetrics.' },
    off: { es: 'Necesita altmétricas, que Bib-a-Viz todavía no recoge.', en: 'It needs altmetrics, which Bib-a-Viz does not gather yet.' } },
  open: { icon: 'link', label: { es: 'Acceso abierto', en: 'Open access' }, desc: { es: 'La disponibilidad en abierto de los resultados.', en: 'How openly available the results are.' } },
  lead: { icon: 'flag', label: { es: 'Liderazgo', en: 'Leadership' }, desc: { es: 'Las posiciones de relevancia en la firma, como la primera autoría.', en: 'Positions of relevance in the byline, such as first authorship.' } },
  gender: { icon: 'user', label: { es: 'Género inferido', en: 'Inferred gender' }, desc: { es: 'La participación de mujeres y hombres en la autoría, estimada a partir de los nombres.', en: 'The participation of women and men in authorship, estimated from names.' } },
};
const SELF_TIP = { es: 'Autocitas sobre el total de citas que da la base de datos. Es autocita la cita que llega desde otro documento de este conjunto y cumple el criterio elegido en Datos → Enriquecer, que por defecto es compartir algún autor (Aksnes, 2003). Es un mínimo, porque no se ven las autocitas de documentos que no están en el conjunto. Citarse es habitual y legítimo.', en: 'Self-citations over the total citations the database gives. A self-citation is a citation that comes from another document of this dataset and meets the criterion chosen under Data → Enrich, by default sharing an author (Aksnes, 2003). It is a minimum, because self-citations from documents outside the dataset cannot be seen. Citing oneself is common and legitimate.' };

/* ---------- indicators ---------- */
// Indicators of one same kind share a category (`cat`), under which they are listed, as the
// several counts of citations are. An indicator that is the only one of its kind has none.
export const MEASURE_CATS = {
  count: { label: { es: 'Recuento de documentos', en: 'Document counts' } },
  years: { label: { es: 'Años de publicación', en: 'Publication years' } },
  cites: { label: { es: 'Citas', en: 'Citations' } },
  norm: { label: { es: 'Impacto normalizado', en: 'Normalised impact' } },
  self: { label: { es: 'Autocitas', en: 'Self-citations' } },
  team: { label: { es: 'Tamaño de los equipos', en: 'Team size' } },
  first: { label: { es: 'Primera autoría', en: 'First authorship' } },
  ships: { label: { es: 'Autorías por género', en: 'Authorships by gender' } },
};
// kind: count | sum | avg | share | year ; needs: field that must exist for it to make sense
export const MEASURES = {
  docs: { dim: 'output', cat: 'count', kind: 'count', label: { es: 'Documentos', en: 'Documents' }, tip: { es: 'Número de documentos (recuento completo, en el que cada documento cuenta 1 para cada unidad).', en: 'Number of documents (full counting, where each document counts 1 for every unit).' } },
  frac: { dim: 'output', cat: 'count', kind: 'count', label: { es: 'Documentos (fraccionado)', en: 'Documents (fractional)' }, tip: { es: 'Cada documento reparte 1 entre sus unidades (p. ej. 1/n por autor). Evita inflar a quien colabora mucho.', en: 'Each document shares 1 among its units (e.g. 1/n per author). Avoids inflating frequent collaborators.' } },
  share: { dim: 'output', cat: 'count', kind: 'share', label: { es: '% del conjunto', en: '% of dataset' }, tip: { es: 'Porcentaje de los documentos del conjunto en los que aparece.', en: 'Share of the documents in the dataset where it appears.' } },
  cites: { dim: 'impact', cat: 'cites', kind: 'sum', label: { es: 'Citas', en: 'Citations' }, tip: { es: 'Suma de citas según la base de datos prioritaria (con respaldo de las demás si falta).', en: 'Total citations from the priority database (falling back to the others when missing).' } },
  citesWos: { dim: 'impact', cat: 'cites', kind: 'sum', db: 'wos', label: { es: 'Citas WoS', en: 'WoS citations' } },
  citesScopus: { dim: 'impact', cat: 'cites', kind: 'sum', db: 'scopus', label: { es: 'Citas Scopus', en: 'Scopus citations' } },
  citesOpenalex: { dim: 'impact', cat: 'cites', kind: 'sum', db: 'openalex', label: { es: 'Citas OpenAlex', en: 'OpenAlex citations' } },
  cpd: { dim: 'impact', cat: 'cites', kind: 'avg', label: { es: 'Citas por documento', en: 'Citations per document' }, tip: { es: 'Media de citas por documento. No está normalizada por campo ni por año, así que compara con cautela.', en: 'Mean citations per document. Not normalised by field or year, so compare with care.' } },
  uncited: { dim: 'impact', cat: 'cites', kind: 'share', label: { es: '% sin citas', en: '% uncited' } },
  fwci: { dim: 'impact', cat: 'norm', kind: 'avg', db: 'openalex', label: { es: 'FWCI medio', en: 'Mean FWCI' }, tip: { es: 'Impacto normalizado por campo, año y tipo (OpenAlex). 1 = media mundial.', en: 'Field-, year- and type-normalised impact (OpenAlex). 1 = world average.' } },
  top10: { dim: 'impact', cat: 'norm', kind: 'share', db: 'openalex', label: { es: '% en el top 10 %', en: '% in top 10%' }, tip: { es: 'Documentos entre el 10 % más citado de su subcampo y año (OpenAlex).', en: 'Documents among the 10% most cited of their subfield and year (OpenAlex).' } },
  oaShare: { dim: 'open', kind: 'share', label: { es: '% en acceso abierto', en: '% open access' } },
  intl: { dim: 'collab', kind: 'share', label: { es: '% colaboración internacional', en: '% international collaboration' }, tip: { es: 'Documentos firmados por instituciones de dos o más países.', en: 'Documents signed by institutions from two or more countries.' } },
  avgAuthors: { dim: 'collab', cat: 'team', kind: 'avg', label: { es: 'Autores por documento', en: 'Authors per document' } },
  wShare: { dim: 'gender', cat: 'ships', kind: 'share', gender: true, label: { es: '% de autorías de mujeres', en: '% of authorships by women' }, tip: { es: 'Autorías con género inferido «mujer» sobre las autorías de género determinado en sus documentos (como PA(F|MF) del Leiden Ranking). Estimación a partir de los nombres.', en: 'Authorships inferred as women over the authorships of determined gender in its documents (like PA(F|MF) in the Leiden Ranking). An estimate based on names.' } },
  gUnknown: { dim: 'gender', cat: 'ships', kind: 'share', gender: true, label: { es: '% de autorías sin género determinado', en: '% of authorships of undetermined gender' }, tip: { es: 'Cuanto mayor es, menos fiable resulta el porcentaje de mujeres.', en: 'The higher it is, the less reliable the share of women.' } },
  citesIn: { dim: 'impact', cat: 'self', kind: 'sum', self: true, label: { es: 'Citas desde el conjunto', en: 'Citations from the dataset' }, tip: { es: 'Citas que llegan desde otros documentos de este mismo conjunto. Son una parte del total que da la base de datos.', en: 'Citations that come from other documents of this same dataset. They are a part of the total the database gives.' } },
  selfShare: { dim: 'impact', cat: 'self', kind: 'share', self: true, label: { es: '% de autocitas', en: '% self-citations' }, tip: SELF_TIP },
  firstDocs: { dim: 'lead', cat: 'first', kind: 'count', levels: ['authors'], label: { es: 'Documentos como primer autor', en: 'Documents as first author' }, tip: { es: 'Documentos del conjunto que la persona firma en primer lugar. El orden de firma no significa lo mismo en todas las áreas, y en algunas es alfabético.', en: 'Documents of the dataset the person signs first. Author order does not mean the same in every field, and in some it is alphabetical.' } },
  firstShare: { dim: 'lead', cat: 'first', kind: 'share', levels: ['authors'], label: { es: '% como primer autor', en: '% as first author' }, tip: { es: 'Parte de sus documentos en el conjunto que firma en primer lugar. El orden de firma no significa lo mismo en todas las áreas.', en: 'Share of their documents in the dataset signed in first place. Author order does not mean the same in every field.' } },
  firstYear: { dim: 'output', cat: 'years', kind: 'year', label: { es: 'Primer año', en: 'First year' } },
  lastYear: { dim: 'output', cat: 'years', kind: 'year', label: { es: 'Último año', en: 'Last year' } },
  meanYear: { dim: 'output', cat: 'years', kind: 'year', label: { es: 'Año medio', en: 'Mean year' }, tip: { es: 'Año medio de publicación. Los valores altos indican unidades más recientes.', en: 'Mean publication year. Higher values mean more recent units.' } },
};
/**
 * Indicators that were offered once and are gone for good. A view saved with one of them gets
 * this explanation instead of a drawing. The h-index left with the alignment to CoARA (commitment 3).
 */
export const RETIRED = {
  h: { es: 'El índice h se ha retirado de Bib-a-Viz. Elige otro indicador', en: 'The h-index has been removed from Bib-a-Viz. Choose another indicator' },
};
/** Indicators of a single document (documents level). */
export const DOC_MEASURES = {
  cites: MEASURES.cites, citesWos: MEASURES.citesWos, citesScopus: MEASURES.citesScopus, citesOpenalex: MEASURES.citesOpenalex,
  citesIn: MEASURES.citesIn,
  selfIn: { dim: 'impact', cat: 'self', kind: 'count', self: true, label: { es: 'Autocitas recibidas', en: 'Self-citations received' }, tip: SELF_TIP },
  selfShare: MEASURES.selfShare,
  year: { dim: 'output', kind: 'year', label: { es: 'Año', en: 'Year' } },
  nAuthors: { dim: 'collab', cat: 'team', kind: 'count', label: { es: 'N.º de autores', en: 'No. of authors' } },
  nCountries: { dim: 'collab', cat: 'team', kind: 'count', label: { es: 'N.º de países', en: 'No. of countries' } },
  nInst: { dim: 'collab', cat: 'team', kind: 'count', label: { es: 'N.º de instituciones', en: 'No. of institutions' } },
  nRefs: { dim: 'output', kind: 'count', label: { es: 'N.º de referencias', en: 'No. of references' } },
  fwci: { dim: 'impact', cat: 'norm', kind: 'avg', db: 'openalex', label: { es: 'FWCI', en: 'FWCI' }, tip: MEASURES.fwci.tip },
  pctile: { dim: 'impact', cat: 'norm', kind: 'share', db: 'openalex', label: { es: 'Percentil de citas', en: 'Citation percentile' } },
  wShare: { dim: 'gender', cat: 'ships', kind: 'share', gender: true, label: { es: '% de autorías de mujeres', en: '% of authorships by women' }, tip: { es: 'Sobre las autorías de género determinado del documento.', en: 'Over the document\'s authorships of determined gender.' } },
};
/** Categorical attributes usable for colour. */
export const DIMS = {
  mainCountry: { label: { es: 'País más frecuente', en: 'Most frequent country' }, levels: UNIT_LEVELS.filter((l) => l !== 'countries') },
  region: { label: { es: 'Región', en: 'Region' }, levels: ['countries'] },
  mainField: { label: { es: 'Área principal', en: 'Main area' }, levels: UNIT_LEVELS.filter((l) => l !== 'fields') },
  gender: { gender: true, label: { es: 'Género inferido', en: 'Inferred gender' }, levels: ['authors'] },
  firstGender: { gender: true, label: { es: 'Género de la primera autoría', en: 'Gender of the first author' }, levels: ['documents'] },
  teamGender: { gender: true, label: { es: 'Composición del equipo', en: 'Team composition' }, levels: ['documents'] },
  type: { label: { es: 'Tipo documental', en: 'Document type' }, levels: ['documents'] },
  oa: { label: { es: 'Acceso abierto', en: 'Open access' }, levels: ['documents'] },
  dbCombo: { label: { es: 'Bases de datos', en: 'Databases' }, levels: ['documents'] },
  firstCountry: { label: { es: 'País (primero)', en: 'Country (first)' }, levels: ['documents'] },
  field: { label: { es: 'Área', en: 'Area' }, levels: ['documents'] },
  lang: { label: { es: 'Idioma', en: 'Language' }, levels: ['documents'] },
};

/** Self-citations of a document over its total citations (the database count, or what is seen from the dataset if that is more). */
function selfShareOf(r, citeOrder) { const c = prefCites(r, citeOrder); if (c == null || r.citesIn == null) return null; const t = Math.max(c, r.citesIn); return t ? (r.selfIn || 0) / t : null; }
export function docArea(r) { return r.field || r.categories?.[0] || r.areas?.[0] || ''; }
const isOa = (r) => r.oa && r.oa !== 'closed';
/** [women, men, undetermined] authorships of a record. */
function genderCounts(r) { let f = 0; let m = 0; let u = 0; for (const g of r.gAuthors || []) { if (g === 'F') f++; else if (g === 'M') m++; else u++; } return [f, m, u]; }
const wShareOf = (r) => { const [f, m] = genderCounts(r); return f + m ? f / (f + m) : null; };
const topOf = (m) => { let best = ''; let n = 0; for (const [k, v] of m) if (v > n) { n = v; best = k; } return best; };

/** How many different units of a level the records have, without building them. */
export function countUnits(records, level) {
  if (level === 'documents') return records.length;
  const L = LEVELS[level]; if (!L) return 0; const set = new Set();
  for (const r of records) for (const v of recordValues(r, level)) set.add(L.fold ? fold(v) : v);
  return set.size;
}
/**
 * Builds the table of units for a level.
 * Returns [{ key, name, docs, frac, cites…, recs: number[] }] sorted by documents.
 */
export function buildEntities(records, level, { citeOrder = ['wos', 'scopus', 'openalex'], lang = 'es', genderMap = null } = {}) {
  if (level === 'documents') {
    return records.map((r, i) => ({
      key: r.id, name: r.title || r.id, recs: [i], docs: 1, frac: 1,
      cites: prefCites(r, citeOrder), citesWos: r.citesWos, citesScopus: r.citesScopus, citesOpenalex: r.citesOpenalex,
      citesIn: r.citesIn ?? null, selfIn: r.selfIn ?? null, selfShare: selfShareOf(r, citeOrder),
      year: r.year, nAuthors: r.authors.length || null, nCountries: r.countries.length || null, nInst: r.institutions.length || null,
      nRefs: r.nRefs, fwci: r.fwci, pctile: r.pctile, wShare: wShareOf(r),
      firstGender: r.gAuthors?.[0] || '', teamGender: r.gAuthors?.length ? teamOf(r.gAuthors) : '',
      type: r.type, oa: r.oa, dbCombo: r.db.map((d) => DBS[d]?.short || d).join(' + '), firstCountry: r.countries[0] || '', field: docArea(r), lang: r.lang,
      sub: [r.authors[0] ? r.authors[0].split(',')[0] + (r.authors.length > 1 ? ' et al.' : '') : '', r.year, r.source].filter(Boolean).join(' | '),
    }));
  }
  const L = LEVELS[level]; if (!L) return [];
  const map = new Map(); const total = records.length;
  for (let i = 0; i < total; i++) {
    const r = records[i];
    let vals = recordValues(r, level); if (!vals.length) continue;
    const seen = new Set(); const keys = [];
    for (const v of vals) { const k = L.fold ? fold(v) : v; if (!seen.has(k)) { seen.add(k); keys.push([k, v]); } }
    const w = 1 / keys.length; const c = prefCites(r, citeOrder);
    for (const [k, v] of keys) {
      let e = map.get(k);
      if (!e) map.set(k, e = { key: k, forms: new Map(), recs: [], docs: 0, frac: 0, cl: [], cw: 0, cs: 0, co: 0, nw: 0, ns: 0, no: 0, oaN: 0, intlN: 0, au: 0, fw: 0, fwN: 0, top: 0, pcN: 0, y0: Infinity, y1: -Infinity, ys: 0, yn: 0, gf: 0, gm: 0, gu: 0, ci: 0, si: 0, sd: 0, cin: 0, first: 0, ctry: new Map(), area: new Map() });
      if (L.fold) e.forms.set(v, (e.forms.get(v) || 0) + 1);
      e.recs.push(i); e.docs++; e.frac += w;
      if (c != null) e.cl.push(c);
      if (r.citesWos != null) { e.cw += r.citesWos; e.nw++; }
      if (r.citesScopus != null) { e.cs += r.citesScopus; e.ns++; }
      if (r.citesOpenalex != null) { e.co += r.citesOpenalex; e.no++; }
      if (r.citesIn != null) { e.ci += r.citesIn; e.cin++; if (c != null) { e.si += r.selfIn || 0; e.sd += Math.max(c, r.citesIn); } }
      if (k === keys[0][0]) e.first++;
      if (isOa(r)) e.oaN++;
      if (r.countries.length > 1) e.intlN++;
      e.au += r.authors.length;
      if (r.gAuthors) { const [f, m, u] = genderCounts(r); e.gf += f; e.gm += m; e.gu += u; }
      if (r.fwci != null) { e.fw += r.fwci; e.fwN++; }
      if (r.pctile != null) { e.pcN++; if (r.pctile >= 0.9) e.top++; }
      if (r.year != null) { if (r.year < e.y0) e.y0 = r.year; if (r.year > e.y1) e.y1 = r.year; e.ys += r.year; e.yn++; }
      if (level !== 'countries') for (const cc of r.countries) e.ctry.set(cc, (e.ctry.get(cc) || 0) + 1);
      const a = docArea(r); if (a) e.area.set(a, (e.area.get(a) || 0) + 1);
    }
  }
  const out = [];
  for (const e of map.values()) {
    const citesSum = e.cl.reduce((s, x) => s + x, 0);
    const name = L.fold ? topOf(e.forms) : displayName(level, e.key, lang);
    out.push({
      key: e.key, name, recs: e.recs, docs: e.docs, frac: Math.round(e.frac * 100) / 100, share: e.docs / total,
      cites: e.cl.length ? citesSum : null, citesWos: e.nw ? e.cw : null, citesScopus: e.ns ? e.cs : null, citesOpenalex: e.no ? e.co : null,
      cpd: e.cl.length ? citesSum / e.cl.length : null,
      uncited: e.cl.length ? e.cl.filter((x) => x === 0).length / e.cl.length : null,
      fwci: e.fwN ? e.fw / e.fwN : null, top10: e.pcN ? e.top / e.pcN : null,
      citesIn: e.cin ? e.ci : null, selfShare: e.sd ? e.si / e.sd : null,
      firstDocs: level === 'authors' ? e.first : null, firstShare: level === 'authors' ? e.first / e.docs : null,
      oaShare: e.oaN / e.docs, intl: e.intlN / e.docs, avgAuthors: e.au / e.docs,
      wShare: e.gf + e.gm ? e.gf / (e.gf + e.gm) : null, gUnknown: e.gf + e.gm + e.gu ? e.gu / (e.gf + e.gm + e.gu) : null,
      gender: level === 'authors' && genderMap ? (genderMap[e.key]?.g || 'U') : '',
      firstYear: e.yn ? e.y0 : null, lastYear: e.yn ? e.y1 : null, meanYear: e.yn ? e.ys / e.yn : null,
      mainCountry: level === 'countries' ? e.key : topOf(e.ctry), mainField: topOf(e.area),
      region: level === 'countries' ? (countryInfo(e.key)?.region || '') : '',
    });
  }
  out.sort((a, b) => b.docs - a.docs || String(a.name).localeCompare(String(b.name)));
  return out;
}

/** Document-level value of a measure, used for time series and distributions. */
export function docMeasure(r, m, citeOrder) {
  switch (m) {
    case 'docs': return 1;
    case 'cites': return prefCites(r, citeOrder);
    case 'citesWos': return r.citesWos; case 'citesScopus': return r.citesScopus; case 'citesOpenalex': return r.citesOpenalex;
    case 'year': return r.year; case 'nAuthors': return r.authors.length || null; case 'nCountries': return r.countries.length || null;
    case 'wShare': return wShareOf(r);
    case 'citesIn': return r.citesIn ?? null; case 'selfIn': return r.selfIn ?? null; case 'selfShare': return selfShareOf(r, citeOrder);
    case 'nInst': return r.institutions.length || null; case 'nRefs': return r.nRefs; case 'fwci': return r.fwci; case 'pctile': return r.pctile;
    default: return null;
  }
}

/**
 * Yearly series. measure: docs | cites | cpd | oaShare | intl | fwci | avgAuthors.
 * split: a level id or null. Returns { years, series: [{ key, name, values[] , total }] }.
 */
export function timeSeries(records, { measure = 'docs', split = null, topN = 6, citeOrder, lang = 'es', other = true, from = null, to = null, cumulative = false, bin = 1 } = {}) {
  const ys = records.map((r) => r.year).filter((y) => y != null && y > 1500 && y < 2200);
  if (!ys.length) return { years: [], series: [] };
  let lo = Infinity; let hi = -Infinity; for (const y of ys) { if (y < lo) lo = y; if (y > hi) hi = y; } // no spread: it fails beyond ~100,000 values
  const y0 = from ?? lo; const y1 = to ?? hi;
  // with `bin` the years are gathered in periods of that many, named by their first and last year
  const step = Math.max(1, Math.round(bin) || 1); const years = [];
  for (let y = y0; y <= y1; y += step) { const b = Math.min(y1, y + step - 1); years.push(step === 1 ? y : b === y ? String(y) : `${y}–${String(b).slice(-2)}`); }
  const L = split ? LEVELS[split] : null;
  const acc = new Map(); // key → per-year accumulators
  const ensure = (k) => { let a = acc.get(k); if (!a) acc.set(k, a = years.map(() => ({ n: 0, s: 0, m: 0 }))); return a; };
  for (const r of records) {
    if (r.year == null || r.year < y0 || r.year > y1) continue;
    let keys = ['__all'];
    if (split) {
      const vals = recordValues(r, split); if (!vals.length) continue;
      keys = uniq(vals.map((v) => (L.fold ? fold(v) : v)));
    }
    let val; let has = true; let wt = 1;
    if (measure === 'docs') val = 1;
    else if (measure === 'wShare') { const [f, m] = genderCounts(r); val = f; wt = f + m; has = wt > 0; }
    else if (measure === 'cites' || measure === 'cpd') { val = prefCites(r, citeOrder); has = val != null; } else if (measure === 'oaShare') val = isOa(r) ? 1 : 0;
    else if (measure === 'intl') val = r.countries.length > 1 ? 1 : 0;
    else if (measure === 'fwci') { val = r.fwci; has = val != null; } else if (measure === 'avgAuthors') { val = r.authors.length; has = val > 0; } else val = 1;
    for (const k of keys) { const cell = ensure(k)[Math.floor((r.year - y0) / step)]; cell.n++; if (has) { cell.s += val; cell.m += wt; } }
  }
  const ratio = ['cpd', 'oaShare', 'intl', 'fwci', 'avgAuthors', 'wShare'].includes(measure);
  let series = [...acc.entries()].map(([k, cells]) => ({
    key: k, name: k === '__all' ? '' : displayName(split, k, lang), n: cells.reduce((s, c) => s + c.n, 0), cells,
    values: cells.map((c) => (ratio ? (c.m ? c.s / c.m : null) : c.s)),
  }));
  series.sort((a, b) => b.n - a.n);
  if (L?.gender) series.sort((a, b) => GENDER_ORDER.indexOf(a.key) - GENDER_ORDER.indexOf(b.key)); // women first, undetermined last
  if (split && series.length > topN) {
    const rest = series.slice(topN); series = series.slice(0, topN);
    if (other && !ratio) {
      series.push({ key: '__other', name: tr(lang, 'El resto', 'The rest'), n: rest.reduce((s, x) => s + x.n, 0), isOther: true,
        values: years.map((_, i) => rest.reduce((s, x) => s + (x.values[i] || 0), 0)) });
    }
  }
  if (cumulative && !ratio) for (const s of series) { let run = 0; s.values = s.values.map((v) => (run += v || 0)); }
  for (const s of series) { s.total = ratio ? null : (cumulative ? s.values[s.values.length - 1] : s.values.reduce((a, b) => a + (b || 0), 0)); delete s.cells; }
  return { years, series, ratio, bin: step };
}

/** Has the gender of the authors been inferred for (part of) these records? Share of records. */
export function genderCoverage(records) {
  if (!records.length) return 0;
  let n = 0; for (const r of records) if (r.gAuthors?.some((g) => g !== 'U')) n++;
  return n / records.length;
}
export { GENDER_ORDER };
