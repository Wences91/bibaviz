// Retrieving records from the OpenAlex API inside the import assistant. A search combines
// terms (looked for where the user says), people and topics of the OpenAlex classification,
// and narrows by period, document type, type of source and lists of sources.
import { html, useState, useRef } from '../core/ui.js';
import { L } from '../core/i18n.js';
import { state } from '../core/store.js';
import { Icon } from '../core/icons.js';
import { fmt } from '../core/util.js';
import { countWorks, fetchWorks, findAuthors, findTopics, hasQuery, describeQuery, OA_TYPES, OA_SOURCE_TYPES, getApiKey, setApiKey } from '../data/openalex-api.js';
import { DOC_TYPES, SOURCE_TYPES, normType, normSourceType } from '../data/schema.js';
import { Note, Seg, Switch } from './components.js';
import { inLang } from '../core/ca.js';

const LANGS = [['', { es: 'Cualquiera', en: 'Any' }], ['en', { es: 'Inglés', en: 'English' }], ['es', { es: 'Español', en: 'Spanish' }], ['pt', { es: 'Portugués', en: 'Portuguese' }], ['fr', { es: 'Francés', en: 'French' }], ['de', { es: 'Alemán', en: 'German' }], ['it', { es: 'Italiano', en: 'Italian' }], ['zh', { es: 'Chino', en: 'Chinese' }], ['ja', { es: 'Japonés', en: 'Japanese' }], ['ru', { es: 'Ruso', en: 'Russian' }]];
// the names the application already uses for each type; what it does not name keeps the name of OpenAlex
const typeName = (t, lang) => { const k = normType(t); return k && k !== 'other' && DOC_TYPES[k] ? inLang(DOC_TYPES[k], lang) : t; };
const sourceTypeName = (t, lang) => inLang(SOURCE_TYPES[normSourceType(t)], lang) || t;

/**
 * A field that looks a name up in OpenAlex and lets the right entries be ticked: a person or a
 * topic has to be resolved to its identifier before filtering by it, because names are ambiguous.
 */
function Lookup({ label, placeholder, hint, find, chosen, onChange, unit }) {
  const [q, setQ] = useState(''); const [list, setList] = useState(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const run = async () => {
    if (q.trim().length < 2 || busy) return;
    setBusy(true); setErr('');
    try { setList(await find(q)); } catch (e) { setErr(String(e.message || e)); setList(null); }
    setBusy(false);
  };
  const has = (id) => chosen.some((c) => c.id === id);
  const toggle = (x) => onChange(has(x.id) ? chosen.filter((c) => c.id !== x.id) : [...chosen, { id: x.id, name: x.name, hint: x.hint }]);
  return html`<div class="field"><span>${label}</span>
    <div class="row" style="gap:6px"><input class="input grow" value=${q} placeholder=${placeholder} onInput=${(e) => setQ(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } }} />
      <button class="btn" disabled=${q.trim().length < 2 || busy} onClick=${run}>${busy ? html`<div class="spinner"></div>` : html`<${Icon} name="search" size=${15} />`} ${L('Buscar', 'Look up')}</button></div>
    ${chosen.length > 0 && html`<div class="row wrap" style="gap:6px">${chosen.map((c) => html`<span class="term lead" key=${c.id} title=${c.hint || ''}>${c.name}<a onClick=${() => onChange(chosen.filter((x) => x.id !== c.id))} aria-label=${L('Quitar', 'Remove')}><${Icon} name="x" size=${12} /></a></span>`)}</div>`}
    ${list && (list.length === 0 ? html`<span class="tiny faint">${L('Nada coincide con ese nombre en OpenAlex.', 'Nothing matches that name in OpenAlex.')}</span>`
      : html`<div class="picklist" style="max-height:176px"><table class="t"><tbody>${list.map((x) => html`<tr key=${x.id} style="cursor:pointer" onClick=${() => toggle(x)}>
          <td style="width:28px"><input type="checkbox" checked=${has(x.id)} readOnly /></td>
          <td><b style="font-weight:600">${x.name}</b>${x.hint && html`<div class="tiny faint">${x.hint}</div>`}</td>
          <td class="r" title=${unit}>${fmt(x.works)}</td></tr>`)}</tbody></table></div>`)}
    ${err && html`<span class="tiny" style="color:var(--danger)">${err}</span>`}
    ${hint && html`<span class="tiny faint">${hint}</span>`}
  </div>`;
}
/** Buttons to tick any number of values. */
const Ticks = ({ options, value, onChange }) => html`<div class="row wrap" style="gap:6px">${options.map(([id, name]) => html`<button type="button" key=${id} class=${'btn sm' + (value.includes(id) ? ' primary' : '')} aria-pressed=${value.includes(id) ? 'true' : 'false'}
  onClick=${() => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])}>${name}</button>`)}</div>`;

export function OpenAlexSearch({ onResult, onCancel, initial = '' }) {
  const lang = state.lang;
  const [q, setQ] = useState({ text: initial, scope: 'tak', authors: [], topics: [], topicMain: false, yearFrom: '', yearTo: '', types: ['article', 'review'], sourceTypes: [], core: false, doaj: false, lang: '' });
  const [key, setKey] = useState(getApiKey());
  const [count, setCount] = useState(null);
  const [max, setMax] = useState(2000);
  const [busy, setBusy] = useState(null);   // { done, total } while retrieving
  const [error, setError] = useState('');
  const cancelled = useRef(false);
  const focused = useRef(false);
  const focus = (el) => { if (el && !focused.current) { focused.current = true; el.focus(); } };
  const set = (patch) => { setQ({ ...q, ...patch }); setCount(null); };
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
        const what = [q.text.trim(), ...q.authors.map((a) => a.name), ...q.topics.map((t) => t.name)].filter(Boolean).join(', ').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').slice(0, 48).trim();
        onResult({ name: `OpenAlex API ${what}.jsonl`, format: 'openalex-json', db: 'openalex', records: res.records, error: null, note: describeQuery(query), raw: res.works.map((w) => JSON.stringify(w)).join('\n') });
      } else setError(L('La búsqueda no devolvió resultados.', 'The search returned no results.'));
    } catch (e) { setError(String(e.message || e)); }
    setBusy(null);
  };
  const curYear = new Date().getFullYear();

  return html`<div class="col" style="gap:16px">
    <label class="field"><span>${L('Términos', 'Terms')}</span>
      <input class="input" ref=${focus} value=${q.text} placeholder=${L('p. ej. "bibliometric analysis" AND (library OR libraries)', 'e.g. "bibliometric analysis" AND (library OR libraries)')}
        onInput=${(e) => set({ text: e.target.value })} onKeyDown=${(e) => e.key === 'Enter' && valid && check()} />
      <span class="tiny faint">${L('Usa comillas para frases exactas y AND, OR, NOT en mayúsculas. Incluye sinónimos, siglas y variantes. Puedes dejarlo vacío si buscas por persona o por topic.', 'Use quotes for exact phrases and uppercase AND, OR, NOT. Include synonyms, acronyms and variants. You can leave it empty when searching by person or by topic.')}</span></label>
    <div class="field"><span>${L('Buscar los términos en', 'Look for the terms in')}</span><${Seg} value=${q.scope} onChange=${(v) => set({ scope: v })}
      options=${[['tak', L('Título, resumen y palabras clave', 'Title, abstract & keywords')], ['ta', L('Título y resumen', 'Title & abstract')], ['title', L('Solo título', 'Title only')], ['full', L('Texto completo', 'Full text')]]} /></div>
    <div class="grid c2" style="gap:16px 22px;align-items:start">
      <${Lookup} label=${L('Persona', 'Person')} placeholder=${L('Nombre y apellidos', 'Full name')} find=${findAuthors} chosen=${q.authors} onChange=${(v) => set({ authors: v })} unit=${L('Trabajos en OpenAlex', 'Works in OpenAlex')}
        hint=${L('Marca el perfil o los perfiles que sean esa persona. OpenAlex puede tenerla repartida en varios, o juntar a dos homónimos en uno.', 'Tick the profile or profiles that are that person. OpenAlex may have them split into several, or two namesakes joined into one.')} />
      <div class="col" style="gap:8px">
        <${Lookup} label=${L('Topic de OpenAlex', 'OpenAlex topic')} placeholder=${L('p. ej. bibliometrics', 'e.g. bibliometrics')} find=${findTopics} chosen=${q.topics} onChange=${(v) => set({ topics: v })} unit=${L('Trabajos en OpenAlex', 'Works in OpenAlex')}
          hint=${L('Los topics son la clasificación temática propia de OpenAlex, asignada de forma automática. Sus nombres están en inglés.', 'Topics are OpenAlex\'s own subject classification, assigned automatically. Their names are in English.')} />
        ${q.topics.length > 0 && html`<label class="check small"><input type="checkbox" checked=${q.topicMain} onChange=${(e) => set({ topicMain: e.target.checked })} /> ${L('Solo cuando es el topic principal del trabajo', 'Only when it is the main topic of the work')}</label>`}
      </div>
    </div>
    <div class="row wrap" style="gap:16px;align-items:flex-end">
      <label class="field"><span>${L('Desde', 'From')}</span><input class="input" type="number" style="width:92px" value=${q.yearFrom} placeholder="2015" onInput=${(e) => set({ yearFrom: e.target.value })} /></label>
      <label class="field"><span>${L('Hasta', 'To')}</span><input class="input" type="number" style="width:92px" value=${q.yearTo} placeholder=${String(curYear - 1)} onInput=${(e) => set({ yearTo: e.target.value })} /></label>
      <label class="field"><span>${L('Idioma', 'Language')}</span><select class="select" value=${q.lang} onChange=${(e) => set({ lang: e.target.value })}>${LANGS.map(([id, l]) => html`<option value=${id}>${inLang(l, lang)}</option>`)}</select></label>
      <label class="field"><span>${L('Máximo de registros', 'Maximum records')}</span><select class="select" value=${max} onChange=${(e) => setMax(+e.target.value)}>
        ${[500, 1000, 2000, 5000, 10000].map((n) => html`<option value=${n}>${fmt(n)}</option>`)}</select></label>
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
    <label class="field"><span>${L('Clave de API de OpenAlex (opcional)', 'OpenAlex API key (optional)')}</span>
      <input class="input" value=${key} placeholder=${L('Sin clave funciona, con un límite diario reducido', 'Works without a key, with a small daily limit')} onInput=${(e) => setKey(e.target.value)} />
      <span class="tiny faint">${L('Es gratuita (openalex.org, en Settings y luego API), multiplica por diez el límite diario y permite recuperar más de 10.000 registros. Se guarda solo en este ordenador.', 'It is free (openalex.org, under Settings and then API), raises the daily limit tenfold and lets you retrieve more than 10,000 records. It is stored on this computer only.')}</span></label>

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
    <div class="row">
      <button class="btn" onClick=${onCancel}><${Icon} name="arrowL" size=${15} /> ${L('Importar archivos', 'Import files')}</button><div class="grow"></div>
      <button class="btn" disabled=${!valid || !!busy} onClick=${check}>${L('Comprobar resultados', 'Check results')}</button>
      <button class="btn primary" disabled=${!valid || !!busy || count === 0} onClick=${run}><${Icon} name="download" size=${15} /> ${L('Recuperar', 'Retrieve')}</button>
    </div>
  </div>`;
}
