// Retrieving records from the OpenAlex API inside the import assistant. A search is built in
// tabs, one per kind of condition: terms (looked for where the user says), people, sources,
// institutions and topics of the OpenAlex classification, each to be included or left out, and
// the filters by period, document type, type of source and lists of sources.
import { html, useState, useRef } from '../core/ui.js';
import { L } from '../core/i18n.js';
import { state } from '../core/store.js';
import { Icon } from '../core/icons.js';
import { fmt } from '../core/util.js';
import { countWorks, fetchWorks, findAuthors, findTopics, findSources, findInstitutions, hasQuery, describeQuery, webUrl, OA_TYPES, OA_SOURCE_TYPES, getApiKey, setApiKey } from '../data/openalex-api.js';
import { openExternal } from '../core/platform.js';
import { DOC_TYPES, SOURCE_TYPES, normType, normSourceType } from '../data/schema.js';
import { Note, Seg, Switch } from './components.js';
import { inLang } from '../core/ca.js';

const LANGS = [['', { es: 'Cualquiera', en: 'Any' }], ['en', { es: 'Inglés', en: 'English' }], ['es', { es: 'Español', en: 'Spanish' }], ['pt', { es: 'Portugués', en: 'Portuguese' }], ['fr', { es: 'Francés', en: 'French' }], ['de', { es: 'Alemán', en: 'German' }], ['it', { es: 'Italiano', en: 'Italian' }], ['zh', { es: 'Chino', en: 'Chinese' }], ['ja', { es: 'Japonés', en: 'Japanese' }], ['ru', { es: 'Ruso', en: 'Russian' }]];
// the names the application already uses for each type; what it does not name keeps the name of OpenAlex
const typeName = (t, lang) => { const k = normType(t); return k && k !== 'other' && DOC_TYPES[k] ? inLang(DOC_TYPES[k], lang) : t; };
const sourceTypeName = (t, lang) => inLang(SOURCE_TYPES[normSourceType(t)], lang) || t;

/**
 * A field that looks a name up in OpenAlex and lets the right entries be ticked: a person, a
 * source or a topic has to be resolved to its identifier before filtering by it, because names
 * are ambiguous. What is chosen is listed below, each entry to be included or left out.
 */
function Lookup({ label, placeholder, hint, find, chosen, onChange, unit, all, onAll }) {
  const [q, setQ] = useState(''); const [list, setList] = useState(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const run = async () => {
    if (q.trim().length < 2 || busy) return;
    setBusy(true); setErr('');
    try { setList(await find(q)); } catch (e) { setErr(String(e.message || e)); setList(null); }
    setBusy(false);
  };
  const has = (id) => chosen.some((c) => c.id === id);
  const toggle = (x) => onChange(has(x.id) ? chosen.filter((c) => c.id !== x.id) : [...chosen, { id: x.id, name: x.name, hint: x.hint }]);
  const included = chosen.filter((c) => !c.not).length;
  return html`<div class="field"><span>${label}</span>
    <div class="row" style="gap:6px"><input class="input grow" value=${q} placeholder=${placeholder} onInput=${(e) => setQ(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } }} />
      <button class="btn" disabled=${q.trim().length < 2 || busy} onClick=${run}>${busy ? html`<div class="spinner"></div>` : html`<${Icon} name="search" size=${15} />`} ${L('Buscar', 'Look up')}</button></div>
    ${hint && html`<span class="tiny faint">${hint}</span>`}
    ${list && (list.length === 0 ? html`<span class="tiny faint">${L('Nada coincide en OpenAlex.', 'Nothing matches in OpenAlex.')}</span>`
      : html`<div class="picklist" style="max-height:190px"><table class="t"><tbody>${list.map((x) => html`<tr key=${x.id} style="cursor:pointer" onClick=${() => toggle(x)}>
          <td style="width:28px"><input type="checkbox" checked=${has(x.id)} readOnly /></td>
          <td><b style="font-weight:600">${x.name}</b>${x.hint && html`<div class="tiny faint">${x.hint}</div>`}</td>
          <td class="r" title=${unit}>${fmt(x.works)}</td></tr>`)}</tbody></table></div>`)}
    ${err && html`<span class="tiny" style="color:var(--danger)">${err}</span>`}
    ${chosen.length > 0 && html`<div class="cond-list">${chosen.map((c) => html`<div class="cond" key=${c.id}>
      <div class="grow" style="min-width:0"><b class="ellipsis" style="display:block;font-weight:600">${c.name}</b>${c.hint && html`<span class="tiny faint ellipsis" style="display:block">${c.hint}</span>`}</div>
      <${Seg} value=${c.not ? 'not' : 'in'} onChange=${(v) => onChange(chosen.map((x) => (x.id === c.id ? { ...x, not: v === 'not' } : x)))} options=${[['in', L('Incluir', 'Include')], ['not', L('Excluir (NOT)', 'Leave out (NOT)')]]} />
      <button class="btn ghost sm icon" title=${L('Quitar', 'Remove')} onClick=${() => onChange(chosen.filter((x) => x.id !== c.id))}><${Icon} name="x" size=${13} /></button></div>`)}</div>`}
    ${included > 1 && onAll && html`<div class="row small" style="gap:10px"><span class="muted">${L('Entre los incluidos', 'Among those included')}</span>
      <${Seg} value=${all ? 'all' : 'any'} onChange=${(v) => onAll(v === 'all')} options=${[['any', L('Cualquiera de ellos (OR)', 'Any of them (OR)')], ['all', L('Todos a la vez (AND)', 'All of them at once (AND)')]]} /></div>`}
  </div>`;
}
/** Buttons to tick any number of values. */
const Ticks = ({ options, value, onChange }) => html`<div class="row wrap" style="gap:6px">${options.map(([id, name]) => html`<button type="button" key=${id} class=${'btn sm' + (value.includes(id) ? ' primary' : '')} aria-pressed=${value.includes(id) ? 'true' : 'false'}
  onClick=${() => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])}>${name}</button>`)}</div>`;

// The kinds of condition of a search, one per tab. They are combined with each other (AND).
const KINDS = [
  ['text', { es: 'Términos', en: 'Terms' }, 'abc'],
  ['authors', { es: 'Personas', en: 'People' }, 'user'],
  ['sources', { es: 'Revistas y fuentes', en: 'Journals and sources' }, 'book'],
  ['institutions', { es: 'Instituciones', en: 'Institutions' }, 'building'],
  ['topics', { es: 'Topics', en: 'Topics' }, 'tag'],
  ['filters', { es: 'Filtros', en: 'Filters' }, 'filter'],
];
const SCOPES = [['tak', { es: 'Título, resumen y palabras clave', en: 'Title, abstract & keywords' }], ['ta', { es: 'Título y resumen', en: 'Title & abstract' }], ['title', { es: 'Solo título', en: 'Title only' }], ['full', { es: 'Texto completo', en: 'Full text' }]];

/** The search read as a sentence: what is asked for, joined by AND, OR and NOT. */
function QueryLine({ q, lang }) {
  const parts = [];
  if (q.text.trim()) parts.push(html`<span class="qpart"><code>${q.text.trim()}</code> <span class="faint">${L('en', 'in')} ${inLang(Object.fromEntries(SCOPES)[q.scope], lang).toLowerCase()}</span></span>`);
  for (const id of ['authors', 'sources', 'institutions', 'topics']) {
    const inc = q[id].filter((x) => !x.not); const exc = q[id].filter((x) => x.not); const join = q.all.includes(id) ? 'AND' : 'OR';
    if (inc.length) parts.push(html`<span class="qpart">${inc.length > 1 ? '(' : ''}${inc.map((x, i) => html`${i > 0 && html` <i class="qop">${join}</i> `}<b>${x.name}</b>`)}${inc.length > 1 ? ')' : ''}</span>`);
    for (const x of exc) parts.push(html`<span class="qpart not"><i class="qop">NOT</i> <b>${x.name}</b></span>`);
  }
  if (!parts.length) return html`<div class="qline faint">${L('Aún no hay ninguna condición. Escribe unos términos o busca una persona, una revista, una institución o un topic.', 'No condition yet. Type some terms or look up a person, a journal, an institution or a topic.')}</div>`;
  return html`<div class="qline">${parts.map((x, i) => html`${i > 0 && html`<i class="qop">AND</i>`}${x}`)}</div>`;
}

export function OpenAlexSearch({ onResult, onCancel, initial = '' }) {
  const lang = state.lang;
  const [q, setQ] = useState({ text: initial, scope: 'tak', authors: [], sources: [], institutions: [], topics: [], all: [], topicMain: false, yearFrom: '', yearTo: '', types: ['article', 'review'], sourceTypes: [], core: false, doaj: false, lang: '' });
  const [tab, setTab] = useState('text');
  const [key, setKey] = useState(getApiKey());
  const [count, setCount] = useState(null);
  const [max, setMax] = useState(2000);
  const [busy, setBusy] = useState(null);   // { done, total } while retrieving
  const [error, setError] = useState('');
  const cancelled = useRef(false);
  const focused = useRef(false);
  const focus = (el) => { if (el && !focused.current) { focused.current = true; el.focus(); } };
  const set = (patch) => { setQ({ ...q, ...patch }); setCount(null); };
  const setAll = (id, on) => set({ all: on ? [...new Set([...q.all, id])] : q.all.filter((x) => x !== id) });
  const query = { ...q, yearFrom: q.yearFrom ? +q.yearFrom : null, yearTo: q.yearTo ? +q.yearTo : null };
  const valid = hasQuery(q);

  const check = async () => {
    setError(''); setBusy({ done: 0, total: 0 }); setApiKey(key);
    try { setCount(await countWorks(query)); } catch (e) { setError(String(e.message || e)); }
    setBusy(null);
  };
  const run = async () => {
    setError(''); cancelled.current = false; setApiKey(key); setBusy({ done: 0, total: Math.min(count ?? max, max) });
    try {
      const res = await fetchWorks(query, { max, onProgress: (done, total) => setBusy({ done, total }), isCancelled: () => cancelled.current });
      if (res.records.length) {
        const what = [q.text.trim(), ...['authors', 'sources', 'institutions', 'topics'].flatMap((k) => q[k].filter((x) => !x.not).map((x) => x.name))].filter(Boolean).join(', ').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').slice(0, 48).trim();
        onResult({ name: `OpenAlex API ${what}.jsonl`, format: 'openalex-json', db: 'openalex', records: res.records, error: null, note: describeQuery(query), raw: res.works.map((w) => JSON.stringify(w)).join('\n') });
      } else setError(L('La búsqueda no devolvió resultados.', 'The search returned no results.'));
    } catch (e) { setError(String(e.message || e)); }
    setBusy(null);
  };
  const curYear = new Date().getFullYear();
  const nOf = (id) => (id === 'text' ? (q.text.trim() ? 1 : 0) : id === 'filters' ? (q.yearFrom || q.yearTo ? 1 : 0) + (q.lang ? 1 : 0) + (q.types.length ? 1 : 0) + (q.sourceTypes.length ? 1 : 0) + (q.core ? 1 : 0) + (q.doaj ? 1 : 0) : q[id].length);
  const works = L('Trabajos en OpenAlex', 'Works in OpenAlex');

  return html`<div class="col" style="gap:14px">
    <div>
      <div class="small muted" style="margin-bottom:6px">${L('Tu búsqueda. Cada pestaña añade un tipo de condición, y todas se combinan entre sí (AND).', 'Your search. Each tab adds one kind of condition, and all of them are combined with each other (AND).')}</div>
      <${QueryLine} q=${q} lang=${lang} />
    </div>
    <div class="qtabs" role="tablist">${KINDS.map(([id, label, icon]) => { const n = nOf(id); return html`<button type="button" key=${id} role="tab" aria-selected=${tab === id ? 'true' : 'false'} class=${tab === id ? 'on' : ''} onClick=${() => setTab(id)}>
      <${Icon} name=${icon} size=${15} /> ${inLang(label, lang)}${n > 0 && html`<span class="num">${n}</span>`}</button>`; })}</div>

    ${tab === 'text' && html`<div class="col" style="gap:14px">
      <label class="field"><span>${L('Términos', 'Terms')}</span>
        <input class="input" ref=${focus} value=${q.text} placeholder=${L('p. ej. "bibliometric analysis" AND (library OR libraries) NOT patent', 'e.g. "bibliometric analysis" AND (library OR libraries) NOT patent')}
          onInput=${(e) => set({ text: e.target.value })} onKeyDown=${(e) => e.key === 'Enter' && valid && check()} />
        <span class="tiny faint">${L('Usa comillas para frases exactas y AND, OR, NOT en mayúsculas, con paréntesis para agrupar. Incluye sinónimos, siglas y la forma en inglés. Puedes dejarlo vacío si buscas por persona, revista, institución o topic.', 'Use quotes for exact phrases and uppercase AND, OR, NOT, with brackets to group. Include synonyms, acronyms and the English form. You can leave it empty when searching by person, journal, institution or topic.')}</span></label>
      <div class="field"><span>${L('Buscar los términos en', 'Look for the terms in')}</span><${Seg} value=${q.scope} onChange=${(v) => set({ scope: v })} options=${SCOPES.map(([id, l]) => [id, inLang(l, lang)])} />
        ${q.scope === 'full' && html`<span class="tiny faint">${L('El texto completo trae mucho ruido, porque basta con que el término aparezca una vez en cualquier parte del documento.', 'Full text brings a lot of noise, because it is enough for the term to appear once anywhere in the document.')}</span>`}</div>
    </div>`}
    ${tab === 'authors' && html`<${Lookup} label=${L('Persona, por nombre o por ORCID', 'Person, by name or by ORCID')} placeholder=${L('Nombre y apellidos, o 0000-0002-1825-0097', 'Full name, or 0000-0002-1825-0097')} find=${findAuthors} chosen=${q.authors} onChange=${(v) => set({ authors: v })} unit=${works}
      all=${q.all.includes('authors')} onAll=${(v) => setAll('authors', v)}
      hint=${L('Marca el perfil o los perfiles que sean esa persona. OpenAlex puede tenerla repartida en varios, o juntar a dos homónimos en uno. Con el ORCID se va directo a su perfil.', 'Tick the profile or profiles that are that person. OpenAlex may have them split into several, or two namesakes joined into one. An ORCID leads straight to the profile.')} />`}
    ${tab === 'sources' && html`<${Lookup} label=${L('Revista o fuente, por nombre o por ISSN', 'Journal or source, by name or by ISSN')} placeholder=${L('p. ej. Scientometrics, o 0138-9130', 'e.g. Scientometrics, or 0138-9130')} find=${findSources} chosen=${q.sources} onChange=${(v) => set({ sources: v })} unit=${works}
      hint=${L('Se compara con la fuente en la que está publicado cada trabajo. Un trabajo tiene una sola, así que varias fuentes son siempre alternativas.', 'It is checked against the source each work is published in. A work has only one, so several sources are always alternatives.')} />`}
    ${tab === 'institutions' && html`<${Lookup} label=${L('Institución', 'Institution')} placeholder=${L('p. ej. Universidad de Granada', 'e.g. University of Granada')} find=${findInstitutions} chosen=${q.institutions} onChange=${(v) => set({ institutions: v })} unit=${works}
      all=${q.all.includes('institutions')} onAll=${(v) => setAll('institutions', v)}
      hint=${L('La institución que figura en la afiliación de alguno de los autores. Con «todas a la vez» quedan solo los trabajos en colaboración entre ellas.', 'The institution given in the affiliation of any of the authors. With "all of them at once" only the works in collaboration between them are left.')} />`}
    ${tab === 'topics' && html`<div class="col" style="gap:8px">
      <${Lookup} label=${L('Topic de OpenAlex', 'OpenAlex topic')} placeholder=${L('p. ej. bibliometrics', 'e.g. bibliometrics')} find=${findTopics} chosen=${q.topics} onChange=${(v) => set({ topics: v })} unit=${works}
        all=${q.all.includes('topics')} onAll=${(v) => setAll('topics', v)}
        hint=${L('Los topics son la clasificación temática propia de OpenAlex, asignada de forma automática. Sus nombres están en inglés.', 'Topics are OpenAlex\'s own subject classification, assigned automatically. Their names are in English.')} />
      ${q.topics.length > 0 && html`<label class="check small"><input type="checkbox" checked=${q.topicMain} onChange=${(e) => set({ topicMain: e.target.checked })} /> ${L('Solo cuando es el topic principal del trabajo', 'Only when it is the main topic of the work')}</label>`}
    </div>`}
    ${tab === 'filters' && html`<div class="col" style="gap:16px">
      <div class="row wrap" style="gap:16px;align-items:flex-end">
        <label class="field"><span>${L('Desde', 'From')}</span><input class="input" type="number" style="width:92px" value=${q.yearFrom} placeholder="2015" onInput=${(e) => set({ yearFrom: e.target.value })} /></label>
        <label class="field"><span>${L('Hasta', 'To')}</span><input class="input" type="number" style="width:92px" value=${q.yearTo} placeholder=${String(curYear - 1)} onInput=${(e) => set({ yearTo: e.target.value })} /></label>
        <label class="field"><span>${L('Idioma', 'Language')}</span><select class="select" value=${q.lang} onChange=${(e) => set({ lang: e.target.value })}>${LANGS.map(([id, l]) => html`<option value=${id}>${inLang(l, lang)}</option>`)}</select></label>
      </div>
      <div class="field"><span>${L('Tipos de documento', 'Document types')}</span>
        <${Ticks} options=${OA_TYPES.map((t) => [t, typeName(t, lang)])} value=${q.types} onChange=${(v) => set({ types: v })} />
        <span class="tiny faint">${L('Sin ningún tipo marcado se recuperan todos, incluidos paratextos y materiales suplementarios.', 'With no type selected everything is retrieved, including paratexts and supplementary materials.')}</span></div>
      <div class="field"><span>${L('Tipo de fuente', 'Type of source')}</span>
        <${Ticks} options=${OA_SOURCE_TYPES.map((t) => [t, sourceTypeName(t, lang)])} value=${q.sourceTypes} onChange=${(v) => set({ sourceTypes: v })} />
        <span class="tiny faint">${L('Dónde está publicado cada trabajo. Sin ninguno marcado entran todos. Quedarte con revistas y congresos deja fuera las copias y los preprints depositados en repositorios.', 'Where each work is published. With none ticked all of them come in. Keeping journals and conferences leaves out the copies and preprints deposited in repositories.')}</span></div>
      <div class="field"><span>${L('Listas de fuentes', 'Lists of sources')}</span>
        <div class="row wrap" style="gap:10px 26px">
          <label class="row small" style="gap:8px" title=${L('Fuentes de la lista núcleo del CWTS, la que emplea la edición abierta del Leiden Ranking. No es la Core Collection de Web of Science.', 'Sources on the CWTS core list, the one used by the open edition of the Leiden Ranking. It is not the Web of Science Core Collection.')}><${Switch} on=${q.core} onChange=${(v) => set({ core: v })} label=${L('Solo fuentes del núcleo de CWTS', 'CWTS core sources only')} /> ${L('Solo fuentes del núcleo de CWTS', 'CWTS core sources only')}</label>
          <label class="row small" style="gap:8px" title=${L('Revistas que figuran en el Directory of Open Access Journals.', 'Journals listed in the Directory of Open Access Journals.')}><${Switch} on=${q.doaj} onChange=${(v) => set({ doaj: v })} label=${L('Solo revistas en DOAJ', 'DOAJ journals only')} /> ${L('Solo revistas en DOAJ', 'DOAJ journals only')}</label>
        </div>
        <span class="tiny faint">${L('Acotan el ruido de una base que agrega sin filtro editorial. A cambio dejan fuera libros, revistas locales y buena parte de las humanidades, así que decláralo si las usas.', 'They cut the noise of a database that aggregates with no editorial filter. In exchange they leave out books, local journals and a good part of the humanities, so state it if you use them.')}</span></div>
    </div>`}

    <div class="rule-line"></div>
    <div class="row wrap" style="gap:16px;align-items:flex-end">
      <label class="field"><span>${L('Máximo de registros', 'Maximum records')}</span><select class="select" value=${max} onChange=${(e) => setMax(+e.target.value)}>
        ${[500, 1000, 2000, 5000, 10000].map((n) => html`<option value=${n}>${fmt(n)}</option>`)}</select></label>
      <label class="field grow" style="min-width:260px"><span>${L('Clave de API de OpenAlex (opcional)', 'OpenAlex API key (optional)')}</span>
        <input class="input" value=${key} placeholder=${L('Sin clave funciona, con un límite diario reducido', 'Works without a key, with a small daily limit')} onInput=${(e) => setKey(e.target.value)} /></label>
    </div>
    <span class="tiny faint" style="margin-top:-8px">${L('La clave es gratuita (openalex.org, en Settings y luego API), multiplica por diez el límite diario y permite recuperar más de 10.000 registros. Se guarda solo en este ordenador.', 'The key is free (openalex.org, under Settings and then API), raises the daily limit tenfold and lets you retrieve more than 10,000 records. It is stored on this computer only.')}</span>

    ${count != null && html`<${Note} kind=${count > max || (!q.yearTo || +q.yearTo >= curYear) ? 'warn' : ''}>
      <b>${fmt(count)} ${L('documentos encontrados.', 'documents found.')}</b>
      ${count > max && html` ${L('Solo se recuperarán los primeros', 'Only the first')} ${fmt(max)}${L('. Acota la búsqueda o el periodo, o el conjunto no será representativo.', ' will be retrieved. Narrow the search or the period, otherwise the set will not be representative.')}`}
      ${count > 20000 && html` ${L('Una búsqueda tan amplia suele indicar términos demasiado genéricos.', 'Such a broad search usually means the terms are too generic.')}`}
      ${(!q.yearTo || +q.yearTo >= curYear) && html` ${L('El periodo incluye el año en curso, que está incompleto.', 'The period includes the current year, which is incomplete.')}`}
      <div class="tiny faint" style="margin-top:6px;word-break:break-word">${L('Consulta enviada, que quedará en el registro de decisiones', 'Query sent, which will be kept in the decisions log')}<br /><span class="num">${describeQuery(query)}</span></div>
    <//>`}
    ${error && html`<${Note} kind="danger">${L('No se pudo completar la consulta.', 'The query could not be completed.')} ${error}<//>`}
    ${busy && busy.total > 0 && html`<div><div class="row small muted" style="margin-bottom:6px"><div class="spinner"></div>${L('Recuperando', 'Retrieving')} ${fmt(busy.done)} / ${fmt(busy.total)}…
      <div class="grow"></div><a onClick=${() => { cancelled.current = true; }}>${L('Detener', 'Stop')}</a></div>
      <div class="progress"><i style=${`width:${busy.total ? busy.done / busy.total * 100 : 0}%`}></i></div></div>`}
    <div class="row wrap">
      <button class="btn" onClick=${onCancel}><${Icon} name="arrowL" size=${15} /> ${L('Importar archivos', 'Import files')}</button><div class="grow"></div>
      <button class="btn ghost" disabled=${!valid} onClick=${() => openExternal(webUrl(query))} title=${L('Abre esta misma búsqueda en la web de OpenAlex', 'Opens this same search on the OpenAlex website')}><${Icon} name="external" size=${15} /> ${L('Verla en OpenAlex', 'See it in OpenAlex')}</button>
      <button class="btn" disabled=${!valid || !!busy} onClick=${check}>${L('Comprobar resultados', 'Check results')}</button>
      <button class="btn primary" disabled=${!valid || !!busy || count === 0} onClick=${run}><${Icon} name="download" size=${15} /> ${L('Recuperar', 'Retrieve')}</button>
    </div>
  </div>`;
}
