// Names of the databases and of the two declarations. They all read as a name inside a text,
// in the same weight, and each takes one colour, that of its own mark (see `.brand-name` in
// app.css). Nothing of theirs is copied or embedded: no logo and no typeface.
import { html } from '../core/ui.js';
import { DBS } from '../data/schema.js';

const NAMES = { wos: 'Web of Science', scopus: 'Scopus', openalex: 'OpenAlex', dora: 'DORA', coara: 'CoARA' };

/** One name. Formats with no mark of their own (RIS, BibTeX, CSV) are written the same way, in the text colour. */
export function Brand({ id }) {
  return html`<span class=${'brand-name b-' + (NAMES[id] ? id : 'plain')}>${NAMES[id] || DBS[id]?.name || id}</span>`;
}
/** A thin upright bar between names or options that sit on one line. */
export const Pipe = () => html`<span class="pipe" aria-hidden="true"></span>`;
/** Several names in a row, with a bar between them. */
export function Brands({ ids }) {
  return html`<span class="brand-row">${ids.map((id, i) => html`${i > 0 && html`<${Pipe} />`}<${Brand} id=${id} />`)}</span>`;
}
/** Everything that can be imported, as it reads on the start screen and on the drop zones. */
export const Formats = () => html`<${Brands} ids=${['wos', 'scopus', 'openalex', 'ris', 'bibtex']} />`;
