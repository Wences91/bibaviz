// Guided analysis: start from what you want to know. Four steps — purpose, data, review,
// visualisation — each asked one question at a time and closed with a summary of what was
// decided. The steps themselves show in the top bar. It opens with a notice on what
// bibliometrics does not hold up, and nothing in it judges what the analysis is for.
// The advice follows the reading list of the project (rigorous vs "pop" bibliometrics,
// selection of sources, how not to do a bibliometric analysis).
import { html, useState, useMemo, useEffect, useRef } from '../core/ui.js';
import { fmt } from '../core/util.js';
import { state, setState, openModal, closeModal } from '../core/store.js';
import { openExternal } from '../core/platform.js';
import { L, tx } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { touchMeta, yearRange, dbsPresent } from '../data/workspace.js';
import { DBS } from '../data/schema.js';
import { TYPES, profile, availability, coverageOf, newView, blankView } from '../viz/catalog.js';
import { Choice, Note, Modal, copyText } from './components.js';
import { Brand } from './brands.js';
import { Stage, Trail, Recap, StageNav } from './flow.js';
import { Art } from './art.js';
import { openSearch, openHowTo } from './importflow.js';
import { DataStep, ReviewStep } from './quick.js';
import { NewVizTab, VizTab } from './viztab.js';
import { createView } from './refsmodal.js';
import { GenderCard } from './enrichpanel.js';
import { USES, NOTICE } from '../data/responsible.js';
import { topicConcepts, searchStrategy, synonymsPrompt, recommendSources, DOC_KINDS, AREAS, SOURCE_WHY } from '../data/strategy.js';
import { openResponsible } from './responsible.js';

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

/* ---------- the notice that opens a guided analysis ---------- */
const PAUSE = 3; // seconds it stays open before it can be closed
/** Any use is fine; two misuses are not. It cannot be closed for a few seconds, so that it is read. */
function GuidedNotice() {
  const [left, setLeft] = useState(PAUSE); const ready = useRef(false);
  useEffect(() => { if (left <= 0) { ready.current = true; return undefined; } const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);
  const close = () => { if (ready.current) closeModal(); };
  const link = ([text, url]) => html`<li key=${url}>${text} <a onClick=${() => openExternal(url)}><${Icon} name="external" size=${12} /></a></li>`;
  return html`<${Modal} title=${L('Antes de empezar', 'Before you start')} onClose=${close}
      footer=${html`<div class="grow"><div class="progress" style="max-width:150px"><i style=${`width:${(1 - left / PAUSE) * 100}%;transition:width 1s linear`}></i></div></div>
        <button class="btn primary lg" disabled=${left > 0} onClick=${close}>${left > 0 ? L(`Léelo un momento (${left})`, `Take a moment to read it (${left})`) : L('Entendido, empezar', 'Understood, start')}</button>`}>
    <div class="prose">
      <p>${tx(NOTICE.lead)}</p>
      <p><b>${tx(NOTICE.turn)}</b></p>
      <ul>${NOTICE.points.map((p, i) => html`<li key=${i}><b>${tx(p.title)}.</b> ${tx(p.text)}</li>`)}</ul>
      <p><${Brand} id="dora" /> ${tx(NOTICE.dora)} <${Brand} id="coara" /> ${tx(NOTICE.coara)} <a onClick=${openResponsible}>${L('Ver cómo los sigue Bib-a-Viz', 'See how Bib-a-Viz follows them')}</a>.</p>
    </div>
    <div class="tiny faint" style="margin-top:4px">${L('Fuentes', 'Sources')}<ul style="margin:4px 0 0;padding-left:18px">${NOTICE.refs.map(link)}</ul></div>
    <div class="sp-8"></div>
  <//>`;
}
/** Shows the notice. It opens every time a guided analysis starts. */
export const openGuidedNotice = () => openModal(() => html`<${GuidedNotice} />`);

/* ---------- the topic, its concepts and a first search strategy ---------- */
const QUERY_HINT = {
  wos: { es: 'En la búsqueda avanzada. TS busca en título, resumen y palabras clave.', en: 'In the advanced search. TS looks in title, abstract and keywords.' },
  scopus: { es: 'En la búsqueda avanzada.', en: 'In the advanced search.' },
  openalex: { es: 'En su buscador, o desde aquí en el paso de datos.', en: 'In its search box, or from here at the data step.' },
};
/** The query for each database, each on a line with a button to copy it. */
function Queries({ strategy, dbs = ['wos', 'scopus', 'openalex'] }) {
  return html`<div class="queries left">${dbs.map((d) => html`<div class="query" key=${d}>
    <div><div style="font-size:14px"><${Brand} id=${d} /></div><div class="tiny faint">${tx(QUERY_HINT[d])}</div></div>
    <code>${strategy[d]}</code>
    <button class="btn sm" onClick=${() => copyText(strategy[d], L('Consulta copiada', 'Query copied'))}><${Icon} name="copy" size=${14} /> ${L('Copiar', 'Copy')}</button></div>`)}</div>`;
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
  return html`<${Stage} wide trail=${trail} title=${L('¿Sobre qué tema?', 'On which topic?')}
      text=${L('Descríbelo en una o dos frases, con tus palabras. De ahí salen los conceptos que buscar y una primera estrategia para cada base de datos.', 'Describe it in a sentence or two, in your own words. The concepts to search for and a first strategy for each database come out of it.')}>
    <div style="max-width:760px;margin-left:auto;margin-right:auto">
      <textarea class="input ask-input" rows="2" placeholder=${L('P. ej. ', 'E.g. ') + tx(goal.ask)} value=${text} onInput=${(e) => onText(e.target.value)}></textarea>
      ${(groups.length > 0 || text.trim().length > 3) && html`<div class="left" style="margin-top:22px">
        <div class="row"><h3 class="grow">${L('Conceptos', 'Concepts')}</h3>${ws.flags.conceptsEdited && html`<a class="small" onClick=${again}>${L('Volver a detectarlos en el texto', 'Detect them in the text again')}</a>`}</div>
        <p class="small muted" style="margin:3px 0 6px">${L('Cada fila es un concepto. Añade a cada uno sus sinónimos, sus siglas y su forma en inglés, que es la lengua en la que más indexan estas bases. Dentro de una fila los términos se alternan (OR) y las filas se combinan entre sí (AND).', 'Each row is a concept. Add to each one its synonyms, its acronyms and its form in English, the language these databases index most. Within a row the terms are alternatives (OR) and the rows are combined with each other (AND).')}</p>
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

function PurposeStep({ ws, onNext }) {
  const [stage, setStage] = useState(ws.goal ? 3 : 0);
  const g = ws.goal ? GOALS[ws.goal] : null;
  const setGoal = (id) => { ws.goal = id; touchMeta(ws); setState({}); setStage(1); };
  const setUse = (id) => { ws.use = ws.use === id ? '' : id; touchMeta(ws); setState({}); };
  const concepts = (ws.flags.concepts || []).map((c) => c[0]);
  const trail = html`<${Trail} items=${[
    stage > 0 && g && { label: L('Quieres saber', 'You want to know'), value: tx(g.label).toLowerCase(), onEdit: () => setStage(0) },
    stage > 1 && { label: L('Tu tema', 'Your topic'), value: ws.question ? cut(ws.question) : L('sin describir', 'not described'), onEdit: () => setStage(1) },
  ]} />`;
  if (stage === 0) {
    return html`<${Stage} wide title=${L('¿Qué quieres saber?', 'What do you want to know?')}
        text=${L('De ello dependen los datos que necesitas, lo que conviene revisar y la visualización adecuada.', 'The data you need, what to check and the right visualisation all depend on it.')}>
      <div class="grid c4">${Object.entries(GOALS).map(([id, x]) => html`<${Choice} key=${id} center sel=${ws.goal === id} title=${tx(x.label)} text=${tx(x.desc)} artHeight=${82}
        art=${html`<${Art} name=${x.art} w=${126} />`} onClick=${() => setGoal(id)} />`)}</div>
    <//>`;
  }
  if (stage === 1) return html`<${TopicStep} ws=${ws} goal=${g} trail=${trail} onBack=${() => setStage(0)} onNext=${() => setStage(2)} />`;
  if (stage === 2) {
    return html`<${Stage} wide trail=${trail} title=${L('¿Para qué se va a usar el resultado?', 'What will the result be used for?')}
        text=${L('El método es el mismo y vale en los cuatro casos. Lo que cambia es la finalidad, y con ella lo que conviene cuidar al leer y al presentar las figuras. Quedará anotado en la ficha de método de cada una.', 'The method is the same and holds in all four cases. What changes is the purpose, and with it what is worth looking after when reading and presenting the figures. It will be recorded in the method note of each one.')}>
      <div class="grid c2">${Object.entries(USES).map(([id, u]) => html`<${Choice} key=${id} sel=${ws.use === id} title=${tx(u.label)} text=${tx(u.desc)} onClick=${() => setUse(id)}>
        <div class="small" style="margin-top:4px;color:var(--ink)"><span class="faint">${L('Qué cuidar', 'What to look after')}</span>  ${tx(u.care)}</div><//>`)}</div>
      ${USES[ws.use]?.note && html`<div class="left" style="max-width:760px;margin:18px auto 0"><${Note} kind=${ws.use === 'assess' ? 'warn' : ''}>${tx(USES[ws.use].note)} <a onClick=${openResponsible}>${L('Uso responsable', 'Responsible use')}</a><//></div>`}
      <${StageNav} onBack=${() => setStage(1)} onNext=${() => setStage(3)} nextLabel=${ws.use ? null : L('Prefiero no decirlo', 'I would rather not say')} />
    <//>`;
  }
  return html`<${Stage} title=${L('Tu propósito, en resumen', 'Your purpose, in short')} text=${L('Con esto queda claro qué buscas. Lo siguiente es reunir los datos que lo responden.', 'This makes clear what you are after. Next comes gathering the data that answer it.')}>
    <${Recap} rows=${[
      [L('Quieres saber', 'You want to know'), tx(g.label), () => setStage(0)],
      [L('Tu tema', 'Your topic'), ws.question || html`<span class="faint">${L('Sin describir', 'Not described')}</span>`, () => setStage(1)],
      concepts.length > 0 && [L('Conceptos', 'Concepts'), concepts.join(', '), () => setStage(1)],
      [L('Uso del resultado', 'Use of the result'), ws.use ? tx(USES[ws.use].label) : html`<span class="faint">${L('Sin indicar', 'Not stated')}</span>`, () => setStage(2)],
    ]} />
    <${StageNav} onNext=${onNext} nextLabel=${L('Seguir con los datos', 'Go on to the data')} />
  <//>`;
}

/* ---------- the data: what is needed, the sources that fit and how to search ---------- */
/** The names of several sources in a row, joined by a word ("o", "y"). */
const Names = ({ ids, join }) => ids.map((d, i) => html`${i > 0 && html` <span class="faint" style="font-weight:400">${join}</span> `}<${Brand} id=${d} />`);
/** One block of the advice: which sources, and why each. */
function SourceBlock({ label, ids, join, sub }) {
  return html`<div class="card pad left"><div class="eyebrow">${label}</div>
    <div style="font-size:23px;margin:6px 0 2px;line-height:1.25"><${Names} ids=${ids} join=${join} /></div>
    ${sub && html`<div class="small muted" style="margin-bottom:8px">${sub}</div>`}
    <div class="col" style="gap:8px;margin-top:10px">${ids.map((d) => html`<div class="small muted" key=${d}><${Brand} id=${d} />  ${tx(SOURCE_WHY[d])}</div>`)}</div>
  </div>`;
}

function DataGuide({ ws, onNext }) {
  const [stage, setStage] = useState(ws.records.length ? 6 : 0);
  const read = () => (ws.flags.need && typeof ws.flags.need === 'object' ? ws.flags.need : {}); // sessions before 0.3.0 kept a single word here
  const need = read();
  const setNeed = (patch, next) => { ws.flags.need = { ...read(), ...patch }; touchMeta(ws); setState({}); if (next != null) setStage(next); };
  const toggleArea = (id) => { const cur = read().areas || []; setNeed({ areas: AREA_IDS.filter((x) => (x === id ? !cur.includes(x) : cur.includes(x))) }); };
  const areas = need.areas || []; const answered = !!need.doc && need.exhaustive != null;
  const rec = answered ? recommendSources(need) : null;
  const strategy = searchStrategy(ws.flags.concepts || []);
  const useOpenAlex = !rec || rec.main.includes('openalex') || rec.extra.includes('openalex');
  const trail = html`<${Trail} items=${[
    stage > 0 && need.doc && { label: L('Sobre todo', 'Above all'), value: tx(DOC_KINDS[need.doc].label).toLowerCase(), onEdit: () => setStage(0) },
    stage > 1 && { label: L('Áreas', 'Areas'), value: areas.length ? areas.map((a) => tx(AREAS[a]).toLowerCase()).join(', ') : L('sin indicar', 'not stated'), onEdit: () => setStage(1) },
    stage > 2 && need.exhaustive != null && { label: L('Buscas', 'You are after'), value: need.exhaustive ? L('todo lo posible', 'as much as possible') : L('una muestra representativa', 'a representative sample'), onEdit: () => setStage(2) },
  ]} />`;
  const haveFiles = html`<a class="aside-link" onClick=${() => setStage(5)}>${L('Ya tengo los archivos', 'I already have the files')}</a>`;
  if (stage === 0) {
    return html`<${Stage} title=${L('¿Qué tipo de documento te interesa sobre todo?', 'Which kind of document matters most to you?')}
        text=${L('El conjunto de datos no se descarga, se construye. La fuente determina el universo de tu análisis, y cada una recoge mejor unos documentos que otros.', 'A dataset is not downloaded, it is built. The source defines the universe of your analysis, and each one covers some documents better than others.')}>
      <div class="col" style="gap:10px">${Object.entries(DOC_KINDS).map(([id, k]) => html`<${Choice} key=${id} row sel=${need.doc === id} onClick=${() => setNeed({ doc: id }, 1)} title=${tx(k.label)} text=${tx(k.desc)} art=${html`<${Icon} name=${k.icon} size=${26} />`} />`)}</div>
      ${haveFiles}
    <//>`;
  }
  if (stage === 1) {
    return html`<${Stage} trail=${trail} title=${L('¿De qué áreas?', 'In which areas?')}
        text=${L('Marca todas las que toque tu tema. Las bases de datos no cubren igual unas áreas que otras, y en esto se diferencian más que en nada.', 'Tick every one your topic touches. Databases do not cover all areas alike, and this is where they differ most.')}>
      <div class="col" style="gap:8px;max-width:520px;margin-left:auto;margin-right:auto">${AREA_IDS.map((id) => { const on = areas.includes(id); return html`<button type="button" key=${id} class=${'choice tick' + (on ? ' sel' : '')} role="checkbox" aria-checked=${on ? 'true' : 'false'}
        onClick=${() => toggleArea(id)}><${Icon} name=${on ? 'boxOn' : 'boxOff'} size=${20} /><h3>${tx(AREAS[id])}</h3></button>`; })}</div>
      <${StageNav} onBack=${() => setStage(0)} onNext=${() => setStage(2)} nextLabel=${areas.length ? null : L('Seguir sin indicarlo', 'Go on without stating it')} />
    <//>`;
  }
  if (stage === 2) {
    return html`<${Stage} trail=${trail} title=${L('¿Buscas exhaustividad?', 'Are you after exhaustiveness?')}
        text=${L('No siempre hace falta recuperarlo todo. Depende de lo que vayas a afirmar con los datos.', 'Retrieving everything is not always needed. It depends on what you are going to claim with the data.')}>
      <div class="col" style="gap:10px">
        <${Choice} row sel=${need.exhaustive === false} onClick=${() => setNeed({ exhaustive: false }, 3)} title=${L('Me basta una muestra representativa', 'A representative sample is enough')} text=${L('Lo principal del tema, con datos cuidados y fáciles de trabajar. Suficiente para ver tendencias y estructura.', 'The core of the topic, with curated data that are easy to work with. Enough to see trends and structure.')} art=${html`<${Icon} name="check" size=${26} />`} />
        <${Choice} row sel=${need.exhaustive === true} onClick=${() => setNeed({ exhaustive: true }, 3)} title=${L('Quiero recuperar todo lo posible', 'I want to retrieve as much as possible')} text=${L('Y poder contrastar qué cubre cada fuente, aunque exija combinar bases de datos y limpiar más.', 'And to be able to compare what each source covers, even if it means combining databases and cleaning more.')} art=${html`<${Icon} name="layers" size=${26} />`} />
      </div>
      <label class="check" style="margin-top:20px"><input type="checkbox" checked=${!!need.noAccess} onChange=${(e) => setNeed({ noAccess: e.target.checked })} /> ${L('No tengo acceso a', 'I have no access to')} <${Brand} id="wos" /> ${L('ni a', 'or')} <${Brand} id="scopus" /></label>
      <${StageNav} onBack=${() => setStage(1)} onNext=${need.exhaustive != null ? () => setStage(3) : null} />
    <//>`;
  }
  if (stage === 3 && rec) {
    return html`<${Stage} wide trail=${trail} title=${L('Estas son tus fuentes', 'These are your sources')}
        text=${L('Es una recomendación a partir de lo que has contestado. Sea cual sea la que uses, declárala y di por qué.', 'It is advice drawn from what you answered. Whichever you use, state it and say why.')}>
      <div class=${'grid ' + (rec.extra.length ? 'c2' : '')} style=${rec.extra.length ? 'align-items:start' : 'max-width:560px;margin-left:auto;margin-right:auto'}>
        <${SourceBlock} label=${rec.main.length > 1 ? L('Fuentes prioritarias', 'Priority sources') : L('Fuente prioritaria', 'Priority source')} ids=${rec.main} join=${L('o', 'or')}
          sub=${rec.either ? L('Con una de las dos basta. Si puedes elegir, la primera.', 'Either of the two is enough. If you can choose, the first one.') : null} />
        ${rec.extra.length > 0 && html`<${SourceBlock} label=${rec.extra.length > 1 ? L('Fuentes complementarias', 'Complementary sources') : L('Fuente complementaria', 'Complementary source')} ids=${rec.extra} join=${L('o', 'or')}
          sub=${L('Para añadir a la prioritaria lo que esta no recoge.', 'To add to the priority source what it does not cover.')} />`}
      </div>
      ${rec.extra.length === 0 && html`<p class="small muted" style="margin-top:14px">${L('Para lo que buscas no hace falta una fuente complementaria.', 'For what you are after no complementary source is needed.')}</p>`}
      <div class="prose small left" style="max-width:760px;margin:18px auto 0"><ul>${rec.reasons.map((r, i) => html`<li key=${i}>${tx(r)}</li>`)}</ul></div>
      <${StageNav} onBack=${() => setStage(2)} onNext=${() => setStage(4)} nextLabel=${L('Ver cómo buscar', 'See how to search')} />
    <//>`;
  }
  if (stage === 3 || stage === 4) {
    const dbs = rec ? [...rec.main, ...rec.extra] : ['wos', 'scopus', 'openalex'];
    return html`<${Stage} wide trail=${rec ? html`<${Trail} items=${[{ label: L('Tus fuentes', 'Your sources'), value: [...rec.main, ...rec.extra].map((d) => DBS[d].name).join(', '), onEdit: () => setStage(3) }]} />` : null}
        title=${L('¿Cómo vas a buscar?', 'How will you search?')} text=${L('Una búsqueda se diseña, se prueba y se justifica. De ella depende todo lo que venga después.', 'A search is designed, tested and justified. Everything that follows depends on it.')}>
      <div style="max-width:760px;margin-left:auto;margin-right:auto">
        ${strategy ? html`<${Queries} strategy=${strategy} dbs=${dbs} />` : html`<p class="small muted">${L('Si describes tu tema en el primer paso, aquí tendrás la consulta preparada para cada fuente.', 'If you describe your topic at the first step, the query for each source will be ready here.')}</p>`}
        <div class="prose left" style="margin-top:20px"><ul>
          <li><b>${L('Términos.', 'Terms.')}</b> ${L('Cubre las variantes del concepto, como sinónimos, siglas, singular y plural, y otros idiomas si procede. Usa comillas para expresiones exactas y operadores (AND, OR, NOT).', 'Cover the variants of the concept, such as synonyms, acronyms, singular and plural, and other languages where relevant. Use quotes for exact phrases and operators (AND, OR, NOT).')}</li>
          <li><b>${L('Campos.', 'Fields.')}</b> ${L('Buscar en título, resumen y palabras clave suele equilibrar precisión y exhaustividad; el texto completo trae mucho ruido.', 'Searching title, abstract and keywords usually balances precision and recall; full text brings a lot of noise.')}</li>
          <li><b>${L('Filtros.', 'Filters.')}</b> ${L('Decide de forma explícita el periodo (sin el año en curso, que está incompleto) y las tipologías documentales.', 'Decide explicitly on the period (without the current year, which is incomplete) and the document types.')}</li>
          <li><b>${L('Prueba y revisa.', 'Test and review.')}</b> ${L('Mira los resultados y, si aparecen trabajos ajenos al tema o faltan los que conoces, ajusta.', 'Look at the results and, if unrelated works appear or the ones you know are missing, adjust.')}</li>
          <li><b>${L('Documenta.', 'Document.')}</b> ${L('Anota la consulta exacta, la fecha y el número de registros, porque cualquiera debe poder replicarla.', 'Note the exact query, the date and the number of records, because anyone should be able to replicate it.')}</li>
        </ul></div>
      </div>
      <${StageNav} onBack=${() => setStage(rec ? 3 : 0)} onNext=${() => setStage(5)} nextLabel=${L('Ya tengo los archivos', 'I have the files')}
        alt=${html`${useOpenAlex && html`<button class="btn lg" onClick=${() => openSearch(ws, { query: strategy?.openalex || '' })}><${Icon} name="search" size=${16} /> ${L('Buscar en OpenAlex', 'Search OpenAlex')}</button>`}
          <button class="btn lg" onClick=${openHowTo}><${Icon} name="help" size=${16} /> ${L('Cómo exportar', 'How to export')}</button>`} />
    <//>`;
  }
  if (stage === 5 || !ws.records.length) return html`<${DataStep} ws=${ws} query=${strategy?.openalex || ''} onBack=${() => setStage(answered ? 4 : 0)} onNext=${() => setStage(6)} />`;
  const yr = yearRange(ws.records);
  return html`<${Stage} title=${L('Tus datos, en resumen', 'Your data, in short')} text=${L('Este es el conjunto sobre el que se va a trabajar. Antes de dibujar nada conviene revisarlo.', 'This is the dataset you will work on. It is worth reviewing before drawing anything.')}>
    <${Recap} rows=${[
      rec && [L('Fuentes aconsejadas', 'Advised sources'), html`<${Names} ids=${rec.main} join=${L('o', 'or')} />${rec.extra.length > 0 && html`<span class="faint">${L(', con ', ', with ')}</span><${Names} ids=${rec.extra} join=${L('o', 'or')} />`}`, () => setStage(3)],
      [L('Archivos', 'Files'), ws.sources.map((s) => s.name).join(', '), () => setStage(5)],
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
  const view = ws.views[0];
  return html`<div class="col grow" style="gap:0;min-height:0">
    ${step === 0 && html`<${PurposeStep} ws=${ws} onNext=${() => goStep(1)} />`}
    ${step === 1 && html`<${DataGuide} ws=${ws} onNext=${() => goStep(2)} />`}
    ${step === 2 && html`<${ReviewStep} ws=${ws} families=${GOALS[goal]?.families} onNext=${() => goStep(3)} nextLabel=${L('Ver las figuras aconsejadas', 'See the advised figures')} />`}
    ${step === 3 && (view ? html`<${VizTab} key=${view.id} ws=${ws} view=${view} tipsOpen=${true} onBack=${() => { ws.views = []; touchMeta(ws); setState({}); }} />`
      : html`<${RecommendStep} ws=${ws} goal=${goal} onCreate=${(v) => { ws.views = [v]; touchMeta(ws); setState({}); }} />`)}
  </div>`;
}
