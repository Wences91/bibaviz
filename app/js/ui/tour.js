// The tour and the "what is this?" help. Both read one catalogue: every element marked with
// data-help="id" has a short explanation here. The tour walks through the ones on screen, in
// order, with a speech bubble that points at each; the help mode shows the bubble of whatever
// the pointer is over.
import { html, useState, useEffect, useLayoutEffect, useRef } from '../core/ui.js';
import { state, setState } from '../core/store.js';
import { L, tx } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { prefs } from '../core/platform.js';

const H = (tes, ten, es, en, extra = {}) => ({ title: { es: tes, en: ten }, text: { es, en }, ...extra });
const sec = (id) => () => { if (state.screen === 'project' && state.tab === 'data') setState({ section: id }); };

export const HELP = {
  'home-guided': H('Análisis guiado', 'Guided analysis', 'Empieza por lo que quieres saber y te lleva pregunta a pregunta, del tema y su estrategia de búsqueda a las fuentes que te convienen y a la figura que lo responde. Es el mejor punto de partida si es tu primer análisis.', 'Starts from what you want to know and takes you, question by question, from the topic and its search strategy to the sources that suit you and the figure that answers it. The best starting point for a first analysis.'),
  'home-project': H('Proyecto', 'Project', 'El modo completo. Reúne varios archivos en una hoja de datos, los depura y guarda todas las visualizaciones en una carpeta de tu ordenador.', 'The full mode. It gathers several files into one data sheet, cleans them and keeps every visualisation in a folder on your computer.'),
  'home-quick': H('Visualización rápida', 'Quick viz', 'Para una sola figura. Importas, revisas lo imprescindible, eliges el gráfico y lo exportas, sin crear un proyecto.', 'For a single figure. You import, review the essentials, pick the chart and export it, with no project.'),
  steps: H('Los pasos', 'The steps', 'Aquí ves en qué paso estás. Los pasos ya recorridos se pueden volver a abrir con un clic.', 'This shows the step you are in. Steps already covered can be reopened with a click.'),
  'nav-sources': H('Fuentes', 'Sources', 'Los archivos que has importado y cómo se han combinado. Desde aquí se añaden más datos, se cambia la prioridad entre bases y se consulta el registro de decisiones, que anota cuántos registros quedan tras cada una.', 'The files you imported and how they were combined. Add more data here, change the priority between databases and read the decisions log, which notes how many records are left after each one.', { go: sec('sources') }),
  'nav-sheet': H('Hoja de datos', 'Data sheet', 'Todos los registros en una tabla que se puede ordenar, buscar y editar con doble clic. El icono de cada columna dice qué tipo de dato contiene y avisa si algo no encaja.', 'Every record in a table you can sort, search and edit with a double click. The icon of each column tells the type of data it holds and warns when something does not fit.', { go: sec('sheet') }),
  'nav-summary': H('Resumen', 'Summary', 'Unos pocos recuentos y cuadros para conocer el conjunto. Empieza con tres de cada, y puedes añadir, quitar y cambiar cada cuadro entre barras y circular.', 'A few counts and boxes to get to know the dataset. It starts with three of each, and you can add, remove and switch each box between bars and a ring.', { go: sec('summary') }),
  'summary-tile': H('Recuentos', 'Counts', 'Las cifras de la parte de arriba. Añade las que te interesen, como instituciones, países, acceso abierto o la media de una columna numérica, y quita las que no.', 'The figures along the top. Add the ones you care about, such as institutions, countries, open access or the mean of a numeric column, and drop the rest.'),
  'summary-card': H('Cuadros', 'Boxes', 'Cada cuadro enseña una variable, en barras o en circular cuando sus partes suman el total. Un clic en una barra o en una parte abre sus registros en la hoja de datos.', 'Each box shows one variable, as bars or as a ring when its parts add up to the whole. A click on a bar or a part opens its records in the data sheet.'),
  'sheet-search': H('Buscar en la hoja', 'Search the sheet', 'Busca en todas las columnas que se ven o solo en un campo, que eliges en el desplegable de la derecha.', 'It searches every column shown or a single field, which you choose in the list on the right.'),
  'enrich-openalex': H('Completar con OpenAlex', 'Complete with OpenAlex', 'Busca cada DOI en OpenAlex y añade temas, impacto normalizado, campos vacíos y, si quieres, las referencias. Solo se envían los DOI.', 'Looks each DOI up in OpenAlex and adds topics, normalised impact, empty fields and, if you wish, the references. Only DOIs are sent.'),
  'enrich-geo': H('Geolocalizar instituciones', 'Geocode institutions', 'Obtiene las coordenadas de cada institución para situarla en el mapa. Solo se envían sus nombres.', 'Gets the coordinates of each institution to place it on the map. Only their names are sent.'),
  'enrich-gender': H('Género inferido', 'Inferred gender', 'Estima el género a partir del nombre de pila con un diccionario incluido en la aplicación. Es una estimación estadística y binaria, nunca la identidad de nadie.', 'Estimates gender from the given name with a dictionary bundled with the application. It is a statistical, binary estimate, never anyone\'s identity.'),
  'enrich-self': H('Autocitas', 'Self-citations', 'Estima qué parte de las citas llega desde el propio conjunto. No se conecta a internet y siempre es un mínimo.', 'Estimates what part of the citations comes from the dataset itself. It does not go online and it is always a minimum.'),
  'tabs-board': H('Dashboard', 'Dashboard', 'Una hoja donde colocar varias figuras del proyecto, darles el tamaño que quieras y añadir bloques de texto. Su pestaña lleva un contorno para distinguirla de las figuras.', 'A sheet to lay out several figures of the project, size them as you like and add blocks of text. Its tab is outlined to tell it from the figures.'),
  'guided-progress': H('Por dónde vas', 'How far you are', 'Todas las preguntas del análisis guiado, con las ya contestadas marcadas y las que quedan. Un clic en una ya hecha vuelve a ella.', 'Every question of the guided analysis, with the ones answered ticked and the ones left. A click on one already done goes back to it.'),
  purpose: H('Tu propósito', 'Your purpose', 'Lo que te propusiste al empezar, con el tema, los conceptos y la estrategia de búsqueda. Queda siempre a mano y se puede exportar como archivo.', 'What you set out to do at the start, with the topic, the concepts and the search strategy. It stays at hand and can be exported as a file.'),
  'b-under': H('Bajo la figura', 'Under the figure', 'Intercambia los ejes y añade las variables que la figura aún admite, como el tamaño o el color. Lo que va en cada eje se cambia con un clic en el título de ese eje, en la propia figura.', 'Swap the axes and add the variables the figure can still take, such as size or colour. What goes on each axis is changed with a click on the title of that axis, in the figure itself.'),
  'nav-issues': H('Problemas', 'Problems', 'Campos vacíos, sesgos de cobertura y fallos de normalización, cada uno con cuánto limita el análisis. El número en rojo son los que conviene mirar.', 'Empty fields, coverage biases and normalisation flaws, each with how much it limits the analysis. The red number counts those worth a look.', { go: sec('issues') }),
  'nav-clean': H('Limpieza', 'Cleaning', 'Herramientas en tres grupos. Unas normalizan cómo está escrito un nombre, otras filtran registros por tipo o periodo y otra revisa posibles duplicados. Tú decides, y arriba queda siempre a la vista lo que está aplicado.', 'Tools in three groups. Some normalise how a name is written, others filter records by type or period and one reviews possible duplicates. You decide, and what is applied always stays visible at the top.', { go: sec('clean') }),
  'nav-enrich': H('Enriquecer', 'Enrich', 'Añade datos que tus archivos no traen, como indicadores normalizados de OpenAlex, coordenadas, género inferido o autocitas.', 'Adds data your files lack, such as normalised indicators from OpenAlex, coordinates, inferred gender or self-citations.', { go: sec('enrich') }),
  'tabs-data': H('Datos', 'Data', 'Vuelve a la zona de datos desde cualquier visualización.', 'Takes you back to the data area from any visualisation.'),
  'tabs-new': H('Nueva visualización', 'New visualisation', 'Cada figura vive en su pestaña, como las hojas de un libro. Con el botón derecho sobre una pestaña se duplica o se elimina.', 'Each figure lives in its own tab, like the sheets of a workbook. Right-click a tab to duplicate or delete it.'),
  'b-fields': H('La lista', 'The list', 'Primero el nivel de análisis, que es de quién o de qué habla la figura. Después los indicadores, ordenados por dimensión, como producción, impacto o colaboración. Cada dimensión se abre con un clic y sus indicadores se arrastran al espacio del gráfico que les toca. Un clic en uno lo coloca en el espacio que lo espera.', 'First the level of analysis, which is who or what the figure is about. Then the indicators, arranged by dimension, such as output, impact or collaboration. Each dimension opens with a click and its indicators are dragged to the space of the chart they belong to. A click on one places it in the space that waits for it.'),
  'b-layers': H('Las capas', 'The layers', 'Los niveles de análisis, apilados. La capa más grande, arriba, es la que más reúne, como un país, y la más pequeña, abajo, la más fina, como un autor o cada documento. Cada una está unida a su nombre, y se elige con un clic en la capa o en el nombre. Las pestañas de encima cambian de pregunta, quién, dónde se publica o sobre qué, y con ella las capas.', 'The levels of analysis, stacked. The largest layer, on top, is the one that gathers most, such as a country, and the smallest, at the bottom, is the finest, such as an author or each document. Each one is tied to its name, and is chosen with a click on the layer or on the name. The tabs above change the question, who, where it is published or about what, and the layers with it.'),
  'b-shelves': H('Espacios del gráfico', 'Chart spaces', 'Mientras la figura se monta, cada espacio está donde el gráfico dibuja lo que contiene, con el eje Y a la izquierda y el eje X debajo, y dice qué espera. Al arrastrar un campo se marcan los que lo admiten. Cuando la figura ya está dibujada, lo de cada eje se cambia con un clic en el título de ese eje, y arriba quedan el nivel de análisis y lo que da color o tamaño.', 'While the figure is being built, each space sits where the chart draws what it holds, with the Y axis on the left and the X axis below, and says what it waits for. When you drag a field the ones that take it are marked. Once the figure is drawn, what goes on each axis is changed with a click on the title of that axis, and the level of analysis and whatever gives colour or size stay above it.'),
  'b-columns': H('Columnas de la tabla', 'Table columns', 'Cada indicador es una columna. Suelta uno al final para añadirla, o haz clic en una columna para decidir si se enseña como cifra, barra, mapa de calor, círculo, densidad o tendencia, si se escribe su valor, y para moverla o quitarla.', 'Each indicator is a column. Drop one at the end to add it, or click a column to decide whether it shows as a figure, a bar, a heat cell, a circle, a density or a trend, whether its value is written, and to move or remove it.'),
  'b-canvas': H('La figura', 'The figure', 'Se dibuja en cuanto tiene su nivel y sus espacios obligatorios están ocupados. Si arrastras un campo encima, te enseña los espacios donde encaja y lo que sustituiría en cada uno. En las redes, un clic en un enlace enseña qué hay detrás de él.', 'It is drawn as soon as it has its level and its required spaces are taken. If you drag a field over it, it shows the spaces the field fits and what it would replace in each. In networks, a click on a link shows what is behind it.'),
  'b-type': H('Tipo de gráfico', 'Chart type', 'Cambia de gráfico dentro de la misma familia sin perder lo que ya has configurado.', 'Switch chart within the same family without losing what you have set up.'),
  'b-tips': H('Consejos', 'Tips', 'Cómo leer este gráfico y qué avisos de tus datos le afectan.', 'How to read this chart and which notices about your data affect it.'),
  'b-export': H('Exportar', 'Export', 'SVG, PNG o los datos de la figura, acompañados por defecto de su ficha de método.', 'SVG, PNG or the data of the figure, with its method note by default.'),
  'b-opts': H('Opciones', 'Options', 'Filtros, colores, etiquetas, anotaciones y todo lo demás. El panel se puede cerrar para dejar sitio a la figura.', 'Filters, colours, labels, annotations and everything else. The panel can be closed to leave room for the figure.'),
  status: H('Barra de estado', 'Status bar', 'Cuántos registros hay cargados y cuánta memoria ocupa la aplicación, además de la licencia y el código fuente.', 'How many records are loaded and how much memory the application takes, plus the licence and the source code.'),
  theme: H('Modo día y noche', 'Light and dark mode', 'Cambia el aspecto de la interfaz. Las figuras se exportan siempre sobre fondo claro, salvo que pidas lo contrario.', 'Changes the look of the interface. Figures are always exported on a light background unless you ask otherwise.'),
  lang: H('Idioma', 'Language', 'Español, inglés o catalán, también para los textos de las figuras.', 'Spanish, English or Catalan, also for the texts of the figures.'),
  'home-learn': H('Para aprender', 'To learn', 'El manual explica cómo se hace cada cosa, los tutoriales son clips cortos de las tareas más comunes y el proyecto de ejemplo trae datos reales con un recorrido paso a paso.', 'The manual explains how each thing is done, the tutorials are short clips of the most common tasks and the example project brings real data with a step-by-step walk.'),
  walk: H('Recorrido del ejemplo', 'Walk through the example', 'Cada paso dice qué mirar en el ejemplo. «Llévame» abre esa parte de la aplicación y, en los pasos de las figuras, «Hazla por mí» la construye. La tarjeta se recoge, y si la cierras se recupera en Ayuda.', 'Each step says what to look at in the example. "Take me there" opens that part of the application and, in the steps about figures, "Build it for me" builds it. The card folds, and if you close it you get it back under Help.'),
  'save-as': H('Guardar como proyecto', 'Save as project', 'Lo que tienes abierto no está guardado en ningún sitio. Este botón lo convierte en un proyecto, con su carpeta en el escritorio o guardado en este navegador en la versión web.', 'What you have open is not stored anywhere. This button turns it into a project, with its folder on the desktop or kept in this browser in the web version.'),
  help: H('Ayuda', 'Help', 'Desde aquí repites este tour cuando quieras, o activas «¿Qué es esto?» para señalar cualquier opción y ver para qué sirve.', 'Repeat this tour from here whenever you like, or switch on "What is this?" to point at any option and see what it is for.'),
};

const TOURS = {
  home: ['home-guided', 'home-project', 'home-quick', 'home-learn', 'theme', 'lang', 'status', 'help'],
  project: ['nav-sources', 'nav-sheet', 'nav-summary', 'nav-issues', 'nav-clean', 'nav-enrich', 'tabs-new', 'tabs-board', 'save-as', 'walk', 'status', 'help'],
  builder: ['b-fields', 'b-layers', 'b-shelves', 'b-columns', 'b-canvas', 'b-under', 'b-type', 'b-tips', 'b-export', 'b-opts', 'tabs-data', 'status', 'help'],
  flow: ['steps', 'guided-progress', 'purpose', 'status', 'help'],
};
const find = (id) => document.querySelector(`[data-help="${id}"]`);

/** Starts the tour that fits what is on screen. */
export function startTour() {
  const inBuilder = !!find('b-canvas');
  const list = state.screen === 'home' ? TOURS.home : inBuilder ? TOURS.builder : state.screen === 'project' ? TOURS.project : TOURS.flow;
  const ids = list.filter((id) => find(id));
  prefs.set('tourAsked', true);
  if (ids.length) setState({ tour: { ids, i: 0, back: { section: state.section } }, tourInvite: false, pointing: false, menu: null });
}
export function endTour() { const b = state.tour?.back; setState({ tour: null, ...(b && state.screen === 'project' && state.tab === 'data' ? { section: b.section } : {}) }); }
export function startPointing() { setState({ pointing: true, tour: null, tourInvite: false, menu: null }); }
/** Asks once, the first time a project is opened, whether to take the tour. */
export function inviteTour() { if (!prefs.get('tourAsked') && !state.guide) setState({ tourInvite: true }); }
const dismissInvite = () => { prefs.set('tourAsked', true); setState({ tourInvite: false }); };

/** Where a bubble goes next to its target: { side, x, y, ax, ay }. */
function place(r, b) {
  const W = window.innerWidth; const Hh = window.innerHeight; const gap = 14; const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  let side = 'inside';
  if (r.left < 320 && r.width < 340 && r.right + gap + b.width < W) side = 'right';
  else if (r.bottom + gap + b.height < Hh) side = 'bottom';
  else if (r.top - gap - b.height > 0) side = 'top';
  else if (r.left - gap - b.width > 0) side = 'left';
  let x = W / 2 - b.width / 2; let y = Hh - b.height - 44;
  if (side === 'right') { x = r.right + gap; y = r.top + r.height / 2 - b.height / 2; }
  if (side === 'left') { x = r.left - gap - b.width; y = r.top + r.height / 2 - b.height / 2; }
  if (side === 'bottom') { x = r.left + r.width / 2 - b.width / 2; y = r.bottom + gap; }
  if (side === 'top') { x = r.left + r.width / 2 - b.width / 2; y = r.top - gap - b.height; }
  x = clamp(x, 8, W - b.width - 8); y = clamp(y, 8, Hh - b.height - 8);
  return { side, x, y, ax: clamp(r.left + r.width / 2 - x, 18, b.width - 18), ay: clamp(r.top + r.height / 2 - y, 18, b.height - 18) };
}

/** A speech bubble that points at an element, with an optional outline around it. */
function Bubble({ el, dim, children, outline = true }) {
  const ref = useRef(null); const [pos, setPos] = useState(null);
  useLayoutEffect(() => {
    if (!el) return undefined;
    el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    const measure = () => { if (!ref.current || !el.isConnected) return; const r = el.getBoundingClientRect(); setPos({ r, ...place(r, ref.current.getBoundingClientRect()) }); };
    measure(); const t = setTimeout(measure, 60);
    window.addEventListener('resize', measure);
    return () => { clearTimeout(t); window.removeEventListener('resize', measure); };
  }, [el, children]);
  const r = pos?.r;
  return html`
    ${outline && r && html`<div class=${'spot' + (dim ? '' : ' soft')} style=${`left:${r.left - 4}px;top:${r.top - 4}px;width:${r.width + 8}px;height:${r.height + 8}px`}></div>`}
    <div ref=${ref} class=${'bubble ' + (pos?.side || '')} role="dialog" style=${pos ? `left:${pos.x}px;top:${pos.y}px;--ax:${pos.ax}px;--ay:${pos.ay}px` : 'visibility:hidden;left:0;top:0'}>${children}</div>`;
}

export function TourHost() {
  const t = state.tour; const pointing = !!state.pointing; const [hover, setHover] = useState(null);
  const id = t ? t.ids[t.i] : null;
  // each step may first show the part of the interface it talks about
  useEffect(() => { if (id) HELP[id]?.go?.(); }, [id]);
  useEffect(() => {
    if (!t) return undefined;
    const key = (e) => { if (e.key === 'Escape') endTour(); else if (e.key === 'ArrowRight' || e.key === 'Enter') step(1); else if (e.key === 'ArrowLeft') step(-1); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [t]);
  useEffect(() => {
    if (!pointing) { setHover(null); return undefined; }
    document.body.classList.add('pointing');
    const move = (e) => { const el = e.target.closest?.('[data-help]'); setHover(el && HELP[el.dataset.help] ? el : null); };
    const stop = (e) => { e.preventDefault(); e.stopPropagation(); setState({ pointing: false }); };
    const key = (e) => { if (e.key === 'Escape') setState({ pointing: false }); };
    document.addEventListener('mousemove', move, true); document.addEventListener('click', stop, true); window.addEventListener('keydown', key);
    return () => { document.body.classList.remove('pointing'); document.removeEventListener('mousemove', move, true); document.removeEventListener('click', stop, true); window.removeEventListener('keydown', key); };
  }, [pointing]);
  const step = (d) => { const cur = state.tour; if (!cur) return; const i = cur.i + d; if (i < 0) return; if (i >= cur.ids.length) endTour(); else setState({ tour: { ...cur, i } }); };

  if (t) {
    const el = find(id); const h = HELP[id]; const last = t.i === t.ids.length - 1;
    return html`<div class="tour-block" onClick=${(e) => e.stopPropagation()}></div>
      <${Bubble} key=${id} el=${el} dim>
        <h3>${tx(h.title)}</h3><div>${tx(h.text)}</div>
        <div class="row" style="margin-top:12px;gap:8px">
          <span class="tiny faint num">${t.i + 1} / ${t.ids.length}</span><span class="grow"></span>
          <button class="btn ghost sm" onClick=${endTour}>${L('Salir', 'Exit')}</button>
          ${t.i > 0 && html`<button class="btn sm" onClick=${() => step(-1)}>${L('Atrás', 'Back')}</button>`}
          <button class="btn primary sm" onClick=${() => step(1)}>${last ? L('Terminar', 'Finish') : L('Siguiente', 'Next')}</button>
        </div><//>`;
  }
  if (pointing) {
    const h = hover ? HELP[hover.dataset.help] : null;
    return html`<div class="point-hint">${L('Pasa el ratón por una opción para ver qué es. Un clic o Esc para salir.', 'Move the pointer over an option to see what it is. Click or Esc to leave.')}</div>
      ${h && html`<${Bubble} key=${hover.dataset.help} el=${hover}><h3>${tx(h.title)}</h3><div>${tx(h.text)}</div><//>`}`;
  }
  if (state.tourInvite && find('help')) {
    return html`<${Bubble} el=${find('help')} outline=${false}>
      <h3>${L('¿Quieres hacer un tour por la herramienta?', 'Would you like a tour of the tool?')}</h3>
      <div>${L('Te señalo las opciones principales y te cuento por encima para qué sirve cada una. Es un minuto, y puedes repetirlo cuando quieras desde Ayuda.', 'I will point at the main options and tell you briefly what each one is for. It takes a minute, and you can repeat it whenever you like from Help.')}</div>
      <div class="row" style="margin-top:12px;gap:8px"><span class="grow"></span>
        <button class="btn sm" onClick=${dismissInvite}>${L('Ahora no', 'Not now')}</button>
        <button class="btn primary sm" onClick=${startTour}>${L('Sí, enséñamela', 'Yes, show me')}</button></div><//>`;
  }
  return null;
}
/** The Help button of the top bar. */
export function helpItems() {
  return [
    { label: L('Hacer el tour', 'Take the tour'), hint: L('Un recorrido por las opciones de esta pantalla', 'A walk through the options of this screen'), icon: 'compass', onClick: startTour },
    { label: L('¿Qué es esto?', 'What is this?'), hint: L('Señala cualquier opción para ver para qué sirve', 'Point at any option to see what it is for'), icon: 'cursor', onClick: startPointing },
  ];
}
export { Icon };
