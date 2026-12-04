// Application shell: top bar (brand, where you are, help, language), the active screen and
// the status bar at the foot.
import { html } from '../core/ui.js';
import { useStore, state, go, openModal } from '../core/store.js';
import { L, applyLang } from '../core/i18n.js';
import { toggleTheme } from '../core/theme.js';
import { Icon, Logo, Wordmark } from '../core/icons.js';
import { ModalHost, Toasts, MenuHost, BusyOverlay, Steps, openMenu } from './components.js';
import { Home } from './home.js';
import { Workspace } from './workspace.js';
import { Guided, guidedFlow, PurposeButton } from './guided.js';
import { Quick, quickFlow, saveAsProject } from './quick.js';
import { AboutModal } from './about.js';
import { leaveWorkspace } from './session.js';
import { StatusBar } from './statusbar.js';
import { TourHost, helpItems } from './tour.js';
import { BetaBadge } from './beta.js';
import { Manual, openManual } from './manual.js';
import { ExampleGuide, openExample, canWalk, walkTo } from './example.js';

/** The Help menu: the tour and the pointing help of this screen, then the manual and the example. */
function helpMenu() {
  return [...helpItems(),
    { sep: true },
    { label: L('Manual', 'Manual'), hint: L('Cómo se hace cada cosa, capítulo a capítulo', 'How each thing is done, chapter by chapter'), icon: 'book', onClick: () => openManual() },
    { label: L('Tutoriales', 'Tutorials'), hint: L('Clips cortos de las tareas más comunes', 'Short clips of the most common tasks'), icon: 'play', onClick: () => openManual('tutorials') },
    canWalk()
      ? { label: L('Seguir el recorrido del ejemplo', 'Go on with the walk through the example'), hint: L('Vuelve a enseñar la tarjeta del recorrido', 'Shows the card of the walk again'), icon: 'compass', onClick: () => walkTo(state.guide?.i || 0) }
      : { label: L('Proyecto de ejemplo', 'Example project'), hint: L('Datos reales para probar, con un recorrido paso a paso', 'Real data to try out, with a step-by-step walk'), icon: 'layers', onClick: openExample },
  ];
}

function TopBar() {
  const ws = state.ws;
  const where = state.screen === 'guided' ? L('Análisis guiado', 'Guided analysis')
    : state.screen === 'quick' ? L('Visualización rápida', 'Quick viz')
      : state.screen === 'project' ? (ws?.kind === 'example' ? L('Ejemplo', 'Example') : L('Proyecto', 'Project'))
        : state.screen === 'manual' ? L('Manual', 'Manual') : null;
  // the step-by-step modes show their steps here, as part of the path
  const flow = state.screen === 'guided' ? guidedFlow() : state.screen === 'quick' ? quickFlow() : null;
  return html`<header class="topbar">
    <a class="brand" onClick=${() => leaveWorkspace()} title=${L('Inicio', 'Home')}><${Logo} size=${20} /> <${Wordmark} /></a>
    <${BetaBadge} />
    ${where && html`<div class="crumbs"><span class="sep">/</span><span>${where}</span>
      ${flow && html`<span class="sep">/</span><span data-help="steps"><${Steps} steps=${flow.names} current=${flow.current} canGo=${flow.canGo} onGo=${flow.go} /></span>`}
      ${ws?.name && state.screen !== 'manual' && html`<span class="sep">/</span><b class="ellipsis" style="max-width:320px">${ws.name}</b>`}
      ${ws?.kind === 'project' && html`<span class="tiny faint" id="save-state"></span>`}
    </div>`}
    <div class="grow drag"></div>
    ${(flow || (state.screen === 'project' && ws?.kind === 'example')) && ws?.records.length > 0 && html`<button class="btn sm" data-help="save-as" onClick=${saveAsProject}><${Icon} name="save" size=${15} /> ${L('Guardar como proyecto', 'Save as project')}</button>`}
    ${state.screen === 'project' && html`<${PurposeButton} ws=${ws} cls="btn ghost sm" />`}
    <button class="btn ghost sm" data-help="help" onClick=${(e) => openMenu(e.currentTarget, helpMenu(), { right: true, width: 300 })}><${Icon} name="help" size=${15} /> ${L('Ayuda', 'Help')}</button>
    <button class="btn ghost sm" onClick=${() => openModal(() => html`<${AboutModal} />`)}>${L('Acerca de', 'About')}</button>
    <button class="btn ghost sm icon" data-help="theme" onClick=${toggleTheme} title=${state.theme === 'dark' ? L('Modo día', 'Light mode') : L('Modo noche', 'Dark mode')} aria-label=${L('Cambiar entre modo día y modo noche', 'Switch between light and dark mode')}><${Icon} name=${state.theme === 'dark' ? 'sun' : 'moon'} size=${16} /></button>
    <div class="lang" role="group" data-help="lang" aria-label=${L('Idioma', 'Language')}>
      <button class=${state.lang === 'es' ? 'on' : ''} onClick=${() => applyLang('es')}>ES</button>
      <button class=${state.lang === 'en' ? 'on' : ''} onClick=${() => applyLang('en')}>EN</button>
      <button class=${state.lang === 'ca' ? 'on' : ''} onClick=${() => applyLang('ca')}>CA</button>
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
    ${s === 'manual' && html`<${Manual} />`}
    <${StatusBar} />
    <${ModalHost} /><${MenuHost} /><${BusyOverlay} /><${Toasts} /><${ExampleGuide} /><${TourHost} />
  `;
}
export { go };
