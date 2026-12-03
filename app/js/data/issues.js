// "Problems" panel: completeness, coverage and normalisation checks that can affect an
// analysis, written as advice. Texts draw on the recommendations in the project's
// reading list (search design, data cleaning, source limitations).
import { DBS, DOC_TYPES } from './schema.js';
import { findDuplicates } from './merge.js';
import { authorVariants, keywordVariants, institutionVariants } from './clean.js';

const p = (n, total) => (total ? Math.round((n / total) * 100) : 0);
const sev = (share, hi = 0.5, mid = 0.2, lo = 0.05) => (share >= hi ? 'high' : share >= mid ? 'mid' : share >= lo ? 'low' : null);

// field → what it breaks when it is missing
const COMPLETENESS = [
  ['year', { es: 'año de publicación', en: 'publication year' }, { es: 'evolución temporal y cualquier filtro por periodo', en: 'time trends and any period filter' }, ['trend']],
  ['authors', { es: 'autores', en: 'authors' }, { es: 'rankings y redes de coautoría', en: 'author rankings and co-authorship networks' }, ['compare', 'network']],
  ['institutions', { es: 'instituciones', en: 'institutions' }, { es: 'análisis institucional y redes de colaboración', en: 'institutional analysis and collaboration networks' }, ['compare', 'network']],
  ['countries', { es: 'país', en: 'country' }, { es: 'mapas geográficos y colaboración internacional', en: 'geographic maps and international collaboration' }, ['map', 'network']],
  ['source', { es: 'fuente o revista', en: 'source or journal' }, { es: 'análisis por revistas', en: 'journal-level analysis' }, ['compare']],
  ['type', { es: 'tipo documental', en: 'document type' }, { es: 'el filtrado por tipología', en: 'filtering by document type' }, ['distribution']],
  ['kwAuthor', { es: 'palabras clave de autor', en: 'author keywords' }, { es: 'mapas temáticos de coocurrencia', en: 'co-occurrence thematic maps' }, ['network']],
  ['abstract', { es: 'resumen', en: 'abstract' }, { es: 'análisis de texto sobre resúmenes', en: 'text analysis on abstracts' }, ['network']],
  ['doi', { es: 'DOI', en: 'DOI' }, { es: 'la detección de duplicados y el enriquecimiento con APIs', en: 'duplicate detection and API enrichment' }, []],
  ['oa', { es: 'vía de acceso abierto', en: 'open access route' }, { es: 'los indicadores de acceso abierto', en: 'open access indicators' }, ['distribution']],
];
const has = (r, f) => { const v = r[f]; return Array.isArray(v) ? v.length > 0 : v != null && v !== ''; };

/**
 * Returns [{ id, severity: high|mid|low|info, title, detail, n, pct, section?, tool?, filter? }]
 * with bilingual { es, en } texts.
 */
export function findIssues(ws, { now = new Date() } = {}) {
  // looking for problems reads the whole dataset several times, and the same answer is asked
  // for by the panel, the review steps and the method note of every figure: it is kept until the
  // data change
  const key = `${ws.dataVersion}|${now.getFullYear()}|${ws.settings.useTitle ? 1 : 0}|${ws.genderInfo?.at || ''}`;
  const kept = CACHE.get(ws); if (kept && kept.key === key && kept.gender === ws.gender && kept.n === ws.records.length) return kept.out;
  const out = computeIssues(ws, now);
  CACHE.set(ws, { key, gender: ws.gender, n: ws.records.length, out });
  return out;
}
const CACHE = new WeakMap();

/** What each problem is about, in the order the panel shows them. */
export const ISSUE_GROUPS = [
  { id: 'missing', label: { es: 'Datos que faltan', en: 'Missing data' }, text: { es: 'Campos vacíos que dejan documentos fuera de un análisis sin avisar', en: 'Empty fields that silently leave documents out of an analysis' } },
  { id: 'coverage', label: { es: 'Cobertura y periodo', en: 'Coverage and period' }, text: { es: 'Lo que las fuentes y los años del conjunto permiten comparar', en: 'What the sources and the years of the dataset allow to compare' } },
  { id: 'types', label: { es: 'Tipos de documento', en: 'Document types' }, text: { es: 'Documentos que conviene decidir si cuentan', en: 'Documents for which you should decide whether they count' } },
  { id: 'dups', label: { es: 'Duplicados y versiones', en: 'Duplicates and versions' }, text: { es: 'Trabajos que pueden estar contando dos veces', en: 'Works that may be counting twice' } },
  { id: 'names', label: { es: 'Nombres sin unificar', en: 'Names not unified' }, text: { es: 'Una misma persona, institución o palabra clave escrita de varias formas', en: 'The same person, institution or keyword written in several ways' } },
  { id: 'gender', label: { es: 'Género inferido', en: 'Inferred gender' }, text: { es: 'Lo que limita los indicadores de género', en: 'What limits the gender indicators' } },
];
const GROUP_OF = (id) => (id.startsWith('missing-') || id === 'norefs' ? 'missing' : ['small', 'onedb', 'cites-mixed', 'current-year', 'odd-years'].includes(id) ? 'coverage'
  : ['minor-types', 'openalex-types', 'retracted'].includes(id) ? 'types' : ['versions', 'title-off'].includes(id) ? 'dups' : id.startsWith('gender-') ? 'gender' : 'names');

function computeIssues(ws, now) {
  const recs = ws.records; const total = recs.length; const out = [];
  if (!total) return out;
  const add = (o) => out.push({ ...o, group: GROUP_OF(o.id) });

  /* sample and sources */
  if (total < 50) add({ id: 'small', severity: 'mid', n: total,
    title: { es: 'Muestra muy reducida', en: 'Very small sample' },
    detail: { es: `Con ${total} documentos los patrones estadísticos son frágiles. Con muestras tan pequeñas suele ser más informativa una revisión cualitativa; si sigues adelante, evita redes y rankings con umbrales altos.`, en: `With ${total} documents statistical patterns are fragile. For samples this small a qualitative review is often more informative; if you go ahead, avoid networks and rankings with high thresholds.` } });
  const dbSet = new Set(); for (const r of recs) for (const d of r.db) dbSet.add(d);
  const dbs = [...dbSet];
  if (dbs.length === 1) add({ id: 'onedb', severity: 'info', n: total,
    title: { es: `Todos los datos proceden de ${DBS[dbs[0]]?.name || dbs[0]}`, en: `All data come from ${DBS[dbs[0]]?.name || dbs[0]}` },
    detail: { es: 'Depender de una sola fuente condiciona el análisis, porque cada base de datos tiene su cobertura y sus sesgos (disciplinas, idiomas, tipologías). Valora combinarla con otra o, al menos, declara esta limitación.', en: 'Relying on a single source shapes the analysis, because every database has its own coverage and biases (disciplines, languages, document types). Consider combining it with another one or at least state this limitation.' } });

  /* completeness */
  for (const [f, label, breaks, fams] of COMPLETENESS) {
    const miss = recs.filter((r) => !has(r, f)).length; const s = sev(miss / total, 0.5, 0.2, f === 'doi' || f === 'abstract' ? 0.1 : 0.03);
    if (!s) continue;
    add({ id: 'missing-' + f, severity: s, n: miss, pct: p(miss, total), field: f, families: fams, filter: { missing: f },
      title: { es: `El ${p(miss, total)} % de los registros no tiene ${label.es}`, en: `${p(miss, total)}% of records have no ${label.en}` },
      detail: { es: `${miss} de ${total} registros. Afecta a ${breaks.es}, y esos documentos quedarán fuera de esos análisis sin avisar.`, en: `${miss} of ${total} records. It affects ${breaks.en}, and those documents will silently drop out of those analyses.` } });
  }

  /* citations coverage when databases are mixed */
  const citeFields = [['wos', 'citesWos'], ['scopus', 'citesScopus'], ['openalex', 'citesOpenalex']].filter(([d]) => dbs.includes(d));
  if (citeFields.length > 1) {
    const cov = citeFields.map(([d, f]) => `${DBS[d].short} ${p(recs.filter((r) => r[f] != null).length, total)} %`).join(' | ');
    add({ id: 'cites-mixed', severity: 'mid', n: total,
      title: { es: 'Las citas proceden de bases de datos distintas', en: 'Citations come from different databases' },
      detail: { es: `Cobertura de citas — ${cov}. Los recuentos no son comparables entre bases (OpenAlex y Scopus suelen dar más citas que WoS). Para comparar documentos usa las citas de una sola base; el indicador «Citas» combina por prioridad y solo es orientativo.`, en: `Citation coverage — ${cov}. Counts are not comparable across databases (OpenAlex and Scopus usually report more citations than WoS). To compare documents use citations from a single database; the "Citations" indicator combines them by priority and is only indicative.` } });
  }

  /* references (citation-based networks) */
  const noRefs = recs.filter((r) => !Object.values(r.refs || {}).some((l) => l.length)).length;
  if (noRefs / total >= 0.2) add({ id: 'norefs', severity: sev(noRefs / total, 0.6, 0.3, 0.2) || 'low', n: noRefs, pct: p(noRefs, total), families: ['network'],
    title: { es: `El ${p(noRefs, total)} % de los registros no incluye referencias citadas`, en: `${p(noRefs, total)}% of records have no cited references` },
    detail: { es: 'Sin referencias no se pueden construir redes de citación, cocitación ni emparejamiento bibliográfico. Al exportar desde WoS o Scopus marca «registro completo y referencias citadas».', en: 'Without references, citation, co-citation and bibliographic coupling networks cannot be built. When exporting from WoS or Scopus choose "full record and cited references".' } });

  /* time window */
  const cy = now.getFullYear();
  const current = recs.filter((r) => r.year != null && r.year >= cy).length;
  if (current) add({ id: 'current-year', severity: current / total > 0.1 ? 'mid' : 'low', n: current, pct: p(current, total), families: ['trend'], filter: { yearFrom: cy },
    title: { es: `${current} registros son del año en curso (${cy}) o posteriores`, en: `${current} records are from the current year (${cy}) or later` },
    detail: { es: 'El último año está incompleto. En las series temporales parecerá una caída que no es real, y sus citas aún no han tenido tiempo de acumularse. Suele ser mejor excluirlo de las tendencias.', en: 'The latest year is incomplete. In time series it will look like a drop that is not real, and its citations have not had time to accumulate. It is usually better to exclude it from trends.' } });
  const odd = recs.filter((r) => r.year != null && (r.year < 1900 || r.year > cy + 1)).length;
  if (odd) add({ id: 'odd-years', severity: 'low', n: odd, filter: { oddYears: true },
    title: { es: `${odd} registros tienen un año improbable`, en: `${odd} records have an unlikely year` },
    detail: { es: 'Años anteriores a 1900 o posteriores al próximo año suelen ser errores de metadatos. Revísalos en la hoja de datos.', en: 'Years before 1900 or after next year are usually metadata errors. Check them in the data sheet.' } });

  /* document types */
  const minor = recs.filter((r) => r.type && !DOC_TYPES[r.type]?.citable).length;
  if (minor / total >= 0.05) {
    const kinds = [...new Set(recs.filter((r) => r.type && !DOC_TYPES[r.type]?.citable).map((r) => r.type))];
    add({ id: 'minor-types', severity: minor / total > 0.25 ? 'mid' : 'low', n: minor, pct: p(minor, total), section: 'clean', tool: 'types',
      title: { es: `El ${p(minor, total)} % son tipologías menores o no citables`, en: `${p(minor, total)}% are minor or non-citable document types` },
      detail: { es: `Hay ${kinds.map((k) => DOC_TYPES[k].es.toLowerCase()).join(', ')}. Mezclarlos con artículos y revisiones distorsiona los promedios de citas y la productividad. Decide de forma explícita qué tipologías incluyes.`, en: `There are ${kinds.map((k) => DOC_TYPES[k].en.toLowerCase()).join(', ')}. Mixing them with articles and reviews distorts citation averages and productivity. Decide explicitly which types you include.` } });
  }
  const oaJunk = recs.filter((r) => r.x?.paratext || ['paratext', 'peer-review', 'supplementary-materials', 'other', 'component'].includes(r.x?.typeRaw)).length;
  if (oaJunk) add({ id: 'openalex-types', severity: oaJunk / total > 0.1 ? 'mid' : 'low', n: oaJunk, pct: p(oaJunk, total), section: 'clean', tool: 'types',
    title: { es: `${oaJunk} registros de OpenAlex no son publicaciones al uso`, en: `${oaJunk} OpenAlex records are not regular publications` },
    detail: { es: 'OpenAlex agrega sin filtro editorial e incluye paratextos, informes de revisión, materiales suplementarios y registros sin clasificar. Conviene revisarlos y excluirlos antes de analizar.', en: 'OpenAlex aggregates without editorial filtering and includes paratexts, peer-review reports, supplementary materials and unclassified records. Review and exclude them before analysing.' } });
  const retracted = recs.filter((r) => r.x?.retracted).length;
  if (retracted) add({ id: 'retracted', severity: 'low', n: retracted,
    title: { es: `${retracted} documentos están retractados`, en: `${retracted} documents are retracted` },
    detail: { es: 'Decide si deben contar en tu análisis y, si los mantienes, indícalo.', en: 'Decide whether they should count in your analysis and, if you keep them, say so.' } });

  /* duplicates and versions left */
  const dup = findDuplicates(recs, { useDoi: true, useTitle: true });
  if (dup.conflicts.length) add({ id: 'versions', severity: dup.conflicts.length / total > 0.05 ? 'mid' : 'low', n: dup.conflicts.length, section: 'clean', tool: 'versions',
    title: { es: `${dup.conflicts.length} posibles versiones del mismo trabajo`, en: `${dup.conflicts.length} possible versions of the same work` },
    detail: { es: 'Registros con el mismo título pero distinto DOI, tipo o fuente, como un preprint y su artículo, una comunicación y su artículo o un conjunto de datos asociado. No se han fusionado automáticamente; revisa si deben contar una o dos veces.', en: 'Records with the same title but a different DOI, type or source, such as a preprint and its article, a conference paper and its article, or a companion dataset. They were not merged automatically; check whether they should count once or twice.' } });
  if (!ws.settings.useTitle) {
    const noDoi = recs.filter((r) => !r.doi).length;
    if (noDoi) add({ id: 'title-off', severity: 'low', n: noDoi,
      title: { es: `${noDoi} registros sin DOI no se han comparado por título`, en: `${noDoi} records without DOI were not compared by title` },
      detail: { es: 'Elegiste identificar duplicados solo por DOI. Puede haber duplicados entre bases de datos entre los registros que no lo tienen.', en: 'You chose to detect duplicates by DOI only. There may be cross-database duplicates among the records lacking one.' } });
  }

  /* normalisation */
  const au = authorVariants(recs, { limit: 400 });
  if (au.length) add({ id: 'author-variants', severity: au.length > 20 ? 'mid' : 'low', n: au.length, section: 'clean', tool: 'authors', families: ['compare', 'network'],
    title: { es: `${au.length} autores aparecen con más de una forma de nombre`, en: `${au.length} authors appear under more than one name form` },
    detail: { es: 'Variantes como «García, J.» y «García, Juan» se cuentan como personas distintas y fragmentan su producción y sus redes. Revísalas en Limpieza.', en: 'Variants such as "García, J." and "García, Juan" count as different people and fragment their output and networks. Review them under Cleaning.' } });
  const inst = institutionVariants(recs, { limit: 400 });
  if (inst.length) add({ id: 'inst-variants', severity: inst.length > 15 ? 'mid' : 'low', n: inst.length, section: 'clean', tool: 'institutions', families: ['compare', 'network', 'map'],
    title: { es: `${inst.length} instituciones tienen variantes de nombre`, en: `${inst.length} institutions have name variants` },
    detail: { es: 'Cada base de datos escribe las instituciones a su manera («Univ Granada», «University of Granada», «Universidad de Granada»). Sin unificarlas los recuentos institucionales son incorrectos.', en: 'Each database writes institutions its own way ("Univ Granada", "University of Granada", "Universidad de Granada"). Unless unified, institutional counts are wrong.' } });
  const kw = keywordVariants(recs, { limit: 600 });
  if (kw.length) add({ id: 'kw-variants', severity: kw.length > 30 ? 'mid' : 'low', n: kw.length, section: 'clean', tool: 'keywords', families: ['network'],
    title: { es: `${kw.length} palabras clave tienen variantes (plural, guiones, siglas)`, en: `${kw.length} keywords have variants (plurals, hyphens)` },
    detail: { es: 'Formas como «open access» y «Open-Access», o singular y plural, dividen un mismo concepto en varios nodos del mapa temático.', en: 'Forms such as "open access" and "Open-Access", or singular and plural, split one concept into several nodes of the thematic map.' } });

  /* inferred gender */
  if (ws.gender && Object.keys(ws.gender).length) {
    let u = 0; let all = 0; let fresh = 0; const seen = new Set();
    for (const r of recs) for (const a of r.authors) { all++; if ((ws.gender[a]?.g || 'U') === 'U') u++; if (!ws.gender[a] && !seen.has(a)) { seen.add(a); fresh++; } }
    const share = all ? u / all : 0;
    if (share >= 0.15) add({ id: 'gender-unknown', severity: share >= 0.4 ? 'mid' : 'low', n: u, pct: share, section: 'enrich', tool: 'gender',
      title: { es: `${p(u, all)} % de las autorías no tiene género determinado`, en: `${p(u, all)}% of authorships have no determined gender` },
      detail: { es: 'Los indicadores de género se calculan solo sobre las autorías determinadas. Si las que faltan no se reparten al azar (iniciales en ciertas disciplinas, nombres de ciertos orígenes), el porcentaje de mujeres puede estar sesgado. Unifica las variantes de nombre, revisa a mano los autores más productivos e indica siempre este porcentaje.', en: 'Gender indicators are computed over determined authorships only. If the missing ones are not spread at random (initials in some disciplines, names of some origins), the share of women may be biased. Unify name variants, review the most productive authors by hand and always report this percentage.' } });
    if (fresh) add({ id: 'gender-stale', severity: 'low', n: fresh, section: 'enrich', tool: 'gender',
      title: { es: `${fresh} autores sin inferencia de género`, en: `${fresh} authors with no gender inference` },
      detail: { es: 'Se añadieron o renombraron después de la última inferencia y cuentan como «sin determinar». Vuelve a inferir el género en Enriquecer.', en: 'They were added or renamed after the last inference and count as "undetermined". Infer gender again under Enrich.' } });
  }

  const order = { high: 0, mid: 1, low: 2, info: 3 };
  return out.sort((a, b) => order[a.severity] - order[b.severity] || (b.n || 0) - (a.n || 0));
}

/** Field completeness table for the summary: [{ field, filled, pct }]. */
export function completeness(records, fields) {
  const total = records.length || 1;
  return fields.map((f) => { const filled = records.filter((r) => has(r, f)).length; return { field: f, filled, pct: filled / total }; });
}
export { has as hasValue };
