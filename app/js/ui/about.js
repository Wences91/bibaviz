import { html } from '../core/ui.js';
import { L } from '../core/i18n.js';
import { Logo, Wordmark } from '../core/icons.js';
import { appVersion, openExternal } from '../core/platform.js';
import { asset } from '../core/asset.js';
import { Modal, Acc, copyText } from './components.js';
import { BetaBadge, BetaText } from './beta.js';
import { Brand } from './brands.js';
import { SOURCES } from '../data/responsible.js';
import { openResponsible } from './responsible.js';

// The author's own courses, notes and papers that Bib-a-Viz grew out of. Each one was checked against
// Crossref, DataCite or the published file. [what it grounds, what it contributes, reference, link]
const OWN = [
  [{ es: 'Planteamiento', en: 'Approach' }, { es: 'Qué separa un análisis riguroso de la «bibliometría pop» y qué pasos seguir. De aquí sale el lema «con cabeza».', en: 'What separates a rigorous analysis from "pop bibliometrics" and which steps to follow. The source of the "thoughtful" motto.' }, { es: 'Arroyo-Machado, W. (2026). Bibliometría con cabeza: análisis riguroso vs. bibliometría pop. Taller #YosigoUGR, 20 de febrero de 2026. HackMD.', en: 'Arroyo-Machado, W. (2026). Bibliometría con cabeza: análisis riguroso vs. bibliometría pop. #YosigoUGR workshop, 20 February 2026. HackMD.' }, 'https://hackmd.io/@Wences/bibliometria_pop'],
  [{ es: 'Análisis guiado', en: 'Guided analysis' }, { es: 'Fases de planificación, diseño e interpretación, con los errores habituales de cada una.', en: 'Planning, design and interpretation stages, with the usual mistakes in each.' }, { es: 'Arroyo-Machado, W. (2021). Cómo no hacer un análisis bibliométrico. Curso #YoSigoPublicando, 29 de octubre de 2021. Zenodo.', en: 'Arroyo-Machado, W. (2021). Cómo no hacer un análisis bibliométrico. #YoSigoPublicando course, 29 October 2021. Zenodo.' }, 'https://doi.org/10.5281/zenodo.5624316'],
  [{ es: 'Menos es más', en: 'Less is more' }, { es: 'Pocos indicadores, elegidos con criterio, bien interpretados y presentados con orden.', en: 'A few indicators, chosen with judgement, well interpreted and presented in an orderly way.' }, 'Arroyo-Machado, W. (2025). Minimalismo bibliométrico: contra el abuso y la banalización de las métricas. Anuario ThinkEPI, 19, e19a06.', 'https://doi.org/10.3145/thinkepi.2025.e19a06'],
  [{ es: 'Fuentes de datos', en: 'Data sources' }, { es: 'Criterios para elegir la fuente, recuperar los datos y combinar varias bases conociendo sus riesgos.', en: 'Criteria to choose the source, retrieve the data and combine several databases while knowing the risks.' }, { es: 'Arroyo-Machado, W. (2024). Fuentes bibliométricas: guía práctica de selección y uso. Editorial UOC. Borrador del manuscrito en Zenodo.', en: 'Arroyo-Machado, W. (2024). Fuentes bibliométricas: guía práctica de selección y uso. Editorial UOC. Draft of the manuscript on Zenodo.' }, 'https://doi.org/10.5281/zenodo.15873669'],
  [{ es: 'Cautelas con OpenAlex', en: 'OpenAlex cautions' }, { es: 'Qué aporta OpenAlex y qué debilidades arrastra por agregar sin filtro editorial.', en: 'What OpenAlex brings and the weaknesses it carries from aggregating without editorial filtering.' }, 'Torres-Salinas, D. y Arroyo-Machado, W. (2026). OpenAlex. Grandeza y cicatrices de un Frankenstein bibliográfico. Anuario ThinkEPI, 20, e20a12.', 'https://doi.org/10.3145/thinkepi.2026.e20a12'],
  // no link yet: the DOI printed on the article (10.3145/thinkepi.2026.e20a18) did not resolve when this was written
  [{ es: 'Problemas y limpieza', en: 'Problems and cleaning' }, { es: 'Qué problemas de los datos puede reparar quien analiza y cuáles solo cabe declarar.', en: 'Which data problems the analyst can repair and which can only be declared.' }, 'Arroyo-Machado, W. y Torres-Salinas, D. (2026). OpenAlex. Del kintsugi bibliográfico al control de daños. Anuario ThinkEPI, 20, e20a18.', null],
  [{ es: 'Herramientas', en: 'Tools' }, { es: 'Criterios de uso de las herramientas bibliométricas, con quien analiza al mando del proceso y de la configuración.', en: 'Criteria for using bibliometric tools, with the analyst in control of the process and the settings.' }, { es: 'Arroyo-Machado, W. (2025). Scientometric tools: Overview and examples. ESSS, Granada, 10 de septiembre de 2025. Zenodo.', en: 'Arroyo-Machado, W. (2025). Scientometric tools: Overview and examples. ESSS, Granada, 10 September 2025. Zenodo.' }, 'https://doi.org/10.5281/zenodo.17090921'],
  [{ es: 'Redes y comunidades', en: 'Networks and communities' }, { es: 'Redes y detección de comunidades para caracterizar grupos por los temas que les interesan.', en: 'Networks and community detection to characterise groups by the topics they care about.' }, 'Arroyo-Machado, W., Torres-Salinas, D. y Robinson-Garcia, N. (2021). Identifying and characterizing social media communities: a socio-semantic network approach to altmetrics. Scientometrics, 126(11), 9267–9289.', 'https://doi.org/10.1007/s11192-021-04167-8'],
];

// Everything else Bib-a-Viz builds on, credited in one place. [name, what it is used for, credit, link]
const CREDITS = [
  { head: { es: 'Paletas y color', en: 'Palettes and colour' }, items: [
    ['Viridis', { es: 'Degradado «Viridis».', en: '"Viridis" colour ramp.' }, 'Stéfan van der Walt, Nathaniel Smith & Eric Firing, para matplotlib (2015). CC0.', 'https://bids.github.io/colormap/'],
    ['Zissou', { es: 'Degradado «Zissou».', en: '"Zissou" colour ramp.' }, 'Paleta Zissou1 del paquete de R «wesanderson», de Karthik Ram y Hadley Wickham, inspirada en la película The Life Aquatic with Steve Zissou (Wes Anderson). MIT.', 'https://github.com/karthik/wesanderson'],
    ['Daltonismo', { es: 'Validación de la paleta propia de Bib-a-Viz.', en: 'Validation of Bib-a-Viz\'s own palette.' }, 'Machado, G. M., Oliveira, M. M. y Fernandes, L. A. F. (2009). A physiologically-based model for simulation of color vision deficiency. IEEE TVCG, 15(6), 1291–1298.', 'https://doi.org/10.1109/TVCG.2009.113'],
  ] },
  { head: { es: 'Disposición de las redes', en: 'Network layout' }, items: [
    ['VOS', { es: 'Disposición por defecto de los mapas.', en: 'Default layout of the maps.' }, 'van Eck, N. J., Waltman, L., Dekker, R. y van den Berg, J. (2010). A comparison of two techniques for bibliometric mapping: Multidimensional scaling and VOS. JASIST, 61(12), 2405–2416. | Waltman, L., van Eck, N. J. y Noyons, E. C. M. (2010). A unified approach to mapping and clustering of bibliometric networks. Journal of Informetrics, 4(4), 629–635.', 'https://doi.org/10.1002/asi.21421'],
    ['LinLog', { es: 'Disposición por modelo de energía.', en: 'Energy-model layout.' }, 'Noack, A. (2007). Energy models for graph clustering. Journal of Graph Algorithms and Applications, 11(2), 453–480. | Noack, A. (2009). Modularity clustering is force-directed layout. Physical Review E, 79, 026102.', 'https://doi.org/10.7155/jgaa.00154'],
    ['ForceAtlas2', { es: 'Disposición continua de fuerzas.', en: 'Continuous force-directed layout.' }, 'Jacomy, M., Venturini, T., Heymann, S. y Bastian, M. (2014). ForceAtlas2, a continuous graph layout algorithm for handy network visualization designed for the Gephi software. PLoS ONE, 9(6), e98679.', 'https://doi.org/10.1371/journal.pone.0098679'],
    ['Fruchterman–Reingold', { es: 'Disposición clásica de fuerzas.', en: 'Classic force-directed layout.' }, 'Fruchterman, T. M. J. y Reingold, E. M. (1991). Graph drawing by force-directed placement. Software: Practice and Experience, 21(11), 1129–1164.', 'https://doi.org/10.1002/spe.4380211102'],
    [{ es: 'Fuerza de asociación', en: 'Association strength' }, { es: 'Normalización de los enlaces.', en: 'Normalisation of links.' }, 'van Eck, N. J. y Waltman, L. (2009). How to normalize cooccurrence data? JASIST, 60(8), 1635–1651.', 'https://doi.org/10.1002/asi.21075'],
    [{ es: 'Recuento fraccionado', en: 'Fractional counting' }, { es: 'Peso de cada documento en las redes.', en: 'Weight of each document in networks.' }, 'Perianes-Rodriguez, A., Waltman, L. y van Eck, N. J. (2016). Constructing bibliometric networks: A comparison between full and fractional counting. Journal of Informetrics, 10(4), 1178–1195.', 'https://doi.org/10.1016/j.joi.2016.10.006'],
  ] },
  { head: { es: 'Clústeres de las redes', en: 'Network clusters' }, items: [
    ['Leiden', { es: 'Detección de clústeres (por defecto).', en: 'Cluster detection (default).' }, 'Traag, V. A., Waltman, L. y van Eck, N. J. (2019). From Louvain to Leiden: guaranteeing well-connected communities. Scientific Reports, 9, 5233.', 'https://doi.org/10.1038/s41598-019-41695-z'],
    ['Louvain', { es: 'Detección de clústeres (alternativa).', en: 'Cluster detection (alternative).' }, 'Blondel, V. D., Guillaume, J.-L., Lambiotte, R. y Lefebvre, E. (2008). Fast unfolding of communities in large networks. Journal of Statistical Mechanics: Theory and Experiment, P10008.', 'https://doi.org/10.1088/1742-5468/2008/10/P10008'],
    [{ es: 'Modularidad', en: 'Modularity' }, { es: 'Función optimizada y valor Q que se muestra.', en: 'Function optimised and the Q value shown.' }, 'Newman, M. E. J. y Girvan, M. (2004). Finding and evaluating community structure in networks. Physical Review E, 69, 026113. | Newman, M. E. J. (2004). Analysis of weighted networks. Physical Review E, 70, 056131.', 'https://doi.org/10.1103/PhysRevE.69.026113'],
    [{ es: 'Resolución', en: 'Resolution' }, { es: 'Parámetro que regula el tamaño de los clústeres, y por qué hace falta.', en: 'Parameter controlling cluster size, and why it is needed.' }, 'Reichardt, J. y Bornholdt, S. (2006). Statistical mechanics of community detection. Physical Review E, 74, 016110. | Fortunato, S. y Barthélemy, M. (2007). Resolution limit in community detection. PNAS, 104(1), 36–41.', 'https://doi.org/10.1103/PhysRevE.74.016110'],
  ] },
  { head: { es: 'Clústeres como unidad', en: 'Clusters as the unit' }, items: [
    [{ es: 'Centralidad y densidad', en: 'Centrality and density' }, { es: 'Indicadores de cada clúster y diagrama estratégico.', en: 'Indicators of each cluster and strategic diagram.' }, 'Callon, M., Courtial, J. P. y Laville, F. (1991). Co-word analysis as a tool for describing the network of interactions between basic and technological research: The case of polymer chemistry. Scientometrics, 22(1), 155-205. https://doi.org/10.1007/BF02019280'],
  ] },
  { head: { es: 'Poda de las redes', en: 'Network pruning' }, items: [
    ['Pathfinder', { es: 'Red PFNET(r = ∞, q = n − 1), que deja los caminos más fuertes.', en: 'PFNET(r = ∞, q = n − 1) network, which leaves the strongest paths.' }, 'Schvaneveldt, R. W., Durso, F. T. y Dearholt, D. W. (1989). Network structures in proximity data. Psychology of Learning and Motivation, 24, 249–284.', 'https://doi.org/10.1016/S0079-7421(08)60539-3'],
    ['MST-Pathfinder', { es: 'Algoritmo con el que se calcula.', en: 'Algorithm it is computed with.' }, 'Quirin, A., Cordón, O., Guerrero-Bote, V. P., Vargas-Quesada, B. y Moya-Anegón, F. (2008). A quick MST-based algorithm to obtain Pathfinder networks (∞, n − 1). JASIST, 59(12), 1912–1924.', 'https://doi.org/10.1002/asi.20904'],
  ] },
  { head: { es: 'Centralidad en las redes', en: 'Network centrality' }, items: [
    [{ es: 'Grado y fuerza', en: 'Degree and strength' }, { es: 'Número y peso de los enlaces.', en: 'Number and weight of links.' }, 'Freeman, L. C. (1978). Centrality in social networks: Conceptual clarification. Social Networks, 1(3), 215–239. | Barrat, A., Barthélemy, M., Pastor-Satorras, R. y Vespignani, A. (2004). The architecture of complex weighted networks. PNAS, 101(11), 3747–3752.', 'https://doi.org/10.1016/0378-8733(78)90021-7'],
    [{ es: 'Intermediación', en: 'Betweenness' }, { es: 'Medida y algoritmo de cálculo.', en: 'Measure and algorithm.' }, 'Freeman, L. C. (1977). A set of measures of centrality based on betweenness. Sociometry, 40(1), 35–41. | Brandes, U. (2001). A faster algorithm for betweenness centrality. Journal of Mathematical Sociology, 25(2), 163–177.', 'https://doi.org/10.1080/0022250X.2001.9990249'],
    [{ es: 'Cercanía armónica', en: 'Harmonic closeness' }, { es: 'Cercanía válida en redes no conexas.', en: 'Closeness that holds in disconnected networks.' }, 'Marchiori, M. y Latora, V. (2000). Harmony in the small-world. Physica A, 285(3–4), 539–546.', 'https://doi.org/10.1016/S0378-4371(00)00311-3'],
    [{ es: 'Vector propio', en: 'Eigenvector' }, { es: 'Centralidad de vector propio.', en: 'Eigenvector centrality.' }, 'Bonacich, P. (1972). Factoring and weighting approaches to status scores and clique identification. Journal of Mathematical Sociology, 2(1), 113–120.', 'https://doi.org/10.1080/0022250X.1972.9989806'],
  ] },
  { head: { es: 'Indicadores', en: 'Indicators' }, items: [
    [{ es: 'Autocitas (1)', en: 'Self-citations (1)' }, { es: 'Una cita es autocita cuando el documento que cita y el citado comparten algún autor, y se lee sobre el total de citas recibidas.', en: 'A citation is a self-citation when the citing and the cited document share an author, and it is read against the total citations received.' }, 'Aksnes, D. W. (2003). A macro study of self-citation. Scientometrics, 56(2), 235–246.', 'https://doi.org/10.1023/A:1021919228368'],
    [{ es: 'Autocitas (2)', en: 'Self-citations (2)' }, { es: 'El papel de la autocita de autor en la comunicación científica y cómo leerla.', en: 'The role of author self-citation in scientific communication and how to read it.' }, 'Glänzel, W., Thijs, B. y Schlemmer, B. (2004). A bibliometric approach to the role of author self-citations in scientific communication. Scientometrics, 59(1), 63–77.', 'https://doi.org/10.1023/B:SCIE.0000013299.38210.74'],
    [{ es: 'Dimensiones', en: 'Dimensions' }, { es: 'Producción, impacto científico, colaboración, impacto social, acceso abierto y liderazgo, con las que se ordenan los indicadores.', en: 'Output, scientific impact, collaboration, societal impact, open access and leadership, used to arrange the indicators.' }, { es: 'Arroyo-Machado, W. (2024). Fuentes bibliométricas: guía práctica de selección y uso. Editorial UOC. Borrador del manuscrito en Zenodo.', en: 'Arroyo-Machado, W. (2024). Fuentes bibliométricas: guía práctica de selección y uso. Editorial UOC. Draft of the manuscript on Zenodo.' }, 'https://doi.org/10.5281/zenodo.15873669'],
  ] },
  { head: { es: 'Análisis de género', en: 'Gender analysis' }, items: [
    ['WGND 2.0', { es: 'Diccionario de nombres con el que se infiere el género; va incluido en la aplicación.', en: 'Name dictionary used to infer gender; it ships with the application.' }, 'Raffo, J. (2021). WGND 2.0. Harvard Dataverse (OMPI/WIPO). CC0 1.0. Descrito en Lax Martínez, G., Saenz de Juano-i-Ribes, H., Yin, D., Le Feuvre, B., Hamdan-Livramento, I., Saito, K. y Raffo, J. (2021). Expanding the World Gender-Name Dictionary: WGND 2.0. WIPO Economic Research Working Paper n.º 64.', 'https://doi.org/10.7910/DVN/MSEGSJ'],
    ['genderize.io', { es: 'Respaldo opcional para los nombres que el diccionario no resuelve.', en: 'Optional fallback for the names the dictionary cannot resolve.' }, 'Demografix ApS.', 'https://genderize.io'],
    [{ es: 'Indicadores', en: 'Indicators' }, { es: 'Porcentaje de autorías de mujeres y de género sin determinar.', en: 'Share of authorships by women and of undetermined gender.' }, { es: 'Siguen los indicadores de género PA(F|MF) y PA(unknown) del CWTS Leiden Ranking, con un umbral de confianza de 0,90.', en: 'They follow the PA(F|MF) and PA(unknown) gender indicators of the CWTS Leiden Ranking, with a confidence threshold of 0.90.' }, 'https://www.leidenranking.com/information/indicators'],
    [{ es: 'Colores', en: 'Colours' }, { es: 'Violeta y verde en lugar de rosa y azul.', en: 'Violet and green instead of pink and blue.' }, 'Muth, L. C. (2018). An alternative to pink & blue: Colors for gender data. Datawrapper Blog. La pareja violeta-verde procede de los colores del sufragismo británico, que The Telegraph adoptó para sus gráficos de género.', 'https://blog.datawrapper.de/gendercolor/'],
    [{ es: 'Cautelas (1)', en: 'Cautions (1)' }, { es: 'Cómo plantear un análisis de género sobre datos bibliográficos.', en: 'How to approach a gender analysis of bibliographic data.' }, 'Mihaljević, H., Tullney, M., Santamaría, L. y Steinfeldt, C. (2019). Reflections on gender analyses of bibliographic corpora. Frontiers in Big Data, 2, 29.', 'https://doi.org/10.3389/fdata.2019.00029'],
    [{ es: 'Cautelas (2)', en: 'Cautions (2)' }, { es: 'Fiabilidad de la inferencia de género por nombre.', en: 'Reliability of name-based gender inference.' }, 'Santamaría, L. y Mihaljević, H. (2018). Comparison and benchmark of name-to-gender inference services. PeerJ Computer Science, 4, e156.', 'https://doi.org/10.7717/peerj-cs.156'],
    [{ es: 'Cautelas (3)', en: 'Cautions (3)' }, { es: 'A quién afectan más los errores de la inferencia.', en: 'Who is most affected by inference errors.' }, 'Lockhart, J. W., King, M. M. y Munsch, C. (2023). Name-based demographic inference and the unequal distribution of misrecognition. Nature Human Behaviour, 7, 1084–1095.', 'https://doi.org/10.1038/s41562-023-01587-9'],
  ] },
  { head: { es: 'Uso responsable', en: 'Responsible use' }, items: [
    ['DORA', { es: 'Recomendaciones sobre el uso de indicadores en la evaluación, que orientan qué ofrece Bib-a-Viz y qué no.', en: 'Recommendations on the use of metrics in assessment, which guide what Bib-a-Viz offers and what it does not.' }, SOURCES.dora.title + '.', SOURCES.dora.url],
    ['CoARA', { es: 'Compromisos de reforma de la evaluación, entre ellos abandonar los usos inadecuados del factor de impacto y del índice h.', en: 'Commitments to reform assessment, among them abandoning inappropriate uses of the impact factor and the h-index.' }, SOURCES.coara.title + '.', SOURCES.coara.url],
  ] },
  { head: { es: 'Datos y servicios abiertos', en: 'Open data and services' }, items: [
    ['OpenAlex', { es: 'Búsqueda y enriquecimiento de registros.', en: 'Search and enrichment of records.' }, 'Priem, J., Piwowar, H. y Orr, R. (2022). OpenAlex: A fully-open index of scholarly works, authors, venues, institutions, and concepts. arXiv:2205.01833. Datos CC0.', 'https://openalex.org'],
    ['ROR', { es: 'Identificación y ubicación de instituciones.', en: 'Identification and location of institutions.' }, 'Research Organization Registry. Datos CC0.', 'https://ror.org'],
    ['OpenStreetMap', { es: 'Geolocalización de respaldo (Nominatim).', en: 'Fallback geocoding (Nominatim).' }, '© Colaboradores de OpenStreetMap. ODbL.', 'https://www.openstreetmap.org/copyright'],
    ['Natural Earth', { es: 'Cartografía de los mapas.', en: 'Cartography of the maps.' }, 'Natural Earth, vía world-atlas (Mike Bostock). Dominio público.', 'https://www.naturalearthdata.com'],
    ['world-countries', { es: 'Nombres y códigos de países.', en: 'Country names and codes.' }, 'Mohammed Le Doze. ODbL.', 'https://github.com/mledoze/countries'],
  ] },
  { head: { es: 'Software', en: 'Software' }, items: [
    ['Source Serif 4', { es: 'Tipografía de los títulos, incluida en la aplicación.', en: 'Typeface of the titles, bundled with the app.' }, 'Grießhammer, F. (2014-2023). Source Serif 4 (versión 4.005). Adobe. Licencia SIL Open Font License 1.1. https://github.com/adobe-fonts/source-serif'],
    ['D3', { es: 'Escalas, formas y proyecciones de los gráficos.', en: 'Scales, shapes and projections of the charts.' }, 'Bostock, M., Ogievetsky, V. y Heer, J. (2011). D³: Data-Driven Documents. IEEE TVCG, 17(12), 2301–2309. ISC.', 'https://d3js.org'],
    ['TopoJSON', { es: 'Lectura de la cartografía.', en: 'Reading of the cartography.' }, 'Mike Bostock. ISC.', 'https://github.com/topojson/topojson-client'],
    ['Preact | htm', { es: 'Interfaz.', en: 'Interface.' }, 'Jason Miller y colaboradores. MIT / Apache-2.0.', 'https://preactjs.com'],
    ['Electron', { es: 'Aplicación de escritorio.', en: 'Desktop application.' }, 'OpenJS Foundation y colaboradores. MIT.', 'https://www.electronjs.org'],
  ] },
];
const tx = (v) => (typeof v === 'string' ? v : L(v.es, v.en));
const CITE_YEAR = 2026;
const REPO = 'https://github.com/Wences91/bibaviz';
/** The suggested reference, as [before the title, title, after the title] so the title can go in italics. */
const citation = () => ['Arroyo-Machado, W. (' + CITE_YEAR + '). ', 'Bib-a-Viz', ' (' + L('versión', 'Version') + ' ' + appVersion + ') [' + L('Software', 'Computer software') + ']. EC3metrics.'];

const Credits = ({ items }) => html`<dl class="credits">${items.map(([name, use, credit, url]) => html`<dt>${url ? html`<a onClick=${() => openExternal(url)}>${tx(name)}</a>` : tx(name)}</dt><dd>${tx(use)} <span class="faint">${tx(credit)}</span></dd>`)}</dl>`;

export function AboutModal() {
  const link = (url, text) => html`<a onClick=${() => openExternal(url)}>${text}</a>`;
  const cite = citation();
  // one section per matter, all folded: the list of titles is the index
  const Sect = ({ title, icon, children }) => html`<${Acc} cls="big" title=${title} icon=${icon}>${children}<//>`;
  return html`<${Modal} size="wide" title=${html`<span class="row"><${Logo} size=${26} /> <${Wordmark} /> <${BetaBadge} still /></span>`} subtitle=${L('Versión', 'Version') + ' ' + appVersion}>
    <div class="row" style="gap:16px;align-items:center;margin-bottom:14px">
      <a class="ec3" onClick=${() => openExternal('https://ec3metrics.com')} title="ec3metrics.com"><img src=${asset('img/ec3metrics.png')} alt="EC3metrics" height="34" /></a>
      <div class="small muted">${L('Una aplicación de ', 'An app by ')}${link('https://ec3metrics.com', 'EC3metrics')}.</div>
    </div>
    <p class="muted" style="margin-bottom:16px">${L('Herramienta de código abierto para procesar datos bibliográficos y construir visualizaciones bibliométricas de forma guiada, visual y transparente.', 'Open-source tool to process bibliographic data and build bibliometric visualisations in a guided, visual and transparent way.')}</p>
    <div class="sects">
      <${Sect} title=${L('Fase beta y contacto', 'Beta phase and contact')} icon="alert"><${BetaText} /><//>
      <${Sect} title=${L('Autoría y uso de IA', 'Authorship and use of AI')} icon="user"><div class="prose">
        <p>${L('Bib-a-Viz ha sido ideada por Wenceslao Arroyo-Machado, que ha guiado su elaboración mediante Claude (modelo Fable 5.2, de Anthropic). El diseño, los criterios metodológicos y las decisiones son del autor; el código ha sido generado con IA bajo su dirección y revisión.', 'Bib-a-Viz was conceived by Wenceslao Arroyo-Machado, who guided its development using Claude (Fable 5.2 model, by Anthropic). The design, methodological criteria and decisions are the author\'s; the code was generated with AI under his direction and review.')}</p></div><//>
      <${Sect} title=${L('Licencia y código fuente', 'Licence and source code')} icon="scale"><div class="prose">
        <p>${L('Código bajo licencia MIT. Guías, textos de ayuda, ilustraciones y paleta propia bajo', 'Code under the MIT licence. Guides, help texts, illustrations and own palette under')} ${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}.</p>
        <p>${L('El código y el lugar donde avisar de un error o proponer una mejora están en', 'The code and the place to report a bug or suggest an improvement are at')} ${link(REPO, 'github.com/Wences91/bibaviz')}.</p></div><//>
      <${Sect} title=${L('Uso responsable', 'Responsible use')} icon="compass"><div class="prose">
        <p>${L('Diseñada conforme a', 'Designed in line with')} <${Brand} id="dora" /> ${L('y', 'and')} <${Brand} id="coara" />. ${L('No ofrece métricas de revista ni índice h, avisa cuando una figura compara personas o citas en bruto y acompaña cada figura exportada con una ficha de método. Es una declaración de diseño, no una adhesión ni una certificación.', 'It offers no journal metrics and no h-index, warns when a figure compares people or raw citations, and adds a method note to every exported figure. This is a statement of design, not a signature or a certificate.')} <a onClick=${openResponsible}>${L('Ver la declaración punto por punto', 'See the statement point by point')}</a>.</p></div><//>
      <${Sect} title=${L('Privacidad', 'Privacy')} icon="eye"><div class="prose">
        <p>${L('Tus archivos se procesan en tu ordenador. Solo si usas la recuperación o el enriquecimiento con APIs se consultan OpenAlex, ROR u OpenStreetMap, y únicamente con los términos, identificadores o nombres necesarios. La inferencia de género se hace en tu ordenador con un diccionario incluido; solo si activas el respaldo de genderize.io se le envían nombres de pila sin apellidos.', 'Your files are processed on your computer. Only when you use API retrieval or enrichment are OpenAlex, ROR or OpenStreetMap queried, and only with the terms, identifiers or names required. Gender inference runs on your computer with a bundled dictionary; only if you switch on the genderize.io fallback are given names, without surnames, sent to it.')}</p></div><//>
      <${Sect} title=${L('Cómo citar', 'How to cite')} icon="quote">
        <p class="small muted" style="margin:0 0 10px">${L('Si usas Bib-a-Viz en un trabajo, cita la aplicación con la versión que hayas empleado. Los métodos y recursos de terceros se citan aparte, con las referencias de los dos apartados siguientes.', 'If you use Bib-a-Viz in your work, cite the application with the version you used. Third-party methods and resources are cited separately, with the references in the two sections that follow.')}</p>
        <div class="cite"><span class="grow">${cite[0]}<i>${cite[1]}</i>${cite[2]}</span><button class="btn sm" onClick=${() => copyText(cite.join(''), L('Cita copiada', 'Citation copied'))}>${L('Copiar', 'Copy')}</button></div><//>
      <${Sect} title=${L('Trabajos en los que se basa', 'Works it builds on')} icon="book">
        <p class="small muted" style="margin:0 0 14px">${L('Bib-a-Viz nace de los cursos, notas y publicaciones de su autor sobre cómo plantear y hacer un análisis bibliométrico. De ellos proceden el análisis guiado, los avisos sobre los datos y los consejos de cada visualización.', 'Bib-a-Viz grows out of its author\'s courses, notes and publications on how to plan and carry out a bibliometric analysis. The guided analysis, the data warnings and the tips for each visualisation come from them.')}</p>
        <${Credits} items=${OWN} /><//>
      <${Sect} title=${L('Agradecimientos y recursos utilizados', 'Acknowledgements and resources used')} icon="layers">
        <p class="small muted" style="margin:0 0 4px">${L('Bib-a-Viz se apoya en el trabajo de otras personas. Si usas en una publicación una figura con estas paletas o métodos, cítalos.', 'Bib-a-Viz builds on other people\'s work. If you use a figure with these palettes or methods in a publication, cite them.')}</p>
        ${CREDITS.map((g) => html`<h4 style="margin:16px 0 8px">${tx(g.head)}</h4>
          <${Credits} items=${g.items} />`)}<//>
    </div>
    <div class="sp-16"></div>
  <//>`;
}
