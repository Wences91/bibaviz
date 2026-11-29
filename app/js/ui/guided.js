// Guided analysis: start from what you want to know. Four steps — purpose, data, review,
// visualisation — each with the decisions and warnings that matter at that point.
// The advice follows the reading list of the project (rigorous vs "pop" bibliometrics,
// selection of sources, how not to do a bibliometric analysis).
import { html, useState, useMemo } from '../core/ui.js';
import { state, setState } from '../core/store.js';
import { L, tx } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { touchMeta } from '../data/workspace.js';
import { TYPES, profile, availability, coverageOf, newView } from '../viz/catalog.js';
import { Choice, Note, Acc } from './components.js';
import { Art } from './art.js';
import { openImport } from './importflow.js';
import { DataStep, ReviewStep, saveAsProject } from './quick.js';
import { NewVizTab, VizTab } from './viztab.js';
import { createView } from './refsmodal.js';
import { GenderCard } from './enrichpanel.js';
import { USES } from '../data/responsible.js';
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

function PurposeStep({ ws, goal, setGoal, onNext }) {
  const [q, setQ] = useState(ws.question || '');
  const setUse = (id) => { ws.use = ws.use === id ? '' : id; touchMeta(ws); setState({}); };
  const g = goal ? GOALS[goal] : null;
  return html`<div class="page grow"><div class="page-inner" style="padding-top:34px">
    <div class="eyebrow">${L('Paso 1 · Propósito', 'Step 1 · Purpose')}</div><div class="sp-8"></div>
    <h2>${L('¿Qué quieres saber?', 'What do you want to know?')}</h2>
    <p class="muted" style="margin:6px 0 22px;max-width:760px">${L('Todo análisis empieza por tener claro el objetivo, porque de él dependen los datos que necesitas, lo que conviene revisar y la visualización adecuada. La herramienta no decide por ti.', 'Every analysis starts with a clear purpose, because the data you need, what to check and the right visualisation all depend on it. The tool does not decide for you.')}</p>
    <div class="grid c4">${Object.entries(GOALS).map(([id, x], i) => html`<${Choice} key=${id} idx=${i + 1} sel=${goal === id} title=${tx(x.label)} text=${tx(x.desc)} tint=${x.tint} artHeight=${82}
      art=${html`<${Art} name=${x.art} w=${126} />`} onClick=${() => setGoal(id)} />`)}</div>
    <div class="sp-24"></div>
    <div class="card pad">
      <h3>${L('Tu pregunta de investigación', 'Your research question')}</h3>
      <p class="small muted" style="margin:4px 0 12px">${L('Una buena pregunta bibliométrica no pregunta «cuánto», sino «cómo», «por qué» o «en qué medida». Escribirla te ayudará a no perderte entre gráficos, y se guardará con el proyecto.', 'A good bibliometric question does not ask "how much" but "how", "why" or "to what extent". Writing it down keeps you from getting lost among charts, and it is saved with the project.')}</p>
      <textarea class="input" rows="2" style="width:100%" placeholder=${g ? L('P. ej.: ', 'E.g.: ') + tx(g.ask) : L('P. ej.: ¿Cómo ha evolucionado la estructura temática del campo?', 'E.g.: How has the thematic structure of the field evolved?')}
        value=${q} onInput=${(e) => { setQ(e.target.value); ws.question = e.target.value; touchMeta(ws); }}></textarea>
      <div class="sp-16"></div>
      <div class="grid c2" style="gap:12px">
        <${Note} kind="plain" icon="x"><b>${L('Preguntas que se quedan cortas', 'Questions that fall short')}</b><br />${L('¿Cuánto se ha publicado sobre X? · ¿Quiénes son los autores más prolíficos? · ¿Cuáles son las revistas más frecuentes?', 'How much has been published on X? · Who are the most prolific authors? · Which are the most frequent journals?')}<//>
        <${Note} icon="check"><b>${L('Preguntas que llevan a un análisis', 'Questions that lead to an analysis')}</b><br />${L('¿Cómo ha cambiado la estructura del campo? · ¿Qué actores explican su crecimiento? · ¿En qué medida depende de la colaboración internacional?', 'How has the structure of the field changed? · Which actors explain its growth? · To what extent does it rely on international collaboration?')}<//>
      </div>
    </div>
    <div class="sp-16"></div>
    <div class="card pad">
      <h3>${L('¿Para qué se va a usar el resultado?', 'What will the result be used for?')}</h3>
      <p class="small muted" style="margin:4px 0 12px">${L('La misma figura no significa lo mismo en un estado de la cuestión que en una evaluación. Dilo ahora y quedará anotado en el proyecto y en la ficha de método de cada figura.', 'The same figure does not mean the same in a literature overview as in an assessment. Say it now and it will be recorded in the project and in the method note of every figure.')}</p>
      <div class="grid c3" style="gap:10px">${Object.entries(USES).map(([id, u]) => html`<${Choice} key=${id} sel=${ws.use === id} title=${tx(u.label)} text=${tx(u.desc)} onClick=${() => setUse(id)} />`)}</div>
      ${USES[ws.use]?.note && html`<div class="sp-16"></div><${Note} kind=${ws.use === 'assess' ? 'warn' : ''}>${tx(USES[ws.use].note)} <a onClick=${openResponsible}>${L('Uso responsable', 'Responsible use')}</a><//>`}
    </div>
    <div class="sp-16"></div>
    <div class="card" style="overflow:hidden"><${Acc} title=${L('¿Es la bibliometría el método adecuado?', 'Is bibliometrics the right method?')} icon="help">
      <div class="prose small"><ul>
        <li>${L('Que algo no se haya hecho antes no justifica por sí solo un análisis, que debe responder a una necesidad.', 'That something has not been done before does not by itself justify an analysis, which must answer a need.')}</li>
        <li>${L('Con muy pocos documentos (menos de unas decenas) suele ser más informativa una revisión cualitativa.', 'With very few documents (fewer than a few dozen) a qualitative review is usually more informative.')}</li>
        <li>${L('Describir lo que ya muestra la interfaz de la base de datos (quién publica más, qué revistas) no es un resultado, sino el punto de partida.', 'Describing what the database interface already shows (who publishes most, which journals) is not a result but the starting point.')}</li>
        <li>${L('Menos es más. Unas pocas figuras bien elegidas e interpretadas valen más que todos los gráficos posibles.', 'Less is more. A few well-chosen, well-interpreted figures are worth more than every possible chart.')}</li>
      </ul></div><//></div>
    <div class="row" style="margin-top:24px"><div class="grow"></div><button class="btn primary lg" disabled=${!goal} onClick=${onNext}>${L('Continuar', 'Continue')} <${Icon} name="arrowR" size=${15} /></button></div>
  </div></div>`;
}

function SourceGuide({ ws, onHave }) {
  const [need, setNeed] = useState(null);
  const REC = {
    curated: { es: ['Web of Science o Scopus', 'Colecciones selectivas, con metadatos más cuidados, afiliaciones normalizadas e indicadores consolidados. Requieren suscripción institucional. Cubren peor las humanidades, las ciencias sociales y la producción que no está en inglés.'], en: ['Web of Science or Scopus', 'Selective collections with better curated metadata, normalised affiliations and established indicators. They require an institutional subscription. Weaker coverage of the humanities, the social sciences and non-English output.'] },
    broad: { es: ['OpenAlex', 'Abierta y gratuita, con la mayor cobertura lingüística, disciplinar y geográfica. A cambio, agrega sin filtro editorial, así que revisa tipologías, duplicados (preprints, conjuntos de datos) y afiliaciones antes de analizar. Puedes buscar desde aquí mismo.'], en: ['OpenAlex', 'Open and free, with the widest linguistic, disciplinary and geographic coverage. In exchange it aggregates with no editorial filter, so review document types, duplicates (preprints, datasets) and affiliations before analysing. You can search from right here.'] },
    both: { es: ['Combinar varias bases', 'Para un análisis exhaustivo, una sola base suele ser insuficiente. Bib-a-Viz fusiona los archivos, detecta duplicados y conserva las citas de cada base por separado. Declara siempre qué aporta cada una.'], en: ['Combine several databases', 'For an exhaustive analysis a single database is usually not enough. Bib-a-Viz merges the files, detects duplicates and keeps the citations of each database separately. Always state what each one contributes.'] },
  };
  return html`<div class="page grow"><div class="page-inner narrow" style="padding-top:34px">
    <div class="eyebrow">${L('Paso 2 · Datos', 'Step 2 · Data')}</div><div class="sp-8"></div>
    <h2>${L('Cómo conseguir los datos', 'How to get the data')}</h2>
    <p class="muted" style="margin:6px 0 20px">${L('El conjunto de datos no se descarga, se construye. La elección de la fuente determina el universo de tu análisis y debe poder justificarse.', 'A dataset is not downloaded, it is built. The choice of source defines the universe of your analysis and must be justifiable.')}</p>
    <h3>${L('1. ¿Qué necesitas sobre todo?', '1. What do you need most?')}</h3><div class="sp-8"></div>
    <div class="col" style="gap:10px">
      <${Choice} row sel=${need === 'curated'} onClick=${() => setNeed('curated')} title=${L('Datos curados e indicadores consolidados', 'Curated data and established indicators')} text=${L('El núcleo de la investigación internacional, sobre todo en ciencias, tecnología y biomedicina.', 'The core of international research, especially in science, technology and biomedicine.')} art=${html`<${Icon} name="check" size=${26} style="color:var(--teal-ink)" />`} tint="tint-teal" />
      <${Choice} row sel=${need === 'broad'} onClick=${() => setNeed('broad')} title=${L('La máxima cobertura, o no tengo suscripción', 'The widest coverage, or I have no subscription')} text=${L('Humanidades y ciencias sociales, producción local o en otros idiomas, libros y otros tipos documentales.', 'Humanities and social sciences, local or non-English output, books and other document types.')} art=${html`<${Icon} name="globe" size=${26} style="color:var(--ochre-ink)" />`} tint="tint-ochre" />
      <${Choice} row sel=${need === 'both'} onClick=${() => setNeed('both')} title=${L('Exhaustividad', 'Exhaustiveness')} text=${L('Quiero recuperar todo lo relevante y poder contrastar la cobertura de las fuentes.', 'I want to retrieve everything relevant and be able to compare the coverage of the sources.')} art=${html`<${Icon} name="layers" size=${26} style="color:var(--coral-ink)" />`} tint="tint-coral" />
    </div>
    ${need && html`<div class="sp-16"></div><${Note}><b>${L(REC[need].es[0], REC[need].en[0])}.</b> ${L(REC[need].es[1], REC[need].en[1])}<//>`}
    <div class="sp-24"></div>
    <h3>${L('2. Diseña la búsqueda', '2. Design the search')}</h3>
    <div class="prose small" style="margin-top:8px"><ul>
      <li><b>${L('Términos.', 'Terms.')}</b> ${L('Cubre las variantes del concepto, como sinónimos, siglas, singular y plural, y otros idiomas si procede. Usa comillas para expresiones exactas y operadores (AND, OR, NOT).', 'Cover the variants of the concept, such as synonyms, acronyms, singular and plural, and other languages where relevant. Use quotes for exact phrases and operators (AND, OR, NOT).')}</li>
      <li><b>${L('Campos.', 'Fields.')}</b> ${L('Buscar en título, resumen y palabras clave suele equilibrar precisión y exhaustividad; el texto completo trae mucho ruido.', 'Searching title, abstract and keywords usually balances precision and recall; full text brings a lot of noise.')}</li>
      <li><b>${L('Filtros.', 'Filters.')}</b> ${L('Decide de forma explícita el periodo (sin el año en curso, que está incompleto) y las tipologías documentales.', 'Decide explicitly on the period (without the current year, which is incomplete) and the document types.')}</li>
      <li><b>${L('Prueba y revisa.', 'Test and review.')}</b> ${L('Mira los resultados y, si aparecen trabajos ajenos al tema o faltan los que conoces, ajusta. Ni muy pocos ni demasiado exhaustivos.', 'Look at the results and, if unrelated works appear or the ones you know are missing, adjust. Neither too few nor too exhaustive.')}</li>
      <li><b>${L('Documenta.', 'Document.')}</b> ${L('Anota la consulta exacta, la fecha y el número de registros, porque cualquiera debe poder replicarla.', 'Note the exact query, the date and the number of records, because anyone should be able to replicate it.')}</li>
    </ul></div>
    <div class="row" style="margin-top:22px">
      <button class="btn lg" onClick=${() => openImport(ws)}><${Icon} name="search" size=${16} /> ${L('Buscar en OpenAlex / cómo exportar', 'Search OpenAlex / how to export')}</button>
      <div class="grow"></div>
      <button class="btn primary lg" onClick=${onHave}>${L('Ya tengo los archivos', 'I have the files')} <${Icon} name="arrowR" size=${15} /></button>
    </div>
  </div></div>`;
}

function RecommendStep({ ws, goal, onCreate }) {
  const p = useMemo(() => profile(ws.records, ws.geo), [ws.dataVersion]);
  const [all, setAll] = useState(false);
  const g = GOALS[goal]; const needGender = g.needs === 'gender' && !(p.gender > 0);
  if (all) return html`<${NewVizTab} ws=${ws} onCreate=${onCreate} />`;
  return html`<div class="page grow"><div class="page-inner narrow" style="padding-top:34px">
    <div class="eyebrow">${L('Paso 4 · Visualización', 'Step 4 · Visualisation')}</div><div class="sp-8"></div>
    <h2>${L('Estas visualizaciones responden a tu objetivo', 'These visualisations answer your purpose')}</h2>
    <p class="muted" style="margin:6px 0 20px">${tx(g.label)}${ws.question ? html` · <i>«${ws.question}»</i>` : ''}</p>
    ${needGender && html`<${Note} kind="warn"><b>${L('Antes, infiere el género.', 'First, infer gender.')}</b> ${L('Estas visualizaciones necesitan una estimación del género de los autores a partir de su nombre. Hazlo aquí mismo; lee antes qué es y qué no es.', 'These visualisations need an estimate of the authors\' gender from their names. Do it right here; read first what it is and what it is not.')}<//><div class="sp-16"></div><div class="grid c2"><${GenderCard} ws=${ws} /></div><div class="sp-24"></div>`}
    <div class="col" style="gap:12px">${g.views.map(([type, why, preset], i) => { const t = TYPES[type]; const a = needGender ? { ok: false, why: { es: 'Infiere antes el género de los autores.', en: 'Infer the gender of the authors first.' } } : availability(type, p); return html`<${Choice} key=${type} row title=${tx(t.label)} text=${tx(why)} tint=${g.tint} off=${!a.ok} why=${tx(a.why)}
      art=${html`<${Art} name=${t.art} w=${104} />`} kicker=${i === 0 && a.ok ? L('Recomendada', 'Recommended') : null} cov=${coverageOf(type, p)}
      onClick=${() => { const v = newView(type, p); if (preset) preset(v, p); createView(ws, v, onCreate); }} />`; })}</div>
    <div class="row" style="margin-top:20px"><a onClick=${() => setAll(true)}>${L('Ver todas las visualizaciones', 'See every visualisation')}</a></div>
    <div class="sp-24"></div>
    <${Note} kind="plain"><b>${L('Recuerda.', 'Remember.')}</b> ${L('Una visualización ayuda a entender algo que tú argumentas; no sustituye al argumento. Elige la que necesites, no todas.', 'A visualisation helps to understand something you argue; it does not replace the argument. Choose the one you need, not all of them.')}<//>
  </div></div>`;
}

export function Guided() {
  const ws = state.ws; const step = state.guidedStep || 0; const goal = ws.goal || null;
  const [have, setHave] = useState(false);
  const go = (s) => setState({ guidedStep: s, cleanTool: null, sheetFilter: null });
  const view = ws.views[0];
  const names = [L('Propósito', 'Purpose'), L('Datos', 'Data'), L('Revisión', 'Review'), L('Visualización', 'Visualisation')];
  const canGo = (i) => i === 0 || (i === 1 && goal) || (i >= 2 && goal && ws.records.length);
  return html`<div class="col grow" style="gap:0;min-height:0">
    <div class="row" style="padding:10px 18px;border-bottom:1px solid var(--line);background:var(--panel)">
      <div class="steps">${names.map((s, i) => html`${i > 0 && html`<span class="bar"></span>`}<a class=${'st' + (i === step ? ' on' : i < step ? ' done' : '')} style=${`color:inherit;cursor:${canGo(i) ? 'pointer' : 'default'}`} onClick=${() => canGo(i) && go(i)}><i>${String(i + 1).padStart(2, '0')}</i>${s}</a>`)}</div>
      <div class="grow"></div>
      ${ws.records.length > 0 && html`<button class="btn sm" onClick=${saveAsProject}><${Icon} name="save" size=${15} /> ${L('Guardar como proyecto', 'Save as project')}</button>`}
    </div>
    ${step === 0 && html`<${PurposeStep} ws=${ws} goal=${goal} setGoal=${(id) => { ws.goal = id; touchMeta(ws); setState({}); }} onNext=${() => go(1)} />`}
    ${step === 1 && (have || ws.records.length ? html`<${DataStep} ws=${ws} onNext=${() => go(2)} title=${L('Importa tus datos', 'Import your data')} />` : html`<${SourceGuide} ws=${ws} onHave=${() => setHave(true)} />`)}
    ${step === 2 && html`<${ReviewStep} ws=${ws} families=${GOALS[goal]?.families} onNext=${() => go(3)} nextLabel=${L('Ver visualizaciones recomendadas', 'See recommended visualisations')} />`}
    ${step === 3 && (view ? html`<${VizTab} key=${view.id} ws=${ws} view=${view} tipsOpen=${true} onBack=${() => { ws.views = []; touchMeta(ws); setState({}); }} />`
      : html`<${RecommendStep} ws=${ws} goal=${goal} onCreate=${(v) => { ws.views = [v]; touchMeta(ws); setState({}); }} />`)}
  </div>`;
}
