import { html, render } from './core/ui.js';
import { initLang } from './core/i18n.js';
import { initTheme } from './core/theme.js';
import { isDesktop, isMac } from './core/platform.js';
import { loadCountries } from './data/countries.js';
import { App } from './ui/app.js';
import { state, setState } from './core/store.js';
import { importPicked } from './ui/datapanels.js';
import { flushSaves } from './ui/session.js';
import { manualFromAddress } from './ui/manual.js';

document.body.classList.toggle('is-desktop', isDesktop);
document.body.classList.toggle('is-mac', isMac);
// Stop the browser from navigating away when a file is dropped outside a drop zone.
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => e.preventDefault());

// Handle for the developer console and automated checks.
window.__bibaviz = { state, setState, importPicked };
// The desktop window asks before closing: finish any save in progress first.
window.bibavizDesktop?.onBeforeClose?.(flushSaves);

await initLang();
initTheme();
await loadCountries();
// An address that ends in #manual, or in #manual/<chapter>, opens the manual at once.
manualFromAddress();
window.addEventListener('hashchange', manualFromAddress);
render(html`<${App} />`, document.getElementById('app'));
