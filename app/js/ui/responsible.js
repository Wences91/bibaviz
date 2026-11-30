// The responsible-use statement, shown from About, from the home screen and from the notes that
// appear on figures. One row per DORA recommendation or CoARA commitment: what it asks, what
// Bib-a-Viz does about it and what it leaves out.
import { html } from '../core/ui.js';
import { L, tx } from '../core/i18n.js';
import { openModal } from '../core/store.js';
import { openExternal } from '../core/platform.js';
import { Modal } from './components.js';
import { Brand } from './brands.js';
import { PRINCIPLES, SOURCES, STATEMENT, STATUS } from '../data/responsible.js';

export function ResponsibleModal() {
  const link = (s) => html`<a onClick=${() => openExternal(s.url)} style="text-decoration:none"><${Brand} id=${s.name.toLowerCase()} /></a>`;
  return html`<${Modal} size="wide" title=${L('Uso responsable', 'Responsible use')} subtitle=${html`${L('Bib-a-Viz ante', 'Bib-a-Viz in the light of')} <${Brand} id="dora" /> ${L('y', 'and')} <${Brand} id="coara" />`}>
    <p class="muted" style="margin:0 0 6px">${tx(STATEMENT)}</p>
    <p class="small muted" style="margin:0 0 16px">${L('Los números remiten a las recomendaciones de', 'Numbers refer to the recommendations of')} ${link(SOURCES.dora)} ${L('y a los compromisos de', 'and to the commitments of')} ${link(SOURCES.coara)}.</p>
    <div class="rules">${PRINCIPLES.map((p) => html`<div class="rule" key=${p.ref}>
      <div class="rule-ref"><b>${p.ref}</b><span class=${'badge ' + (p.status === 'yes' ? 'green' : p.status === 'no' ? 'danger' : 'warn')}>${tx(STATUS[p.status])}</span></div>
      <div class="rule-body">
        <div class="rule-asks">${tx(p.asks)}</div>
        ${p.does && html`<div>${tx(p.does)}</div>`}
        ${p.gap && html`<div class="faint">${tx(p.gap)}</div>`}
      </div>
    </div>`)}</div>
    <div class="sp-16"></div>
  <//>`;
}
export const openResponsible = () => openModal(() => html`<${ResponsibleModal} />`);
