// Building blocks of the step-by-step screens (guided analysis and quick viz): one question at
// a time, centred, with what was already answered above it and a summary to close each step.
import { html } from '../core/ui.js';
import { L } from '../core/i18n.js';
import { Icon } from '../core/icons.js';

/**
 * One question on a clear page. `wide` gives room to a grid of options, and `tint` (a colour)
 * washes a corner of the page with it, to say at a glance what the page is about.
 */
export function Stage({ title, text, children, wide, trail, tint }) {
  return html`<div class=${'page grow' + (tint ? ' tinted' : '')} style=${tint ? `--tint:${tint}` : null}><div class=${'stage' + (wide ? ' wide' : '')}>
    ${trail}
    <h1 class="stage-q">${title}</h1>
    ${text && html`<p class="stage-text">${text}</p>`}
    ${children}
  </div></div>`;
}
/** What has been answered so far in this step. A click on a line reopens that question. */
export function Trail({ items }) {
  const list = items.filter((x) => x && x.value);
  if (!list.length) return null;
  return html`<div class="trail">${list.map((x, i) => html`<a key=${i} onClick=${x.onEdit} title=${L('Cambiar', 'Change')}><span>${x.label}</span><b>${x.value}</b><${Icon} name="edit" size=${12} /></a>`)}</div>`;
}
/** The summary that closes a step: label and value per row. */
export function Recap({ rows }) {
  return html`<div class="recap">${rows.filter((r) => r && r[1] != null && r[1] !== '').map(([k, v, onEdit], i) => html`<div class="recap-row" key=${i}>
    <span>${k}</span><div class="grow">${v}</div>${onEdit && html`<a class="tiny" onClick=${onEdit}>${L('Cambiar', 'Change')}</a>`}</div>`)}</div>`;
}
/** Back and forward at the foot of a question. */
export function StageNav({ onBack, onNext, nextLabel, disabled, alt }) {
  return html`<div class="stage-nav">
    ${onBack && html`<button class="btn ghost" onClick=${onBack}><${Icon} name="arrowL" size=${15} /> ${L('Atrás', 'Back')}</button>`}
    ${alt}
    ${onNext && html`<button class="btn primary lg" disabled=${disabled} onClick=${onNext}>${nextLabel || L('Continuar', 'Continue')} <${Icon} name="arrowR" size=${15} /></button>`}
  </div>`;
}
