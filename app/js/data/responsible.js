// Responsible use. What Bib-a-Viz does, and does not do, about the San Francisco Declaration on
// Research Assessment (DORA, 2012) and the Agreement on Reforming Research Assessment (CoARA,
// 2022). It is a statement of design, not a signature or a certificate: CoARA is open only to
// non-profit organisations involved in assessment, and signing DORA is the author's own call.
// The numbers follow the two texts as published (DORA 11–14 are the recommendations for
// organisations that supply metrics; CoARA 1–4 are its core commitments).

export const SOURCES = {
  dora: { name: 'DORA', title: 'San Francisco Declaration on Research Assessment (2012)', url: 'https://sfdora.org/read/' },
  coara: { name: 'CoARA', title: 'Coalition for Advancing Research Assessment (2022). Agreement on Reforming Research Assessment', url: 'https://coara.org/agreement/the-agreement-full-text/' },
};

export const STATEMENT = {
  es: 'Bib-a-Viz se ha diseñado conforme a la Declaración de San Francisco sobre la Evaluación de la Investigación (DORA, 2012) y al Acuerdo sobre la Reforma de la Evaluación de la Investigación (CoARA, 2022). Es una declaración de diseño, no una adhesión ni una certificación. Dice qué cubre cada decisión y qué queda fuera, porque el uso responsable depende al final de quien analiza.',
  en: 'Bib-a-Viz is designed in line with the San Francisco Declaration on Research Assessment (DORA, 2012) and the Agreement on Reforming Research Assessment (CoARA, 2022). This is a statement of design, not a signature or a certificate. It says what each decision covers and what is left out, because responsible use rests in the end with whoever does the analysis.',
};

export const STATUS = {
  yes: { es: 'Cubierto', en: 'Covered' },
  part: { es: 'En parte', en: 'Partly' },
  no: { es: 'No lo cubre', en: 'Not covered' },
};

/** One row per recommendation or commitment: what it asks, what the app does, what is left out. */
export const PRINCIPLES = [
  { ref: 'DORA 1', status: 'yes',
    asks: { es: 'No usar métricas de revista, como el factor de impacto, para valorar artículos o personas.', en: 'Do not use journal-based metrics, such as the impact factor, to judge articles or people.' },
    does: { es: 'No calcula ni importa métricas de revista (factor de impacto, cuartiles, SJR, CiteScore). Una revista puede describirse como una unidad más, por lo que publica y lo que se cita dentro del conjunto, pero su valor no se traslada a sus artículos ni a quien los firma.', en: 'It neither computes nor imports journal metrics (impact factor, quartiles, SJR, CiteScore). A journal can be described as one more unit, by what it publishes and how it is cited within the dataset, but its value is never passed on to its articles or their authors.' } },
  { ref: 'DORA 3, 5', status: 'part',
    asks: { es: 'Considerar todos los resultados de investigación, también datos y software, y medidas de impacto variadas, incluidas las cualitativas.', en: 'Consider all research outputs, datasets and software included, and a broad range of impact measures, qualitative ones among them.' },
    does: { es: 'Trabaja con todos los tipos documentales que traen las bases de datos y permite describirlos por separado.', en: 'It works with every document type the databases carry and lets you describe them separately.' },
    gap: { es: 'Solo ve lo que está indexado y solo mide citas. No recoge la influencia en políticas o en la práctica ni ningún indicador cualitativo.', en: 'It only sees what is indexed and only measures citations. It captures neither influence on policy or practice nor any qualitative indicator.' } },
  { ref: 'DORA 11', status: 'yes',
    asks: { es: 'Ser abiertos y transparentes con los datos y los métodos de cada indicador.', en: 'Be open and transparent about the data and methods behind every metric.' },
    does: { es: 'Código abierto, métodos implementados a partir de sus publicaciones y citados, registro de decisiones y una ficha de método que acompaña por defecto a cada figura exportada.', en: 'Open source, methods implemented from their publications and cited, a decisions log, and a method note that goes by default with every exported figure.' } },
  { ref: 'DORA 12', status: 'part',
    asks: { es: 'Ofrecer los datos con una licencia que permita reutilizarlos y con acceso por programa.', en: 'Provide the data under a licence that allows reuse, with computational access.' },
    does: { es: 'Cada proyecto es una carpeta de archivos de texto que se leen sin la aplicación.', en: 'Every project is a folder of text files that can be read without the application.' },
    gap: { es: 'La licencia de los datos es la de su base de origen. Los de OpenAlex son CC0, mientras que Web of Science y Scopus tienen condiciones propias que Bib-a-Viz no puede cambiar.', en: 'The licence of the data is that of their source. OpenAlex data are CC0, while Web of Science and Scopus have terms of their own that Bib-a-Viz cannot change.' } },
  { ref: 'DORA 13', status: 'no',
    asks: { es: 'Dejar claro que no se tolera la manipulación de los indicadores y decir cómo se combate.', en: 'Be clear that manipulation of metrics is not tolerated and say how it is fought.' },
    gap: { es: 'No detecta autocitas, citas coercitivas ni otras formas de manipulación. Quien analiza debe vigilarlas por su cuenta.', en: 'It does not detect self-citation, coercive citation or other forms of manipulation. Whoever does the analysis has to watch for them.' } },
  { ref: 'DORA 14', status: 'part',
    asks: { es: 'Tener en cuenta el tipo de documento y el área al usar, agregar o comparar indicadores.', en: 'Account for document types and subject areas when metrics are used, aggregated or compared.' },
    does: { es: 'Avisa cuando se comparan unidades con citas en bruto y propone antes el FWCI y el percentil de OpenAlex, normalizados por campo, año y tipo. Permite filtrar y desglosar por tipo documental.', en: 'It warns when units are compared on raw citations and first offers the OpenAlex FWCI and percentile, normalised by field, year and type. It lets you filter and break down by document type.' },
    gap: { es: 'Si el conjunto no tiene esos indicadores, las citas siguen sin normalizar y la figura lo advierte.', en: 'If the dataset lacks those indicators, citations stay unnormalised and the figure says so.' } },
  { ref: 'DORA 15, 17, 18', status: 'part',
    asks: { es: 'Valorar por el contenido científico y no por indicadores de publicación, y promover buenas prácticas.', en: 'Assess on scientific content rather than publication metrics, and promote good practice.' },
    does: { es: 'Cuando la unidad de análisis son personas, una nota fija recuerda que la figura describe un conjunto y no evalúa a nadie. El análisis guiado pregunta para qué se va a usar el resultado.', en: 'When the unit of analysis is people, a fixed note recalls that the figure describes a set and assesses no one. The guided analysis asks what the result will be used for.' },
    gap: { es: 'No puede impedir un mal uso de las figuras una vez exportadas.', en: 'It cannot prevent misuse of the figures once exported.' } },
  { ref: 'CoARA 1', status: 'part',
    asks: { es: 'Reconocer la diversidad de contribuciones y de carreras.', en: 'Recognise the diversity of contributions and careers.' },
    does: { es: 'Describe cualquier tipo de resultado indexado, no solo artículos.', en: 'It describes any kind of indexed output, not only articles.' },
    gap: { es: 'No ve la docencia, la mentoría, la revisión por pares, la gestión de datos ni el resto de contribuciones que no dejan registro bibliográfico.', en: 'It does not see teaching, mentoring, peer review, data stewardship or any other contribution that leaves no bibliographic record.' } },
  { ref: 'CoARA 2', status: 'part',
    asks: { es: 'Basar la evaluación en el juicio cualitativo, con la revisión por pares en el centro y un uso responsable de los indicadores.', en: 'Base assessment on qualitative judgement, with peer review at the centre and responsible use of indicators.' },
    does: { es: 'Los indicadores se presentan como apoyo. Si se declara que el análisis servirá a una evaluación, cada figura recuerda que acompañan al juicio experto y no lo sustituyen.', en: 'Indicators are presented as support. If the analysis is declared to serve an assessment, every figure recalls that they accompany expert judgement and do not replace it.' },
    gap: { es: 'La evaluación cualitativa queda fuera de la aplicación.', en: 'Qualitative evaluation lies outside the application.' } },
  { ref: 'CoARA 3', status: 'yes',
    asks: { es: 'Abandonar los usos inadecuados de las métricas de revista y de publicación, en particular del factor de impacto y del índice h.', en: 'Abandon inappropriate uses of journal- and publication-based metrics, in particular the impact factor and the h-index.' },
    does: { es: 'No hay métricas de revista y el índice h se ha retirado. Los recuentos de documentos y citas por autor siguen disponibles para describir, con el aviso de que por sí solos no miden calidad ni impacto.', en: 'There are no journal metrics and the h-index has been removed. Counts of documents and citations per author remain available for description, with the warning that on their own they measure neither quality nor impact.' } },
  { ref: 'CoARA 4', status: 'part',
    asks: { es: 'Evitar los rankings de organizaciones en la evaluación.', en: 'Avoid rankings of research organisations in assessment.' },
    does: { es: 'No usa ni reproduce rankings internacionales de universidades, y los consejos advierten de que una lista ordenada de instituciones no debe trasladarse a personas, equipos o unidades.', en: 'It neither uses nor reproduces international university rankings, and the tips warn that an ordered list of institutions must not be carried over to people, teams or units.' },
    gap: { es: 'Sigue siendo posible ordenar instituciones por un indicador. Es una descripción de un conjunto concreto, no un ranking de calidad.', en: 'Institutions can still be ordered by an indicator. That is a description of one dataset, not a ranking of quality.' } },
];

/* ---------- what the analysis is for ---------- */
// The method is the same and holds in every case. What changes with the purpose is what must be
// looked after when the figures are read and shown: `care` says it in a line on each option,
// and `note` at length once the option is chosen.
export const USES = {
  explore: { label: { es: 'Explorar y localizar qué leer', en: 'Explore and find what to read' },
    desc: { es: 'Para ti. Orientarte en un tema y dar con los trabajos, los autores o las revistas por los que empezar.', en: 'For yourself. Finding your way around a topic and the works, authors or journals to start with.' },
    care: { es: 'Lo más citado no es por fuerza lo mejor ni lo más reciente.', en: 'The most cited is not necessarily the best or the most recent.' },
    note: { es: 'Es un uso tan válido como cualquier otro, y no pide justificar nada. Ten presente que las citas tardan años en acumularse, así que los trabajos recientes quedan abajo aunque sean los que buscas, y que lo que ves depende de la base de datos y de tu búsqueda.', en: 'It is as valid a use as any other, and nothing needs justifying. Keep in mind that citations take years to build up, so recent works rank low even when they are the ones you are after, and that what you see depends on the database and on your search.' } },
  study: { label: { es: 'Conocer un campo o un tema', en: 'Understand a field or a topic' },
    desc: { es: 'Estado de la cuestión, tesis, artículo o proyecto, donde las figuras apoyan lo que argumentas.', en: 'State of the art, thesis, paper or project, where figures back what you argue.' },
    care: { es: 'Que responda a una pregunta. Describir quién publica más no es un resultado.', en: 'It should answer a question. Describing who publishes most is not a result.' },
    note: { es: 'Si va a publicarse, lo que lo sostiene es la pregunta, no el número de figuras. Un trabajo que solo cuenta quién publica más, en qué revistas y con qué palabras clave es lo que se llama bibliometría pop. Elige las pocas figuras que respondan a lo que preguntas, interprétalas y declara la fuente, la búsqueda y sus límites.', en: 'If it is going to be published, what holds it up is the question, not the number of figures. A paper that only tells who publishes most, in which journals and with which keywords is what is called pop bibliometrics. Choose the few figures that answer what you ask, interpret them, and state the source, the search and their limits.' } },
  report: { label: { es: 'Describir la actividad de una institución o un grupo', en: 'Describe the activity of an institution or a group' },
    desc: { es: 'Memorias, informes y seguimiento de lo que hace una unidad a lo largo del tiempo.', en: 'Annual reports, briefings and monitoring of what a unit does over time.' },
    care: { es: 'Un informe describe. No lo conviertas en una clasificación de personas.', en: 'A report describes. Do not turn it into a ranking of people.' },
    note: { es: 'Un informe describe. Si sus cifras van a usarse para decidir sobre personas o equipos, trátalo como una evaluación.', en: 'A report describes. If its figures are going to be used to decide about people or teams, treat it as an assessment.' } },
  assess: { label: { es: 'Apoyar una evaluación', en: 'Support an assessment' },
    desc: { es: 'De personas, equipos, proyectos u organizaciones, como un elemento más entre los que se valoran.', en: 'Of people, teams, projects or organisations, as one more element among those considered.' },
    care: { es: 'Los indicadores acompañan al juicio experto y no deciden por sí solos.', en: 'Indicators accompany expert judgement and do not decide on their own.' },
    note: { es: 'Los indicadores acompañan al juicio experto y no lo sustituyen. Bib-a-Viz describe conjuntos de publicaciones y no mide la calidad de un trabajo ni de una persona. No ofrece métricas de revista ni índice h, y lo recordará en cada figura. Deja marcada la ficha de método al exportar, para que quien evalúe vea de dónde sale cada dato.', en: 'Indicators accompany expert judgement and do not replace it. Bib-a-Viz describes sets of publications and measures the quality of neither a work nor a person. It offers no journal metrics and no h-index, and every figure will say so. Keep the method note ticked when exporting, so whoever assesses can see where every number comes from.' } },
};

/* ---------- the notice that opens a guided analysis ---------- */
// Any use is fine, down to finding what to read. What bibliometrics does not hold up is two
// misuses: publishing descriptions with no question behind them, and deciding on indicators.
export const NOTICE = {
  lead: { es: 'Un análisis bibliométrico sirve para muchas cosas y todas valen, desde conocer un campo o preparar un informe hasta localizar qué leer. Para qué lo uses es cosa tuya.', en: 'A bibliometric analysis is good for many things and all of them are fine, from understanding a field or preparing a report to finding what to read. What you use it for is up to you.' },
  turn: { es: 'Lo que no sostiene son dos malos usos.', en: 'What it does not hold up is two misuses.' },
  points: [
    { title: { es: 'Publicar descripciones sin pregunta', en: 'Publishing descriptions with no question' },
      text: { es: 'Contar quién publica más, en qué revistas y con qué palabras clave, y presentarlo como resultado, es lo que se conoce como bibliometría pop. Describir es el punto de partida, no la conclusión.', en: 'Counting who publishes most, in which journals and with which keywords, and presenting it as a result, is what is known as pop bibliometrics. Describing is the starting point, not the conclusion.' } },
    { title: { es: 'Decidir a partir de indicadores', en: 'Deciding on indicators' },
      text: { es: 'Un indicador describe un conjunto de publicaciones. No mide la calidad de un trabajo ni el mérito de una persona, y no debe fundamentar por sí solo una contratación, una promoción o una financiación.', en: 'An indicator describes a set of publications. It measures neither the quality of a work nor the merit of a person, and must not on its own ground a hiring, a promotion or a funding decision.' } },
  ],
  // what each declaration says about it, in a line
  dora: { es: 'pide no usar métricas de revista para valorar artículos ni personas, ni en decisiones de contratación, promoción o financiación.', en: 'asks not to use journal-based metrics to judge articles or people, nor in hiring, promotion or funding decisions.' },
  coara: { es: 'compromete a basar la evaluación en el juicio cualitativo, con la revisión por pares en el centro y los indicadores como apoyo.', en: 'commits to basing assessment on qualitative judgement, with peer review at the centre and indicators as support.' },
  refs: [
    ['Arroyo-Machado, W. (2026). Bibliometría con cabeza: análisis riguroso vs. bibliometría pop. Taller #YosigoUGR. HackMD.', 'https://hackmd.io/@Wences/bibliometria_pop'],
    ['Arroyo-Machado, W. (2025). Minimalismo bibliométrico: contra el abuso y la banalización de las métricas. Anuario ThinkEPI, 19, e19a06.', 'https://doi.org/10.3145/thinkepi.2025.e19a06'],
    [SOURCES.dora.title + '.', SOURCES.dora.url],
    [SOURCES.coara.title + '.', SOURCES.coara.url],
  ],
};

export const PEOPLE_NOTE = {
  es: 'Esta figura compara personas. Describe su producción dentro de este conjunto de datos y no sirve para evaluar a nadie, porque valorar a una persona exige la lectura experta de su trabajo.',
  en: 'This figure compares people. It describes their output within this dataset and is no basis for assessing anyone, because judging a person takes expert reading of their work.',
};
export const ASSESS_NOTE = {
  es: 'Este análisis va a apoyar una evaluación. Los indicadores de la figura acompañan al juicio experto y no lo sustituyen.',
  en: 'This analysis will support an assessment. The indicators in the figure accompany expert judgement and do not replace it.',
};

/* ---------- checks on a view ---------- */
/** Citation indicators that are not normalised by field, year or document type. */
export const RAW_CITES = ['cites', 'citesWos', 'citesScopus', 'citesOpenalex', 'cpd', 'citesIn'];
/** Field-, year- and type-normalised indicators that can stand in for them, in order of preference. */
export const NORMALISED = ['fwci', 'top10'];

/** Are the units of the figure people? */
export const comparesPeople = (view) => view.level === 'authors' || view.enc?.split === 'authors';

/** Indicator ids the view draws with (axes, size, colour and table columns). */
export function measuresUsed(view) {
  return [...Object.values(view.enc || {}), ...((view.type === 'tableRank' && view.opts?.columns) || [])].filter(Boolean);
}
/**
 * Does the view compare units (not single documents, not one database against another) on raw
 * citations alone? With a normalised indicator next to them the raw ones are context.
 */
export function comparesOnRawCites(view) {
  if (view.family === 'network' || view.type === 'dumbbell') return false;
  const units = (view.level && view.level !== 'documents') || !!view.enc?.split; const used = measuresUsed(view);
  return units && used.some((id) => RAW_CITES.includes(id)) && !used.some((id) => NORMALISED.includes(id));
}
/**
 * Replaces raw citations by normalised indicators wherever the slot accepts them
 * (`accepts(slot, id)`); in a table they are added next to the raw ones, which stay as context.
 * Returns true when the view changed.
 */
export function useNormalised(view, slots, accepts) {
  let changed = false; const taken = new Set(Object.values(view.enc || {}));
  for (const s of slots) {
    if (s.kind === 'level' || s.kind === 'split' || !RAW_CITES.includes(view.enc[s.id])) continue;
    const next = NORMALISED.find((id) => !taken.has(id) && accepts(s, id)); if (!next) continue;
    view.enc[s.id] = next; taken.add(next); changed = true;
  }
  if (view.type === 'tableRank') {
    const cols = [...(view.opts.columns || [])]; const at = Math.max(cols.indexOf('cpd'), cols.indexOf('cites'));
    const add = NORMALISED.filter((id) => !cols.includes(id));
    if (add.length) { cols.splice(at + 1, 0, ...add); view.opts.columns = cols; changed = true; }
  }
  return changed;
}
