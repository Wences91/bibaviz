import { tr } from '../core/ca.js';
// From a topic told in a sentence or two to a first search strategy, and from what is needed
// (document type, areas, exhaustiveness) to the sources to start from. Both are starting
// points to be tested and corrected, never a verdict: they follow the criteria of the author's
// guide to bibliometric sources (see About).

/* ---------- concepts of a topic ---------- */
const STOP = new Set(('a al algo algun alguna algunas alguno algunos ante antes asi aun aunque bajo bien cada como con contra cual cuales cuando de del desde donde dos durante e el ella ellas ellos en entre era es esa esas ese eso esos esta estan estas este esto estos fue ha hacia han hasta hay la las le les lo los mas me mi mis mucho muy ni no nos o os otra otras otro otros para pero poco por porque que quien quienes se sea segun ser si sin sobre son su sus tambien tan tanto te tiene tienen toda todas todo todos tras tu tus u un una unas uno unos y ya yo quiero saber conocer ver interesa interesan gustaria trata tratan acerca respecto relacionado relacionados relacionada relacionadas '
  + 'about above after all also among an and any are as at be been being between both but by can could did do does during each for from had has have how i if in into is it its me more most my of on or our out over so some such than that the their them then there these they this those through to under until up upon was we were what when where which while who whom why will with within without would you your want know see interested like regarding related concerning').split(' '));
// words that say nothing on their own in the description of a topic ("study of…", "the role of…")
const FILLER = new Set(('analisis estudio estudios investigacion investigaciones tema temas campo area areas ambito papel uso usos evolucion relacion efecto efectos impacto tendencia tendencias desarrollo estado cuestion publicaciones produccion literatura trabajos articulos revision caso casos evolucionado evoluciona evolucionan cambiado cambia cambian influye influyen afecta afectan '
  + 'analysis study studies research topic topics field area areas role use uses evolution relationship effect effects impact trend trends development state literature publications papers articles review case cases evolved evolves changed changes affects affect influences influence').split(' '));
const plain = (w) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/**
 * The concepts of a topic: what is written between quotes, and the runs of words left between
 * stop words and punctuation. "inteligencia artificial en las bibliotecas universitarias" gives
 * ["inteligencia artificial", "bibliotecas universitarias"]. At most `max`, in order of appearance.
 */
export function topicConcepts(text, max = 6) {
  const out = []; const seen = new Set();
  const add = (t) => { const k = plain(t); if (t && !seen.has(k)) { seen.add(k); out.push(t); } };
  let rest = String(text || '').replace(/["«“]([^"»”]{2,80})["»”]/g, (m, q) => { add(q.trim().replace(/\s+/g, ' ').toLowerCase()); return ' | '; });
  rest = rest.replace(/[.,;:()¿?¡!/\\[\]{}|\n\r\t]+/g, ' | ');
  let run = [];
  const flush = () => {
    while (run.length && FILLER.has(plain(run[0]))) run.shift();
    while (run.length && FILLER.has(plain(run[run.length - 1]))) run.pop();
    if (run.length > 4) run = run.slice(0, 4);
    const t = run.join(' '); if (t.length >= 3 && !/^\d+$/.test(t)) add(t);
    run = [];
  };
  for (const w of rest.split(/\s+/)) { if (!w) continue; if (w === '|' || STOP.has(plain(w))) flush(); else run.push(w.toLowerCase()); }
  flush();
  return out.slice(0, max);
}

/* ---------- search strategy ---------- */
const quote = (t) => (/\s/.test(t) && !/^".*"$/.test(t) ? `"${t}"` : t);
const group = (terms) => { const list = terms.map((t) => String(t).trim()).filter(Boolean).map(quote); return list.length > 1 ? '(' + list.join(' OR ') + ')' : list[0] || ''; };
/**
 * The query for each database from groups of terms: the terms of a group are alternatives (OR)
 * and the groups are combined (AND). groups: [[term, synonym, …], …].
 * Returns { boolean, wos, scopus, openalex }, or null when there is nothing to search.
 */
export function searchStrategy(groups) {
  const parts = (groups || []).map(group).filter(Boolean); if (!parts.length) return null;
  const boolean = parts.join(' AND ');
  return { boolean, wos: `TS=(${boolean})`, scopus: `TITLE-ABS-KEY(${boolean})`, openalex: boolean,
    // the same query on the website of OpenAlex, looked for in title, abstract and keywords
    openalexUrl: 'https://openalex.org/works?' + new URLSearchParams({ page: 1, 'search.title_abstract_keywords': boolean }).toString() };
}
// words that give a language away in a sentence or two
const EN_WORDS = new Set('the of and in on for with from how what which who is are has have been between about into over their its this that these those to by as at does do'.split(' '));
const OTHER_WORDS = new Set('el la los las de del en y que como con para por una un sobre entre desde hasta se su sus al es son ha han mas o lo els les amb per des dels i una què com són és et le des du dans sur pour avec est sont der die das und von mit für ist o os as do da dos das em para com uma não e che di il per con sono'.split(' '));
/**
 * The language a topic seems to be written in: 'en', 'other' or '' when it cannot be told.
 * It only counts very common words, which is enough to remind that the databases index mostly
 * in English.
 */
export function topicLanguage(text) {
  let en = 0; let other = 0; const t = String(text || '');
  for (const w of t.toLowerCase().split(/[^\p{L}]+/u)) { if (!w) continue; if (EN_WORDS.has(w)) en++; if (OTHER_WORDS.has(w)) other++; }
  if (/[áéíóúñüçàèòïâêôãõß¿¡]/i.test(t)) other += 2;
  if (!en && !other) return '';
  return other > en ? 'other' : en > other ? 'en' : '';
}
/** A request ready to paste into an AI assistant, to widen each concept with synonyms and translations. */
export function synonymsPrompt(topic, groups, lang = 'es') {
  const list = (groups || []).map((g, i) => `${i + 1}. ${g.join(', ')}`).join('\n');
  return tr(lang, `Estoy preparando una búsqueda bibliográfica sobre este tema.\n\n${topic || '(describe aquí el tema)'}\n\nHe identificado estos conceptos.\n${list}\n\nPara cada concepto, propón sinónimos, siglas, variantes ortográficas, singular y plural, y su forma en inglés. Indica cuáles son demasiado genéricos y traerían ruido. Devuelve al final la ecuación de búsqueda para Web of Science (TS=), Scopus (TITLE-ABS-KEY) y OpenAlex, uniendo las alternativas de cada concepto con OR y los conceptos con AND. No inventes términos que no se usen en la literatura.`,
    `I am preparing a literature search on this topic.\n\n${topic || '(describe the topic here)'}\n\nI have identified these concepts.\n${list}\n\nFor each concept, suggest synonyms, acronyms, spelling variants, singular and plural, and its form in English. Say which ones are too generic and would bring noise. At the end, return the search query for Web of Science (TS=), Scopus (TITLE-ABS-KEY) and OpenAlex, joining the alternatives of each concept with OR and the concepts with AND. Do not make up terms that are not used in the literature.`);
}

/* ---------- which sources to start from ---------- */
export const DOC_KINDS = {
  articles: { icon: 'doc', label: { es: 'Artículos de revista', en: 'Journal articles' }, desc: { es: 'Lo que más se analiza y lo que mejor recogen todas las bases.', en: 'What is analysed most and what every database covers best.' } },
  proceedings: { icon: 'user', label: { es: 'Comunicaciones de congresos', en: 'Conference papers' }, desc: { es: 'Decisivas en ingeniería y computación, y muy desiguales de una base a otra.', en: 'Decisive in engineering and computing, and very uneven from one database to another.' } },
  books: { icon: 'book', label: { es: 'Libros y capítulos', en: 'Books and chapters' }, desc: { es: 'El grueso de las humanidades y buena parte de las ciencias sociales.', en: 'The bulk of the humanities and a good part of the social sciences.' } },
  all: { icon: 'layers', label: { es: 'Todo tipo de documentos', en: 'Every kind of document' }, desc: { es: 'También preprints, tesis, conjuntos de datos e informes.', en: 'Preprints, theses, datasets and reports as well.' } },
};
export const AREAS = {
  sci: { es: 'Ciencias', en: 'Natural sciences' },
  eng: { es: 'Ingeniería y tecnología', en: 'Engineering and technology' },
  health: { es: 'Biomedicina y ciencias de la salud', en: 'Biomedicine and health sciences' },
  soc: { es: 'Ciencias sociales', en: 'Social sciences' },
  hum: { es: 'Artes y humanidades', en: 'Arts and humanities' },
};
export const SOURCE_WHY = {
  wos: { es: 'Colección selectiva y curada, con afiliaciones normalizadas. Cubre sobre todo las revistas de ciencias, tecnología y biomedicina. Requiere suscripción.', en: 'A selective, curated collection with normalised affiliations. It covers above all the journals of science, technology and biomedicine. It requires a subscription.' },
  scopus: { es: 'Más revistas que Web of Science y la mejor cobertura de congresos, con nombres completos de autor e identificadores. Requiere suscripción.', en: 'More journals than Web of Science and the best coverage of conferences, with full author names and identifiers. It requires a subscription.' },
  openalex: { es: 'Abierta y gratuita, con la mayor cobertura de libros, humanidades, ciencias sociales y producción que no está en inglés. Agrega sin filtro editorial, así que pide revisar tipos, duplicados y afiliaciones.', en: 'Open and free, with the widest coverage of books, humanities, social sciences and non-English output. It aggregates with no editorial filter, so document types, duplicates and affiliations need reviewing.' },
};
// Sources Bib-a-Viz has no reader of its own for. They come in through their RIS or BibTeX
// export, which carries the basic description of each document and little else.
export const OTHER_SOURCES = {
  dialnet: { name: 'Dialnet', url: 'https://dialnet.unirioja.es',
    why: { es: 'Revistas, libros y tesis en español, sobre todo de humanidades y ciencias sociales, que las demás apenas recogen.', en: 'Journals, books and theses in Spanish, above all in the humanities and social sciences, which the others hardly cover.' } },
  scielo: { name: 'SciELO', url: 'https://scielo.org',
    why: { es: 'Revistas en acceso abierto de Iberoamérica, en español y portugués.', en: 'Open access journals from Ibero-America, in Spanish and Portuguese.' } },
  dimensions: { name: 'Dimensions', url: 'https://app.dimensions.ai',
    why: { es: 'Otra base de cobertura amplia, útil para contrastar lo que recupera OpenAlex.', en: 'Another database with wide coverage, useful to check what OpenAlex retrieves.' } },
};
/** The other sources worth a look for what is needed, in order. */
export function otherSources({ doc = 'articles', areas = [], exhaustive = false } = {}) {
  const has = (a) => areas.includes(a); const out = [];
  if (has('hum') || has('soc') || doc === 'books') out.push('dialnet');
  if (has('hum') || has('soc') || has('health')) out.push('scielo');
  if (exhaustive || doc === 'all') out.push('dimensions');
  return out;
}
/**
 * The sources to start from and the ones worth adding, from what is needed.
 * need: { doc: articles | proceedings | books | all, areas: [sci | eng | health | soc | hum],
 *         exhaustive: boolean, noAccess: boolean (no subscription to Web of Science or Scopus) }.
 * Returns { main: [db], extra: [db], either: boolean, reasons: [{ es, en }] }. With `either`,
 * any one of the main sources is enough and they are listed in order of preference.
 */
export function recommendSources({ doc = 'articles', areas = [], exhaustive = false, noAccess = false } = {}) {
  const has = (a) => areas.includes(a); const reasons = [];
  const wide = doc === 'books' || doc === 'all' || has('hum');
  const curated = doc === 'proceedings' || has('eng') ? ['scopus', 'wos'] : ['wos', 'scopus'];
  let main; let extra = [];
  if (noAccess) {
    main = ['openalex'];
    reasons.push({ es: 'Sin acceso a Web of Science ni a Scopus, OpenAlex es la fuente con la que puedes trabajar, y cubre más que ninguna.', en: 'With no access to Web of Science or Scopus, OpenAlex is the source you can work with, and it covers more than any other.' });
  } else if (wide) {
    main = ['openalex'];
    if (doc === 'books') reasons.push({ es: 'Los libros y capítulos están mucho mejor recogidos en OpenAlex que en las bases selectivas.', en: 'Books and chapters are far better covered in OpenAlex than in the selective databases.' });
    if (doc === 'all') reasons.push({ es: 'Preprints, tesis, datos e informes apenas entran en las bases selectivas.', en: 'Preprints, theses, datasets and reports hardly make it into the selective databases.' });
    if (has('hum')) reasons.push({ es: 'Las humanidades publican en libros, en revistas nacionales y en muchas lenguas, que es justo lo que las bases selectivas dejan fuera.', en: 'The humanities publish in books, national journals and many languages, which is exactly what the selective databases leave out.' });
    if (exhaustive || areas.some((a) => a !== 'hum')) extra = curated;
  } else {
    main = curated;
    if (doc === 'proceedings') reasons.push({ es: 'Para congresos, Scopus es la base selectiva con mejor cobertura.', en: 'For conferences, Scopus is the selective database with the best coverage.' });
    else if (has('eng')) reasons.push({ es: 'En ingeniería y tecnología pesan los congresos, que Scopus recoge mejor.', en: 'In engineering and technology conferences weigh a lot, and Scopus covers them better.' });
    else reasons.push({ es: 'Para artículos de estas áreas las bases selectivas dan los datos más cuidados y los indicadores más asentados.', en: 'For articles in these areas the selective databases give the most curated data and the best established indicators.' });
    if (has('soc')) { extra = ['openalex']; reasons.push({ es: 'Las ciencias sociales publican también en libros y en revistas nacionales, que OpenAlex recoge mejor.', en: 'The social sciences also publish in books and national journals, which OpenAlex covers better.' }); }
    else if (exhaustive || doc === 'proceedings') extra = ['openalex'];
  }
  if (exhaustive && extra.length) reasons.push({ es: 'Buscas exhaustividad, y una sola base no la da. Bib-a-Viz fusiona los archivos, detecta los duplicados y enseña qué aporta cada base.', en: 'You are after exhaustiveness, and a single database does not give it. Bib-a-Viz merges the files, detects duplicates and shows what each database contributes.' });
  if (exhaustive && !extra.length) reasons.push({ es: 'La exhaustividad pediría contrastar con otra base. Sin acceso a ellas, declara que el conjunto procede de una sola fuente.', en: 'Exhaustiveness would call for a check against another database. With no access to them, state that the dataset comes from a single source.' });
  return { main, extra, either: main.length > 1, reasons };
}
