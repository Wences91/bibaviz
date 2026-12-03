// Quick viz: import → quick review → one visualisation. Same engine as a project,
// without the project scaffolding.
import { html, useState } from '../core/ui.js';
import { state, setState, openModal } from '../core/store.js';
import { L, tx, plural } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { fmt } from '../core/util.js';
import { touchMeta } from '../data/workspace.js';
import { DropZone, Modal } from './components.js';
import { Stage, Recap, StageNav } from './flow.js';
import { importPicked, pickAndImport, IssueCard } from './datapanels.js';
import { openSearch, openHowTo, DbPill } from './importflow.js';
import { Formats } from './brands.js';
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

/** Review of the dataset shared by the quick and guided modes: the notices that matter, then a summary. */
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
  const high = issues.filter((i) => i.severity === 'high').length;
  return html`<${Stage} title=${issues.length ? L('¿Hay algo que revisar antes?', 'Is there anything to review first?') : L('Tus datos están listos', 'Your data are ready')}
      text=${issues.length ? L('He detectado aspectos de los datos que pueden afectar a la figura. No hace falta resolverlos todos. Decide cuáles importan para lo que quieres mostrar.', 'I found aspects of the data that may affect the figure. Not all need fixing. Decide which matter for what you want to show.') : L('No he detectado problemas relevantes para lo que quieres hacer.', 'No relevant problems for what you want to do were found.')}>
    ${issues.length > 0 && html`<div class="col left" style="gap:10px">${issues.slice(0, 8).map((i) => html`<${IssueCard} key=${i.id} ws=${ws} issue=${i} onAct=${onAct} />`)}</div>`}
    <${Recap} rows=${[
      [L('Registros', 'Records'), html`<span class="num">${fmt(ws.records.length)}</span>`],
      [L('Avisos que te afectan', 'Notices that affect you'), issues.length ? L(`${issues.length}, de los que ${high} limitan mucho el análisis`, `${issues.length}, of which ${high} strongly limit the analysis`) : L('Ninguno', 'None')],
      other.length > 0 && [L('Otros avisos', 'Other notices'), L(`${other.length} que no afectan a este tipo de análisis`, `${other.length} that do not affect this kind of analysis`)],
    ]} />
    <${StageNav} onNext=${onNext} nextLabel=${nextLabel || L('Elegir visualización', 'Choose visualisation')}
      alt=${html`<button class="btn" onClick=${() => setSub('sheet')}><${Icon} name="table" size=${15} /> ${L('Ver la hoja de datos', 'See the data sheet')}</button>
        <button class="btn" onClick=${() => { setState({ cleanTool: null }); setSub('clean'); }}><${Icon} name="sparkle" size=${15} /> ${L('Herramientas de limpieza', 'Cleaning tools')}</button>`} />
  <//>`;
}

export function DataStep({ ws, onNext, onBack, title, text, query = '' }) {
  return html`<${Stage} title=${title || L('¿Con qué datos trabajamos?', 'Which data shall we work with?')}
      text=${text || L('Importa uno o varios archivos. Si mezclas bases de datos, te preguntaré cómo combinarlas.', 'Import one or several files. If you mix databases, I will ask how to combine them.')}>
    <${DropZone} compact=${ws.records.length > 0} where=${ws.records.length ? null : whereRead(ws)} onFiles=${(f) => importPicked(ws, f)} onPick=${() => pickAndImport(ws)}
      title=${ws.records.length ? L('Añadir más archivos', 'Add more files') : L('Suelta aquí tus archivos o haz clic para elegirlos', 'Drop your files here or click to choose them')}
      text=${ws.records.length ? null : html`<${Formats} />`} />
    <div class="row wrap" style="justify-content:center;margin-top:12px"><span class="small muted">${L('¿No tienes archivo?', 'No file at hand?')}</span>
      <button class="btn sm" onClick=${() => openSearch(ws, { query })}><${Icon} name="search" size=${15} /> ${L('Buscar en OpenAlex', 'Search OpenAlex')}</button>
      <button class="btn sm" onClick=${openHowTo}><${Icon} name="help" size=${15} /> ${L('Cómo exportar de cada base', 'How to export from each database')}</button></div>
    ${ws.sources.length > 0 && html`<div class="card list left" style="margin-top:24px">${ws.sources.map((s) => html`<div class="item" key=${s.id}><${DbPill} db=${s.db} /><div class="grow ellipsis" style="font-weight:560">${s.name}</div><span class="num small">${fmt(s.records)}</span></div>`)}</div>
      <p class="muted" style="margin-top:14px"><b class="num" style="color:var(--ink)">${fmt(ws.records.length)}</b> ${plural(ws.records.length, 'registro único', 'registros únicos', 'unique record', 'unique records')} ${L('en el conjunto de datos.', 'in the dataset.')}</p>`}
    <${StageNav} onBack=${onBack} onNext=${ws.sources.length > 0 ? onNext : null} />
  <//>`;
}

const goStep = (s) => setState({ quickStep: s, cleanTool: null, sheetFilter: null, section: 'sources' });
/** The steps of the quick visualisation, for the top bar. */
export function quickFlow() {
  const ws = state.ws; if (!ws) return null;
  return { names: [L('Datos', 'Data'), L('Revisión', 'Review'), L('Visualización', 'Visualisation')], current: ws.records.length ? (state.quickStep || 0) : 0, canGo: () => ws.records.length > 0, go: goStep };
}

export function Quick() {
  const ws = state.ws; const step = ws.records.length ? (state.quickStep || 0) : 0;
  const view = ws.views[0];
  return html`<div class="col grow" style="gap:0;min-height:0">
    ${step === 0 && html`<${DataStep} ws=${ws} onNext=${() => goStep(1)} />`}
    ${step === 1 && html`<${ReviewStep} ws=${ws} onNext=${() => goStep(2)} />`}
    ${step === 2 && (view ? html`<${VizTab} key=${view.id} ws=${ws} view=${view} onBack=${() => { ws.views = []; touchMeta(ws); setState({}); }} />`
      : html`<${NewVizTab} ws=${ws} onCreate=${(v) => { ws.views = [v]; touchMeta(ws); setState({}); }} />`)}
  </div>`;
}
