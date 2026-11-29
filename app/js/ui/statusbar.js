// Status bar at the foot of the window: what is loaded, how much memory it takes, and the
// licence and source code of the application.
import { html, useState, useEffect } from '../core/ui.js';
import { state } from '../core/store.js';
import { L, plural } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { fmt } from '../core/util.js';
import { memoryInfo, openExternal, appVersion } from '../core/platform.js';

const REPO = 'https://github.com/Wences91/bibaviz';
const MB = (b) => (b >= 1073741824 ? fmt(b / 1073741824, 1) + ' GB' : fmt(Math.round(b / 1048576)) + ' MB');

export function StatusBar() {
  const [mem, setMem] = useState({});
  useEffect(() => {
    let on = true; const tick = async () => { const m = await memoryInfo(); if (on) setMem(m); };
    tick(); const t = setInterval(tick, 4000); return () => { on = false; clearInterval(t); };
  }, []);
  const ws = state.ws; const n = ws?.records.length || 0;
  const used = mem.app ?? mem.heap; const share = mem.heap && mem.limit ? mem.heap / mem.limit : null;
  const memTip = [
    mem.app != null && L(`La aplicación ocupa ${MB(mem.app)} de memoria entre todos sus procesos.`, `The application holds ${MB(mem.app)} of memory across all its processes.`),
    mem.heap != null && L(`Los datos cargados y la interfaz ocupan ${MB(mem.heap)} de un máximo de ${MB(mem.limit)}.`, `Loaded data and the interface take ${MB(mem.heap)} out of a maximum of ${MB(mem.limit)}.`),
    L('Si se acerca al máximo, cierra visualizaciones o trabaja con menos registros.', 'If it gets close to the maximum, close visualisations or work with fewer records.'),
  ].filter(Boolean).join(' ');
  const link = (url, title, body) => html`<a href=${url} title=${title} onClick=${(e) => { e.preventDefault(); openExternal(url); }}>${body}</a>`;
  return html`<footer class="statusbar" data-help="status">
    <span class="it">Bib-a-Viz ${appVersion}</span>
    ${ws && n > 0 && html`<span class="it"><${Icon} name="table" size=${13} /><b>${fmt(n)}</b> ${plural(n, 'registro', 'registros', 'record', 'records')}</span>
      ${ws.sources.length > 0 && html`<span class="it"><b>${ws.sources.length}</b> ${plural(ws.sources.length, 'archivo', 'archivos', 'file', 'files')}</span>`}
      ${ws.views.length > 0 && html`<span class="it"><b>${ws.views.length}</b> ${plural(ws.views.length, 'visualización', 'visualizaciones', 'visualisation', 'visualisations')}</span>`}`}
    <span class="grow"></span>
    ${used != null && html`<span class=${'it mem' + (share > 0.85 ? ' top' : share > 0.6 ? ' high' : '')} title=${memTip}><${Icon} name="chip" size=${13} />${L('Memoria', 'Memory')} <b>${MB(used)}</b>
      ${share != null && html`<i style=${`--mem:${Math.min(100, Math.round(share * 100))}%`}></i>`}</span>`}
    ${link('https://opensource.org/license/mit', L('Código bajo licencia MIT', 'Code under the MIT licence'), html`<${Icon} name="scale" size=${14} /> MIT`)}
    ${link('https://creativecommons.org/licenses/by/4.0/', L('Guías, textos de ayuda, ilustraciones y paleta bajo CC BY 4.0', 'Guides, help texts, illustrations and palette under CC BY 4.0'), 'CC BY 4.0')}
    ${link(REPO, L('Código fuente en GitHub', 'Source code on GitHub'), html`<${Icon} name="github" size=${14} />`)}
  </footer>`;
}
