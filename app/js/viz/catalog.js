// What can be visualised: families → chart types, with plain-language explanations,
// the data each one needs, the slots ("shelves") the builder shows and reading tips.
import { uid } from '../core/util.js';
import { levelCoverage, genderCoverage, LEVELS, MEASURES, DOC_MEASURES, DIMS } from '../data/entities.js';

export const FAMILIES = {
  trend: { icon: 'iTrend', color: '#008ea2', tint: 'tint-teal', art: 'trend',
    label: { es: 'Evolución y tendencias', en: 'Evolution & trends' },
    desc: { es: 'Cómo cambian la producción, el impacto, los temas o los actores año a año.', en: 'How output, impact, topics or actors change year by year.' } },
  compare: { icon: 'iScatter', color: '#e2674a', tint: 'tint-coral', art: 'compare',
    label: { es: 'Comparativas y benchmarking', en: 'Comparison & benchmarking' },
    desc: { es: 'Poner frente a frente autores, instituciones, países o revistas según uno o varios indicadores.', en: 'Set authors, institutions, countries or journals side by side on one or several indicators.' } },
  distribution: { icon: 'iDist', color: '#e0a82e', tint: 'tint-ochre', art: 'distribution',
    label: { es: 'Distribuciones', en: 'Distributions' },
    desc: { es: 'Cómo se reparten los valores, con la concentración, la dispersión, la composición y las asimetrías del conjunto.', en: 'How values are spread, with the concentration, dispersion, composition and skewness of the dataset.' } },
  network: { icon: 'network', color: '#6c56b8', tint: 'tint-violet', art: 'network',
    label: { es: 'Análisis de redes', en: 'Network analysis' },
    desc: { es: 'Mapas de la ciencia que muestran quién colabora con quién, qué temas aparecen juntos y cómo se citan los trabajos.', en: 'Science maps showing who collaborates with whom, which topics appear together and how works cite each other.' } },
  map: { icon: 'globe', color: '#3f9a5a', tint: 'tint-green', art: 'map',
    label: { es: 'Mapa geográfico', en: 'Geographic map' },
    desc: { es: 'Dónde se produce la investigación y entre qué países o lugares se colabora.', en: 'Where research is produced and which countries or places collaborate.' } },
  table: { icon: 'table', color: '#4a8fd1', tint: 'tint-blue', art: 'table',
    label: { es: 'Tablas', en: 'Tables' },
    desc: { es: 'Tablas bien construidas, con varios indicadores por fila, contexto y lectura inmediata.', en: 'Well-built tables, with several indicators per row, context and immediate reading.' } },
};

// Slot kinds: level (unit of analysis), measure (indicator), dim (categorical attribute), split (level used to break down).
// `place` is where the chart draws what the slot holds, and so where the builder shows its zone:
// 'left' along the vertical axis, 'bottom' along the horizontal one, 'legend' with the keys of
// colour and size, and 'top' for the units when they are neither rows nor columns.
const S = {
  level: { id: 'level', kind: 'level', place: 'top', required: true, label: { es: 'Nivel de análisis', en: 'Level of analysis' }, hint: { es: '¿Qué unidades comparas?', en: 'Which units do you compare?' } },
  x: { id: 'x', kind: 'measure', place: 'bottom', required: true, label: { es: 'Eje X', en: 'X axis' } },
  y: { id: 'y', kind: 'measure', place: 'left', required: true, label: { es: 'Eje Y', en: 'Y axis' } },
  // an indicator drawn along an axis is named by that axis, which is where it will be looked for
  measure: { id: 'y', kind: 'measure', place: 'left', required: true, label: { es: 'Eje Y', en: 'Y axis' } },
  measureX: { id: 'x', kind: 'measure', place: 'bottom', required: true, label: { es: 'Eje X', en: 'X axis' } },
  size: { id: 'size', kind: 'measure', place: 'legend', label: { es: 'Tamaño', en: 'Size' } },
  color: { id: 'color', kind: 'dimOrMeasure', place: 'legend', label: { es: 'Color', en: 'Colour' } },
  colorDim: { id: 'color', kind: 'dim', place: 'legend', label: { es: 'Color', en: 'Colour' } },
  colorMeasure: { id: 'color', kind: 'measure', place: 'legend', label: { es: 'Color', en: 'Colour' } },
  split: { id: 'split', kind: 'split', place: 'legend', label: { es: 'Desglosar por', en: 'Break down by' } },
  splitReq: { id: 'split', kind: 'split', place: 'legend', required: true, label: { es: 'Desglosar por', en: 'Break down by' }, hint: { es: '¿Qué series comparas?', en: 'Which series do you compare?' } },
  group: { id: 'split', kind: 'split', place: 'bottom', label: { es: 'Agrupar por', en: 'Group by' } },
  x2: { id: 'x2', kind: 'measure', place: 'bottom', required: true, label: { es: 'Segundo indicador', en: 'Second indicator' } },
  cols: { id: 'split', kind: 'split', place: 'bottom', required: true, label: { es: 'Columnas', en: 'Columns' } },
};
const TIME_Y = { ...S.measure, timeMeasures: true };
// In the charts of a trend the units are the series, so the series are the level of analysis.
// With `whole` the level may also be the dataset taken as one.
const SERIES = { id: 'split', kind: 'split', layer: 'level', place: 'legend', whole: true, label: { es: 'Nivel de análisis', en: 'Level of analysis' }, hint: { es: '¿De quién o de qué es la evolución?', en: 'Whose evolution is it?' } };
const SERIES_REQ = { ...SERIES, whole: false, required: true };
/** The columns of a table: a list of indicators, each shown in its own way. */
const COLUMNS = { id: 'columns', kind: 'columns', layer: 'measure', place: 'top', required: true, label: { es: 'Columnas', en: 'Columns' } };
/** The units as the rows of a chart, named along its vertical axis. */
const ROWS = { ...S.level, place: 'left' };

export const TYPES = {
  /* ---------------- trend ---------------- */
  timeBars: { family: 'trend', art: 'timeStacked', slots: [SERIES, TIME_Y],
    label: { es: 'Barras por año', en: 'Bars per year' },
    desc: { es: 'El recuento de cada año, con la opción de apilar por tipo, vía de acceso abierto, país… La lectura más directa de volumen.', en: 'The count for each year, optionally stacked by type, open access route, country… The most direct reading of volume.' },
    tips: [
      { es: 'Sirve para volúmenes (documentos, citas). Para porcentajes o promedios usa líneas.', en: 'Good for volumes (documents, citations). For percentages or averages use lines.' },
      { es: 'El último año suele estar incompleto y su caída no es real. Fíltralo o adviértelo.', en: 'The last year is usually incomplete and its drop is not real. Filter it out or flag it.' },
      { es: 'Apila pocas categorías (hasta 5 o 6); el resto agrúpalas en «Otros».', en: 'Stack few categories (up to 5 or 6); group the rest as "Other".' },
      { es: 'Que algo crezca no es un hallazgo, porque casi toda la producción científica crece. Compara con una referencia.', en: 'Growth alone is not a finding, since nearly all scientific output grows. Compare against a reference.' },
    ] },
  timeLine: { family: 'trend', art: 'timeLine', slots: [SERIES, TIME_Y],
    label: { es: 'Líneas y puntos', en: 'Lines & points' },
    desc: { es: 'La trayectoria de uno o varios elementos. La mejor opción para comparar ritmos y para indicadores relativos (%, medias).', en: 'The trajectory of one or several items. The best choice to compare paces and for relative indicators (%, means).' },
    tips: [
      { es: 'Compara pendientes, no alturas. Dos series pueden crecer igual con volúmenes muy distintos.', en: 'Compare slopes, not heights. Two series may grow alike with very different volumes.' },
      { es: 'Con más de 6 o 7 líneas deja de leerse; quédate con las que importan para tu pregunta.', en: 'Beyond 6 or 7 lines it stops being readable; keep those that matter for your question.' },
      { es: 'Las citas por año de publicación siempre caen al final, porque los trabajos recientes no han tenido tiempo de citarse.', en: 'Citations by publication year always fall at the end, because recent works have had no time to be cited.' },
    ] },
  timeArea: { family: 'trend', art: 'timeArea', slots: [SERIES_REQ, TIME_Y],
    label: { es: 'Áreas apiladas', en: 'Stacked areas' },
    desc: { es: 'El total y su composición a la vez, con lo que aporta cada categoría al conjunto en cada año.', en: 'The total and its composition at once, with what each category contributes each year.' },
    tips: [
      { es: 'Solo la categoría de la base se lee con precisión; las demás «flotan». Coloca abajo la más importante.', en: 'Only the bottom category reads precisely; the others "float". Put the most important one at the bottom.' },
      { es: 'Activa «porcentaje» para ver cambios de composición en vez de volumen.', en: 'Switch on "percentage" to see changes in composition rather than volume.' },
    ] },
  timeStream: { family: 'trend', art: 'timeStream', slots: [SERIES_REQ, TIME_Y],
    label: { es: 'Flujo (streamgraph)', en: 'Streamgraph' },
    desc: { es: 'Áreas que fluyen alrededor de un eje central. Muestra el auge y declive de temas o actores de forma orgánica.', en: 'Areas flowing around a central axis. Shows the rise and decline of topics or actors organically.' },
    tips: [
      { es: 'Es una figura de impresión general que no permite leer valores exactos. Acompáñala de cifras en el texto.', en: 'It gives an overall impression and exact values cannot be read. Back it with figures in the text.' },
      { es: 'Funciona bien con palabras clave o temas a lo largo de muchos años.', en: 'It works well with keywords or topics over many years.' },
    ] },
  timeBump: { family: 'trend', art: 'timeBump', slots: [SERIES_REQ, TIME_Y],
    label: { es: 'Ranking en el tiempo', en: 'Ranking over time' },
    desc: { es: 'Cómo cambian las posiciones, con quién sube, quién baja y quién se mantiene en cada periodo.', en: 'How positions change, with who rises, who falls and who holds in each period.' },
    tips: [
      { es: 'Muestra posiciones, no distancias. El primero y el segundo pueden estar casi empatados o muy separados.', en: 'It shows positions, not distances. First and second may be nearly tied or far apart.' },
      { es: 'Agrupa los años en periodos para que los cruces sean legibles.', en: 'Group years into periods so that crossings stay readable.' },
    ] },
  timeHeat: { family: 'trend', art: 'timeHeat', slots: [{ ...SERIES_REQ, place: 'left', label: { es: 'Nivel de análisis (filas)', en: 'Level of analysis (rows)' } }, { ...S.colorMeasure, required: true, timeMeasures: true, label: { es: 'Indicador (color)', en: 'Indicator (colour)' } }],
    label: { es: 'Mapa de calor temporal', en: 'Temporal heatmap' },
    desc: { es: 'Una fila por elemento y una columna por año, donde la intensidad del color indica la actividad. Ideal para muchos elementos.', en: 'One row per item and one column per year, where colour intensity shows activity. Ideal for many items.' },
    tips: [
      { es: 'Permite ver 20 o 30 elementos a la vez, donde las líneas serían ilegibles.', en: 'Lets you see 20 or 30 items at once, where lines would be unreadable.' },
      { es: 'El color compara bien patrones, mal valores exactos.', en: 'Colour compares patterns well, exact values poorly.' },
    ] },

  /* ---------------- compare ---------------- */
  scatter: { family: 'compare', art: 'scatter', slots: [S.level, S.x, S.y, S.size, S.color],
    label: { es: 'Dispersión', en: 'Scatter plot' },
    desc: { es: 'Enfrenta dos indicadores de cada unidad (p. ej. documentos y citas por documento) y revela perfiles, no solo rankings.', en: 'Sets two indicators of each unit against each other (e.g. documents vs citations per document) and reveals profiles, not just rankings.' },
    tips: [
      { es: 'Añade líneas de referencia (media o mediana) para dividir el plano en cuadrantes interpretables.', en: 'Add reference lines (mean or median) to split the plane into interpretable quadrants.' },
      { es: 'Combina un indicador de volumen con uno relativo, como la producción frente al impacto por documento.', en: 'Pair a volume indicator with a relative one, such as output versus impact per document.' },
      { es: 'Etiqueta solo los puntos que comentas; etiquetarlo todo impide leer.', en: 'Label only the points you discuss; labelling everything prevents reading.' },
      { es: 'Con distribuciones muy asimétricas (lo habitual), prueba la escala logarítmica.', en: 'With highly skewed distributions (the usual case), try a logarithmic scale.' },
    ] },
  lollipop: { family: 'compare', art: 'lollipop', slots: [ROWS, S.measureX, S.colorDim],
    label: { es: 'Piruleta (lollipop)', en: 'Lollipop' },
    desc: { es: 'Un ranking limpio de un solo indicador, con quién tiene más y por cuánta diferencia.', en: 'A clean ranking on a single indicator, with who has more and by how much.' },
    tips: [
      { es: 'Un ranking «al peso» favorece siempre a los grandes. Valora un indicador relativo o fraccionado.', en: 'A raw-count ranking always favours the big ones. Consider a relative or fractional indicator.' },
      { es: 'Las diferencias pequeñas entre posiciones no son significativas, así que no sobreinterpretes el orden.', en: 'Small differences between positions are not meaningful, so do not over-read the order.' },
      { es: 'Añade la media o la mediana como línea de referencia.', en: 'Add the mean or the median as a reference line.' },
    ] },
  barRank: { family: 'compare', art: 'barRank', slots: [ROWS, S.measureX, S.colorDim],
    label: { es: 'Barras ordenadas', en: 'Ranked bars' },
    desc: { es: 'El ranking clásico, con más peso visual que la piruleta. Admite color por país o área.', en: 'The classic ranking, with more visual weight than the lollipop. Colour by country or area supported.' },
    tips: [
      { es: 'Las barras deben empezar en cero, porque su longitud es el dato.', en: 'Bars must start at zero, because their length is the data.' },
      { es: 'No reduzcas el análisis a un ranking de dos columnas; busca indicadores que se complementen.', en: 'Do not reduce the analysis to a two-column ranking; look for complementary indicators.' },
    ] },
  dumbbell: { family: 'compare', art: 'dumbbell', slots: [ROWS, { ...S.measureX, label: { es: 'Primer indicador', en: 'First indicator' } }, S.x2],
    label: { es: 'Mancuernas (dumbbell)', en: 'Dumbbell' },
    desc: { es: 'Dos valores por unidad unidos por una línea. La distancia entre ellos es lo que se compara (p. ej. citas en WoS y en Scopus).', en: 'Two values per unit joined by a line. The gap between them is what is compared (e.g. WoS vs Scopus citations).' },
    tips: [
      { es: 'Los dos indicadores deben compartir unidad y escala; si no, la distancia no significa nada.', en: 'Both indicators must share unit and scale; otherwise the gap means nothing.' },
      { es: 'Muy útil para comparar la misma medida en dos bases de datos.', en: 'Very useful to compare the same measure across two databases.' },
    ] },
  heatmap: { family: 'compare', art: 'heatmap', slots: [{ ...ROWS, label: { es: 'Nivel de análisis (filas)', en: 'Level of analysis (rows)' } }, S.cols],
    label: { es: 'Mapa de calor', en: 'Heatmap' },
    desc: { es: 'Cruza dos dimensiones (p. ej. países y áreas) y el color indica cuántos documentos comparten. Descubre especializaciones.', en: 'Crosses two dimensions (e.g. countries and areas) and colour shows how many documents they share. Uncovers specialisations.' },
    tips: [
      { es: 'Normaliza por filas para comparar perfiles con independencia del tamaño.', en: 'Normalise by row to compare profiles regardless of size.' },
      { es: 'Limita filas y columnas a las principales, porque una matriz enorme no se lee.', en: 'Limit rows and columns to the main ones, because a huge matrix cannot be read.' },
    ] },
  slope: { family: 'compare', art: 'slope', slots: [S.level, { ...S.measureX, place: 'left', timeMeasures: true }],
    label: { es: 'Pendientes (dos periodos)', en: 'Slope chart (two periods)' },
    desc: { es: 'Compara el valor de cada unidad en dos periodos para ver quién gana y quién pierde posiciones o peso.', en: 'Compares each unit\'s value in two periods to see who gains and who loses position or weight.' },
    tips: [
      { es: 'Elige periodos de la misma duración para que sean comparables.', en: 'Choose periods of equal length so they are comparable.' },
      { es: 'Con citas, el periodo reciente siempre saldrá perjudicado.', en: 'With citations, the recent period will always look worse.' },
    ] },

  /* ---------------- distribution ---------------- */
  histogram: { family: 'distribution', art: 'histogram', slots: [ROWS, { ...S.measureX, label: { es: 'Eje X', en: 'X axis' } }],
    label: { es: 'Histograma', en: 'Histogram' },
    desc: { es: 'Cuántas unidades hay en cada tramo de valores, por ejemplo cuántos documentos tienen 0, 1–5, 6–10 citas…', en: 'How many units fall in each range of values, for example how many documents have 0, 1–5, 6–10 citations…' },
    tips: [
      { es: 'Las distribuciones bibliométricas son muy asimétricas y pocos elementos concentran casi todo. La media engaña; usa la mediana.', en: 'Bibliometric distributions are highly skewed and a few items concentrate almost everything. The mean misleads; use the median.' },
      { es: 'Prueba la escala logarítmica para ver la cola larga.', en: 'Try the logarithmic scale to see the long tail.' },
    ] },
  boxplot: { family: 'distribution', art: 'boxplot', slots: [{ ...S.y, place: 'bottom', label: { es: 'Eje X', en: 'X axis' }, docMeasures: true }, { ...S.group, place: 'left' }],
    label: { es: 'Diagrama de cajas', en: 'Box plot' },
    desc: { es: 'Resume la distribución de los documentos por grupos con la mediana, los cuartiles y los valores extremos. Compara grupos sin dejarse engañar por la media.', en: 'Summarises the distribution of documents by group with the median, quartiles and outliers. Compares groups without being fooled by the mean.' },
    tips: [
      { es: 'La línea central es la mediana; la caja contiene el 50 % central de los documentos.', en: 'The central line is the median; the box holds the middle 50% of documents.' },
      { es: 'No compares citas entre áreas o años distintos sin normalizar, porque cada campo cita a su ritmo.', en: 'Do not compare citations across areas or years without normalising, because each field cites at its own pace.' },
    ] },
  density: { family: 'distribution', art: 'density', slots: [{ ...S.x, docMeasures: true }, S.split],
    label: { es: 'Densidad', en: 'Density' },
    desc: { es: 'La forma suavizada de la distribución, útil para superponer y comparar dos o tres grupos.', en: 'The smoothed shape of the distribution, useful to overlay and compare two or three groups.' },
    tips: [
      { es: 'Es una estimación suavizada, así que no la uses con menos de 30 o 40 documentos por grupo.', en: 'It is a smoothed estimate, so do not use it with fewer than 30 or 40 documents per group.' },
      { es: 'Más de tres curvas superpuestas se confunden.', en: 'More than three overlaid curves get confusing.' },
    ] },
  treemap: { family: 'distribution', art: 'treemap', slots: [S.level, { ...S.measure, place: 'legend', label: { es: 'Tamaño', en: 'Size' } }, S.colorDim],
    label: { es: 'Mapa de árbol (treemap)', en: 'Treemap' },
    desc: { es: 'El peso de cada parte sobre el total como rectángulos proporcionales. Una alternativa compacta a los gráficos de tarta.', en: 'The weight of each part of the whole as proportional rectangles. A compact alternative to pie charts.' },
    tips: [
      { es: 'Con recuento completo las partes suman más que el total (un documento cuenta en varias). Usa el recuento fraccionado.', en: 'With full counting the parts add up to more than the whole (a document counts in several). Use fractional counting.' },
      { es: 'Compara bien las partes grandes; las pequeñas apenas se distinguen.', en: 'Large parts compare well; small ones can hardly be told apart.' },
    ] },
  lorenz: { family: 'distribution', art: 'lorenz', slots: [{ ...S.level, place: 'bottom' }, { ...S.measure, label: { es: 'Eje Y', en: 'Y axis' } }],
    label: { es: 'Curva de concentración', en: 'Concentration curve' },
    desc: { es: 'Cuánto se concentra un indicador en pocas unidades (curva de Lorenz e índice de Gini). ¿El 10 % de los autores firma la mitad de los trabajos?', en: 'How much an indicator concentrates in few units (Lorenz curve and Gini index). Do 10% of authors sign half of the papers?' },
    tips: [
      { es: 'Cuanto más se aleja la curva de la diagonal, mayor es la concentración.', en: 'The further the curve from the diagonal, the higher the concentration.' },
      { es: 'Es la versión visual de las leyes clásicas (Lotka, Bradford).', en: 'It is the visual form of the classic laws (Lotka, Bradford).' },
    ] },
  barShare: { family: 'distribution', art: 'barShare', slots: [{ ...S.level, place: 'legend', label: { es: 'Nivel de análisis (partes)', en: 'Level of analysis (parts)' } }, { ...S.group, place: 'left' }],
    label: { es: 'Composición', en: 'Composition' },
    desc: { es: 'Barras al 100 % que muestran de qué se compone el conjunto (tipos, vías de acceso abierto, idiomas) y cómo varía entre grupos.', en: '100% bars showing what the dataset is made of (types, open access routes, languages) and how it varies across groups.' },
    tips: [
      { es: 'Piensa en qué se compone y entre qué grupos comparas, p. ej. vías de acceso abierto por año o por país.', en: 'Think about what is composed and across which groups, e.g. open access routes by year or country.' },
      { es: 'Los porcentajes sobre grupos pequeños son inestables, así que mira siempre el número de documentos.', en: 'Percentages on small groups are unstable, so always check the number of documents.' },
    ] },
  pictogram: { family: 'distribution', art: 'pictogram', slots: [{ ...S.level, label: { es: 'Nivel de análisis (personas)', en: 'Level of analysis (people)' }, hint: { es: '¿A quién representa cada figura?', en: 'Who does each figure stand for?' } }, { ...S.colorDim, required: true, label: { es: 'Color', en: 'Colour' } }],
    label: { es: 'Pictograma de personas', en: 'People pictogram' },
    desc: { es: 'Cien figuras repartidas por categorías, como en las encuestas («de cada 100 autores, tantos son…»). Ideal para la composición por género inferido.', en: 'A hundred figures shared out by category, as in surveys ("out of every 100 authors, so many are…"). Ideal for composition by inferred gender.' },
    tips: [
      { es: 'Comunica proporciones redondas de un vistazo; para comparar grupos o ver la evolución usa «Composición» o las líneas.', en: 'It conveys round proportions at a glance; to compare groups or see change use "Composition" or lines.' },
      { es: 'El género es una inferencia a partir del nombre, binaria y con errores desiguales según el origen de los nombres. Di siempre qué parte queda sin determinar.', en: 'Gender is an inference from names, binary and with uneven errors across name origins. Always say what share is undetermined.' },
      { es: 'Decide si las figuras son personas (cada autor cuenta una vez) o documentos, y dilo en el título.', en: 'Decide whether figures are people (each author counts once) or documents, and say so in the title.' },
      { es: 'No uses rosa y azul. Bib-a-Viz emplea violeta y verde para no reforzar estereotipos.', en: 'Avoid pink and blue. Bib-a-Viz uses violet and green so as not to reinforce stereotypes.' },
    ] },
  upset: { family: 'distribution', art: 'upset', slots: [],
    label: { es: 'Solapamiento entre bases de datos', en: 'Overlap between databases' },
    desc: { es: 'Qué documentos están en cada base y en cada combinación. Imprescindible para justificar tus fuentes y su cobertura.', en: 'Which documents are in each database and each combination. Essential to justify your sources and their coverage.' },
    tips: [
      { es: 'Los documentos exclusivos de una base revelan qué perderías sin ella.', en: 'Documents exclusive to one database show what you would lose without it.' },
      { es: 'El solapamiento depende de la calidad de la deduplicación, así que revisa antes los posibles duplicados.', en: 'Overlap depends on the quality of deduplication, so review possible duplicates first.' },
    ] },

  /* ---------------- network ---------------- */
  netCollab: { family: 'network', art: 'netCollab', slots: [S.level],
    label: { es: 'Colaboración', en: 'Collaboration' },
    desc: { es: 'Red de coautoría, con autores, instituciones o países unidos cuando firman juntos. Muestra grupos y puentes entre ellos.', en: 'Co-authorship network, with authors, institutions or countries linked when they publish together. Shows groups and bridges between them.' },
    tips: [
      { es: 'Antes de construirla, normaliza los nombres en Limpieza, porque cada variante es un nodo distinto.', en: 'Before building it, normalise names under Cleaning, because each variant is a separate node.' },
      { es: 'El umbral mínimo de documentos decide qué entra, así que indícalo siempre al presentar el mapa.', en: 'The minimum documents threshold decides what gets in, so always report it when presenting the map.' },
      { es: 'Los colores son comunidades detectadas por un algoritmo (Leiden). Interpreta qué las une.', en: 'Colours are communities found by an algorithm (Leiden). Interpret what binds them.' },
    ] },
  netCooc: { family: 'network', art: 'netCooc', slots: [S.level],
    label: { es: 'Mapa temático (coocurrencia)', en: 'Thematic map (co-occurrence)' },
    desc: { es: 'Palabras clave unidas cuando aparecen en el mismo documento. Dibuja la estructura temática del campo.', en: 'Keywords linked when they appear in the same document. Draws the thematic structure of the field.' },
    tips: [
      { es: 'Quita los términos de tu propia búsqueda, porque están en todos los documentos y distorsionan el mapa.', en: 'Remove the terms of your own search, because they are in every document and distort the map.' },
      { es: 'Unifica antes singulares, plurales y siglas en Limpieza.', en: 'Unify singulars, plurals and acronyms under Cleaning first.' },
      { es: 'Un mapa no se explica solo. Nombra los clústeres y di qué relaciones son relevantes.', en: 'A map does not explain itself. Name the clusters and say which relations matter.' },
    ] },
  netCitation: { family: 'network', art: 'netCitation', slots: [],
    label: { es: 'Citación directa', en: 'Direct citation' },
    desc: { es: 'Qué documentos del conjunto citan a qué otros. Reconstruye el linaje intelectual y los trabajos de referencia internos.', en: 'Which documents in the dataset cite which others. Rebuilds the intellectual lineage and the internal reference works.' },
    tips: [
      { es: 'Solo ve las citas entre documentos de tu conjunto, y los más citados «localmente» son las referencias del campo.', en: 'It only sees citations between documents in your dataset, and the most "locally" cited ones are the field\'s references.' },
      { es: 'Las flechas van del documento que cita al citado.', en: 'Arrows go from the citing document to the cited one.' },
    ] },
  netCocit: { family: 'network', art: 'netCocit', slots: [S.level],
    label: { es: 'Cocitación', en: 'Co-citation' },
    desc: { es: 'Referencias, autores o revistas que se citan juntos. Revela la base intelectual, es decir, las escuelas y tradiciones de las que bebe el campo.', en: 'References, authors or journals cited together. Reveals the intellectual base, that is, the schools and traditions the field draws on.' },
    tips: [
      { es: 'Mira hacia atrás y muestra la literatura en la que se apoya el campo, no la investigación actual.', en: 'It looks backwards and shows the literature the field builds on, not current research.' },
      { es: 'Tiene sentido para mapear estructura intelectual, no patrones de colaboración.', en: 'It makes sense to map intellectual structure, not collaboration patterns.' },
    ] },
  netCoupling: { family: 'network', art: 'netCoupling', slots: [S.level],
    label: { es: 'Emparejamiento bibliográfico', en: 'Bibliographic coupling' },
    desc: { es: 'Documentos, autores o revistas unidos cuando comparten referencias. Agrupa la investigación actual por afinidad temática.', en: 'Documents, authors or journals linked when they share references. Groups current research by topical affinity.' },
    tips: [
      { es: 'Mira al presente y sirve para detectar frentes de investigación recientes, incluso sin citas todavía.', en: 'It looks at the present and is good for spotting recent research fronts, even with no citations yet.' },
      { es: 'Necesita las referencias de cada registro, así que comprueba su cobertura en Problemas.', en: 'It needs the references of each record, so check their coverage under Problems.' },
    ] },

  /* ---------------- map ---------------- */
  mapChoro: { family: 'map', art: 'mapChoro', slots: [{ ...S.colorMeasure, required: true, label: { es: 'Indicador (color)', en: 'Indicator (colour)' } }],
    label: { es: 'Coropletas por país', en: 'Choropleth by country' },
    desc: { es: 'Cada país coloreado según un indicador. La lectura geográfica más inmediata.', en: 'Each country shaded by an indicator. The most immediate geographic reading.' },
    tips: [
      { es: 'Los países grandes dominan la vista aunque produzcan poco. Para volumen, las burbujas son más honestas.', en: 'Large countries dominate the view even if they produce little. For volume, bubbles are more honest.' },
      { es: 'El color va mejor con indicadores relativos (%, citas por documento).', en: 'Colour suits relative indicators best (%, citations per document).' },
      { es: 'La cobertura por países depende de la base de datos y la ausencia no siempre es falta de investigación.', en: 'Country coverage depends on the database, and absence is not always lack of research.' },
    ] },
  mapBubbles: { family: 'map', art: 'mapBubbles', slots: [{ ...S.size, required: true }, S.colorMeasure],
    label: { es: 'Burbujas por país', en: 'Bubbles by country' },
    desc: { es: 'Un círculo por país, proporcional al indicador. Evita el sesgo de la superficie y admite un segundo indicador en el color.', en: 'One circle per country, proportional to the indicator. Avoids the area bias and allows a second indicator as colour.' },
    tips: [
      { es: 'El área del círculo es el dato; combínala con un indicador relativo en el color.', en: 'The circle area is the data; pair it with a relative indicator as colour.' },
    ] },
  mapFlows: { family: 'map', art: 'mapFlows', slots: [],
    label: { es: 'Colaboración entre países', en: 'Collaboration between countries' },
    desc: { es: 'Arcos entre los países que firman juntos, más gruesos cuanto más colaboran.', en: 'Arcs between countries that publish together, thicker the more they collaborate.' },
    tips: [
      { es: 'Sube el mínimo de colaboraciones para quedarte con los vínculos estables.', en: 'Raise the minimum collaborations to keep the stable ties.' },
      { es: 'Los países centrales del conjunto concentran los arcos, lo que es en parte un efecto de tu búsqueda.', en: 'The central countries of the dataset concentrate the arcs, which is partly an effect of your search.' },
    ] },
  mapPoints: { family: 'map', art: 'mapPoints', slots: [{ ...S.size, required: true }],
    label: { es: 'Instituciones en el mapa', en: 'Institutions on the map' },
    desc: { es: 'Cada institución en su ubicación exacta. Requiere geolocalizarlas antes en «Enriquecer».', en: 'Each institution at its exact location. Requires geocoding them first under "Enrich".' },
    tips: [
      { es: 'Unifica antes las variantes de nombre de las instituciones.', en: 'Unify institution name variants first.' },
      { es: 'Las coordenadas proceden de OpenAlex/ROR y OpenStreetMap, así que revisa las que te resulten extrañas.', en: 'Coordinates come from OpenAlex/ROR and OpenStreetMap, so check any that look odd.' },
    ] },

  /* ---------------- table ---------------- */
  tableRank: { family: 'table', art: 'tableRank', slots: [{ ...ROWS, place: 'top', label: { es: 'Filas', en: 'Rows' } }, COLUMNS],
    label: { es: 'Tabla de indicadores', en: 'Indicators table' },
    desc: { es: 'Una fila por unidad y una columna por indicador. Cada columna se enseña como cifra, barra, mapa de calor, círculo, densidad o tendencia. Lista para un informe.', en: 'One row per unit and one column per indicator. Each column is shown as a figure, a bar, a heat cell, a circle, a density or a trend. Report-ready.' },
    tips: [
      { es: 'Una buena tabla reúne de forma orgánica indicadores de volumen, impacto y contexto.', en: 'A good table brings together indicators of volume, impact and context organically.' },
      { es: 'Debe entenderse sola, con título completo, periodo y fuente de los datos.', en: 'It must stand alone, with full title, period and data source.' },
      { es: 'Evita tablas largas. Con 10–20 filas suele bastar. Interpretar una tabla no es leerla.', en: 'Avoid long tables. 10–20 rows are usually enough. Interpreting a table is not reading it out.' },
      { es: 'Elige cómo se enseña cada columna según lo que quieras que se vea. La barra compara magnitudes, el mapa de calor deja ver patrones entre columnas y la densidad enseña cómo se reparten los documentos de cada fila.', en: 'Choose how each column is shown by what you want to be seen. The bar compares magnitudes, the heat cell lets patterns across columns show and the density tells how the documents of each row are spread.' },
    ] },
};
for (const [id, t] of Object.entries(TYPES)) t.id = id;

/* ---------- what a figure is made of ---------- */
// A figure first takes its level of analysis, who or what it is about, and then its indicators,
// each in the zone of the chart that draws it; some charts also take a breakdown or a colour.
// Each zone belongs to one of those three parts, and a part with no zone shows what the chart
// sets by itself. The builder asks for the level before anything else.
/** The part a zone belongs to: 'level', 'measure' for the indicators the chart needs, 'extra' for whatever refines it. */
export const layerOf = (slot) => slot.layer || (slot.kind === 'level' ? 'level' : (slot.kind === 'measure' || slot.kind === 'columns') && slot.required ? 'measure' : 'extra');
/** The value that says the level is the dataset taken as one, where a chart allows it. */
export const WHOLE = '__all';
export const WHOLE_LABEL = { es: 'Todos los documentos juntos', en: 'All documents together' };
// What a chart sets by itself: its level when it draws one kind of unit only, and what it
// counts when no indicator is chosen, with the dimension that count belongs to.
const GIVEN = {
  boxplot: { level: 'documents' }, density: { level: 'documents' },
  heatmap: { measure: { dim: 'output', label: { es: 'Documentos en común', en: 'Documents in common' } } },
  barShare: { measure: { dim: 'output', label: { es: 'Porcentaje de documentos', en: 'Share of documents' } } },
  pictogram: { measure: { dim: 'output', label: { es: 'Parte de cada cien', en: 'Share out of a hundred' } } },
  upset: { level: 'dbs', measure: { dim: 'output', label: { es: 'Documentos de cada combinación', en: 'Documents in each combination' } } },
  netCollab: { measure: { dim: 'collab', label: { es: 'Documentos firmados en común', en: 'Documents signed together' } } },
  netCooc: { measure: { dim: 'output', label: { es: 'Documentos en los que coinciden', en: 'Documents where they meet' } } },
  netCitation: { level: 'documents', measure: { dim: 'impact', label: { es: 'Citas entre documentos del conjunto', en: 'Citations between documents of the dataset' } } },
  netCocit: { measure: { dim: 'impact', label: { es: 'Documentos que los citan juntos', en: 'Documents citing them together' } } },
  netCoupling: { measure: { dim: 'output', label: { es: 'Referencias compartidas', en: 'Shared references' } } },
  mapChoro: { level: 'countries' }, mapBubbles: { level: 'countries' }, mapPoints: { level: 'institutions' },
  mapFlows: { level: 'countries', measure: { dim: 'collab', label: { es: 'Documentos firmados en común', en: 'Documents signed together' } } },
};
/** What the chart of a view sets by itself: { level?: id, measure?: { dim, label } }. */
export function givenBy(view) {
  const g = GIVEN[view.type] || {};
  // a pictogram coloured by inferred gender speaks of that dimension
  if (view.type === 'pictogram' && DIMS[view.enc?.color]?.gender) return { ...g, measure: { ...g.measure, dim: 'gender' } };
  return g;
}
/** What a zone holds: the level, an indicator, the columns of a table (when it has any) or, where allowed, the whole dataset. */
export function slotValue(view, slot) {
  if (slot.kind === 'level') return view.level || null;
  if (slot.kind === 'columns') return tableColumns(view).length ? 'columns' : null;
  const v = view.enc?.[slot.id] || null;
  // a figure saved before the level was asked for has its indicator and no series: it speaks of the whole dataset
  if (!v && slot.whole && (view.whole === true || (view.whole == null && Object.entries(view.enc || {}).some(([k, x]) => k !== slot.id && x)))) return WHOLE;
  return v;
}
/** Does the figure need this zone filled before it can be drawn? */
export const slotNeeded = (slot) => !!slot.required || !!slot.whole;

/* ---------- the columns of a table ---------- */
// How a column of the indicators table can show its values.
export const COLUMN_FORMS = {
  num: { icon: 'hash', label: { es: 'Cifra', en: 'Figure' }, tip: { es: 'Solo el valor.', en: 'The value alone.' } },
  bar: { icon: 'hbar', label: { es: 'Barra', en: 'Bar' }, tip: { es: 'Una barra proporcional al valor. Los porcentajes se miden sobre 100.', en: 'A bar in proportion to the value. Percentages are measured against 100.' } },
  heat: { icon: 'grid', label: { es: 'Mapa de calor', en: 'Heat cell' }, tip: { es: 'El fondo de la celda se oscurece con el valor.', en: 'The background of the cell darkens with the value.' } },
  circle: { icon: 'circle', label: { es: 'Círculo', en: 'Circle' }, tip: { es: 'Un círculo de área proporcional al valor o, en los porcentajes, la parte del círculo que le corresponde.', en: 'A circle with its area in proportion to the value or, for percentages, the part of the circle that share takes.' } },
  density: { icon: 'iDist', label: { es: 'Densidad', en: 'Density' }, tip: { es: 'Cómo se reparten los documentos de la fila según el dato del que sale el indicador, con la mediana marcada.', en: 'How the documents of the row are spread over the figure the indicator comes from, with the median marked.' } },
  trend: { icon: 'iTrend', label: { es: 'Tendencia por año', en: 'Trend by year' }, tip: { es: 'La evolución año a año, por año de publicación.', en: 'The evolution year by year, by publication year.' } },
};
// The figure of each document an indicator is built from, which is what its density draws.
const DOC_OF = { docs: 'year', frac: 'year', share: 'year', firstYear: 'year', lastYear: 'year', meanYear: 'year', cites: 'cites', cpd: 'cites', uncited: 'cites', citesWos: 'citesWos', citesScopus: 'citesScopus', citesOpenalex: 'citesOpenalex',
  fwci: 'fwci', top10: 'pctile', avgAuthors: 'nAuthors', intl: 'nCountries', wShare: 'wShare', citesIn: 'citesIn', selfShare: 'selfShare' };
// What is added up year by year for the trend of an indicator.
const YEARLY = { docs: 'docs', frac: 'docs', share: 'docs', cites: 'cites', citesWos: 'citesWos', citesScopus: 'citesScopus', citesOpenalex: 'citesOpenalex', citesIn: 'citesIn' };
/** The document-level figure behind an indicator, or null. */
export const docFigure = (id) => DOC_OF[id] || null;
/** The document-level figure a yearly trend of an indicator adds up, or null. */
export const yearlyFigure = (id) => YEARLY[id] || null;
/** Can a column of this indicator be shown in this form, at this level? */
export function formFits(form, id, level) {
  if (!COLUMN_FORMS[form]) return false;
  if (level === 'documents') return form !== 'density' && form !== 'trend' && (form !== 'circle' || id !== 'year');
  if (form === 'density') return !!DOC_OF[id];
  if (form === 'trend') return !!YEARLY[id];
  return true;
}
/**
 * The columns of a table as they are drawn: [{ id, as, value }], with `as` one of
 * COLUMN_FORMS and `value` whether the figure is written. Tables saved before each column
 * had a form get what they showed then, a bar on the column that sorts and figures elsewhere.
 */
export function tableColumns(view) {
  const o = view.opts || {}; const docs = view.level === 'documents'; const known = docs ? DOC_MEASURES : MEASURES;
  let ids = Array.isArray(o.columns) ? o.columns : [];
  if (!ids.length && !view.proposal) ids = docs ? ['year', 'cites', 'nAuthors'] : ['docs', 'cites', 'cpd'];   // a table from before the columns were chosen
  ids = ids.filter((id, i) => known[id] && ids.indexOf(id) === i);
  const show = o.colShow && typeof o.colShow === 'object' ? o.colShow : null; const sort = ids.includes(o.sortCol) ? o.sortCol : ids[0];
  return ids.map((id) => { const want = show?.[id]?.as || (show ? 'num' : id === sort ? 'bar' : 'num'); return { id, as: formFits(want, id, view.level) ? want : 'num', value: show?.[id]?.value !== false }; });
}
/**
 * What a chart draws on an axis without anyone choosing it: the years of a trend, the count of
 * a histogram. [{ place, label, value }], for the builder to show beside the zones.
 */
export function fixedAxes(view) {
  const t = TYPES[view.type]; if (!t) return [];
  const year = { es: 'Año de publicación', en: 'Publication year' }; const X = { es: 'Eje X', en: 'X axis' }; const Y = { es: 'Eje Y', en: 'Y axis' };
  if (view.type === 'timeBump') return [{ place: 'bottom', label: X, value: { es: 'Periodos', en: 'Periods' } }, { place: 'left', label: Y, value: { es: 'Posición', en: 'Position' } }];
  if (view.type === 'timeHeat') return [{ place: 'bottom', label: { es: 'Columnas', en: 'Columns' }, value: year }];
  if (t.family === 'trend') return [{ place: 'bottom', label: X, value: year }];
  if (view.type === 'slope') return [{ place: 'bottom', label: X, value: { es: 'Dos periodos', en: 'Two periods' } }];
  if (view.type === 'barShare') return [{ place: 'bottom', label: X, value: { es: 'Porcentaje', en: 'Percentage' } }];
  if (view.type === 'density') return [{ place: 'left', label: Y, value: { es: 'Densidad', en: 'Density' } }];
  return [];
}
export const typesOf = (family) => Object.values(TYPES).filter((t) => t.family === family);

/* ---------- what the dataset allows ---------- */
export function profile(records, geo = {}) {
  const n = records.length; const share = (fn) => (n ? records.filter(fn).length / n : 0);
  const refs = {}; for (const db of ['wos', 'scopus', 'openalex']) refs[db] = share((r) => r.refs?.[db]?.length);
  const dbs = [...new Set(records.flatMap((r) => r.db))];
  const cov = (level) => levelCoverage(records, level);
  const geoCount = Object.values(geo || {}).filter(Boolean).length;
  return {
    n, dbs, refs, anyRefs: share((r) => Object.values(r.refs || {}).some((l) => l.length)),
    year: cov('years'), authors: cov('authors'), institutions: cov('institutions'), countries: cov('countries'), sources: cov('sources'),
    kwAuthor: cov('kwAuthor'), kwIndex: cov('kwIndex'), categories: cov('categories'), topics: cov('topics'), geo: geoCount,
    cites: share((r) => r.citesWos != null || r.citesScopus != null || r.citesOpenalex != null),
    norm: share((r) => r.fwci != null), // field-, year- and type-normalised impact (FWCI, percentile)
    gender: genderCoverage(records),
    self: share((r) => r.citesIn != null), // self-citations counted (Data → Enrich)
  };
}
const WHY = {
  noYear: { es: 'Los registros no tienen año de publicación.', en: 'Records have no publication year.' },
  noCountry: { es: 'No hay datos de país en las afiliaciones.', en: 'There is no country data in the affiliations.' },
  noRefs: { es: 'Los registros no incluyen referencias citadas (expórtalas desde WoS/Scopus u OpenAlex).', en: 'Records do not include cited references (export them from WoS/Scopus or OpenAlex).' },
  noKw: { es: 'No hay palabras clave en los datos.', en: 'There are no keywords in the data.' },
  noAuthors: { es: 'No hay autores ni afiliaciones en los datos.', en: 'There are no authors or affiliations in the data.' },
  oneDb: { es: 'Necesita datos de al menos dos bases de datos.', en: 'Needs data from at least two databases.' },
  noGeo: { es: 'Primero geolocaliza las instituciones en Datos → Enriquecer.', en: 'First geocode the institutions under Data → Enrich.' },
  noInst: { es: 'No hay instituciones en los datos.', en: 'There are no institutions in the data.' },
  empty: { es: 'Importa datos primero.', en: 'Import data first.' },
};
/** { ok, why } for a chart type given the dataset profile. */
export function availability(typeId, p) {
  const t = TYPES[typeId]; const no = (why) => ({ ok: false, why });
  if (!p.n) return no(WHY.empty);
  if (t.family === 'trend' || typeId === 'slope') { if (p.year < 0.05) return no(WHY.noYear); }
  if (t.family === 'map') {
    if (typeId === 'mapPoints') { if (p.institutions < 0.02) return no(WHY.noInst); if (!p.geo) return no(WHY.noGeo); } else if (p.countries < 0.02) return no(WHY.noCountry);
  }
  if (typeId === 'netCollab' && p.authors < 0.02 && p.institutions < 0.02) return no(WHY.noAuthors);
  if (typeId === 'netCooc' && p.kwAuthor < 0.02 && p.kwIndex < 0.02) return no(WHY.noKw);
  if (['netCitation', 'netCocit', 'netCoupling'].includes(typeId) && p.anyRefs < 0.02) return no(WHY.noRefs);
  if (typeId === 'upset' && p.dbs.length < 2) return no(WHY.oneDb);
  return { ok: true };
}
/**
 * Share of records that hold the data a chart type needs (0–1). Types that work on any
 * record return 1; what they can show then depends on the level chosen inside.
 */
export function coverageOf(typeId, p) {
  if (!p.n) return 0;
  const t = TYPES[typeId];
  if (t.family === 'trend' || typeId === 'slope') return p.year;
  if (typeId === 'mapPoints') return p.geo ? p.institutions : 0;
  if (t.family === 'map') return p.countries;
  if (typeId === 'netCollab') return Math.max(p.authors, p.institutions, p.countries);
  if (typeId === 'netCooc') return Math.max(p.kwAuthor, p.kwIndex);
  if (['netCitation', 'netCocit', 'netCoupling'].includes(typeId)) return p.anyRefs;
  if (typeId === 'upset') return p.dbs.length > 1 ? 1 : 0;
  return 1;
}
/** Coverage shown on a family: that of its best-covered chart type. */
export const familyCoverage = (family, p) => Math.max(0, ...typesOf(family).map((t) => coverageOf(t.id, p)));
export function familyAvailability(family, p) {
  const list = typesOf(family).map((t) => availability(t.id, p));
  const ok = list.some((a) => a.ok);
  return { ok, why: ok ? null : list[0].why, partial: ok && list.some((a) => !a.ok) };
}

/* ---------- defaults ---------- */
const firstLevel = (p, order) => order.find((l) => (l === 'documents' ? true : (p[l] ?? p[{ kwAuthor: 'kwAuthor', keywords: 'kwIndex' }[l]] ?? 0) > 0.05)) || order[0];
/** Creates a visualisation with sensible defaults for the dataset. */
export function newView(typeId, p) {
  const t = TYPES[typeId];
  const v = { id: uid('v'), name: '', family: t.family, type: typeId, level: null, enc: {}, filters: {}, rev: 0,
    opts: { topN: 15, palette: 'biba', seq: 'teal', textScale: 1, grid: true, labels: 'auto', manualLabels: [], annotations: [], refLines: [], title: '', subtitle: '', note: '' } };
  const kwLevel = p.kwAuthor >= 0.3 ? 'kwAuthor' : p.kwIndex > p.kwAuthor ? 'keywords' : 'kwAuthor';
  switch (typeId) {
    case 'timeBars': v.enc = { y: 'docs', split: null }; v.opts.topN = 6; break;
    case 'timeLine': v.enc = { y: 'docs', split: null }; v.opts.topN = 5; break;
    case 'timeArea': case 'timeStream': v.enc = { y: 'docs', split: 'types' }; v.opts.topN = 6; break;
    case 'timeBump': v.enc = { y: 'docs', split: firstLevel(p, ['countries', 'institutions', 'sources', 'authors']) }; v.opts.topN = 8; v.opts.period = 3; break;
    case 'timeHeat': v.enc = { color: 'docs', split: firstLevel(p, ['sources', 'countries', 'institutions', 'authors']) }; v.opts.topN = 20; break;
    case 'scatter': v.level = null; v.enc = { x: 'docs', y: p.norm >= 0.5 ? 'fwci' : 'cpd', size: null, color: null }; v.opts.topN = 40; v.opts.labels = 'auto'; break;
    case 'lollipop': case 'barRank': v.enc = { x: 'docs', color: null }; break;
    case 'dumbbell': v.enc = { x: p.dbs.includes('wos') ? 'citesWos' : 'cites', x2: p.dbs.includes('scopus') ? 'citesScopus' : p.dbs.includes('openalex') ? 'citesOpenalex' : 'docs' }; v.opts.topN = 12; break;
    case 'heatmap': v.level = firstLevel(p, ['countries', 'institutions', 'authors']); v.enc = { split: p.topics > 0.3 ? 'fields' : p.categories > 0.3 ? 'categories' : 'types' }; v.opts.topN = 12; v.opts.topCols = 10; break;
    case 'slope': v.enc = { x: 'docs' }; v.opts.topN = 10; break;
    case 'histogram': v.level = 'documents'; v.enc = { x: 'cites' }; v.opts.bins = 20; break;
    case 'boxplot': v.enc = { y: 'cites', split: 'types' }; v.opts.topN = 6; v.opts.logY = false; break;
    case 'density': v.enc = { x: 'cites', split: null }; v.opts.topN = 3; break;
    case 'treemap': v.level = firstLevel(p, ['fields', 'categories', 'sources', 'countries']); v.enc = { y: 'frac', color: null }; v.opts.topN = 25; break;
    case 'lorenz': v.level = 'authors'; v.enc = { y: 'docs' }; break;
    case 'barShare': v.level = 'oa'; v.enc = { split: null }; v.opts.topN = 8; break;
    case 'pictogram': v.level = 'authors'; v.enc = { color: p.gender > 0 ? 'gender' : 'mainCountry' }; v.opts.icons = 100; break;
    case 'netCollab': v.level = firstLevel(p, ['authors', 'institutions', 'countries']); break;
    case 'netCooc': v.level = kwLevel; break;
    case 'netCocit': v.level = 'refs'; break;
    case 'netCoupling': v.level = 'documents'; break;
    case 'mapChoro': v.enc = { color: 'docs' }; break;
    case 'mapBubbles': v.enc = { size: 'docs', color: null }; break;
    case 'mapPoints': v.enc = { size: 'docs' }; break;
    case 'tableRank': v.opts.columns = ['docs', 'cites', 'cpd', ...(p.norm >= 0.5 ? ['fwci', 'top10'] : []), 'oaShare', 'intl']; v.opts.colShow = { docs: { as: 'bar' } }; v.opts.spark = false; break;
    default: break;
  }
  if (t.family === 'network') Object.assign(v.opts, { minOcc: null, maxNodes: 150, counting: 'full', normalize: 'association', algorithm: 'leiden', resolution: 1, starts: 10, layout: 'vos', sizeBy: 'occ', view: 'clusters', labels: 'auto', linkShare: 100, linkShape: 'curve', unit: 'items', exclude: [] });
  // direct citation is sparse and tree-like, where VOS leaves long tails: ForceAtlas2 reads better there
  if (typeId === 'netCitation') v.opts.layout = 'fa2';
  if (t.family === 'map') Object.assign(v.opts, { projection: 'naturalEarth', minLinks: 2 });
  return v;
}
/**
 * A new figure starts empty: nothing sits on its zones until the user puts it there. What
 * newView had chosen stays aside as a proposal, which the builder can apply on request.
 */
export function blankView(v) {
  const slots = TYPES[v.type].slots; if (!slots.length) return v;
  v.proposal = { level: v.level, enc: { ...v.enc } };
  if (slots.some((s) => s.kind === 'level')) v.level = null;
  for (const s of slots) if (s.kind !== 'level' && s.kind !== 'columns') v.enc[s.id] = null;
  // where the level may be the whole dataset, that is chosen too
  if (slots.some((s) => s.whole)) v.whole = false;
  // the columns of a table are its indicators: they are chosen too, never placed beforehand
  if (v.type === 'tableRank') { v.proposal.columns = v.opts.columns || []; v.opts.columns = []; }
  return v;
}
/** The zones of a view that must be filled and are still empty, in the order of the chart. */
export function missingSlots(view) {
  return TYPES[view.type].slots.filter((s) => slotNeeded(s) && !slotValue(view, s));
}
/** Is every required slot of the view filled? Returns the first missing slot or null. */
export const missingSlot = (view) => missingSlots(view)[0] || null;
export { LEVELS };
