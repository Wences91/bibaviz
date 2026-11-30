// Opening, creating, saving and leaving workspaces.
import { html } from '../core/ui.js';
import { state, setState, toast, openModal, closeModal, notify } from '../core/store.js';
import { L } from '../core/i18n.js';
import { slug, debounce } from '../core/util.js';
import { joinPath, rememberProject, forgetProject, isDesktop, pickProjectFolder, fs } from '../core/platform.js';
import { newWorkspace, logAction, resetToImported } from '../data/workspace.js';
import { parseFile } from '../data/parsers.js';
import { saveProject, loadProject, isProject } from '../data/projectio.js';
import { Modal } from './components.js';

// One save at a time. A request that arrives while another save is running waits for it
// and then saves again if anything changed meanwhile: it is never dropped, so leaving the
// project or closing the window right after an edit does not lose it.
let inFlight = null;
const isDirty = (ws) => ws.dirty.meta || ws.dirty.data || ws.dirty.removed || ws.dirty.views.size > 0 || ws.sources.some((s) => s.raw != null);
async function doSave(target) {
  const ws = target || state.ws;
  if (!ws || ws.kind !== 'project' || !ws.dir) return;
  while (inFlight) await inFlight;
  if (!isDirty(ws)) return;
  setSaveLabel(L('Guardando…', 'Saving…'));
  inFlight = saveProject(ws).then(() => setSaveLabel(L('Guardado', 'Saved')), (e) => { console.error(e); setSaveLabel(L('No se pudo guardar', 'Could not save')); toast(L('No se pudo guardar el proyecto', 'The project could not be saved') + ': ' + (e.message || e), 'err'); });
  try { await inFlight; } finally { inFlight = null; }
  if (state.ws === ws && isDirty(ws)) scheduleSave();
}
/** Saves whatever is pending and resolves when nothing is being written (used before closing). */
export async function flushSaves() { await doSave(); while (inFlight) await inFlight; }
function setSaveLabel(text) { const el = document.getElementById('save-state'); if (el) el.textContent = text; }
export const scheduleSave = debounce(() => doSave(), 900);
export const saveNow = () => doSave();

export function enterWorkspace(ws, screen) {
  setState({ ws, screen, tab: 'data', section: ws.records.length ? 'sheet' : 'sources' });
}

export async function createProject(name, parentDir) {
  const ws = newWorkspace('project', name.trim());
  ws.dir = isDesktop ? joinPath(parentDir, slug(name)) : `/projects/${slug(name)}`;
  if (await isProject(ws.dir)) { toast(L('Ya existe un proyecto con ese nombre en esa carpeta', 'A project with that name already exists in that folder'), 'err'); return false; }
  logAction(ws, 'Proyecto creado.', 'Project created.');
  await saveProject(ws, true);
  rememberProject(ws.dir, ws.name);
  enterWorkspace(ws, 'project');
  return true;
}

export async function openProjectDir(dir) {
  try {
    if (!(await isProject(dir))) { toast(L('Esa carpeta no contiene un proyecto de Bib-a-Viz', 'That folder does not contain a Bib-a-Viz project'), 'err'); forgetProject(dir); notify(); return false; }
    const ws = await loadProject(dir);
    if (ws.skippedLines) toast(L(`${ws.skippedLines} líneas de data/records.jsonl estaban dañadas y se han omitido. Guarda una copia de la carpeta antes de seguir.`, `${ws.skippedLines} lines of data/records.jsonl were damaged and have been skipped. Keep a copy of the folder before going on.`), 'err');
    rememberProject(dir, ws.name);
    enterWorkspace(ws, 'project');
    return true;
  } catch (e) {
    console.error(e); toast(L('No se pudo abrir el proyecto', 'The project could not be opened') + ': ' + (e.message || e), 'err');
    return false;
  }
}
export async function openProjectDialog() {
  const dir = await pickProjectFolder({ create: false });
  if (dir) await openProjectDir(dir);
}

export function startQuick() { enterWorkspace(newWorkspace('quick', ''), 'quick'); setState({ quickStep: 0 }); }
/** A guided analysis opens with its notice (see GuidedNotice in guided.js). */
export function startGuided() { setState({ ws: newWorkspace('guided', ''), screen: 'guided', guidedStep: 0, tab: 'data', guidedNotice: true }); }

/** Turns a quick visualisation or guided analysis into a project stored in a folder. */
export async function convertToProject(name, parentDir) {
  const ws = state.ws; if (!ws) return false;
  const dir = isDesktop ? joinPath(parentDir, slug(name)) : `/projects/${slug(name)}`;
  if (await isProject(dir)) { toast(L('Ya existe un proyecto con ese nombre en esa carpeta', 'A project with that name already exists in that folder'), 'err'); return false; }
  ws.kind = 'project'; ws.name = name.trim(); ws.dir = dir;
  logAction(ws, 'Convertido en proyecto.', 'Converted into a project.');
  await saveProject(ws, true); rememberProject(dir, ws.name);
  setState({ screen: 'project', tab: state.tab || 'data', section: 'sheet' });
  toast(L('Proyecto guardado', 'Project saved'));
  return true;
}

/** Can the dataset be rebuilt from the files as they were imported? Projects keep a copy of each. */
export const canReset = (ws) => ws.sources.length > 0 && ws.sources.every((s) => s.raw != null || (ws.kind === 'project' && !!ws.dir));
/** Reads the imported files again and takes the dataset back to them. Resolves to the number of records. */
export async function resetProject(ws) {
  const files = [];
  for (const s of ws.sources) {
    const text = s.raw ?? await fs.readText(joinPath(ws.dir, 'sources', s.name));
    const parsed = parseFile(s.name, text); if (!parsed.records?.length) throw new Error(s.name);
    files.push({ name: s.name, records: parsed.records });
  }
  return resetToImported(ws, files);
}

export async function leaveWorkspace() {
  const ws = state.ws;
  if (!ws) { setState({ screen: 'home' }); return; }
  if (ws.kind === 'project') { await doSave(ws); setState({ screen: 'home', ws: null }); return; }
  if (!ws.records.length) { setState({ screen: 'home', ws: null }); return; }
  openModal(() => html`<${Modal} size="slim" title=${L('¿Salir sin guardar?', 'Leave without saving?')}
      subtitle=${L('Los datos y la visualización de esta sesión no se guardan en ninguna carpeta. Si quieres conservarlos, conviértelos antes en un proyecto.', 'The data and visualisation of this session are not stored in any folder. To keep them, turn them into a project first.')}
      footer=${html`<button class="btn" onClick=${closeModal}>${L('Seguir aquí', 'Stay here')}</button><div class="grow"></div>
        <button class="btn danger" onClick=${() => { closeModal(); setState({ screen: 'home', ws: null }); }}>${L('Salir sin guardar', 'Leave without saving')}</button>`} />`);
}
