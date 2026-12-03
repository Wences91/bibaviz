// Project workspace: the data area (sources, sheet, summary, problems, cleaning,
// enrichment) and one tab per visualisation, like the sheets of a workbook.
import { html, useEffect, useMemo, useState } from '../core/ui.js';
import { state, setState } from '../core/store.js';
import { L, tx } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { fmt } from '../core/util.js';
import { touchMeta } from '../data/workspace.js';
import { findIssues } from '../data/issues.js';
import { scheduleSave } from './session.js';
import { isDesktop } from '../core/platform.js';
import { SourcesPanel, SummaryPanel, IssuesPanel } from './datapanels.js';
import { SheetPanel } from './sheet.js';
import { CleanPanel } from './cleanpanel.js';
import { EnrichPanel } from './enrichpanel.js';
import { VizTab, NewVizTab, viewTitle } from './viztab.js';
import { BoardTab, newBoard, touchBoard } from './board.js';
import { openMenu } from './components.js';
import { FAMILIES } from '../viz/catalog.js';
import { inviteTour } from './tour.js';
import { activeCleaning } from '../data/workspace.js';

export const SECTIONS = [
  ['sources', 'database', { es: 'Fuentes', en: 'Sources' }],
  ['sheet', 'table', { es: 'Hoja de datos', en: 'Data sheet' }],
  ['summary', 'summary', { es: 'Resumen', en: 'Summary' }],
  ['issues', 'alert', { es: 'Problemas', en: 'Problems' }],
  ['clean', 'sparkle', { es: 'Limpieza', en: 'Cleaning' }],
  ['enrich', 'globe', { es: 'Enriquecer', en: 'Enrich' }],
];

const PENDING = Object.assign([], { pending: true });
/**
 * Problems are recomputed only when the data change. With a large dataset looking for them
 * takes seconds, so it is done after the screen is drawn: meanwhile the list is the one there
 * was, marked as `pending`.
 */
export function useIssues(ws) {
  const big = ws.records.length > 8000;
  const [late, setLate] = useState(null);
  const now = useMemo(() => (big ? null : findIssues(ws)), [ws, ws.dataVersion, big]);
  useEffect(() => {
    if (!big) return undefined;
    const id = setTimeout(() => setLate({ ws, v: ws.dataVersion, list: findIssues(ws) }), 80);
    return () => clearTimeout(id);
  }, [ws, ws.dataVersion, big]);
  if (!big) return now;
  if (late?.ws !== ws) return PENDING;
  return late.v === ws.dataVersion ? late.list : Object.assign([...late.list], { pending: true });
}

export function DataArea({ ws }) {
  const issues = useIssues(ws);
  const nIssues = issues.filter((i) => i.severity !== 'info').length;
  const sec = state.section; const nClean = activeCleaning(ws).length;
  return html`<div class="work">
    <nav class="side">
      <h4>${L('Datos', 'Data')}</h4>
      ${SECTIONS.map(([id, icon, label]) => html`<button key=${id} data-help=${'nav-' + id} class=${'nav' + (sec === id ? ' on' : '')} onClick=${() => setState({ section: id })}>
        <${Icon} name=${icon} size=${17} /> ${tx(label)}
        ${id === 'sheet' && ws.records.length > 0 && html`<span class="count">${fmt(ws.records.length)}</span>`}
        ${id === 'sources' && ws.sources.length > 0 && html`<span class="count">${ws.sources.length}</span>`}
        ${id === 'issues' && nIssues > 0 && html`<span class="count alert">${nIssues}</span>`}
        ${id === 'clean' && nClean > 0 && html`<span class="count" title=${L('Filtros y reglas de limpieza activos', 'Active cleaning filters and rules')}>${nClean}</span>`}
      </button>`)}
      <div class="grow"></div>
      ${ws.kind === 'project' && ws.dir && html`<div class="tiny faint" style="padding:10px;word-break:break-all" title=${isDesktop ? L('La carpeta del proyecto', 'The folder of the project') : L('En la versión web el proyecto se guarda en este navegador, en este ordenador, y no en una carpeta ni en un servidor.', 'In the web version the project is kept in this browser, on this computer, and neither in a folder nor on a server.')}>${isDesktop ? ws.dir : L('Guardado en este navegador', 'Kept in this browser')}</div>`}
    </nav>
    <section class="main">
      ${sec === 'sources' && html`<${SourcesPanel} ws=${ws} />`}
      ${sec === 'sheet' && html`<${SheetPanel} ws=${ws} />`}
      ${sec === 'summary' && html`<${SummaryPanel} ws=${ws} />`}
      ${sec === 'issues' && html`<${IssuesPanel} ws=${ws} issues=${issues} />`}
      ${sec === 'clean' && html`<${CleanPanel} ws=${ws} />`}
      ${sec === 'enrich' && html`<${EnrichPanel} ws=${ws} />`}
    </section>
  </div>`;
}

function Tabs({ ws }) {
  const tab = state.tab;
  const close = (v, e) => {
    e.stopPropagation();
    ws.views = ws.views.filter((x) => x !== v); ws.dirty.views.add(v.id); touchMeta(ws);
    setState({ tab: tab === v.id ? 'data' : tab });
  };
  const menu = (v, e) => {
    e.preventDefault();
    openMenu({ x: e.clientX, y: e.clientY - 8 }, [
      { label: L('Duplicar', 'Duplicate'), icon: 'copy', onClick: () => { const c = JSON.parse(JSON.stringify(v)); c.id = 'v' + Date.now().toString(36); c.name = (v.name || viewTitle(v)) + L(' (copia)', ' (copy)'); ws.views.splice(ws.views.indexOf(v) + 1, 0, c); ws.dirty.views.add(c.id); touchMeta(ws); setState({ tab: c.id }); } },
      { label: L('Eliminar', 'Delete'), icon: 'trash', onClick: () => close(v, { stopPropagation() {} }) },
    ]);
  };
  const boards = ws.boards || (ws.boards = []);
  const closeBoard = (b, e) => { e.stopPropagation(); ws.boards = boards.filter((x) => x !== b); (ws.dirty.boards || (ws.dirty.boards = new Set())).add(b.id); touchMeta(ws); setState({ tab: tab === b.id ? 'data' : tab }); };
  const addBoard = () => { const b = newBoard(ws); ws.boards.push(b); touchBoard(ws, b); setState({ tab: b.id }); };
  return html`<div class="tabs">
    <button data-help="tabs-data" class=${'tab data' + (tab === 'data' ? ' on' : '')} onClick=${() => setState({ tab: 'data' })}><${Icon} name="database" size=${15} /> ${L('Datos', 'Data')}</button>
    ${ws.views.map((v) => html`<button key=${v.id} class=${'tab' + (tab === v.id ? ' on' : '')} onClick=${() => setState({ tab: v.id })} onContextMenu=${(e) => menu(v, e)} title=${viewTitle(v)}>
      <${Icon} name=${FAMILIES[v.family]?.icon || 'summary'} size=${14} style="color:var(--ink-3)" /><span class="ellipsis">${v.name || viewTitle(v)}</span>
      <span class="x" onClick=${(e) => close(v, e)}><${Icon} name="x" size=${13} /></span></button>`)}
    ${boards.map((b) => html`<button key=${b.id} class=${'tab board-tab' + (tab === b.id ? ' on' : '')} onClick=${() => setState({ tab: b.id })} title=${L('Dashboard', 'Dashboard') + ', ' + b.name}>
      <${Icon} name="board" size=${14} /><span class="ellipsis">${b.name}</span>
      <span class="x" onClick=${(e) => closeBoard(b, e)} title=${L('Eliminar este dashboard', 'Delete this dashboard')}><${Icon} name="x" size=${13} /></span></button>`)}
    <button data-help="tabs-new" class=${'tab add' + (tab === 'new' ? ' on' : '')} onClick=${() => setState({ tab: 'new' })} disabled=${!ws.records.length}
      title=${ws.records.length ? '' : L('Importa datos primero', 'Import data first')} style=${ws.records.length ? null : 'opacity:.45;cursor:not-allowed'}>
      <${Icon} name="plus" size=${15} /> ${L('Nueva visualización', 'New visualisation')}</button>
    <button data-help="tabs-board" class="tab add board-add" onClick=${addBoard} disabled=${!ws.records.length}
      title=${ws.records.length ? L('Una hoja donde colocar varias figuras y bloques de texto', 'A sheet to lay out several figures and blocks of text') : L('Importa datos primero', 'Import data first')} style=${ws.records.length ? null : 'opacity:.45;cursor:not-allowed'}>
      <${Icon} name="plus" size=${15} /> ${L('Nuevo dashboard', 'New dashboard')}</button>
  </div>`;
}

export function Workspace() {
  const ws = state.ws;
  useEffect(() => { scheduleSave(); });
  useEffect(() => { inviteTour(); }, []);
  const tab = state.tab;
  const view = ws.views.find((v) => v.id === tab); const board = (ws.boards || []).find((b) => b.id === tab);
  return html`<div class="col grow" style="gap:0;min-height:0">
    ${board ? html`<${BoardTab} key=${board.id} ws=${ws} board=${board} />`
      : tab === 'data' || (!view && tab !== 'new') ? html`<${DataArea} ws=${ws} />`
      : tab === 'new' ? html`<${NewVizTab} ws=${ws} onCreate=${(v) => { ws.views.push(v); ws.dirty.views.add(v.id); touchMeta(ws); setState({ tab: v.id }); }} onCancel=${() => setState({ tab: 'data' })} />`
        : html`<${VizTab} key=${view.id} ws=${ws} view=${view} />`}
    <${Tabs} ws=${ws} />
  </div>`;
}
