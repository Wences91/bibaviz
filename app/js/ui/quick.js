// Quick viz: import → quick review → one visualisation. Same engine as a project,
// without the project scaffolding.
import { html, useState } from '../core/ui.js';
import { state, setState, openModal } from '../core/store.js';
import { L, tx, plural } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { fmt } from '../core/util.js';
import { touchMeta } from '../data/workspace.js';
import { Steps, DropZone, Note, Modal } from './components.js';
import { importPicked, pickAndImport, IssueCard } from './datapanels.js';
import { openImport, DbPill } from './importflow.js';
import { useIssues } from './workspace.js';
import { SheetPanel } from './sheet.js';
import { CleanPanel } from './cleanpanel.js';
import { NewVizTab, VizTab } from './viztab.js';
import { NewProjectForm } from './home.js';
import { convertToProject } from './session.js';

export function SaveAsProject() {
  return html`<${Modal} title=${L('Guardar como proyecto', 'Save as project')} subtitle=${L('Conserva los datos, las decisiones de limpieza y la visualización, y sigue trabajando con todas las opciones de un proyecto.', 'Keep the data, the cleaning decisions and the visualisation, and carry on with every option a project offers.')}>
    <${NewProjectForm} onCreate=${convertToProject} cta=${L('Guardar proyecto', 'Save project')} /><div class="sp-16"></div><//>`;
}
export const saveAsProject = () => openModal(() => html`<${SaveAsProject} />`);

/** Compact review of the dataset shared by the quick and guided modes. */
export function ReviewStep({ ws, families = null, onNext, nextLabel }) {
  const all = useIssues(ws); const [sub, setSub] = useState(null);
  const onAct = (issue) => {
    if (issue.section === 'clean') { setState({ cleanTool: issue.tool }); setSub('clean'); } else if (issue.filter) { setState({ sheetFilter: { ...issue.filter, label: tx(issue.title) } }); setSub('sheet'); }
  };
  if (sub) {
    return html`<div class="col grow" style="gap:0;min-height:0">
      <div class="row" style="padding:10px 30px 0"><a class="row small" style="gap:6px" onClick=${() => { setSub(null); setState({ cleanTool: null, sheetFilter: null }); }}><${Icon} name="arrowL" size=${14} /> ${L('Volver a la revisión', 'Back to the review')}</a></div>
      <div class="main grow" style="min-height:0">${sub === 'clean' ? html`<${CleanPanel} ws=${ws} />` : html`<${SheetPanel} ws=${ws} />`}</div></div>`;
  }
  const rel = (i) => !families || !i.families?.length || i.families.some((f) => families.includes(f));
  const issues = all.filter((i) => i.severity !== 'info' && rel(i)); const other = all.filter((i) => i.severity !== 'info' && !rel(i));
  return html`<div class="page grow"><div class="page-inner narrow" style="padding-top:34px">
    <div class="eyebrow">${L('Revisión', 'Review')}</div><div class="sp-8"></div>
    <h2>${issues.length ? L('Antes de visualizar, echa un vistazo a esto', 'Before visualising, have a look at this') : L('Tus datos están listos', 'Your data are ready')}</h2>
    <p class="muted" style="margin:6px 0 20px">${issues.length ? L('He detectado aspectos de los datos que pueden afectar a la figura. No hace falta resolverlos todos. Decide cuáles importan para lo que quieres mostrar.', 'I found aspects of the data that may affect the figure. Not all need fixing. Decide which matter for what you want to show.') : L('No he detectado problemas relevantes para lo que quieres hacer.', 'No relevant problems for what you want to do were found.')}</p>
    <div class="col" style="gap:10px">${issues.slice(0, 8).map((i) => html`<${IssueCard} key=${i.id} ws=${ws} issue=${i} onAct=${onAct} />`)}</div>
    ${other.length > 0 && html`<p class="small muted" style="margin-top:14px">${L(`Hay ${other.length} avisos más que no afectan a este tipo de análisis.`, `There are ${other.length} more notices that do not affect this kind of analysis.`)}</p>`}
    <div class="row" style="margin-top:24px">
      <button class="btn" onClick=${() => setSub('sheet')}><${Icon} name="table" size=${15} /> ${L('Ver la hoja de datos', 'See the data sheet')}</button>
      <button class="btn" onClick=${() => { setState({ cleanTool: null }); setSub('clean'); }}><${Icon} name="sparkle" size=${15} /> ${L('Herramientas de limpieza', 'Cleaning tools')}</button>
      <div class="grow"></div>
      <button class="btn primary lg" onClick=${onNext}>${nextLabel || L('Elegir visualización', 'Choose visualisation')} <${Icon} name="arrowR" size=${15} /></button>
    </div>
  </div></div>`;
}

export function DataStep({ ws, onNext, title, text }) {
  return html`<div class="page grow"><div class="page-inner narrow" style="padding-top:34px">
    <div class="eyebrow">${L('Datos', 'Data')}</div><div class="sp-8"></div>
    <h2>${title || L('¿Con qué datos trabajamos?', 'Which data shall we work with?')}</h2>
    <p class="muted" style="margin:6px 0 20px">${text || L('Importa uno o varios archivos. Si mezclas bases de datos, te preguntaré cómo combinarlas.', 'Import one or several files. If you mix databases, I will ask how to combine them.')}</p>
    <${DropZone} compact=${ws.records.length > 0} onFiles=${(f) => importPicked(ws, f)} onPick=${() => pickAndImport(ws)}
      title=${ws.records.length ? L('Añadir más archivos', 'Add more files') : L('Suelta aquí tus archivos o haz clic para elegirlos', 'Drop your files here or click to choose them')}
      text=${ws.records.length ? null : 'Web of Science · Scopus · OpenAlex · RIS · BibTeX'} />
    <div class="sp-8"></div>
    <div class="row"><span class="small muted">${L('¿No tienes archivo?', 'No file at hand?')}</span><button class="btn sm" onClick=${() => openImport(ws)}><${Icon} name="search" size=${15} /> ${L('Buscar en OpenAlex o ver cómo exportar', 'Search OpenAlex or see how to export')}</button></div>
    ${ws.sources.length > 0 && html`<div class="sp-24"></div><div class="card list">${ws.sources.map((s) => html`<div class="item" key=${s.id}><${DbPill} db=${s.db} /><div class="grow ellipsis" style="font-weight:560">${s.name}</div><span class="num small">${fmt(s.records)}</span></div>`)}</div>
      <div class="sp-16"></div><${Note}><b>${fmt(ws.records.length)} ${plural(ws.records.length, 'registro único', 'registros únicos', 'unique record', 'unique records')}</b> ${L('en el conjunto de datos.', 'in the dataset.')}<//>
      <div class="row" style="margin-top:22px"><div class="grow"></div><button class="btn primary lg" onClick=${onNext}>${L('Continuar', 'Continue')} <${Icon} name="arrowR" size=${15} /></button></div>`}
  </div></div>`;
}

export function Quick() {
  const ws = state.ws; const step = ws.records.length ? (state.quickStep || 0) : 0;
  const go = (s) => setState({ quickStep: s, cleanTool: null, sheetFilter: null, section: 'sources' });
  const view = ws.views[0];
  return html`<div class="col grow" style="gap:0;min-height:0">
    <div class="row" style="padding:10px 18px;border-bottom:1px solid var(--line);background:var(--panel)">
      <div class="steps">${[L('Datos', 'Data'), L('Revisión', 'Review'), L('Visualización', 'Visualisation')].map((s, i) => html`
        ${i > 0 && html`<span class="bar"></span>`}<a class=${'st' + (i === step ? ' on' : i < step ? ' done' : '')} style=${`color:inherit;cursor:${ws.records.length ? 'pointer' : 'default'}`} onClick=${() => ws.records.length && go(i)}><i>${String(i + 1).padStart(2, '0')}</i>${s}</a>`)}</div>
      <div class="grow"></div>
      ${ws.records.length > 0 && html`<button class="btn sm" onClick=${saveAsProject}><${Icon} name="save" size=${15} /> ${L('Guardar como proyecto', 'Save as project')}</button>`}
    </div>
    ${step === 0 && html`<${DataStep} ws=${ws} onNext=${() => go(1)} />`}
    ${step === 1 && html`<${ReviewStep} ws=${ws} onNext=${() => go(2)} />`}
    ${step === 2 && (view ? html`<${VizTab} key=${view.id} ws=${ws} view=${view} onBack=${() => { ws.views = []; touchMeta(ws); setState({}); }} />`
      : html`<${NewVizTab} ws=${ws} onCreate=${(v) => { ws.views = [v]; touchMeta(ws); setState({}); }} />`)}
  </div>`;
}
export { Steps };
