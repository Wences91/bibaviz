// The beta tag. It shows next to the name wherever the name is, and a click on it says what
// "beta" means here and where to write. The same text is a section of About.
import { html } from '../core/ui.js';
import { L } from '../core/i18n.js';
import { openModal, closeModal } from '../core/store.js';
import { openExternal } from '../core/platform.js';
import { Modal } from './components.js';

export const CONTACT = 'info@ec3metrics.com';
/** The address, as a link that opens the mail program. */
export const Contact = () => html`<a onClick=${() => openExternal('mailto:' + CONTACT)} style="user-select:all">${CONTACT}</a>`;

/** What the beta phase means, in two paragraphs and a line with the address. */
export function BetaText() {
  return html`<div class="prose">
    <p>${L('Bib-a-Viz es una herramienta a medida que estamos diseñando a partir de nuestra experiencia en bibliometría. Mientras verificamos que todo funciona y completamos las pruebas, sigue en fase beta.', 'Bib-a-Viz is a made-to-measure tool that we are designing out of our experience in bibliometrics. While we verify that everything works and complete the tests, it stays in beta.')}</p>
    <p>${L('Por eso conviene ser prudente con los resultados que generes. Puede contener errores y sus funciones pueden cambiar, así que contrasta lo que obtengas antes de usarlo o publicarlo y guarda copia de tus datos originales.', 'So it is wise to be careful with the results you produce. It may contain errors and its features may change, so check what you get before using or publishing it, and keep a copy of your original data.')}</p>
    <p>${L('Para cualquier duda o sugerencia puedes escribir a', 'For any question or suggestion you can write to')} <${Contact} />.</p>
  </div>`;
}
export function BetaModal() {
  return html`<${Modal} size="slim" title=${L('Bib-a-Viz está en fase beta', 'Bib-a-Viz is in beta')}
      footer=${html`<div class="grow"></div><button class="btn primary" onClick=${closeModal}>${L('Entendido', 'Got it')}</button>`}>
    <${BetaText} />
  <//>`;
}
export const openBeta = () => openModal(() => html`<${BetaModal} />`);
/** The tag itself. `still` leaves it as a plain mark, where a click would close what is open. */
export function BetaBadge({ still }) {
  if (still) return html`<span class="beta">beta</span>`;
  return html`<button type="button" class="beta" onClick=${(e) => { e.stopPropagation(); openBeta(); }} title=${L('Fase beta. Haz clic para saber qué significa.', 'Beta phase. Click to see what it means.')}>beta</button>`;
}
