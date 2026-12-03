// Guided analysis: start from what you want to know. Four steps — purpose, data, review,
// visualisation — each asked one question at a time and closed with a summary of what was
// decided. A bar under the top bar shows every question, the ones answered and the ones left.
// It opens with a quick notice on what a tool like this does not give, and nothing in it
// judges what the analysis is for. The advice follows the reading list of the project
// (rigorous vs "pop" bibliometrics, selection of sources, how not to do a bibliometric analysis).
import { html, useState, useMemo, useEffect, useRef } from '../core/ui.js';
import { fmt } from '../core/util.js';
import { state, setState, openModal, closeModal, toast } from '../core/store.js';
import { openExternal, saveFile } from '../core/platform.js';
import { L, tx } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { touchMeta, yearRange, dbsPresent } from '../data/workspace.js';
import { DBS } from '../data/schema.js';
import { TYPES, profile, availability, coverageOf, newView, blankView } from '../viz/catalog.js';
import { Choice, Note, Modal, Switch, copyText } from './components.js';
import { Brand } from './brands.js';
import { Stage, Trail, Recap, StageNav } from './flow.js';
import { Art } from './art.js';
import { openSearch, openHowTo } from './importflow.js';
import { DataStep, ReviewStep } from './quick.js';
import { NewVizTab, VizTab } from './viztab.js';
import { createView } from './refsmodal.js';
import { GenderCard } from './enrichpanel.js';
import { NOTICE } from '../data/responsible.js';
import { topicConcepts, topicLanguage, searchStrategy, synonymsPrompt, recommendSources, otherSources, DOC_KINDS, AREAS, SOURCE_WHY, OTHER_SOURCES } from '../data/strategy.js';

const GOALS = {
  evolution: { art: 'trend', tint: 'tint-teal', families: ['trend'],
    label: { es: 'Cómo ha evolucionado', en: 'How it has evolved' },
    desc: { es: 'El desarrollo de un tema, un campo o un conjunto de publicaciones a lo largo del tiempo.', en: 'The development of a topic, a field or a set of publications over time.' },
    ask: { es: '¿Cómo ha cambiado el peso de X dentro del campo en la última década?', en: 'How has the weight of X within the field changed over the last decade?' },
    views: [
      ['timeLine', { es: 'Compara trayectorias y es la mejor opción para ver ritmos de crecimiento e indicadores relativos.', en: 'Compares trajectories and is the best option to see growth paces and relative indicators.' }, (v) => { v.enc.split = null; }],
      ['timeBars', { es: 'El volumen año a año y su composición (por tipo, acceso abierto o país).', en: 'Year-by-year volume and its composition (by type, open access or country).' }, (v) => { v.enc.split = 'types'; }],
      ['timeHeat', { es: 'Muchos elementos a la vez, para ver qué temas o revistas ganan y pierden actividad.', en: 'Many items at once, to see which topics or journals gain and lose activity.' }, null],
    ] },
  actors: { art: 'compare', tint: 'tint-coral', families: ['compare', 'table'],
    label: { es: 'Quién destaca y cómo se comparan', en: 'Who stands out and how they compare' },
    desc: { es: 'Autores, instituciones, países o revistas, enfrentados por producción e impacto.', en: 'Authors, institutions, countries or journals, compared on output and impact.' },
    ask: { es: '¿Qué instituciones combinan mayor producción con mayor impacto relativo?', en: 'Which institutions combine the highest output with the highest relative impact?' },
    views: [
      ['scatter', { es: 'Enfrenta volumen e impacto por documento y muestra perfiles, no solo quién es más grande.', en: 'Sets volume against impact per document and shows profiles, not just who is bigger.' }, (v) => { v.enc = { x: 'docs', y: 'cpd', size: 'cites', color: null }; v.opts.refLines = [{ axis: 'x', kind: 'median' }, { axis: 'y', kind: 'median' }]; v.opts.minDocs = 2; }],
      ['tableRank', { es: 'Varios indicadores por fila, la forma más completa de presentar un ranking.', en: 'Several indicators per row, the most complete way to present a ranking.' }, null],
      ['lollipop', { es: 'Un ranking limpio de un solo indicador, con la media como referencia.', en: 'A clean ranking on one indicator, with the mean as reference.' }, (v) => { v.opts.refLines = [{ axis: 'x', kind: 'mean' }]; }],
    ] },
  topics: { art: 'netCooc', tint: 'tint-violet', families: ['network', 'trend'],
    label: { es: 'De qué se habla', en: 'What it is about' },
    desc: { es: 'La estructura temática, es decir, qué temas existen, cómo se relacionan y cuáles emergen.', en: 'The thematic structure, that is, which topics exist, how they relate and which are emerging.' },
    ask: { es: '¿En qué líneas temáticas se organiza la investigación sobre X y cuáles son recientes?', en: 'Which thematic lines structure the research on X, and which are recent?' },
    views: [
      ['netCooc', { es: 'El mapa temático, con las palabras clave agrupadas en clústeres según aparecen juntas.', en: 'The thematic map, with keywords grouped into clusters by how they appear together.' }, null],
      ['timeHeat', { es: 'La evolución de las palabras clave más frecuentes, año a año.', en: 'The evolution of the most frequent keywords, year by year.' }, (v) => { v.enc.split = 'keywords'; }],
      ['treemap', { es: 'El peso de cada área o categoría sobre el conjunto.', en: 'The weight of each area or category in the dataset.' }, null],
    ] },
  collaboration: { art: 'netCollab', tint: 'tint-blue', families: ['network', 'map'],
    label: { es: 'Quién colabora con quién', en: 'Who collaborates with whom' },
    desc: { es: 'Redes de coautoría entre personas, instituciones o países.', en: 'Co-authorship networks among people, institutions or countries.' },
    ask: { es: '¿Qué grupos de instituciones vertebran la colaboración y quién hace de puente?', en: 'Which groups of institutions structure collaboration, and who bridges them?' },
    views: [
      ['netCollab', { es: 'La red de coautoría, con los grupos estables de colaboración y los actores que los conectan.', en: 'The co-authorship network, with stable collaboration groups and the actors connecting them.' }, null],
      ['mapFlows', { es: 'La colaboración entre países sobre el mapa.', en: 'Collaboration between countries on the map.' }, null],
      ['heatmap', { es: 'Qué países o instituciones trabajan en qué áreas.', en: 'Which countries or institutions work in which areas.' }, null],
    ] },
  foundations: { art: 'netCocit', tint: 'tint-ochre', families: ['network'],
    label: { es: 'Cuáles son las referencias', en: 'What the references are' },
    desc: { es: 'Los trabajos, autores y revistas en los que se apoya el campo, y sus frentes actuales.', en: 'The works, authors and journals the field builds on, and its current fronts.' },
    ask: { es: '¿Sobre qué tradiciones intelectuales se construye la investigación en X?', en: 'Which intellectual traditions does research on X build upon?' },
    views: [
      ['netCocit', { es: 'La base intelectual. Las referencias que se citan juntas forman escuelas.', en: 'The intellectual base. References cited together form schools.' }, null],
      ['netCoupling', { es: 'Los frentes actuales, formados por documentos que comparten referencias.', en: 'The current fronts, made of documents sharing references.' }, null],
      ['netCitation', { es: 'El linaje interno, es decir, qué trabajos del conjunto citan a cuáles.', en: 'The internal lineage, that is, which works in the dataset cite which.' }, null],
    ] },
  gender: { art: 'pictogram', tint: 'tint-violet', families: ['distribution', 'trend', 'compare'], needs: 'gender',
    label: { es: 'Cuántas mujeres y hombres firman', en: 'How many women and men sign' },
    desc: { es: 'La participación de mujeres y hombres en la autoría, su evolución y sus diferencias entre países, áreas o posiciones de firma (género inferido por nombre).', en: 'The participation of women and men in authorship, its evolution and its differences across countries, areas or author positions (gender inferred from names).' },
    ask: { es: '¿En qué medida ha cambiado la participación de las mujeres en la autoría de X, y en qué posiciones de firma?', en: 'To what extent has women\'s participation in the authorship of X changed, and in which author positions?' },
    views: [
      ['pictogram', { es: 'De cada cien autores, cuántas son mujeres, cuántos hombres y cuántos quedan sin determinar.', en: 'Out of every hundred authors, how many are women, how many men and how many stay undetermined.' }, (v) => { v.level = 'authors'; v.enc.color = 'gender'; }],
      ['timeLine', { es: 'La evolución del porcentaje de autorías de mujeres, año a año.', en: 'The evolution of the share of authorships by women, year by year.' }, (v) => { v.enc.y = 'wShare'; v.enc.split = null; v.opts.zero = true; }],
      ['barShare', { es: 'La composición por género comparada entre países, áreas o tipos de documento.', en: 'Composition by gender compared across countries, areas or document types.' }, (v, p) => { v.level = 'gender'; v.enc.split = p.countries > 0.05 ? 'countries' : 'types'; }],
    ] },
  describe: { art: 'tableRank', tint: 'tint-paper', families: ['table', 'compare', 'distribution'],
    label: { es: 'Describir los datos', en: 'Describe the data' },
    desc: { es: 'Una tabla con quién publica, dónde y cuánto, para conocer el conjunto antes de preguntarle nada más.', en: 'A table with who publishes, where and how much, to get to know the dataset before asking anything else of it.' },
    ask: { es: '¿Qué instituciones, revistas y países reúne la producción sobre X?', en: 'Which institutions, journals and countries does the output on X bring together?' },
    views: [
      ['tableRank', { es: 'Una fila por autor, institución, país o revista y una columna por indicador, la forma más completa de describir.', en: 'A row per author, institution, country or journal and a column per indicator, the most complete way to describe.' }, null],
      ['barRank', { es: 'Los primeros de un solo indicador, cuando basta con una cifra por elemento.', en: 'The top of a single indicator, when one number per item is enough.' }, null],
      ['treemap', { es: 'Cómo se reparte el conjunto entre áreas, tipos o fuentes.', en: 'How the dataset is spread across areas, types or sources.' }, null],
    ] },
  geography: { art: 'map', tint: 'tint-green', families: ['map'],
    label: { es: 'Dónde se investiga', en: 'Where research happens' },
    desc: { es: 'La distribución geográfica de la producción, el impacto y la colaboración.', en: 'The geographic distribution of output, impact and collaboration.' },
    ask: { es: '¿Qué regiones concentran la investigación en X y cuáles dependen de la colaboración internacional?', en: 'Which regions concentrate research on X, and which rely on international collaboration?' },
    views: [
      ['mapBubbles', { es: 'Volumen por país sin el sesgo del tamaño del territorio; el color admite un indicador relativo.', en: 'Volume per country without the land-area bias; colour can carry a relative indicator.' }, (v) => { v.enc = { size: 'docs', color: 'intl' }; }],
      ['mapChoro', { es: 'Cada país coloreado por un indicador, la lectura más inmediata.', en: 'Each country shaded by an indicator, the most immediate reading.' }, null],
      ['mapFlows', { es: 'Entre qué países se colabora.', en: 'Which countries collaborate.' }, null],
    ] },
};

const cut = (t, n = 90) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);
const AREA_IDS = Object.keys(AREAS);
const needOf = (ws) => (ws.flags.need && typeof ws.flags.need === 'object' ? ws.flags.need : {}); // sessions before 0.3.0 kept a single word here
const answeredNeed = (need) => !!need.doc && need.exhaustive != null;

/* ---------- the notice that opens a guided analysis ---------- */
const PAUSE = 3; // seconds it stays open before it can be closed
/** A quick warning, read in a moment. It cannot be closed for a few seconds, so that it is read. */
function GuidedNotice() {
  const [left, setLeft] = useState(PAUSE); const ready = useRef(false);
  useEffect(() => { if (left <= 0) { ready.current = true; return undefined; } const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);
  const close = () => { if (ready.current) closeModal(); };
  return html`<${Modal} size="slim" title=${L('Antes de empezar', 'Before you start')} onClose=${close}
      footer=${html`<div class="grow"><div class="progress" style="max-width:150px"><i style=${`width:${(1 - left / PAUSE) * 100}%;transition:width 1s linear`}></i></div></div>
        <button class="btn primary lg" disabled=${left > 0} onClick=${close}>${left > 0 ? L(`Léelo un momento (${left})`, `Take a moment to read it (${left})`) : L('Entendido, empezar', 'Understood, start')}</button>`}>
    <p class="notice-lead">${tx(NOTICE.lead)}</p>
    <div class="notice-points">${NOTICE.points.map((p, i) => html`<div key=${i}><b>${tx(p.title)}</b><span>${tx(p.text)}</span></div>`)}</div>
    <p class="small muted" style="margin:14px 0 4px">${tx(NOTICE.close)}</p>
  <//>`;
}
/** Shows the notice. It opens every time a guided analysis starts. */
export const openGuidedNotice = () => openModal(() => html`<${GuidedNotice} />`);

/* ---------- every question, in order, and the bar that shows them ---------- */
// [main step, question within it, name]. The main steps are the ones of the top bar.
const PATH = [
  [0, 0, { es: 'Objetivo', en: 'Goal' }],
  [0, 1, { es: 'Tema', en: 'Topic' }],
  [0, 2, { es: 'Propósito', en: 'Purpose' }],
  [1, 0, { es: 'Fuentes', en: 'Sources' }],
  [1, 1, { es: 'Búsqueda', en: 'Search' }],
  [1, 2, { es: 'Archivos', en: 'Files' }],
  [1, 3, { es: 'Datos', en: 'Data' }],
  [2, 0, { es: 'Revisión', en: 'Review' }],
  [3, 0, { es: 'Figura', en: 'Figure' }],
];
/** How far the analysis has got: the questions answered, the one being asked and the ones left. */
function Progress({ at, canGo, go, children }) {
  return html`<div class="gprog" data-help="guided-progress">
    <div class="gprog-n" title=${L('Preguntas del análisis guiado', 'Questions of the guided analysis')}><b class="num">${at + 1}</b><span>${L('de', 'of')} ${PATH.length}</span></div>
    <ol class="gprog-steps">${PATH.map(([, , label], i) => { const can = canGo(i); return html`<li key=${i} class=${(i < at ? 'done' : i === at ? 'on' : 'todo') + (can ? ' can' : '')} onClick=${() => can && go(i)}
      title=${i < at ? L('Hecho. Clic para volver', 'Done. Click to go back') : i === at ? L('Estás aquí', 'You are here') : L('Pendiente', 'To do')}><i></i><span>${i < at && html`<${Icon} name="check" size=${11} />`}${tx(label)}</span></li>`; })}</ol>
    ${children}
  </div>`;
}

/* ---------- the topic, its concepts and a first search strategy ---------- */
const QUERY_HINT = {
  wos: { es: 'En la búsqueda avanzada. TS busca en título, resumen y palabras clave.', en: 'In the advanced search. TS looks in title, abstract and keywords.' },
  scopus: { es: 'En la búsqueda avanzada.', en: 'In the advanced search.' },
  openalex: { es: 'En su buscador, con el enlace directo, o desde aquí en el paso de datos.', en: 'In its search box, with the direct link, or from here at the data step.' },
};
/** The query for each database, each on a line with a button to copy it. OpenAlex also takes it as a link. */
function Queries({ strategy, dbs = ['wos', 'scopus', 'openalex'] }) {
  return html`<div class="queries left">${dbs.map((d) => html`<div class="query" key=${d}>
    <div><div style="font-size:14px"><${Brand} id=${d} /></div><div class="tiny faint">${tx(QUERY_HINT[d])}</div></div>
    <code>${strategy[d]}</code>
    <div class="row" style="gap:6px">${d === 'openalex' && html`<button class="btn sm" onClick=${() => openExternal(strategy.openalexUrl)} title=${L('Abre esta consulta en la web de OpenAlex', 'Opens this query on the OpenAlex website')}><${Icon} name="external" size=${14} /> ${L('Abrir', 'Open')}</button>`}
      <button class="btn sm" onClick=${() => copyText(strategy[d], L('Consulta copiada', 'Query copied'))}><${Icon} name="copy" size=${14} /> ${L('Copiar', 'Copy')}</button></div></div>`)}</div>`;
}
function TopicStep({ ws, goal, trail, onBack, onNext }) {
  const [text, setText] = useState(ws.question || ''); const [, bump] = useState(0);
  const groups = ws.flags.concepts || [];
  const save = (list, byHand = true) => { ws.flags.concepts = list.filter((g) => g.length); if (byHand) ws.flags.conceptsEdited = true; touchMeta(ws); bump((x) => x + 1); };
  // while the concepts have not been touched by hand, they follow what is written
  const onText = (v) => { setText(v); ws.question = v; if (!ws.flags.conceptsEdited) ws.flags.concepts = topicConcepts(v).map((c) => [c]); touchMeta(ws); };
  const again = () => { ws.flags.conceptsEdited = false; save(topicConcepts(text).map((c) => [c]), false); };
  const addTerm = (i, e) => { if (e.key !== 'Enter') return; e.preventDefault(); const v = e.target.value.split(/[,;]/).map((x) => x.trim()).filter(Boolean); if (!v.length) return; e.target.value = ''; save(groups.map((g, j) => (j === i ? [...new Set([...g, ...v])] : g))); };
  const addConcept = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const v = e.target.value.trim(); if (!v) return; e.target.value = ''; save([...groups, [v]]); };
  const strategy = searchStrategy(groups);
  const other = topicLanguage(text) === 'other';
  return html`<${Stage} wide trail=${trail} title=${L('¿Sobre qué tema?', 'On which topic?')}
      text=${L('Descríbelo en una o dos frases, con tus palabras. De ahí salen los conceptos que buscar y una primera estrategia para cada base de datos.', 'Describe it in a sentence or two, in your own words. The concepts to search for and a first strategy for each database come out of it.')}>
    <div style="max-width:760px;margin-left:auto;margin-right:auto">
      <textarea class="input ask-input" rows="2" placeholder=${L('P. ej. ', 'E.g. ') + tx(goal.ask)} value=${text} onInput=${(e) => onText(e.target.value)}></textarea>
      ${text.trim().length > 3 && html`<div class="left" style="margin-top:10px">${other
        ? html`<${Note} kind="warn" icon="globe"><b>${L('Añade los términos en inglés.', 'Add the terms in English.')}</b> ${L('Lo has descrito en otra lengua, y la mayoría de las publicaciones están indexadas en inglés. Pon junto a cada concepto su forma en inglés o recuperarás muy poco.', 'You have described it in another language, and most publications are indexed in English. Put next to each concept its English form or you will retrieve very little.')}<//>`
        : html`<p class="small muted"><${Icon} name="globe" size=${13} /> ${L('Recuerda que la mayoría de las publicaciones están indexadas en inglés. Incluye los términos en inglés aunque tu tema se publique también en otras lenguas.', 'Remember that most publications are indexed in English. Include the terms in English even if your topic is also published in other languages.')}</p>`}</div>`}
      ${(groups.length > 0 || text.trim().length > 3) && html`<div class="left" style="margin-top:22px">
        <div class="row"><h3 class="grow">${L('Conceptos', 'Concepts')}</h3>${ws.flags.conceptsEdited && html`<a class="small" onClick=${again}>${L('Volver a detectarlos en el texto', 'Detect them in the text again')}</a>`}</div>
        <p class="small muted" style="margin:3px 0 6px">${L('Cada fila es un concepto. Añade a cada uno sus sinónimos, sus siglas y su forma en inglés. Dentro de una fila los términos se alternan (OR) y las filas se combinan entre sí (AND).', 'Each row is a concept. Add to each one its synonyms, its acronyms and its form in English. Within a row the terms are alternatives (OR) and the rows are combined with each other (AND).')}</p>
        ${groups.map((g, i) => html`<div class="concept" key=${i + g[0]}><span class="num">${i + 1}</span>
          ${g.map((t, k) => html`<span class=${'term' + (k === 0 ? ' lead' : '')} key=${t}>${t}<a onClick=${() => save(groups.map((x, j) => (j === i ? x.filter((y) => y !== t) : x)))} aria-label=${L('Quitar', 'Remove')}><${Icon} name="x" size=${12} /></a></span>`)}
          <input class="term-add" placeholder=${L('sinónimo, sigla o traducción', 'synonym, acronym or translation')} onKeyDown=${(e) => addTerm(i, e)} />
          <span class="grow"></span><a class="tiny faint" onClick=${() => save(groups.filter((x, j) => j !== i))}>${L('Quitar concepto', 'Remove concept')}</a></div>`)}
        <div class="concept" style="border-bottom:0"><span class="num"><${Icon} name="plus" size=${13} /></span><input class="term-add" placeholder=${L('añadir otro concepto', 'add another concept')} onKeyDown=${addConcept} /></div>
      </div>`}
      ${strategy && html`<div class="left" style="margin-top:14px"><h3>${L('Estrategia de partida', 'Starting strategy')}</h3>
        <p class="small muted" style="margin:3px 0 8px">${L('Es un punto de partida. Pruébala, mira qué devuelve y ajústala hasta que no falte lo que conoces ni sobre lo que no es del tema.', 'It is a starting point. Try it, look at what it returns and adjust it until nothing you know is missing and nothing off-topic is left.')}</p>
        <${Queries} strategy=${strategy} />
        <div class="sp-16"></div>
        <${Note} icon="sparkle">${L('Un asistente de IA ayuda mucho a ampliar cada concepto con sinónimos, siglas, variantes y traducciones que no se te hayan ocurrido. Revisa lo que proponga, porque puede sugerir términos que nadie usa.', 'An AI assistant helps a lot to widen each concept with synonyms, acronyms, variants and translations you had not thought of. Review what it proposes, because it may suggest terms nobody uses.')}
          <div style="margin-top:8px"><button class="btn sm" onClick=${() => copyText(synonymsPrompt(text.trim(), groups, state.lang), L('Petición copiada, lista para pegar en el asistente', 'Request copied, ready to paste into the assistant'))}><${Icon} name="copy" size=${14} /> ${L('Copiar la petición para la IA', 'Copy the request for the AI')}</button></div><//>
      </div>`}
    </div>
    <${StageNav} onBack=${onBack} onNext=${onNext} nextLabel=${text.trim() ? null : L('Seguir sin describirlo', 'Go on without describing it')} />
  <//>`;
}

/* ---------- the purpose, in full: on screen, as a file and always at hand ---------- */
/** The purpose of the analysis as a Markdown text, to keep next to the work. */
export function purposeMarkdown(ws) {
  const g = GOALS[ws.goal]; const groups = ws.flags.concepts || []; const strategy = searchStrategy(groups); const need = needOf(ws);
  const out = [`# ${L('Propósito del análisis', 'Purpose of the analysis')}`, '', `${L('Anotado el', 'Noted on')} ${new Date().toISOString().slice(0, 10)} ${L('con Bib-a-Viz', 'with Bib-a-Viz')}`, ''];
  if (g) out.push(`## ${L('Qué quieres saber', 'What you want to know')}`, '', `**${tx(g.label)}**`, '', tx(g.desc), '');
  out.push(`## ${L('Tema', 'Topic')}`, '', ws.question?.trim() || L('Sin describir', 'Not described'), '');
  if (groups.length) out.push(`## ${L('Conceptos', 'Concepts')}`, '', ...groups.map((c, i) => `${i + 1}. ${c.join(', ')}`), '');
  if (strategy) out.push(`## ${L('Estrategia de búsqueda de partida', 'Starting search strategy')}`, '', `- Web of Science, \`${strategy.wos}\``, `- Scopus, \`${strategy.scopus}\``, `- OpenAlex, \`${strategy.openalex}\``, `- ${L('La misma consulta en la web de OpenAlex', 'The same query on the OpenAlex website')}, <${strategy.openalexUrl}>`, '');
  if (answeredNeed(need)) {
    const rec = recommendSources(need);
    out.push(`## ${L('Fuentes', 'Sources')}`, '', `- ${L('Tipo de documento', 'Kind of document')}, ${tx(DOC_KINDS[need.doc].label).toLowerCase()}`,
      `- ${L('Áreas', 'Areas')}, ${(need.areas || []).length ? need.areas.map((a) => tx(AREAS[a]).toLowerCase()).join(', ') : L('sin indicar', 'not stated')}`,
      `- ${L('Exhaustividad', 'Exhaustiveness')}, ${need.exhaustive ? L('todo lo posible', 'as much as possible') : L('una muestra representativa', 'a representative sample')}`,
      `- ${L('Fuente prioritaria', 'Priority source')}, ${rec.main.map((d) => DBS[d].name).join(L(' o ', ' or '))}`,
      ...(rec.extra.length ? [`- ${L('Fuente complementaria', 'Complementary source')}, ${rec.extra.map((d) => DBS[d].name).join(L(' o ', ' or '))}`] : []), '');
  }
  if (g) out.push(`## ${L('Figuras que lo responden', 'Figures that answer it')}`, '', ...g.views.map(([type, why]) => `- **${tx(TYPES[type].label)}**. ${tx(why)}`), '');
  out.push(`## ${L('Ten presente', 'Keep in mind')}`, '', ...NOTICE.points.map((p) => `- **${tx(p.title)}**. ${tx(p.text)}`), '');
  return out.join('\n');
}
const slugOf = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
async function exportPurpose(ws) {
  try { await saveFile({ name: `${L('proposito', 'purpose')}${ws.question ? '-' + slugOf(ws.question) : ''}.md`, mime: 'text/markdown', data: purposeMarkdown(ws) }); toast(L('Propósito exportado', 'Purpose exported')); } catch { /* cancelled */ }
}
/**
 * What the analysis is after, with everything decided so far. `onEdit(stage)` makes the blocks
 * editable (in the purpose step); without it the card is a fixed reminder.
 */
function PurposeCard({ ws, onEdit }) {
  const g = GOALS[ws.goal]; const groups = ws.flags.concepts || []; const strategy = searchStrategy(groups); const need = needOf(ws);
  const rec = answeredNeed(need) ? recommendSources(need) : null;
  const edit = (stage) => onEdit && html`<a class="tiny" onClick=${() => onEdit(stage)}>${L('Cambiar', 'Change')}</a>`;
  return html`<div class="pcard left">
    <div class="pcard-goal">${g && html`<div class="pcard-art"><${Art} name=${g.art} w=${132} /></div>`}
      <div class="grow"><div class="row"><span class="eyebrow grow">${L('Quieres saber', 'You want to know')}</span>${edit(0)}</div>
        <h2>${g ? tx(g.label) : L('Sin indicar', 'Not stated')}</h2>${g && html`<p class="muted">${tx(g.desc)}</p>`}</div></div>
    <div class="pcard-block"><div class="row"><span class="eyebrow grow">${L('Tu tema', 'Your topic')}</span>${edit(1)}</div>
      ${ws.question?.trim() ? html`<p class="pcard-topic">«${ws.question.trim()}»</p>` : html`<p class="faint">${L('Sin describir. Con el tema escrito tendrás aquí los conceptos y la consulta para cada base de datos.', 'Not described. With the topic written, the concepts and the query for each database will be here.')}</p>`}</div>
    ${groups.length > 0 && html`<div class="pcard-block"><div class="row"><span class="eyebrow grow">${L('Conceptos', 'Concepts')}</span>${edit(1)}</div>
      ${groups.map((c, i) => html`<div class="concept" key=${i} style=${i === groups.length - 1 ? 'border-bottom:0' : null}><span class="num">${i + 1}</span>${c.map((t, k) => html`<span class=${'term' + (k === 0 ? ' lead' : '')} key=${t} style="padding-right:8px">${t}</span>`)}</div>`)}</div>`}
    ${strategy && html`<div class="pcard-block"><span class="eyebrow">${L('Estrategia de partida', 'Starting strategy')}</span><div class="sp-8"></div><${Queries} strategy=${strategy} /></div>`}
    ${rec && html`<div class="pcard-block"><span class="eyebrow">${L('Fuentes aconsejadas', 'Advised sources')}</span>
      <p style="font-size:17px;margin-top:4px"><${Names} ids=${rec.main} join=${L('o', 'or')} />${rec.extra.length > 0 && html`<span class="faint">${L(', con ', ', with ')}</span><${Names} ids=${rec.extra} join=${L('o', 'or')} />`}</p></div>`}
    ${g && html`<div class="pcard-block"><span class="eyebrow">${L('Figuras que lo responden', 'Figures that answer it')}</span>
      <div class="pcard-figs">${g.views.map(([type, why]) => html`<div key=${type}><${Art} name=${TYPES[type].art} w=${84} /><div><b>${tx(TYPES[type].label)}</b><span class="small muted">${tx(why)}</span></div></div>`)}</div></div>`}
    <div class="pcard-block"><span class="eyebrow">${L('Ten presente', 'Keep in mind')}</span>
      <div class="notice-points" style="margin-top:8px">${NOTICE.points.map((p, i) => html`<div key=${i}><b>${tx(p.title)}</b><span>${tx(p.text)}</span></div>`)}</div></div>
  </div>`;
}
const PurposeActions = ({ ws }) => html`<button class="btn" onClick=${() => exportPurpose(ws)}><${Icon} name="download" size=${15} /> ${L('Exportar como Markdown', 'Export as Markdown')}</button>
  <button class="btn" onClick=${() => copyText(purposeMarkdown(ws), L('Propósito copiado', 'Purpose copied'))}><${Icon} name="copy" size=${15} /> ${L('Copiar', 'Copy')}</button>`;
/** The purpose as a fixed reminder, opened from the button that stays in a corner while analysing. */
export const openPurpose = (ws) => openModal(() => html`<${Modal} size="wide" title=${L('El propósito de este análisis', 'The purpose of this analysis')}
    subtitle=${L('Lo que te propusiste al empezar, para no perderlo de vista mientras analizas.', 'What you set out to do at the start, to keep it in sight while you analyse.')}
    footer=${html`<${PurposeActions} ws=${ws} /><div class="grow"></div><button class="btn primary" onClick=${closeModal}>${L('Cerrar', 'Close')}</button>`}><${PurposeCard} ws=${ws} /><//>`);
/** The button that keeps the purpose at hand. It shows once a purpose has been set. */
export function PurposeButton({ ws, cls = 'btn sm' }) {
  if (!ws?.goal || !GOALS[ws.goal]) return null;
  return html`<button class=${cls + ' purpose-btn'} data-help="purpose" onClick=${() => openPurpose(ws)} title=${L('El propósito de este análisis', 'The purpose of this analysis')}><${Icon} name="compass" size=${15} /> ${L('Tu propósito', 'Your purpose')}</button>`;
}

function PurposeStep({ ws, stage, setStage, onNext }) {
  const g = ws.goal ? GOALS[ws.goal] : null;
  const setGoal = (id) => { ws.goal = id; touchMeta(ws); setStage(1); };
  const trail = html`<${Trail} items=${[
    stage > 0 && g && { label: L('Quieres saber', 'You want to know'), value: tx(g.label).toLowerCase(), onEdit: () => setStage(0) },
  ]} />`;
  if (stage === 0 || !g) {
    return html`<${Stage} wide title=${L('¿Qué quieres saber?', 'What do you want to know?')}
        text=${L('De ello dependen los datos que necesitas, lo que conviene revisar y la visualización adecuada.', 'The data you need, what to check and the right visualisation all depend on it.')}>
      <div class="grid c4">${Object.entries(GOALS).map(([id, x]) => html`<${Choice} key=${id} center sel=${ws.goal === id} title=${tx(x.label)} text=${tx(x.desc)} artHeight=${82}
        art=${html`<${Art} name=${x.art} w=${126} />`} onClick=${() => setGoal(id)} />`)}</div>
    <//>`;
  }
  if (stage === 1) return html`<${TopicStep} ws=${ws} goal=${g} trail=${trail} onBack=${() => setStage(0)} onNext=${() => setStage(2)} />`;
  return html`<${Stage} wide title=${L('Tu propósito', 'Your purpose')} text=${L('Esto es lo que buscas y cómo piensas llegar a ello. Quedará a mano durante todo el análisis, en el botón «Tu propósito» de la esquina, y puedes llevártelo como archivo.', 'This is what you are after and how you plan to get there. It will stay at hand throughout the analysis, on the "Your purpose" button in the corner, and you can take it with you as a file.')}>
    <${PurposeCard} ws=${ws} onEdit=${setStage} />
    <${StageNav} onBack=${() => setStage(1)} onNext=${onNext} nextLabel=${L('Seguir con los datos', 'Go on to the data')} alt=${html`<${PurposeActions} ws=${ws} />`} />
  <//>`;
}

/* ---------- the data: what is needed, the sources that fit and how to search ---------- */
/** The names of several sources in a row, joined by a word ("o", "y"). */
const Names = ({ ids, join }) => ids.map((d, i) => html`${i > 0 && html` <span class="faint" style="font-weight:400">${join}</span> `}<${Brand} id=${d} />`);
// the colour of each database, for the tint of the screen that advises it
const DB_TINT = { wos: '#5e33bf', scopus: '#cf6417', openalex: 'var(--ink-3)' };

/**
 * What is needed, in three columns answered from left to right. Each answer stays marked and
 * a line joins it to the next one, so that the whole need reads at a glance.
 */
function NeedColumns({ need, areas, setNeed, toggleArea }) {
  const box = useRef(null); const [links, setLinks] = useState({ w: 0, h: 0, paths: [] });
  const key = `${need.doc}|${areas.join()}|${need.exhaustive}`;
  useEffect(() => {
    const el = box.current; if (!el) return undefined;
    const measure = () => {
      const b = el.getBoundingClientRect();
      const cols = [0, 1, 2].map((k) => [...el.querySelectorAll(`[data-col="${k}"] .sel`)].map((n) => { const r = n.getBoundingClientRect(); return { l: r.left - b.left, r: r.right - b.left, y: r.top - b.top + r.height / 2 }; }));
      const paths = [];
      for (let k = 0; k < 2; k++) for (const a of cols[k]) for (const z of cols[k + 1]) { if (z.l - a.r < 12) continue; const m = (a.r + z.l) / 2; paths.push(`M${a.r},${a.y} C${m},${a.y} ${m},${z.y} ${z.l},${z.y}`); }
      setLinks((cur) => (cur.w === b.width && cur.h === b.height && cur.paths.join() === paths.join() ? cur : { w: b.width, h: b.height, paths }));
    };
    measure(); const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null; ro?.observe(el);
    return () => ro?.disconnect();
  }, [key]);
  const has = !!need.doc;
  return html`<div class="need" ref=${box}>
    <svg class="need-links" width=${links.w} height=${links.h} aria-hidden="true">${links.paths.map((d, i) => html`<path key=${i} d=${d} />`)}</svg>
    <div class="need-col" data-col="0"><h3>${L('Tipo de documento', 'Kind of document')}</h3><p class="tiny faint">${L('El que más te interesa', 'The one that matters most to you')}</p>
      ${Object.entries(DOC_KINDS).map(([id, k]) => html`<button type="button" key=${id} class=${'choice tick' + (need.doc === id ? ' sel' : '')} title=${tx(k.desc)} onClick=${() => setNeed({ doc: id })}><${Icon} name=${k.icon} size=${19} /><h3>${tx(k.label)}</h3></button>`)}</div>
    <div class=${'need-col' + (has ? '' : ' wait')} data-col="1"><h3>${L('Áreas', 'Areas')}</h3><p class="tiny faint">${L('Todas las que toque tu tema', 'Every one your topic touches')}</p>
      ${AREA_IDS.map((id) => { const on = areas.includes(id); return html`<button type="button" key=${id} class=${'choice tick' + (on ? ' sel' : '')} role="checkbox" aria-checked=${on ? 'true' : 'false'} onClick=${() => has && toggleArea(id)}><${Icon} name=${on ? 'boxOn' : 'boxOff'} size=${19} /><h3>${tx(AREAS[id])}</h3></button>`; })}
      <button type="button" class=${'choice tick' + (has && !areas.length ? ' sel' : '')} onClick=${() => has && setNeed({ areas: [] })}><${Icon} name="minus" size=${19} /><h3>${L('Sin indicar', 'Not stated')}</h3></button></div>
    <div class=${'need-col' + (has ? '' : ' wait')} data-col="2"><h3>${L('Exhaustividad', 'Exhaustiveness')}</h3><p class="tiny faint">${L('Depende de lo que vayas a afirmar', 'It depends on what you are going to claim')}</p>
      <button type="button" class=${'choice tick' + (need.exhaustive === false ? ' sel' : '')} title=${L('Lo principal del tema, con datos cuidados y fáciles de trabajar. Suficiente para ver tendencias y estructura.', 'The core of the topic, with curated data that are easy to work with. Enough to see trends and structure.')} onClick=${() => has && setNeed({ exhaustive: false })}><${Icon} name="check" size=${19} /><h3>${L('Me basta una muestra representativa', 'A representative sample is enough')}</h3></button>
      <button type="button" class=${'choice tick' + (need.exhaustive === true ? ' sel' : '')} title=${L('Y poder contrastar qué cubre cada fuente, aunque exija combinar bases de datos y limpiar más.', 'And to be able to compare what each source covers, even if it means combining databases and cleaning more.')} onClick=${() => has && setNeed({ exhaustive: true })}><${Icon} name="layers" size=${19} /><h3>${L('Quiero recuperar todo lo posible', 'I want to retrieve as much as possible')}</h3></button>
      <label class="check small" style="margin-top:10px;text-align:left"><input type="checkbox" disabled=${!has} checked=${!!need.noAccess} onChange=${(e) => setNeed({ noAccess: e.target.checked })} /> <span>${L('No tengo acceso a', 'I have no access to')} <${Brand} id="wos" /> ${L('ni a', 'or')} <${Brand} id="scopus" /></span></label></div>
  </div>`;
}
/** The advice: the priority source large and bare, the complementary ones in a box, and other sources worth a look. */
function Advice({ rec, need, setNeed }) {
  const others = otherSources(need); const only = !!need.onlyAdapted;
  return html`<div class="rec left">
    <div class="rec-grid">
      <div class="rec-main"><div class="eyebrow">${rec.main.length > 1 ? L('Fuentes prioritarias', 'Priority sources') : L('Fuente prioritaria', 'Priority source')}</div>
        <div class="rec-names"><${Names} ids=${rec.main} join=${L('o', 'or')} /></div>
        ${rec.either && html`<div class="small muted" style="margin-bottom:6px">${L('Con una de las dos basta. Si puedes elegir, la primera.', 'Either of the two is enough. If you can choose, the first one.')}</div>`}
        <div class="col" style="gap:7px;margin-top:8px">${rec.main.map((d) => html`<div class="small muted" key=${d}><${Brand} id=${d} />  ${tx(SOURCE_WHY[d])}</div>`)}</div>
      </div>
      ${rec.extra.length > 0 ? html`<div class="card pad"><div class="eyebrow">${rec.extra.length > 1 ? L('Fuentes complementarias', 'Complementary sources') : L('Fuente complementaria', 'Complementary source')}</div>
        <div style="font-size:21px;margin:6px 0 2px;line-height:1.25"><${Names} ids=${rec.extra} join=${L('o', 'or')} /></div>
        <div class="small muted" style="margin-bottom:8px">${L('Para añadir a la prioritaria lo que esta no recoge.', 'To add to the priority source what it does not cover.')}</div>
        <div class="col" style="gap:8px">${rec.extra.map((d) => html`<div class="small muted" key=${d}><${Brand} id=${d} />  ${tx(SOURCE_WHY[d])}</div>`)}</div></div>`
        : html`<div class="small muted" style="align-self:center">${L('Para lo que buscas no hace falta una fuente complementaria.', 'For what you are after no complementary source is needed.')}</div>`}
    </div>
    <div class="prose small" style="margin-top:14px"><ul>${rec.reasons.map((r, i) => html`<li key=${i}>${tx(r)}</li>`)}</ul></div>
    ${others.length > 0 && html`<div class="rec-others">
      <div class="row"><span class="eyebrow grow">${L('Otras fuentes que puedes sumar', 'Other sources you can add')}</span>
        <label class="row small" style="gap:8px;cursor:pointer"><${Switch} on=${only} onChange=${(v) => setNeed({ onlyAdapted: v })} label=${L('Ver solo las fuentes con lector propio', 'Show only the sources with a reader of their own')} /> ${L('Ver solo las fuentes con lector propio', 'Show only the sources with a reader of their own')}</label></div>
      ${!only && html`${others.map((id) => html`<div class="small" key=${id} style="margin-top:6px"><a onClick=${() => openExternal(OTHER_SOURCES[id].url)}><b>${OTHER_SOURCES[id].name}</b></a><sup>*</sup>  <span class="muted">${tx(OTHER_SOURCES[id].why)}</span></div>`)}
        <p class="tiny faint" style="margin-top:8px">* ${L('Bib-a-Viz no tiene un lector propio para estas fuentes. Se importan desde su exportación en RIS o BibTeX, que trae la descripción básica de cada documento y no sus citas ni sus referencias. Valen para contar y para los mapas temáticos, no para indicadores de impacto ni redes de citación.', 'Bib-a-Viz has no reader of its own for these sources. They are imported from their RIS or BibTeX export, which carries the basic description of each document and neither its citations nor its references. They are good for counting and for thematic maps, not for impact indicators or citation networks.')}</p>`}
    </div>`}
  </div>`;
}

function DataGuide({ ws, stage, setStage, onNext }) {
  const need = needOf(ws);
  const setNeed = (patch) => { ws.flags.need = { ...needOf(ws), ...patch }; touchMeta(ws); setState({}); };
  const toggleArea = (id) => { const cur = needOf(ws).areas || []; setNeed({ areas: AREA_IDS.filter((x) => (x === id ? !cur.includes(x) : cur.includes(x))) }); };
  const areas = need.areas || []; const answered = answeredNeed(need);
  const have = need.have ?? (need.doc ? false : undefined); // sessions before 0.5.0 went straight to the questions
  const rec = answered ? recommendSources(need) : null;
  const strategy = searchStrategy(ws.flags.concepts || []);
  const useOpenAlex = !rec || rec.main.includes('openalex') || rec.extra.includes('openalex');
  if (stage === 0 && have === undefined) {
    return html`<${Stage} title=${L('¿Tienes ya los datos?', 'Do you already have the data?')}
        text=${L('El conjunto de datos no se descarga, se construye. Si aún no lo tienes, te ayudo a elegir de qué fuente sacarlo y cómo buscar.', 'A dataset is not downloaded, it is built. If you do not have it yet, I will help you choose which source to take it from and how to search.')}>
      <div class="grid c2">
        <${Choice} center title=${L('Sí, ya tengo los archivos', 'Yes, I have the files')} text=${L('Exportados de una base de datos, listos para importar.', 'Exported from a database, ready to import.')} art=${html`<${Icon} name="upload" size=${34} />`} artHeight=${70} onClick=${() => { setNeed({ have: true }); setStage(2); }} />
        <${Choice} center title=${L('Todavía no', 'Not yet')} text=${L('Tres preguntas para saber qué fuente te conviene y cómo buscar en ella.', 'Three questions to find out which source suits you and how to search it.')} art=${html`<${Icon} name="search" size=${34} />`} artHeight=${70} onClick=${() => setNeed({ have: false })} />
      </div>
    <//>`;
  }
  if (stage === 0) {
    const reset = () => setNeed({ have: undefined });
    return html`<${Stage} wide tint=${rec ? DB_TINT[rec.main[0]] : null} trail=${html`<${Trail} items=${[{ label: L('¿Tienes los datos?', 'Do you have the data?'), value: L('todavía no', 'not yet'), onEdit: reset }]} />`}
        title=${rec ? L('Estas son tus fuentes', 'These are your sources') : L('¿Qué necesitas?', 'What do you need?')}
        text=${rec ? L('Es una recomendación a partir de lo que has contestado, y cambia si cambias las respuestas de abajo. Sea cual sea la fuente que uses, declárala y di por qué.', 'It is advice drawn from what you answered, and it changes if you change the answers below. Whichever source you use, state it and say why.')
          : L('Tres respuestas, de izquierda a derecha. La fuente determina el universo de tu análisis, y cada una recoge mejor unos documentos que otros.', 'Three answers, from left to right. The source defines the universe of your analysis, and each one covers some documents better than others.')}>
      ${rec && html`<${Advice} rec=${rec} need=${need} setNeed=${setNeed} />`}
      <${NeedColumns} need=${need} areas=${areas} setNeed=${setNeed} toggleArea=${toggleArea} />
      <${StageNav} onBack=${reset} onNext=${rec ? () => setStage(1) : null} nextLabel=${L('Ver cómo buscar', 'See how to search')}
        alt=${html`<button class="btn ghost" onClick=${() => setStage(2)}>${L('Ya tengo los archivos', 'I already have the files')}</button>`} />
    <//>`;
  }
  if (stage === 1) {
    const dbs = rec ? [...rec.main, ...rec.extra] : ['wos', 'scopus', 'openalex'];
    return html`<${Stage} wide trail=${rec ? html`<${Trail} items=${[{ label: L('Tus fuentes', 'Your sources'), value: [...rec.main, ...rec.extra].map((d) => DBS[d].name).join(', '), onEdit: () => setStage(0) }]} />` : null}
        title=${L('¿Cómo vas a buscar?', 'How will you search?')} text=${L('Una búsqueda se diseña, se prueba y se justifica. De ella depende todo lo que venga después.', 'A search is designed, tested and justified. Everything that follows depends on it.')}>
      <div style="max-width:760px;margin-left:auto;margin-right:auto">
        ${strategy ? html`<${Queries} strategy=${strategy} dbs=${dbs} />` : html`<p class="small muted">${L('Si describes tu tema en el primer paso, aquí tendrás la consulta preparada para cada fuente.', 'If you describe your topic at the first step, the query for each source will be ready here.')}</p>`}
        <div class="prose left" style="margin-top:20px"><ul>
          <li><b>${L('Términos.', 'Terms.')}</b> ${L('Cubre las variantes del concepto, como sinónimos, siglas, singular y plural, y su forma en inglés. Usa comillas para expresiones exactas y operadores (AND, OR, NOT).', 'Cover the variants of the concept, such as synonyms, acronyms, singular and plural, and its English form. Use quotes for exact phrases and operators (AND, OR, NOT).')}</li>
          <li><b>${L('Campos.', 'Fields.')}</b> ${L('Buscar en título, resumen y palabras clave suele equilibrar precisión y exhaustividad; el texto completo trae mucho ruido.', 'Searching title, abstract and keywords usually balances precision and recall; full text brings a lot of noise.')}</li>
          <li><b>${L('Filtros.', 'Filters.')}</b> ${L('Decide de forma explícita el periodo (sin el año en curso, que está incompleto) y las tipologías documentales.', 'Decide explicitly on the period (without the current year, which is incomplete) and the document types.')}</li>
          <li><b>${L('Prueba y revisa.', 'Test and review.')}</b> ${L('Mira los resultados y, si aparecen trabajos ajenos al tema o faltan los que conoces, ajusta.', 'Look at the results and, if unrelated works appear or the ones you know are missing, adjust.')}</li>
          <li><b>${L('Documenta.', 'Document.')}</b> ${L('Anota la consulta exacta, la fecha y el número de registros, porque cualquiera debe poder replicarla.', 'Note the exact query, the date and the number of records, because anyone should be able to replicate it.')}</li>
        </ul></div>
      </div>
      <${StageNav} onBack=${() => setStage(0)} onNext=${() => setStage(2)} nextLabel=${L('Ya tengo los archivos', 'I have the files')}
        alt=${html`${useOpenAlex && html`<button class="btn lg" onClick=${() => openSearch(ws, { query: strategy?.openalex || '' })}><${Icon} name="search" size=${16} /> ${L('Buscar en OpenAlex', 'Search OpenAlex')}</button>`}
          <button class="btn lg" onClick=${openHowTo}><${Icon} name="help" size=${16} /> ${L('Cómo exportar', 'How to export')}</button>`} />
    <//>`;
  }
  if (stage === 2 || !ws.records.length) return html`<${DataStep} ws=${ws} query=${strategy?.openalex || ''} onBack=${() => setStage(have === false && answered ? 1 : 0)} onNext=${() => setStage(3)} />`;
  const yr = yearRange(ws.records);
  return html`<${Stage} title=${L('Tus datos, en resumen', 'Your data, in short')} text=${L('Este es el conjunto sobre el que se va a trabajar. Antes de dibujar nada conviene revisarlo.', 'This is the dataset you will work on. It is worth reviewing before drawing anything.')}>
    <${Recap} rows=${[
      rec && [L('Fuentes aconsejadas', 'Advised sources'), html`<${Names} ids=${rec.main} join=${L('o', 'or')} />${rec.extra.length > 0 && html`<span class="faint">${L(', con ', ', with ')}</span><${Names} ids=${rec.extra} join=${L('o', 'or')} />`}`, () => setStage(0)],
      [L('Archivos', 'Files'), ws.sources.map((s) => s.name).join(', '), () => setStage(2)],
      [L('Bases de datos', 'Databases'), html`<${Names} ids=${dbsPresent(ws)} join="" />`],
      [L('Registros únicos', 'Unique records'), html`<span class="num">${fmt(ws.records.length)}</span>`],
      [L('Periodo', 'Period'), yr ? (yr[0] === yr[1] ? String(yr[0]) : `${yr[0]}–${yr[1]}`) : null],
    ]} />
    <${StageNav} onNext=${onNext} nextLabel=${L('Seguir con la revisión', 'Go on to the review')} />
  <//>`;
}

function RecommendStep({ ws, goal, onCreate }) {
  const p = useMemo(() => profile(ws.records, ws.geo), [ws.dataVersion]);
  const [all, setAll] = useState(false);
  const g = GOALS[goal]; const needGender = g.needs === 'gender' && !(p.gender > 0);
  if (all) return html`<${NewVizTab} ws=${ws} onCreate=${onCreate} />`;
  return html`<${Stage} title=${L('¿Con qué figura lo cuentas?', 'Which figure tells it?')}
      text=${html`${L('Estas responden a tu objetivo', 'These answer your purpose')}, ${tx(g.label).toLowerCase()}.${ws.question ? html` <i>«${ws.question}»</i>` : ''}`}>
    ${needGender && html`<div class="left"><${Note} kind="warn"><b>${L('Antes, infiere el género.', 'First, infer gender.')}</b> ${L('Estas visualizaciones necesitan una estimación del género de los autores a partir de su nombre. Hazlo aquí mismo; lee antes qué es y qué no es.', 'These visualisations need an estimate of the authors\' gender from their names. Do it right here; read first what it is and what it is not.')}<//><div class="sp-16"></div><div class="grid c2"><${GenderCard} ws=${ws} /></div><div class="sp-24"></div></div>`}
    <div class="col" style="gap:12px">${g.views.map(([type, why, preset], i) => { const t = TYPES[type]; const a = needGender ? { ok: false, why: { es: 'Infiere antes el género de los autores.', en: 'Infer the gender of the authors first.' } } : availability(type, p); return html`<${Choice} key=${type} row title=${tx(t.label)} text=${tx(why)} off=${!a.ok} why=${tx(a.why)}
      art=${html`<${Art} name=${t.art} w=${104} />`} kicker=${i === 0 && a.ok ? L('Recomendada', 'Recommended') : null} cov=${coverageOf(type, p)}
      onClick=${() => { const v = newView(type, p); if (preset) preset(v, p); createView(ws, blankView(v), onCreate); }} />`; })}</div>
    <a class="aside-link" onClick=${() => setAll(true)}>${L('Ver todas las visualizaciones', 'See every visualisation')}</a>
    <p class="small muted" style="max-width:560px;margin:18px auto 0">${L('Una visualización ayuda a entender algo que tú argumentas y no sustituye al argumento. Elige la que necesites, no todas.', 'A visualisation helps to understand something you argue and does not replace the argument. Choose the one you need, not all of them.')}</p>
  <//>`;
}

const goStep = (s) => setState({ guidedStep: s, cleanTool: null, sheetFilter: null });
/** The steps of the guided analysis, for the top bar. */
export function guidedFlow() {
  const ws = state.ws; if (!ws) return null;
  const canGo = (i) => i === 0 || (i === 1 && !!ws.goal) || (i >= 2 && !!ws.goal && ws.records.length > 0);
  return { names: [L('Propósito', 'Purpose'), L('Datos', 'Data'), L('Revisión', 'Review'), L('Visualización', 'Visualisation')], current: state.guidedStep || 0, canGo, go: goStep };
}

export function Guided() {
  const ws = state.ws; const step = state.guidedStep || 0; const goal = ws.goal || null;
  useEffect(() => { if (state.guidedNotice) { state.guidedNotice = false; openGuidedNotice(); } }, []);
  // the question each of the first two steps is at: [purpose, data]
  const st = state.guidedStages || [goal ? 2 : 0, ws.records.length ? 3 : 0];
  const setStage = (k, n) => { const next = [...st]; next[k] = n; setState({ guidedStages: next }); };
  const at = step === 0 ? Math.min(st[0], 2) : step === 1 ? 3 + Math.min(ws.records.length ? st[1] : Math.min(st[1], 2), 3) : step === 2 ? 7 : 8;
  const canGo = (i) => { const [s, g] = PATH[i]; if (i === at) return false; if (s === 0) return g === 0 || !!goal; if (s === 1) return !!goal && (g < 3 || ws.records.length > 0); return !!goal && ws.records.length > 0; };
  const go = (i) => { const [s, g] = PATH[i]; const next = [...st]; if (s < 2) next[s] = g; setState({ guidedStep: s, guidedStages: next, cleanTool: null, sheetFilter: null }); };
  const view = ws.views[0];
  return html`<div class="col grow" style="gap:0;min-height:0">
    <${Progress} at=${at} canGo=${canGo} go=${go}>${at > 2 && html`<${PurposeButton} ws=${ws} />`}<//>
    ${step === 0 && html`<${PurposeStep} ws=${ws} stage=${st[0]} setStage=${(n) => setStage(0, n)} onNext=${() => goStep(1)} />`}
    ${step === 1 && html`<${DataGuide} ws=${ws} stage=${st[1]} setStage=${(n) => setStage(1, n)} onNext=${() => goStep(2)} />`}
    ${step === 2 && html`<${ReviewStep} ws=${ws} families=${GOALS[goal]?.families} onNext=${() => goStep(3)} nextLabel=${L('Ver las figuras aconsejadas', 'See the advised figures')} />`}
    ${step === 3 && (view ? html`<${VizTab} key=${view.id} ws=${ws} view=${view} tipsOpen=${true} onBack=${() => { ws.views = []; touchMeta(ws); setState({}); }} />`
      : html`<${RecommendStep} ws=${ws} goal=${goal} onCreate=${(v) => { ws.views = [v]; touchMeta(ws); setState({}); }} />`)}
  </div>`;
}
