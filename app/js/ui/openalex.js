// Retrieving records from the OpenAlex API inside the import assistant.
import { html, useState, useRef } from '../core/ui.js';
import { L } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { fmt } from '../core/util.js';
import { countWorks, fetchWorks, OA_TYPES, getApiKey, setApiKey } from '../data/openalex-api.js';
import { Note, Seg } from './components.js';

export function OpenAlexSearch({ onResult, onCancel }) {
  const [q, setQ] = useState({ text: '', scope: 'tak', yearFrom: '', yearTo: '', types: ['article', 'review'], lang: '' });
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
  const valid = q.text.trim().length > 1;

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
        onResult({ name: `OpenAlex API · ${q.text.trim().slice(0, 40)}.jsonl`, format: 'openalex-json', db: 'openalex', records: res.records, error: null, raw: res.works.map((w) => JSON.stringify(w)).join('\n') });
      } else setError(L('La búsqueda no devolvió resultados.', 'The search returned no results.'));
    } catch (e) { setError(String(e.message || e)); }
    setBusy(null);
  };
  const toggleType = (t) => set({ types: q.types.includes(t) ? q.types.filter((x) => x !== t) : [...q.types, t] });
  const curYear = new Date().getFullYear();

  return html`<div class="col" style="gap:14px">
    <label class="field"><span>${L('Términos de búsqueda', 'Search terms')}</span>
      <input class="input" ref=${focus} value=${q.text} placeholder=${L('p. ej. "bibliometric analysis" AND (library OR libraries)', 'e.g. "bibliometric analysis" AND (library OR libraries)')}
        onInput=${(e) => set({ text: e.target.value })} onKeyDown=${(e) => e.key === 'Enter' && valid && check()} />
      <span class="tiny faint">${L('Usa comillas para frases exactas y AND, OR, NOT en mayúsculas. Incluye sinónimos, siglas y variantes. Una búsqueda se diseña, se prueba y se justifica.', 'Use quotes for exact phrases and uppercase AND, OR, NOT. Include synonyms, acronyms and variants. A search is designed, tested and justified.')}</span></label>
    <div class="row wrap" style="gap:16px;align-items:flex-end">
      <div class="field"><span>${L('Buscar en', 'Search in')}</span><${Seg} value=${q.scope} onChange=${(v) => set({ scope: v })}
        options=${[['tak', L('Título, resumen y palabras clave', 'Title, abstract & keywords')], ['full', L('Texto completo', 'Full text')]]} /></div>
      <label class="field"><span>${L('Desde', 'From')}</span><input class="input" type="number" style="width:92px" value=${q.yearFrom} placeholder="2015" onInput=${(e) => set({ yearFrom: e.target.value })} /></label>
      <label class="field"><span>${L('Hasta', 'To')}</span><input class="input" type="number" style="width:92px" value=${q.yearTo} placeholder=${String(curYear - 1)} onInput=${(e) => set({ yearTo: e.target.value })} /></label>
      <label class="field"><span>${L('Máximo de registros', 'Maximum records')}</span><select class="select" value=${max} onChange=${(e) => setMax(+e.target.value)}>
        ${[500, 1000, 2000, 5000, 10000].map((n) => html`<option value=${n}>${fmt(n)}</option>`)}</select></label>
    </div>
    <div class="field"><span>${L('Tipos de documento', 'Document types')}</span>
      <div class="row wrap" style="gap:6px">${OA_TYPES.map((t) => html`<button type="button" key=${t} class=${'btn sm' + (q.types.includes(t) ? ' primary' : '')} onClick=${() => toggleType(t)}>${t}</button>`)}</div>
      <span class="tiny faint">${L('Sin ningún tipo marcado se recuperan todos, incluidos paratextos y materiales suplementarios.', 'With no type selected everything is retrieved, including paratexts and supplementary materials.')}</span></div>
    <label class="field"><span>${L('Clave de API de OpenAlex (opcional)', 'OpenAlex API key (optional)')}</span>
      <input class="input" value=${key} placeholder=${L('Sin clave funciona, con un límite diario reducido', 'Works without a key, with a small daily limit')} onInput=${(e) => setKey(e.target.value)} />
      <span class="tiny faint">${L('Es gratuita (openalex.org → Settings → API), multiplica por diez el límite diario y permite recuperar más de 10.000 registros. Se guarda solo en este ordenador.', 'It is free (openalex.org → Settings → API), raises the daily limit tenfold and lets you retrieve more than 10,000 records. It is stored on this computer only.')}</span></label>

    ${count != null && html`<${Note} kind=${count > max || (!q.yearTo || +q.yearTo >= curYear) ? 'warn' : ''}>
      <b>${fmt(count)} ${L('documentos encontrados.', 'documents found.')}</b>
      ${count > max && html` ${L('Solo se recuperarán los primeros', 'Only the first')} ${fmt(max)}${L('. Acota la búsqueda o el periodo, o el conjunto no será representativo.', ' will be retrieved. Narrow the search or the period, otherwise the set will not be representative.')}`}
      ${count > 20000 && html` ${L('Una búsqueda tan amplia suele indicar términos demasiado genéricos.', 'Such a broad search usually means the terms are too generic.')}`}
      ${count > 0 && count < 50 && html` ${L('Es una muestra muy pequeña para un análisis bibliométrico.', 'This is a very small sample for a bibliometric analysis.')}`}
      ${(!q.yearTo || +q.yearTo >= curYear) && html` ${L('El periodo incluye el año en curso, que está incompleto.', 'The period includes the current year, which is incomplete.')}`}
    <//>`}
    ${error && html`<${Note} kind="danger">${L('No se pudo completar la consulta.', 'The query could not be completed.')} ${error}<//>`}
    ${busy && busy.total > 0 && html`<div><div class="row small muted" style="margin-bottom:6px"><div class="spinner"></div>${L('Recuperando', 'Retrieving')} ${fmt(busy.done)} / ${fmt(busy.total)}…
      <div class="grow"></div><a onClick=${() => { cancelled.current = true; }}>${L('Detener', 'Stop')}</a></div>
      <div class="progress"><i style=${`width:${busy.total ? busy.done / busy.total * 100 : 0}%`}></i></div></div>`}
    <div class="row">
      <button class="btn" onClick=${onCancel}><${Icon} name="arrowL" size=${15} /> ${L('Volver a archivos', 'Back to files')}</button><div class="grow"></div>
      <button class="btn" disabled=${!valid || !!busy} onClick=${check}>${L('Comprobar resultados', 'Check results')}</button>
      <button class="btn primary" disabled=${!valid || !!busy || count === 0} onClick=${run}><${Icon} name="download" size=${15} /> ${L('Recuperar', 'Retrieve')}</button>
    </div>
  </div>`;
}
