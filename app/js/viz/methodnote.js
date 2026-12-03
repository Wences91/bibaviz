// The method note that goes with a figure: where the data come from, what was counted and how,
// and what limits the reading. It is the open, transparent account of data and methods that
// DORA asks of whoever supplies indicators (recommendation 11). Plain Markdown, built from the
// view and the workspace alone, so it can be written and read without the application.
import { SELF_BY } from '../data/selfcite.js';
import { applyFilters, yearRange } from '../data/workspace.js';
import { LEVELS, MEASURES, DOC_MEASURES, DIMS } from '../data/entities.js';
import { DBS, DOC_TYPES } from '../data/schema.js';
import { findIssues } from '../data/issues.js';
import { NET_LEVELS, isClusterUnit } from '../net/build.js';
import { LAYOUTS } from '../net/layout.js';
import { ALGORITHMS } from '../net/cluster.js';
import { CENTRALITY } from '../net/metrics.js';
import { FAMILIES, TYPES, COLUMN_FORMS, tableColumns, slotValue, WHOLE, WHOLE_LABEL } from './catalog.js';
import { STATEMENT, USES, PEOPLE_NOTE, ASSESS_NOTE, RAW_CITES, comparesPeople, measuresUsed } from '../data/responsible.js';
import { inLang, tr, localeOf } from '../core/ca.js';

const SEVERITY = { high: { es: 'Limita mucho', en: 'Strongly limiting' }, mid: { es: 'Limita en parte', en: 'Partly limiting' }, low: { es: 'Limita poco', en: 'Slightly limiting' }, info: { es: 'No limita', en: 'Not limiting' } };
// short references of the methods a network can use (the full ones are under About)
const REFS = {
  vos: 'van Eck, Waltman, Dekker & van den Berg (2010); Waltman, van Eck & Noyons (2010)', linlog: 'Noack (2007, 2009)', fa2: 'Jacomy, Venturini, Heymann & Bastian (2014)', fr: 'Fruchterman & Reingold (1991)',
  leiden: 'Traag, Waltman & van Eck (2019)', louvain: 'Blondel, Guillaume, Lambiotte & Lefebvre (2008)', association: 'van Eck & Waltman (2009)', fractional: 'Perianes-Rodriguez, Waltman & van Eck (2016)',
};
const num = (n, lang) => Number(n).toLocaleString(localeOf(lang));
const cell = (v) => String(v ?? '').replace(/\|/g, '/').replace(/\s*\n\s*/g, ' ');
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)];

/**
 * Returns the note as Markdown.
 * opts: { lang, version, now, out } — `out` is what the renderer returned (network figures).
 */
export function methodNote(ws, view, { lang = 'es', version = '', now = new Date(), out = null } = {}) {
  const T = (es, en) => tr(lang, es, en); const tx = (o) => (o ? inLang(o, lang) || o.es || '' : '');
  const t = TYPES[view.type] || {}; const fam = FAMILIES[view.family] || {}; const o = view.opts || {}; const isNet = view.family === 'network';
  const records = applyFilters(ws.records, view.filters); const f = view.filters || {};
  const levelOf = (id) => LEVELS[id] || NET_LEVELS[id];
  const title = view.name || o.title || tx(t.label);
  const L = [];

  L.push(`# ${T('Ficha de método', 'Method note')}`, '', `**${title}**`, '',
    T(`Generada con Bib-a-Viz${version ? ' ' + version : ''} el ${now.toISOString().slice(0, 10)}. Acompaña a la figura y dice de dónde salen los datos, qué se ha contado y qué limita su lectura.`,
      `Generated with Bib-a-Viz${version ? ' ' + version : ''} on ${now.toISOString().slice(0, 10)}. It goes with the figure and says where the data come from, what was counted and what limits its reading.`), '');

  /* what it shows */
  const what = [[T('Visualización', 'Visualisation'), `${tx(t.label)} (${tx(fam.label)})`]];
  if (view.level && levelOf(view.level)) what.push([T('Unidad de análisis', 'Unit of analysis'), `${tx(levelOf(view.level).label)}. ${tx(levelOf(view.level).desc)}`]);
  // in a trend the series are the unit of analysis, which may be the whole dataset
  const series = (t.slots || []).find((s) => s.layer === 'level' && s.kind === 'split');
  if (series) { const lv = slotValue(view, series); if (lv === WHOLE) what.push([T('Unidad de análisis', 'Unit of analysis'), tx(WHOLE_LABEL)]); else if (lv && levelOf(lv)) what.push([T('Unidad de análisis', 'Unit of analysis'), `${tx(levelOf(lv).label)}. ${tx(levelOf(lv).desc)}`]); }
  else if (view.enc?.split && levelOf(view.enc.split)) what.push([T('Desglose', 'Breakdown'), tx(levelOf(view.enc.split).label)]);
  if (view.type === 'tableRank') { const cols = tableColumns(view); if (cols.length) what.push([T('Columnas', 'Columns'), cols.map((c) => `${tx((MEASURES[c.id] || DOC_MEASURES[c.id]).label)} (${tx(COLUMN_FORMS[c.as].label).toLowerCase()})`).join(', ')]); }
  if (view.enc?.color && DIMS[view.enc.color]) what.push([T('Color', 'Colour'), tx(DIMS[view.enc.color].label)]);
  if (ws.question) what.push([T('Tema del análisis', 'Topic of the analysis'), ws.question]);
  if (USES[ws.use]) what.push([T('Finalidad declarada', 'Declared purpose'), tx(USES[ws.use].label)]);
  L.push(`## ${T('Qué muestra', 'What it shows')}`, '', ...table([T('Aspecto', 'Aspect'), T('Detalle', 'Detail')], what), '');

  /* indicators */
  const docs = view.level === 'documents';
  const used = [...new Set(measuresUsed(view))].map((id) => [id, (docs && DOC_MEASURES[id]) || MEASURES[id] || DOC_MEASURES[id]]).filter(([, m]) => m);
  const ind = used.map(([id, m]) => [tx(m.label), tx(m.tip) || T('Sin más definición que su nombre.', 'No definition beyond its name.'), RAW_CITES.includes(id) ? T('No', 'No') : ['fwci', 'top10', 'pctile'].includes(id) ? T('Sí (campo, año y tipo)', 'Yes (field, year and type)') : '—']);
  if (isNet) {
    ind.push([T('Apariciones', 'Occurrences'), T('Documentos del conjunto en los que aparece cada nodo.', 'Documents in the dataset where each node appears.'), '—']);
    for (const id of new Set([o.sizeBy, o.view === 'overlay' ? o.overlay : null])) if (CENTRALITY[id]) ind.push([tx(CENTRALITY[id].label), tx(CENTRALITY[id].tip), '—']);
  }
  if (ind.length) L.push(`## ${T('Indicadores', 'Indicators')}`, '', ...table([T('Indicador', 'Indicator'), T('Definición', 'Definition'), T('Normalizado', 'Normalised')], ind), '');

  /* data */
  L.push(`## ${T('Datos', 'Data')}`, '');
  if (ws.sources.length) L.push(...table([T('Archivo', 'File'), T('Base de datos', 'Database'), T('Registros', 'Records'), T('Fecha', 'Date')], ws.sources.map((s) => [s.name, DBS[s.db]?.name || s.db, num(s.records, lang), String(s.at || '').slice(0, 10)])), '');
  const yr = yearRange(records); const data = [];
  data.push([T('Conjunto', 'Dataset'), T(`${num(ws.records.length, lang)} registros únicos`, `${num(ws.records.length, lang)} unique records`)]);
  data.push([T('Duplicados', 'Duplicates'), ws.settings.useTitle ? T('Fusionados por DOI y por título normalizado, año y primer autor', 'Merged by DOI and by normalised title, year and first author') : T('Fusionados solo por DOI', 'Merged by DOI only')]);
  const present = new Set(ws.records.flatMap((r) => r.db)); const order = (ws.settings.priority || []).filter((d) => present.has(d));
  if (order.length > 1) data.push([T('Prioridad entre bases', 'Database priority'), order.map((d) => DBS[d]?.name || d).join(' > ')]);
  data.push([T('En esta figura', 'In this figure'), T(`${num(records.length, lang)} documentos`, `${num(records.length, lang)} documents`) + (yr ? `, ${yr[0]}–${yr[1]}` : '')]);
  const filters = [];
  if (f.yearFrom != null || f.yearTo != null) filters.push(T('periodo', 'period') + ` ${f.yearFrom ?? '…'}–${f.yearTo ?? '…'}`);
  if (f.types?.length) filters.push(T('tipos', 'types') + ' ' + f.types.map((k) => inLang(DOC_TYPES[k], lang) || k).join(', '));
  if (f.dbs?.length) filters.push(T('bases', 'databases') + ' ' + f.dbs.map((d) => DBS[d]?.name || d).join(', '));
  if (f.oa?.length) filters.push(T('acceso abierto', 'open access') + ' ' + f.oa.join(', '));
  if (f.langs?.length) filters.push(T('idiomas', 'languages') + ' ' + f.langs.join(', '));
  if (f.text) filters.push(T('texto', 'text') + ` «${f.text}»`);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  data.push([T('Filtros', 'Filters'), filters.length ? cap(filters.join(' | ')) : T('Ninguno', 'None')]);
  L.push(...table([T('Aspecto', 'Aspect'), T('Detalle', 'Detail')], data), '');

  /* method */
  const how = [];
  if (!isNet) {
    if (used.some(([id]) => id === 'frac')) how.push([T('Recuento', 'Counting'), T('Fraccionado, cada documento reparte 1 entre sus unidades', 'Fractional, each document shares 1 among its units') + ` (${REFS.fractional})`]);
    else if (view.level && !docs) how.push([T('Recuento', 'Counting'), T('Completo, cada documento cuenta 1 para cada unidad en la que aparece', 'Full, each document counts 1 for every unit it appears in')]);
    if (o.topN && (view.level || view.enc?.split)) how.push([T('Unidades mostradas', 'Units shown'), T(`Las ${o.topN} primeras`, `The top ${o.topN}`)]);
    if (o.minDocs > 1) how.push([T('Mínimo de documentos', 'Minimum documents'), String(o.minDocs)]);
    if (view.type === 'timeBump' && o.period) how.push([T('Periodos', 'Periods'), T(`De ${o.period} años`, `${o.period} years each`)]);
    if (view.type === 'slope' && o.cutYear) how.push([T('Año de corte', 'Cut year'), String(o.cutYear)]);
    if (o.logX || o.logY) how.push([T('Escala', 'Scale'), T('Logarítmica', 'Logarithmic')]);
    if (view.type === 'tableRank' && tableColumns(view).some((c) => c.as === 'density')) how.push([T('Densidad de una columna', 'Density of a column'), T('Histograma suavizado de los documentos de cada fila según el dato del que sale el indicador, con la misma escala en todas las filas y la mediana marcada. Las citas y otros datos muy asimétricos van en escala logarítmica', 'Smoothed histogram of the documents of each row over the figure the indicator comes from, on the same scale in every row and with the median marked. Citations and other highly skewed figures are on a logarithmic scale')]);
  } else {
    const n = out?.net || {};
    how.push([T('Relación', 'Relation'), tx(t.label)]);
    const cit = view.type === 'netCitation';
    if (cit) how.push([T('Enlaces', 'Links'), T('Dirigidos, del documento que cita al citado. Clústeres, disposición y centralidades no tienen en cuenta la dirección', 'Directed, from the citing document to the cited one. Clusters, layout and centrality leave the direction aside')]);
    else if (view.type === 'netCoupling') how.push([T('Recuento', 'Counting'), T('Completo, referencias compartidas entre documentos distintos', 'Full, references shared between different documents')]);
    else how.push([T('Recuento', 'Counting'), o.counting === 'fractional' ? T('Fraccionado', 'Fractional') + ` (${REFS.fractional})` : T('Completo', 'Full')]);
    how.push([T('Normalización de los enlaces', 'Link normalisation'), cit || o.normalize === 'none' ? T('Ninguna', 'None') : T('Fuerza de asociación', 'Association strength') + ` (${REFS.association})`]);
    if ((o.minOcc ?? n.minOcc) != null) how.push([cit ? T('Mínimo de citas locales', 'Minimum local citations') : view.type === 'netCoupling' && view.level === 'documents' ? T('Mínimo de citas', 'Minimum citations') : T('Mínimo de apariciones', 'Minimum occurrences'), String(o.minOcc ?? n.minOcc)]);
    if (n.nodes != null) how.push([T('Red', 'Network'), T(`${num(n.nodes, lang)} nodos y ${num(n.links, lang)} enlaces, con un máximo de ${o.maxNodes || 150} nodos`, `${num(n.nodes, lang)} nodes and ${num(n.links, lang)} links, with at most ${o.maxNodes || 150} nodes`)]);
    if (n.skipped > 0) how.push([T('Documentos fuera de la red', 'Documents left out of the network'), T(`${num(n.skipped, lang)}, por tener más de ${num(n.cap, lang)} elementos cada uno`, `${num(n.skipped, lang)}, for having more than ${num(n.cap, lang)} items each`)]);
    if (n.components > 1) how.push([T('Componentes', 'Components'), n.giant
      ? T(`Solo la componente principal. Quedan fuera ${num(n.dropped, lang)} nodos de otras ${num(n.components - 1, lang)} componentes`, `Main component only. ${num(n.dropped, lang)} nodes of ${num(n.components - 1, lang)} other components are left out`)
      : T(`${num(n.components, lang)} componentes sin enlaces entre sí, todas en la figura`, `${num(n.components, lang)} components with no links between them, all in the figure`)]);
    const from = n.refDbs?.length ? n.refDbs : n.refDb && DBS[n.refDb] ? [n.refDb] : [];
    if (from.length) how.push([T('Referencias citadas de', 'Cited references from'), from.map((d) => DBS[d]?.name || d).join(', ') + (from.length > 1
      ? (cit ? T('. Cada referencia se busca entre los documentos del conjunto, así que ninguna cita se cuenta dos veces', '. Each reference is looked up among the documents of the dataset, so no citation is counted twice')
        : T('. Cada documento aporta una sola lista, la de la primera de esas bases en la que tiene referencias, y entre listas de bases distintas una referencia solo se reconoce por su DOI o por ser un documento del conjunto', '. Each document gives a single list, that of the first of those databases in which it has references, and across lists of different databases a reference is recognised only by its DOI or by being a document of the dataset')) : '')]);
    if (o.exclude?.length) how.push([T('Términos excluidos', 'Excluded terms'), o.exclude.join(', ')]);
    const alg = ALGORITHMS[o.algorithm] ? o.algorithm : 'leiden';
    how.push([T('Clústeres', 'Clusters'), `${tx(ALGORITHMS[alg].label)} (${REFS[alg]}), ${T('resolución', 'resolution')} ${o.resolution ?? 1}, ${o.starts || 10} ${T('arranques aleatorios', 'random starts')}` + (o.minCluster > 1 ? `, ${T('tamaño mínimo', 'minimum size')} ${o.minCluster}` : '')]);
    if (n.clusters != null) how.push([T('Partición', 'Partition'), `${n.clusters} ${T('clústeres', 'clusters')}` + (n.modularity != null ? `, Q = ${Number(n.modularity).toFixed(3)} ${T('(modularidad estándar, resolución 1)', '(standard modularity, resolution 1)')}` : '')]);
    const lay = LAYOUTS[o.layout] ? o.layout : 'vos';
    how.push([T('Disposición', 'Layout'), `${tx(LAYOUTS[lay].label)} (${REFS[lay]})` + (n.components > 1 && !n.giant ? T(', aplicada a cada componente por separado, con las menores colocadas alrededor de la mayor', ', applied to each component on its own, with the smaller ones placed around the largest') : '') + (o.positions ? T(', con nodos recolocados a mano', ', with nodes moved by hand') : '')]);
    if ((o.prune === 'pathfinder' || o.prune === 'mst') && !cit) how.push([T('Poda de los enlaces', 'Pruning of the links'), (o.prune === 'mst'
      ? T('Árbol de expansión máxima (Kruskal, 1956), sobre los enlaces tal como estén normalizados', 'Maximum spanning tree (Kruskal, 1956), on the links as normalised')
      : T('Pathfinder, PFNET(r = ∞, q = n − 1) (Schvaneveldt, Durso & Dearholt, 1989), con el algoritmo de Quirin, Cordón, Guerrero-Bote, Vargas-Quesada & Moya-Anegón (2008), sobre los enlaces tal como estén normalizados', 'Pathfinder, PFNET(r = ∞, q = n − 1) (Schvaneveldt, Durso & Dearholt, 1989), with the algorithm of Quirin, Cordón, Guerrero-Bote, Vargas-Quesada & Moya-Anegón (2008), on the links as normalised'))
      + (n.pruned != null ? T(`. Quedan ${num(n.pruned, lang)} de los ${num(n.links, lang)} enlaces`, `. ${num(n.pruned, lang)} of the ${num(n.links, lang)} links are left`) : '') + T('. Clústeres, disposición y centralidades se calculan sobre los enlaces que quedan', '. Clusters, layout and centrality are worked out on the links that are left')]);
    if ((o.linkShare ?? 100) < 100) how.push([T('Enlaces dibujados', 'Links drawn'), T(`El ${o.linkShare} % de más peso${(o.prune === 'pathfinder' || o.prune === 'mst') && !cit ? ' de los que quedan tras la poda' : ''}. No cambia los clústeres ni la disposición`, `The heaviest ${o.linkShare}%${(o.prune === 'pathfinder' || o.prune === 'mst') && !cit ? ' of those left after pruning' : ''}. It changes neither the clusters nor the layout`)]);
    if (isClusterUnit(o)) {
      how.push([T('Unidad', 'Unit'), T('Cada clúster es una unidad, que resume a sus elementos', 'Each cluster is one unit, summing up its items') + (o.clusterView === 'scatter' ? T(', y se representa como un punto en un diagrama de dispersión', ', drawn as a point on a scatter plot') : T(', y es un nodo de la red', ', and is one node of the network'))]);
      if (o.clusterView === 'scatter' && [o.clusterX || 'ext', o.clusterY || 'dens'].some((id) => id === 'ext' || id === 'dens')) how.push([T('Centralidad y densidad', 'Centrality and density'), T('Suma del peso de los enlaces de un clúster con los demás, y de sus enlaces internos por elemento, sobre los enlaces tal como estén normalizados (Callon, Courtial & Laville, 1991). Las líneas discontinuas son las medianas', 'Sum of the weights of the links of a cluster with the others, and of its internal links per item, on the links as normalised (Callon, Courtial & Laville, 1991). The dashed lines are the medians')]);
    }
    if (Object.keys(o.clusterNames || {}).length) how.push([T('Nombres de los clústeres', 'Cluster names'), T('Puestos a mano por quien firma el análisis', 'Given by hand by whoever signs the analysis')]);
  }
  const g = ws.genderInfo; const usesGender = [view.level, view.enc?.split, view.enc?.color, o.overlay].some((id) => LEVELS[id]?.gender || DIMS[id]?.gender || id === 'gender') || used.some(([, m]) => m.gender);
  const si = ws.selfInfo;
  if (si && used.some(([, m]) => m.self)) how.push([T('Autocitas', 'Self-citations'), T(`Estimadas sobre el total de citas de cada documento. Es autocita la cita que llega desde otro documento del conjunto y ${inLang(SELF_BY[si.by]?.label, lang === 'en' ? 'es' : lang) || inLang(SELF_BY.authors.label, lang === 'en' ? 'es' : lang)}. En el conjunto son ${si.self} de ${si.total} citas, un mínimo, porque no se ven las autocitas de documentos que no están en él (Aksnes, 2003; Glänzel, Thijs y Schlemmer, 2004).`, `Estimated over the total citations of each document. A self-citation is a citation that comes from another document of the dataset and ${SELF_BY[si.by]?.label.en || SELF_BY.authors.label.en}. In the dataset they are ${si.self} of ${si.total} citations, a minimum, because self-citations from documents outside it cannot be seen (Aksnes, 2003; Glänzel, Thijs and Schlemmer, 2004).`)]);
  if (usesGender && g) how.push([T('Género inferido', 'Inferred gender'), T(`Por nombre de pila con el World Gender-Name Dictionary 2.0${g.fallback === 'genderize' ? ' y genderize.io' : ''}, umbral ${g.tau}${g.useCountry ? ', con país' : ''}`, `From given names with the World Gender-Name Dictionary 2.0${g.fallback === 'genderize' ? ' and genderize.io' : ''}, threshold ${g.tau}${g.useCountry ? ', with country' : ''}`)]);
  if (how.length) L.push(`## ${T('Método', 'Method')}`, '', ...table([T('Aspecto', 'Aspect'), T('Detalle', 'Detail')], how), '');

  /* limits */
  const limits = [];
  if (comparesPeople(view)) limits.push(tx(PEOPLE_NOTE));
  if (ws.use === 'assess') limits.push(tx(ASSESS_NOTE));
  if (used.some(([id]) => RAW_CITES.includes(id))) limits.push(T('Las citas no están normalizadas por campo, año ni tipo de documento, de modo que favorecen a los trabajos antiguos y a las áreas que citan mucho.', 'Citations are not normalised by field, year or document type, so they favour older works and high-citation areas.'));
  if (used.some(([id]) => id === 'cites' || id === 'cpd') && new Set(records.flatMap((r) => r.db)).size > 1) limits.push(T('Las citas combinan varias bases de datos según la prioridad indicada y no son comparables entre bases.', 'Citations combine several databases following the stated priority and are not comparable across databases.'));
  const cy = now.getFullYear(); if (records.some((r) => r.year >= cy)) limits.push(T(`El conjunto incluye ${cy}, un año incompleto.`, `The dataset includes ${cy}, an incomplete year.`));
  if (usesGender) {
    const sh = g?.stats?.ships; const tot = sh ? sh.F + sh.M + sh.U : 0;
    limits.push(T('El género es una estimación estadística y binaria a partir del nombre de pila, no la identidad de nadie.', 'Gender is a statistical, binary estimate from given names, not anyone\'s identity.') + (tot ? ' ' + T(`El ${Math.round((sh.U / tot) * 100)} % de las autorías queda sin determinar.`, `${Math.round((sh.U / tot) * 100)}% of authorships are undetermined.`) : ''));
  }
  const issues = findIssues(ws, { now }).filter((i) => i.severity !== 'info');
  L.push(`## ${T('Límites', 'Limits')}`, '');
  if (limits.length) L.push(...limits.map((x) => `- ${x}`), '');
  if (issues.length) L.push(T('Problemas detectados en los datos y cuánto limitan el análisis.', 'Problems found in the data and how much they limit the analysis.'), '', ...table([T('Problema', 'Problem'), T('Efecto', 'Effect')], issues.map((i) => [tx(i.title), tx(SEVERITY[i.severity])])), '');
  if (!limits.length && !issues.length) L.push(T('No se han detectado límites específicos. Aun así, todo conjunto depende de la cobertura de su base de datos.', 'No specific limits were found. Even so, every dataset depends on the coverage of its database.'), '');

  /* decisions */
  if (ws.log.length) L.push(`## ${T('Decisiones registradas', 'Recorded decisions')}`, '', ...ws.log.map((l) => `- ${String(l.at).slice(0, 16).replace('T', ' ')} — ${inLang(l, lang) || l.es}`), '');

  /* responsible use and citation */
  L.push(`## ${T('Uso responsable', 'Responsible use')}`, '', tx(STATEMENT), '',
    T('Esta figura describe un conjunto de publicaciones. No mide la calidad de un trabajo, de una persona ni de una institución, y no incluye métricas de revista ni índice h.', 'This figure describes a set of publications. It does not measure the quality of a work, a person or an institution, and it includes neither journal metrics nor the h-index.'), '',
    `## ${T('Cómo citar', 'How to cite')}`, '',
    `> Arroyo-Machado, W. (2026). *Bib-a-Viz*${version ? ` (${T('versión', 'Version')} ${version})` : ''} [${T('Software', 'Computer software')}]. EC3metrics.`, '');
  return L.join('\n');
}
