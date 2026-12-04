// The example project and the walk through it.
//
// The example is a real search, kept with the application so that it opens without a
// connection: the journal articles and reviews with "altmetrics" in the title published from
// 2012 to 2025, as OpenAlex returned them (its data are CC0). It is read with the same reader
// as any file and opens as a workspace that is not stored anywhere until it is saved as a
// project. The walk is a card that stays in a corner while the project is used: each step says
// what to look at, takes there and, for the figures, can build the one it talks about.
import { html } from '../core/ui.js';
import { state, setState, setBusy, toast } from '../core/store.js';
import { L, tx } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { EXAMPLE } from '../data/learn.js';
import { newWorkspace, importBatch, touchMeta } from '../data/workspace.js';
import { parseSource, bytesSource } from '../data/parsers.js';
import { newView, profile } from '../viz/catalog.js';
import { newBoard, touchBoard } from './board.js';
import { enterWorkspace } from './session.js';

/** The bytes of a file that may come gzipped: told by how it starts, not by its name. */
export async function gunzip(bytes) {
  if (!(bytes[0] === 0x1f && bytes[1] === 0x8b)) return bytes;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

/** Opens the example as a new workspace and starts the walk. */
export async function openExample() {
  setBusy(L('Abriendo el proyecto de ejemplo…', 'Opening the example project…'));
  try {
    const res = await fetch(EXAMPLE.file); if (!res.ok) throw new Error(String(res.status));
    const src = bytesSource(EXAMPLE.source, await gunzip(new Uint8Array(await res.arrayBuffer())));
    const parsed = await parseSource(src); if (!parsed.records?.length) throw new Error(parsed.error || 'empty');
    const ws = newWorkspace('example', L('Ejemplo, altmetrics en OpenAlex', 'Example, altmetrics in OpenAlex'));
    ws.example = true;
    importBatch(ws, [{ name: EXAMPLE.source, ...parsed, raw: src, note: EXAMPLE.query }]);
    setBusy(null);
    enterWorkspace(ws, 'project');
    setState({ section: 'sources', guide: { i: 0, open: true }, modal: null, menu: null, tourInvite: false });
  } catch (e) {
    console.error(e); setBusy(null);
    toast(L('No se pudo abrir el proyecto de ejemplo', 'The example project could not be opened') + ` (${e.message || e})`, 'err');
  }
}

/* ---------- the figures the walk can build ---------- */
const FIGURES = {
  years: { type: 'timeBars', name: { es: 'Documentos por año', en: 'Documents by year' }, set: (v) => { v.whole = true; } },   // not divided: every document as one series
  sources: { type: 'barRank', name: { es: 'Dónde se publica', en: 'Where it is published' }, set: (v) => { v.level = 'sources'; v.opts.topN = 12; } },
  countries: { type: 'mapChoro', name: { es: 'Países', en: 'Countries' }, set: () => {} },
  keywords: { type: 'netCooc', name: { es: 'Mapa de palabras clave', en: 'Keyword map' }, set: (v) => { v.level = 'keywords'; } },
  collab: { type: 'netCollab', name: { es: 'Colaboración entre países', en: 'Collaboration between countries' }, set: (v) => { v.level = 'countries'; } },
};
/** Opens the figure of the walk, building it the first time. */
function showFigure(id) {
  const ws = state.ws; const f = FIGURES[id]; if (!ws || !f) return;
  let v = ws.views.find((x) => x.example === id);
  if (!v) {
    v = newView(f.type, profile(ws.records, ws.geo)); f.set(v); v.name = tx(f.name); v.example = id;
    ws.views.push(v); ws.dirty.views.add(v.id); touchMeta(ws);
  }
  setState({ tab: v.id });
}
/** A dashboard with the figures built so far and a block of text that says what they are. */
function showBoard() {
  const ws = state.ws; if (!ws) return;
  let b = (ws.boards || []).find((x) => x.example);
  if (!b) {
    for (const id of ['years', 'sources', 'keywords']) if (!ws.views.some((v) => v.example === id)) { const f = FIGURES[id]; const v = newView(f.type, profile(ws.records, ws.geo)); f.set(v); v.name = tx(f.name); v.example = id; ws.views.push(v); ws.dirty.views.add(v.id); }
    const of = (id) => ws.views.find((v) => v.example === id).id;
    b = newBoard(ws); b.example = true; b.name = L('Altmetrics de un vistazo', 'Altmetrics at a glance');
    b.items = [
      { id: 'i1', kind: 'text', x: 0, y: 0, w: 12, h: 3, md: L('# Altmetrics, 2012 a 2025\n\nArtículos y revisiones de revista con *altmetrics* en el título, según **OpenAlex**. Cuánto se publica, dónde y de qué se habla.', '# Altmetrics, 2012 to 2025\n\nJournal articles and reviews with *altmetrics* in the title, according to **OpenAlex**. How much is published, where and what about.') },
      { id: 'i2', kind: 'view', view: of('years'), x: 0, y: 3, w: 5, h: 8 },
      { id: 'i3', kind: 'view', view: of('sources'), x: 5, y: 3, w: 7, h: 8 },
      { id: 'i4', kind: 'view', view: of('keywords'), x: 0, y: 11, w: 12, h: 10 },
    ];
    (ws.boards || (ws.boards = [])).push(b); touchBoard(ws, b); touchMeta(ws);
  }
  setState({ tab: b.id });
}
const data = (section) => () => setState({ tab: 'data', section });

/**
 * The steps of the walk. `go` takes to what the step talks about and `build`, where there is
 * one, makes the figure. No step compares people: the walk looks at years, sources, countries,
 * keywords and references.
 */
export const WALK = [
  { id: 'what', go: data('sources'),
    title: { es: 'Qué hay en el ejemplo', en: 'What the example holds' },
    text: { es: 'Son 982 artículos y revisiones de revista con «altmetrics» en el título, publicados de 2012 a 2025, tal como los devuelve OpenAlex. En Fuentes está el archivo y, en el registro de decisiones, la consulta exacta, para poder repetirla.', en: 'These are 982 journal articles and reviews with "altmetrics" in the title, published from 2012 to 2025, as OpenAlex returns them. Sources lists the file and the decisions log keeps the exact query, so that it can be repeated.' } },
  { id: 'summary', go: data('summary'),
    title: { es: 'Una primera mirada', en: 'A first look' },
    text: { es: 'El resumen enseña unos pocos recuentos y cuadros, y con «Añadir cuadro» eliges otros. Fíjate en las fuentes. Entre las primeras está «Our Research blog», un blog que OpenAlex cuenta como revista. Para detalles así sirve mirar antes de analizar.', en: 'The summary shows a few counts and charts, and "Add box" lets you pick others. Look at the sources. Among the first is "Our Research blog", a blog that OpenAlex counts as a journal. Details like this are why it pays to look before analysing.' } },
  { id: 'issues', go: data('issues'),
    title: { es: 'Lo que limita el análisis', en: 'What limits the analysis' },
    text: { es: 'Antes de dibujar nada conviene saber qué falta. Aquí una cuarta parte de los registros no tiene resumen y no hay palabras clave de autor, así que los temas saldrán de las palabras clave que asigna OpenAlex.', en: 'Before drawing anything it pays to know what is missing. Here a quarter of the records have no abstract and there are no author keywords, so topics will come from the keywords OpenAlex assigns.' } },
  { id: 'clean', go: data('clean'),
    title: { es: 'Apartar el ruido', en: 'Setting the noise aside' },
    text: { es: 'En Limpieza, «Tipos y periodo» decide qué tipos de documento y qué años entran en el análisis. Prueba a quedarte con los artículos. Las 33 revisiones se apartan, no se borran, y el filtro queda en «Activo ahora», desde donde se quita cuando quieras.', en: 'In Cleaning, "Types & period" decides which document types and which years enter the analysis. Try keeping the articles only. The 33 reviews are set aside, not deleted, and the filter stays in "Active now", where it can be taken away whenever you like.' } },
  { id: 'years', go: () => setState({ tab: 'new' }), build: () => showFigure('years'),
    title: { es: 'Cuánto se publica cada año', en: 'How much is published each year' },
    text: { es: 'Crea una visualización de evolución temporal. Una figura se monta en dos tiempos, primero el nivel de análisis y después el indicador. Aquí el nivel es «Todos los documentos juntos» y el indicador, «Documentos».', en: 'Create a visualisation of change over time. A figure is built in two moves, first the level of analysis and then the indicator. Here the level is "All documents together" and the indicator is "Documents".' } },
  { id: 'sources', go: () => setState({ tab: 'new' }), build: () => showFigure('sources'),
    title: { es: 'Dónde se publica', en: 'Where it is published' },
    text: { es: 'Un ranking con el nivel «Fuentes (revistas)» dice dónde se concentra el tema. Prueba a cambiar el indicador desde el título del eje, por ejemplo a la proporción en acceso abierto.', en: 'A ranking with the level "Sources (journals)" tells where the topic gathers. Try changing the indicator from the title of the axis, for instance to the open access share.' } },
  { id: 'countries', go: () => setState({ tab: 'new' }), build: () => showFigure('countries'),
    title: { es: 'Desde dónde se investiga', en: 'Where research comes from' },
    text: { es: 'Un mapa reparte los documentos por el país de las instituciones firmantes. Un documento con varios países cuenta en cada uno, y la ficha de método de la figura lo dice.', en: 'A map spreads the documents over the countries of the signing institutions. A document with several countries counts in each of them, and the method note of the figure says so.' } },
  { id: 'keywords', go: () => setState({ tab: 'new' }), build: () => showFigure('keywords'),
    title: { es: 'De qué se habla', en: 'What it is about' },
    text: { es: 'Una red de coocurrencia une las palabras clave que aparecen en los mismos documentos, y los clústeres reúnen las que más se acompañan. Pulsa un enlace para ver los documentos que hay detrás.', en: 'A co-occurrence network joins the keywords that appear in the same documents, and clusters gather those that go together most. Click a link to see the documents behind it.' } },
  { id: 'collab', go: () => setState({ tab: 'new' }), build: () => showFigure('collab'),
    title: { es: 'Qué países colaboran', en: 'Which countries work together' },
    text: { es: 'Una red de colaboración une dos países cuando firman juntos un documento, y el grosor del enlace dice cuántos. En las opciones puedes podar los enlaces. Al podar, los clústeres y la disposición se recalculan con los que quedan.', en: 'A collaboration network joins two countries when they sign a document together, and the width of the link tells how many. In the options you can prune the links. When pruning, clusters and layout are worked out again on those that remain.' } },
  { id: 'board', go: showBoard,
    title: { es: 'Reunirlo en un dashboard', en: 'Bringing it together in a dashboard' },
    text: { es: 'Un dashboard es una hoja donde colocas las figuras del proyecto y bloques de texto. «Llévame» monta uno con tres figuras, que puedes mover, redimensionar e imprimir.', en: 'A dashboard is a sheet where you lay out the figures of the project and blocks of text. "Take me there" puts one together with three figures, which you can move, resize and print.' } },
  { id: 'keep', go: data('sources'),
    title: { es: 'Exportar y guardar', en: 'Exporting and saving' },
    text: { es: 'Cada figura se exporta con su ficha de método, que dice de dónde salen los datos y qué se ha contado. El ejemplo no se guarda en ningún sitio hasta que pulses «Guardar como proyecto», arriba. El resto está en el manual.', en: 'Each figure is exported with its method note, which says where the data come from and what was counted. The example is stored nowhere until you click "Save as project", above. The rest is in the manual.' } },
];

/** Takes the walk to a step, and to what that step talks about. */
export function walkTo(i, { go = false } = {}) {
  const n = Math.max(0, Math.min(WALK.length - 1, i));
  setState({ guide: { i: n, open: true } });
  if (go) WALK[n].go();
}
export const closeWalk = () => setState({ guide: null });
/** Is there a walk to go back to? Only inside the example. */
export const canWalk = () => state.screen === 'project' && !!state.ws?.example;

/** The card of the walk, in a corner of the example project. */
export function ExampleGuide() {
  const g = state.guide;
  if (!g || !canWalk()) return null;
  const step = WALK[g.i]; const last = g.i === WALK.length - 1;
  if (!g.open) {
    return html`<button class="walk walk-min" data-help="walk" onClick=${() => setState({ guide: { ...g, open: true } })} title=${L('Seguir el recorrido del ejemplo', 'Go on with the walk through the example')}>
      <${Icon} name="compass" size=${15} /> ${L('Recorrido', 'Walk')} <span class="num">${g.i + 1} / ${WALK.length}</span></button>`;
  }
  return html`<aside class="walk" data-help="walk" role="complementary" aria-label=${L('Recorrido del ejemplo', 'Walk through the example')}>
    <div class="walk-head">
      <span class="walk-kicker"><${Icon} name="compass" size=${14} /> ${L('Recorrido del ejemplo', 'Walk through the example')}</span>
      <span class="grow"></span><span class="tiny faint num">${g.i + 1} / ${WALK.length}</span>
      <button class="btn ghost sm icon" onClick=${() => setState({ guide: { ...g, open: false } })} title=${L('Recoger', 'Fold')} aria-label=${L('Recoger', 'Fold')}><${Icon} name="minus" size=${14} /></button>
      <button class="btn ghost sm icon" onClick=${closeWalk} title=${L('Cerrar el recorrido', 'Close the walk')} aria-label=${L('Cerrar el recorrido', 'Close the walk')}><${Icon} name="x" size=${14} /></button>
    </div>
    <div class="walk-bar"><i style=${`width:${Math.round(((g.i + 1) / WALK.length) * 100)}%`}></i></div>
    <h3>${tx(step.title)}</h3>
    <p>${tx(step.text)}</p>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn sm" data-walk="go" onClick=${() => step.go()}><${Icon} name="arrowR" size=${14} /> ${L('Llévame', 'Take me there')}</button>
      ${step.build && html`<button class="btn sm" data-walk="build" onClick=${() => step.build()}><${Icon} name="eye" size=${14} /> ${L('Hazla por mí', 'Build it for me')}</button>`}
      <span class="grow"></span>
      ${g.i > 0 && html`<button class="btn ghost sm" onClick=${() => walkTo(g.i - 1)}>${L('Atrás', 'Back')}</button>`}
      ${last ? html`<button class="btn primary sm" onClick=${closeWalk}>${L('Terminar', 'Finish')}</button>`
        : html`<button class="btn primary sm" data-walk="next" onClick=${() => walkTo(g.i + 1, { go: true })}>${L('Siguiente', 'Next')}</button>`}
    </div>
  </aside>`;
}
