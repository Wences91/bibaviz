// Start screen: the three ways of working.
import { html, useState, useEffect, useLayoutEffect, useRef } from '../core/ui.js';
import { openModal, closeModal, toast } from '../core/store.js';
import { L } from '../core/i18n.js';
import { Icon, Logo, Wordmark } from '../core/icons.js';
import { openResponsible } from './responsible.js';
import { openManual } from './manual.js';
import { openExample } from './example.js';
import { isDesktop, recentProjects, pickProjectFolder, listBrowserProjects, removeBrowserProject, baseName, forgetProject, storageInfo, openExternal, desktopUrl, REPO_URL } from '../core/platform.js';
import { state } from '../core/store.js';
import { fmt } from '../core/util.js';
import { Choice, Modal, Note, focusNow } from './components.js';
import { Art } from './art.js';
import { BetaBadge } from './beta.js';
import { Brand, Formats, Pipe } from './brands.js';
import { createProject, openProjectDir, openProjectDialog, startQuick, startGuided } from './session.js';
import { isProject } from '../data/projectio.js';

export function NewProjectForm({ onCreate, cta }) {
  const [name, setName] = useState('');
  const [parent, setParent] = useState('');
  const [busy, setBusy] = useState(false);
  const ready = name.trim().length > 0 && (!isDesktop || parent);
  const submit = async () => { if (!ready || busy) return; setBusy(true); const ok = await onCreate(name, parent); setBusy(false); if (ok) closeModal(); };
  return html`<div class="col" style="gap:14px">
    <label class="field"><span>${L('Nombre del proyecto', 'Project name')}</span>
      <input class="input" ref=${focusNow} value=${name} placeholder=${L('p. ej. Inteligencia artificial en bibliotecas', 'e.g. Artificial intelligence in libraries')}
        onInput=${(e) => setName(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && submit()} /></label>
    ${isDesktop ? html`<div class="field"><span>${L('Dónde guardarlo', 'Where to store it')}</span>
        <div class="row"><div class="input grow ellipsis" style="line-height:32px;color:${parent ? 'inherit' : 'var(--ink-3)'}">${parent || L('Elige una carpeta', 'Choose a folder')}</div>
        <button class="btn" onClick=${async () => { const d = await pickProjectFolder({ create: true }); if (d) setParent(d); }}><${Icon} name="folder" size=${16} /> ${L('Elegir…', 'Choose…')}</button></div>
        <span class="tiny faint">${L('Se creará dentro una carpeta con el nombre del proyecto, con los datos, las fuentes originales, las visualizaciones y un registro de decisiones, todo en archivos legibles.', 'A folder named after the project will be created inside, holding data, original sources, visualisations and a decisions log, all in readable files.')}</span></div>`
      : html`<${WhereStored} />`}
    <div class="row"><div class="grow"></div><button class="btn primary lg" disabled=${!ready || busy} onClick=${submit}>${cta || L('Crear proyecto', 'Create project')}</button></div>
  </div>`;
}

const MB = (b) => (b >= 1073741824 ? fmt(b / 1073741824, 1) + ' GB' : fmt(Math.max(1, Math.round(b / 1048576))) + ' MB');
/** In the web version, where a project is kept: in this browser, on this computer, and how much room there is. */
export function WhereStored() {
  const [info, setInfo] = useState(null);
  useEffect(() => { storageInfo().then(setInfo); }, []);
  if (isDesktop) return null;
  return html`<${Note} icon="lock"><b>${L('En esta versión web los proyectos se guardan en este navegador, en este ordenador.', 'In this web version projects are kept in this browser, on this computer.')}</b> ${L('No se suben a ningún servidor ni se ven desde otro navegador u otro equipo, y se pierden si borras los datos de navegación de esta página.', 'They are not uploaded to any server nor seen from another browser or another machine, and they are lost if you clear the browsing data of this page.')}
    ${info && info.quota > 0 && html` ${L(`Ahora ocupan ${MB(info.usage)} de los ${MB(info.quota)} que el navegador deja usar.`, `They now take ${MB(info.usage)} of the ${MB(info.quota)} the browser lets this page use.`)}`}
    ${' '}${L('Para guardarlos en una carpeta tuya, usa la', 'To keep them in a folder of your own, use the')} <a onClick=${() => openExternal(desktopUrl(state.lang))}>${L('aplicación de escritorio', 'desktop app')}</a>.<//>`;
}

function ProjectStart() {
  const [mode, setMode] = useState(null);
  const [browserList, setBrowserList] = useState([]);
  const [avail, setAvail] = useState({});
  useEffect(() => {
    if (!isDesktop) { listBrowserProjects().then(setBrowserList); return; }
    Promise.all(recentProjects().map(async (r) => [r.dir, await isProject(r.dir)])).then((list) => setAvail(Object.fromEntries(list)));
  }, []);
  const recents = isDesktop ? recentProjects() : browserList.map((n) => ({ dir: '/projects/' + n, name: n }));
  const open = async (dir) => { if (await openProjectDir(dir)) closeModal(); };
  const [doomed, setDoomed] = useState(null);   // the project of this browser about to be deleted, once confirmed
  const drop = async (name) => { await removeBrowserProject(name); forgetProject('/projects/' + name); setDoomed(null); setBrowserList(await listBrowserProjects()); toast(L('Proyecto eliminado de este navegador', 'Project deleted from this browser')); };
  if (mode === 'new') {
    return html`<${Modal} title=${L('Nuevo proyecto', 'New project')} subtitle=${L('Un proyecto reúne tus datos y todas las visualizaciones que construyas sobre ellos.', 'A project gathers your data and every visualisation you build on it.')}>
      <${NewProjectForm} onCreate=${createProject} /><div class="sp-16"></div><//>`;
  }
  return html`<${Modal} title=${L('Proyecto', 'Project')} subtitle=${L('Empieza uno nuevo o continúa donde lo dejaste.', 'Start a new one or pick up where you left off.')}>
    <div class="grid c2">
      <${Choice} title=${L('Nuevo proyecto', 'New project')} text=${isDesktop ? L('Crea la carpeta del proyecto e importa tus primeros datos.', 'Create the project folder and import your first data.') : L('Crea el proyecto en este navegador e importa tus primeros datos.', 'Create the project in this browser and import your first data.')}
        art=${html`<${Icon} name="plus" size=${30} />`} artHeight=${64} onClick=${() => setMode('new')} />
      <${Choice} title=${L('Abrir proyecto', 'Open project')} text=${isDesktop ? L('Elige la carpeta de un proyecto existente.', 'Choose the folder of an existing project.') : L('Elige uno de los proyectos guardados en este navegador.', 'Pick one of the projects stored in this browser.')}
        art=${html`<${Icon} name="folder" size=${30} />`} artHeight=${64} off=${!isDesktop && !recents.length}
        why=${L('Aún no hay proyectos guardados', 'No saved projects yet')} onClick=${async () => { if (isDesktop) { await openProjectDialog(); closeModal(); } }} />
    </div>
    ${!isDesktop && html`<div class="sp-16"></div><${WhereStored} />`}
    ${recents.length > 0 && html`<div class="sp-24"></div><h4>${isDesktop ? L('Recientes', 'Recent') : L('Guardados en este navegador', 'Kept in this browser')}</h4><div class="sp-8"></div>
      <div class="card list">${recents.map((r) => { const gone = avail[r.dir] === false; return html`<div key=${r.dir} class=${'item' + (gone ? '' : ' click')} onClick=${() => !gone && open(r.dir)}>
        <${Icon} name="folder" style="color:var(--ink-3)" /><div class="grow" style=${'min-width:0' + (gone ? ';opacity:.5' : '')}><div style="font-weight:600" class="ellipsis">${r.name || baseName(r.dir)}</div>
        ${isDesktop && html`<div class="tiny faint ellipsis">${gone ? L('No disponible porque la carpeta se ha movido o borrado. Si sigue existiendo, ábrela con «Abrir proyecto».', 'Unavailable because the folder was moved or deleted. If it still exists, open it with "Open project".') : r.dir}</div>`}</div>
        ${isDesktop && html`<button class="btn ghost sm icon" title=${L('Quitar de la lista', 'Remove from list')} onClick=${(e) => { e.stopPropagation(); forgetProject(r.dir); setAvail({ ...avail }); }}><${Icon} name="x" size=${14} /></button>`}
        ${!isDesktop && (doomed === r.name
          ? html`<span class="small" style="color:var(--danger)" onClick=${(e) => e.stopPropagation()}>${L('Se borra para siempre.', 'It is deleted for good.')} <a style="color:inherit;font-weight:600" onClick=${() => drop(r.name)}>${L('Eliminar', 'Delete')}</a> <span class="faint">|</span> <a onClick=${() => setDoomed(null)}>${L('Cancelar', 'Cancel')}</a></span>`
          : html`<button class="btn ghost sm icon" title=${L('Eliminar este proyecto del navegador', 'Delete this project from the browser')} onClick=${(e) => { e.stopPropagation(); setDoomed(r.name); }}><${Icon} name="trash" size=${14} /></button>`)}
        ${!gone && html`<${Icon} name="chevR" size=${15} style="color:var(--ink-3)" />`}</div>`; })}</div>`}
    <div class="sp-16"></div>
  <//>`;
}

// The welcome plays once, the first time the start screen shows after the application opens.
let welcomed = false;
const WELCOME_MS = 4700;

export function Home() {
  const [intro, setIntro] = useState(() => !welcomed && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const mark = useRef(null);
  useLayoutEffect(() => {
    welcomed = true; if (!intro) return undefined;
    // the mark starts in the middle of the window and then settles into its place
    const el = mark.current; const page = el.closest('.page').getBoundingClientRect(); const r = el.getBoundingClientRect();
    el.style.setProperty('--iy', Math.round(page.top + page.height / 2 - (r.top + r.height / 2)) + 'px');
    const t = setTimeout(() => setIntro(false), WELCOME_MS); return () => clearTimeout(t);
  }, []);
  return html`<main class=${'page home' + (intro ? ' intro' : '')} onMouseDown=${intro ? () => setIntro(false) : null}><div class="page-inner">
    <div class="hero">
      <div class="mark" ref=${mark}><${Logo} size=${104} intro=${intro} /></div>
      <h1><${Wordmark} /> <${BetaBadge} /></h1>
      <div class="ask-big">${L('¿Qué quieres hacer?', 'What do you want to do?')}</div>
    </div>
    <div class="grid c3">
      <${Choice} center help="home-guided" kicker=${L('Para empezar', 'To get started')} title=${L('Análisis guiado', 'Guided analysis')} art=${html`<${Art} name="guided" w=${150} />`}
        text=${L('Parte de lo que quieres saber. Te acompaña paso a paso para saber qué datos necesitas y dónde conseguirlos, qué revisar y qué visualización responde a tu pregunta.', 'Start from what you want to know. It walks you through each step to work out which data you need and where to get it, what to check and which visualisation answers your question.')}
        onClick=${startGuided} />
      <${Choice} center help="home-project" kicker=${L('El más completo', 'The most complete')} title=${L('Proyecto', 'Project')} art=${html`<${Art} name="project" w=${150} />`}
        text=${L('Combina y depura datos de varias bases en una hoja de datos y construye sobre ella todas las visualizaciones que necesites, en pestañas.', 'Combine and clean data from several databases in one data sheet and build as many visualisations as you need on top of it, in tabs.')}
        onClick=${() => openModal(() => html`<${ProjectStart} />`)} />
      <${Choice} center help="home-quick" kicker=${L('Una sola figura', 'A single figure')} title=${L('Visualización rápida', 'Quick viz')} art=${html`<${Art} name="quick" w=${150} />`}
        text=${L('A tiro hecho. Importa los datos, haz una limpieza mínima, elige una visualización y expórtala. Sin crear un proyecto.', 'Straight to the point. Import data, do a minimal clean-up, pick one visualisation and export it. No project needed.')}
        onClick=${startQuick} />
    </div>
    <div class="learn row wrap" data-help="home-learn">
      <span class="faint">${L('Para aprender a usarlo', 'To learn how to use it')}</span>
      <a onClick=${() => openManual()}><${Icon} name="book" size=${15} /> ${L('Manual', 'Manual')}</a>
      <a onClick=${() => openManual('tutorials')}><${Icon} name="play" size=${15} /> ${L('Tutoriales', 'Tutorials')}</a>
      <a onClick=${openExample}><${Icon} name="layers" size=${15} /> ${L('Proyecto de ejemplo', 'Example project')}</a>
    </div>
    <div class="foot row wrap" style="gap:8px 30px">
      <span><${Formats} /></span>
      ${isDesktop ? html`<span>${L('Tus datos no salen de tu ordenador', 'Your data never leaves your computer')}</span>`
        : html`<span>${L('Tus datos se procesan en este navegador y no se envían a ningún servidor. Para más seguridad, usa la', 'Your data are processed in this browser and are not sent to any server. For more safety, use the')} <a onClick=${() => openExternal(desktopUrl(state.lang))}>${L('versión de escritorio', 'desktop version')}</a></span>`}
      <a onClick=${openResponsible} style="color:inherit">${L('Conforme a', 'In line with')} <${Brand} id="dora" /> ${L('y', 'and')} <${Brand} id="coara" /></a>
    </div>
    <div class="foot credits-line row wrap" style="gap:6px 0">
      <span>2026</span><${Pipe} /><a onClick=${() => openExternal(REPO_URL + '/blob/main/LICENSE')} title=${L('Código bajo licencia MIT. Guías, textos e ilustraciones bajo CC BY 4.0.', 'Code under the MIT licence. Guides, texts and illustrations under CC BY 4.0.')}>${L('Licencia MIT', 'MIT licence')}</a>
      <${Pipe} /><span class="bsf">Bibliometricians Sans Frontières</span>
      <${Pipe} /><a onClick=${() => openExternal('https://influscience.eu')}>InfluScience</a><${Pipe} /><a onClick=${() => openExternal('https://ec3metrics.com')}>EC3metrics</a>
    </div>
  </div></main>`;
}
