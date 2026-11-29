// Application shell: top bar (brand, where you are, language) and the active screen.
import { html } from '../core/ui.js';
import { useStore, state, go, openModal } from '../core/store.js';
import { L, applyLang } from '../core/i18n.js';
import { toggleTheme } from '../core/theme.js';
import { Icon, Logo, Wordmark } from '../core/icons.js';
import { ModalHost, Toasts, MenuHost, BusyOverlay } from './components.js';
import { Home } from './home.js';
import { Workspace } from './workspace.js';
import { Guided } from './guided.js';
import { Quick } from './quick.js';
import { AboutModal } from './about.js';
import { leaveWorkspace } from './session.js';

function TopBar() {
  const ws = state.ws;
  const where = state.screen === 'guided' ? L('Análisis guiado', 'Guided analysis')
    : state.screen === 'quick' ? L('Visualización rápida', 'Quick viz')
      : state.screen === 'project' ? L('Proyecto', 'Project') : null;
  return html`<header class="topbar">
    <a class="brand" onClick=${() => leaveWorkspace()} title=${L('Inicio', 'Home')}><${Logo} size=${20} /> <${Wordmark} /></a>
    <span class="badge box" title=${L('Esta versión beta puede contener errores y cambiar. Contrasta los resultados antes de publicarlos.', 'This beta version may contain errors and change. Check results before publishing them.')}>beta</span>
    ${where && html`<div class="crumbs"><span class="sep">/</span><span>${where}</span>
      ${ws?.name && html`<span class="sep">/</span><b class="ellipsis" style="max-width:320px">${ws.name}</b>`}
      ${ws?.kind === 'project' && html`<span class="tiny faint" id="save-state"></span>`}
    </div>`}
    <div class="grow drag"></div>
    <button class="btn ghost sm" onClick=${() => openModal(() => html`<${AboutModal} />`)}>${L('Acerca de', 'About')}</button>
    <button class="btn ghost sm icon" onClick=${toggleTheme} title=${state.theme === 'dark' ? L('Modo día', 'Light mode') : L('Modo noche', 'Dark mode')} aria-label=${L('Cambiar entre modo día y modo noche', 'Switch between light and dark mode')}><${Icon} name=${state.theme === 'dark' ? 'sun' : 'moon'} size=${16} /></button>
    <div class="lang" role="group" aria-label=${L('Idioma', 'Language')}>
      <button class=${state.lang === 'es' ? 'on' : ''} onClick=${() => applyLang('es')}>ES</button>
      <button class=${state.lang === 'en' ? 'on' : ''} onClick=${() => applyLang('en')}>EN</button>
    </div>
  </header>`;
}

export function App() {
  useStore();
  const s = state.screen;
  return html`
    <${TopBar} />
    ${s === 'home' && html`<${Home} />`}
    ${s === 'guided' && html`<${Guided} />`}
    ${s === 'project' && state.ws && html`<${Workspace} key=${state.ws.created} />`}
    ${s === 'quick' && state.ws && html`<${Quick} key=${state.ws.created} />`}
    <${ModalHost} /><${MenuHost} /><${BusyOverlay} /><${Toasts} />
  `;
}
export { go };
