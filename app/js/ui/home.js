// Start screen: the three ways of working.
import { html, useState, useEffect, useLayoutEffect, useRef } from '../core/ui.js';
import { openModal, closeModal, toast } from '../core/store.js';
import { L } from '../core/i18n.js';
import { Icon, Logo, Wordmark } from '../core/icons.js';
import { openResponsible } from './responsible.js';
import { isDesktop, recentProjects, pickProjectFolder, listBrowserProjects, baseName, forgetProject } from '../core/platform.js';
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
      : html`<${Note} kind="plain">${L('En la versión de navegador el proyecto se guarda en el almacenamiento de este navegador. La aplicación de escritorio lo guarda en una carpeta de tu ordenador.', 'In the browser version the project is kept in this browser\'s storage. The desktop app stores it in a folder on your computer.')}<//>`}
    <div class="row"><div class="grow"></div><button class="btn primary lg" disabled=${!ready || busy} onClick=${submit}>${cta || L('Crear proyecto', 'Create project')}</button></div>
  </div>`;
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
  if (mode === 'new') {
    return html`<${Modal} title=${L('Nuevo proyecto', 'New project')} subtitle=${L('Un proyecto reúne tus datos y todas las visualizaciones que construyas sobre ellos.', 'A project gathers your data and every visualisation you build on it.')}>
      <${NewProjectForm} onCreate=${createProject} /><div class="sp-16"></div><//>`;
  }
  return html`<${Modal} title=${L('Proyecto', 'Project')} subtitle=${L('Empieza uno nuevo o continúa donde lo dejaste.', 'Start a new one or pick up where you left off.')}>
    <div class="grid c2">
      <${Choice} title=${L('Nuevo proyecto', 'New project')} text=${L('Crea la carpeta del proyecto e importa tus primeros datos.', 'Create the project folder and import your first data.')}
        art=${html`<${Icon} name="plus" size=${30} />`} artHeight=${64} onClick=${() => setMode('new')} />
      <${Choice} title=${L('Abrir proyecto', 'Open project')} text=${isDesktop ? L('Elige la carpeta de un proyecto existente.', 'Choose the folder of an existing project.') : L('Elige uno de los proyectos guardados en este navegador.', 'Pick one of the projects stored in this browser.')}
        art=${html`<${Icon} name="folder" size=${30} />`} artHeight=${64} off=${!isDesktop && !recents.length}
        why=${L('Aún no hay proyectos guardados', 'No saved projects yet')} onClick=${async () => { if (isDesktop) { await openProjectDialog(); closeModal(); } }} />
    </div>
    ${recents.length > 0 && html`<div class="sp-24"></div><h4>${L('Recientes', 'Recent')}</h4><div class="sp-8"></div>
      <div class="card list">${recents.map((r) => { const gone = avail[r.dir] === false; return html`<div key=${r.dir} class=${'item' + (gone ? '' : ' click')} onClick=${() => !gone && open(r.dir)}>
        <${Icon} name="folder" style="color:var(--ink-3)" /><div class="grow" style=${'min-width:0' + (gone ? ';opacity:.5' : '')}><div style="font-weight:600" class="ellipsis">${r.name || baseName(r.dir)}</div>
        ${isDesktop && html`<div class="tiny faint ellipsis">${gone ? L('No disponible porque la carpeta se ha movido o borrado. Si sigue existiendo, ábrela con «Abrir proyecto».', 'Unavailable because the folder was moved or deleted. If it still exists, open it with "Open project".') : r.dir}</div>`}</div>
        ${isDesktop && html`<button class="btn ghost sm icon" title=${L('Quitar de la lista', 'Remove from list')} onClick=${(e) => { e.stopPropagation(); forgetProject(r.dir); setAvail({ ...avail }); }}><${Icon} name="x" size=${14} /></button>`}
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
    <div class="foot row wrap" style="gap:8px 30px">
      <span><${Formats} /></span>
      <span>${L('Tus datos no salen de tu ordenador', 'Your data never leaves your computer')}</span>
      <a onClick=${openResponsible} style="color:inherit">${L('Conforme a', 'In line with')} <${Brand} id="dora" /> ${L('y', 'and')} <${Brand} id="coara" /></a>
      <span>${L('Ideada por Wenceslao Arroyo-Machado, elaborada guiando a Claude (Fable 5.2). Código abierto.', 'Conceived by Wenceslao Arroyo-Machado, built by guiding Claude (Fable 5.2). Open source.')}</span>
    </div>
  </div></main>`;
}
