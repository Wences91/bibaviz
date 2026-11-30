// Names of the databases and of the two declarations, set in a weight, a tracking and one
// colour that recall their own marks (see `.brand-name` in app.css). Nothing of theirs is
// copied or embedded: no logo, no typeface, only how the name is written.
import { html } from '../core/ui.js';
import { DBS } from '../data/schema.js';

const NAMES = { wos: 'Web of Science', scopus: 'Scopus', openalex: 'OpenAlex', dora: 'DORA', coara: 'CoARA' };

/** One name. Formats with no mark of their own (RIS, BibTeX, CSV) come out as plain text. */
export function Brand({ id }) {
  return NAMES[id] ? html`<span class=${'brand-name b-' + id}>${NAMES[id]}</span>` : (DBS[id]?.name || id);
}
/** A thin upright bar between names or options that sit on one line. */
export const Pipe = () => html`<span class="pipe" aria-hidden="true"></span>`;
/** Several names in a row, with a bar between them. */
export function Brands({ ids }) {
  return html`<span class="brand-row">${ids.map((id, i) => html`${i > 0 && html`<${Pipe} />`}<${Brand} id=${id} />`)}</span>`;
}
/** Everything that can be imported, as it reads on the start screen and on the drop zones. */
export const Formats = () => html`<${Brands} ids=${['wos', 'scopus', 'openalex', 'ris', 'bibtex']} />`;
