// Enrichment with free, open resources: OpenAlex (topics, normalised impact, missing
// fields), geocoding of institutions (OpenAlex/ROR, optionally OpenStreetMap) and gender
// inferred from given names (WGND 2.0, bundled; optionally genderize.io). And one thing
// worked out from the records themselves: the self-citations among them.
import { html, useState, useRef, useMemo } from '../core/ui.js';
import { state, toast } from '../core/store.js';
import { L } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { fmt } from '../core/util.js';
import { worksByDoi, getApiKey, setApiKey } from '../data/openalex-api.js';
import { openalexWork } from '../data/parsers.js';
import { enrichFromOpenAlex, setGeo, setGender, setAuthorGender, clearGender } from '../data/workspace.js';
import { inferGender, GENDER, SOURCES } from '../data/gender.js';
import { prefs } from '../core/platform.js';
import { genderColor } from '../viz/theme.js';
import { geocodeInstitutions } from '../data/geocode.js';
import { buildEntities, countUnits } from '../data/entities.js';
import { Note, Empty, Switch, Opt, Seg } from './components.js';
import { PaneHead } from './datapanels.js';
import { afterDataChange } from './importflow.js';
import { DEFAULT_COLUMNS, FIELDS } from '../data/schema.js';
import { touchMeta } from '../data/workspace.js';
import { annotateSelfCitations, clearSelfCitations, SELF_BY } from '../data/selfcite.js';
import { setState } from '../core/store.js';
import { inLang } from '../core/ca.js';

function Progress({ busy, onStop, label }) {
  return html`<div style="margin-top:12px"><div class="row small muted" style="margin-bottom:6px"><div class="spinner"></div>${label} ${fmt(busy.done)} / ${fmt(busy.total)}<div class="grow"></div>${onStop && html`<a onClick=${onStop}>${L('Detener', 'Stop')}</a>`}</div>
    <div class="progress"><i style=${`width:${busy.total ? (busy.done / busy.total) * 100 : 0}%`}></i></div></div>`;
}

function OpenAlexCard({ ws }) {
  const [what, setWhat] = useState({ topics: true, impact: true, gaps: true, refs: false });
  const [key, setKey] = useState(getApiKey()); const [busy, setBusy] = useState(null); const [error, setError] = useState(''); const stop = useRef(false);
  const withDoi = ws.records.filter((r) => r.doi); const pending = withDoi.filter((r) => !r.topic && r.fwci == null);
  const run = async (all) => {
    const target = all ? withDoi : pending; if (!target.length) return;
    setError(''); stop.current = false; setApiKey(key); setBusy({ done: 0, total: target.length });
    try {
      const works = await worksByDoi(target.map((r) => r.doi), { onProgress: (done, total) => setBusy({ done, total }), isCancelled: () => stop.current });
      const found = new Map([...works.entries()].map(([doi, w]) => [doi, openalexWork(w)]));
      const n = enrichFromOpenAlex(ws, found, what);
      afterDataChange(ws); toast(L(`${fmt(n)} registros enriquecidos (${fmt(target.length - found.size)} DOI no encontrados en OpenAlex)`, `${fmt(n)} records enriched (${fmt(target.length - found.size)} DOIs not found in OpenAlex)`));
    } catch (e) { setError(String(e.message || e)); }
    setBusy(null);
  };
  const toggle = (k) => html`<${Switch} on=${what[k]} onChange=${(v) => setWhat({ ...what, [k]: v })} />`;
  return html`<div class="card pad">
    <div class="row"><${Icon} name="layers" size=${20} style="color:var(--teal-ink)" /><h3 class="grow">${L('Completar con OpenAlex', 'Complete with OpenAlex')}</h3><span class="badge">${fmt(withDoi.length)} ${L('con DOI', 'with DOI')}</span></div>
    <p class="small muted" style="margin:6px 0 14px">${L('Busca cada DOI en OpenAlex y añade datos que tu base original no ofrece. Útil sobre todo para registros de WoS o Scopus, que así ganan una clasificación temática común y un impacto normalizado.', 'Looks each DOI up in OpenAlex and adds data your original database lacks. Most useful for WoS or Scopus records, which gain a common subject classification and normalised impact.')}</p>
    <div class="col" style="gap:10px">
      <${Opt} label=${L('Clasificación temática (topic, subcampo, campo, dominio)', 'Subject classification (topic, subfield, field, domain)')}>${toggle('topics')}<//>
      <${Opt} label=${L('Impacto normalizado (FWCI, percentil) y citas OpenAlex', 'Normalised impact (FWCI, percentile) and OpenAlex citations')}>${toggle('impact')}<//>
      <${Opt} label=${L('Rellenar campos vacíos (resumen, países, instituciones, acceso abierto…)', 'Fill empty fields (abstract, countries, institutions, open access…)')}>${toggle('gaps')}<//>
      <${Opt} label=${L('Referencias citadas (para redes de citación)', 'Cited references (for citation networks)')}>${toggle('refs')}<//>
    </div>
    <div class="sp-16"></div>
    <label class="field"><span>${L('Clave de API de OpenAlex (opcional)', 'OpenAlex API key (optional)')}</span>
      <input class="input sm" value=${key} placeholder=${L('Sin clave, límite diario reducido', 'Without a key, small daily limit')} onInput=${(e) => setKey(e.target.value)} /></label>
    ${error && html`<div class="sp-8"></div><${Note} kind="danger">${error}<//>`}
    ${busy ? html`<${Progress} busy=${busy} label=${L('Consultando', 'Querying')} onStop=${() => { stop.current = true; }} />`
      : html`<div class="row" style="margin-top:14px"><div class="grow"></div>
        ${pending.length < withDoi.length && html`<button class="btn sm" onClick=${() => run(true)}>${L('Actualizar todos', 'Update all')}</button>`}
        <button class="btn primary" disabled=${!pending.length} onClick=${() => run(false)}>${L('Enriquecer', 'Enrich')} ${fmt(pending.length)} ${L('registros', 'records')}</button></div>`}
    <div class="tiny faint" style="margin-top:10px">${L('Solo se envían los DOI. Ten presente que OpenAlex asigna temas y afiliaciones de forma automática, así que revisa lo que resulte extraño.', 'Only DOIs are sent. Bear in mind that OpenAlex assigns topics and affiliations automatically, so check anything that looks odd.')}</div>
  </div>`;
}

function GeoCard({ ws }) {
  const insts = useMemo(() => buildEntities(ws.records, 'institutions').map((e) => e.key), [ws.dataVersion]);
  const geo = ws.geo || {}; const located = insts.filter((n) => geo[n]); const pending = insts.filter((n) => !geo[n]);
  const [osm, setOsm] = useState(false); const [busy, setBusy] = useState(null); const [stage, setStage] = useState(''); const stop = useRef(false);
  const run = async () => {
    stop.current = false; setBusy({ done: 0, total: pending.length });
    try {
      const out = await geocodeInstitutions(ws, pending, { useOsm: osm, onProgress: (done, total, st) => { setBusy({ done, total }); setStage(st); }, isCancelled: () => stop.current });
      setGeo(ws, out); afterDataChange(ws);
      toast(L(`${fmt(Object.keys(out).length)} instituciones ubicadas de ${fmt(pending.length)}`, `${fmt(Object.keys(out).length)} of ${fmt(pending.length)} institutions located`));
    } catch (e) { toast(String(e.message || e), 'err'); }
    setBusy(null);
  };
  const bySrc = (s) => located.filter((n) => geo[n].src === s).length;
  return html`<div class="card pad">
    <div class="row"><${Icon} name="pin" size=${20} style="color:var(--coral-ink)" /><h3 class="grow">${L('Geolocalizar instituciones', 'Geocode institutions')}</h3><span class="badge">${fmt(located.length)} / ${fmt(insts.length)}</span></div>
    <p class="small muted" style="margin:6px 0 14px">${L('Obtiene las coordenadas de cada institución para situarla en el mapa («Instituciones en el mapa»). Primero se consulta OpenAlex y el registro ROR de organizaciones de investigación; lo que no aparezca puede buscarse en OpenStreetMap.', 'Gets the coordinates of each institution to place it on the map ("Institutions on the map"). OpenAlex and the ROR registry of research organisations are queried first; whatever is missing can be searched in OpenStreetMap.')}</p>
    <${Opt} label=${L('Buscar el resto en OpenStreetMap (más lento y menos preciso)', 'Search the rest in OpenStreetMap (slower, less precise)')}><${Switch} on=${osm} onChange=${setOsm} /><//>
    ${located.length > 0 && html`<div class="small muted" style="margin-top:10px">${L('Ubicadas con', 'Located with')} OpenAlex ${fmt(bySrc('openalex'))} | ROR ${fmt(bySrc('ror'))} | OpenStreetMap ${fmt(bySrc('osm'))}</div>`}
    ${busy ? html`<${Progress} busy=${busy} label=${{ openalex: 'OpenAlex', ror: 'ROR', osm: 'OpenStreetMap' }[stage] || L('Consultando', 'Querying')} onStop=${() => { stop.current = true; }} />`
      : html`<div class="row" style="margin-top:14px"><div class="grow"></div><button class="btn primary" disabled=${!pending.length} onClick=${run}>${L('Geolocalizar', 'Geocode')} ${fmt(pending.length)} ${L('instituciones', 'institutions')}</button></div>`}
    <div class="tiny faint" style="margin-top:10px">${L('Unifica antes las variantes de nombre en Limpieza, porque cada variante se consulta por separado. Solo se envían los nombres de las instituciones.', 'Unify name variants under Cleaning first, because each variant is queried separately. Only institution names are sent.')}</div>
  </div>`;
}

/* ---------- self-citations ---------- */
function SelfCiteCard({ ws }) {
  const lang = state.lang; const info = ws.selfInfo; const total = ws.records.length;
  const [pick, setPick] = useState(info?.by || 'authors'); const by = info?.by || pick;
  const withRefs = useMemo(() => ws.records.filter((r) => Object.values(r.refs || {}).some((l) => l.length)).length, [ws.dataVersion]);
  const share = (x, t) => (t ? (x / t >= 0.1 ? Math.round((x / t) * 100) : Math.round((x / t) * 1000) / 10) : 0); const pcTxt = (x, t) => `${fmt(share(x, t), share(x, t) % 1 ? 1 : 0)} %`;
  const run = (crit = by) => { const i = annotateSelfCitations(ws, crit); afterDataChange(ws); toast(i.total ? L(`Autocitas calculadas. Son ${fmt(i.self)} de ${fmt(i.total)} citas (${pcTxt(i.self, i.total)}).`, `Self-citations counted. They are ${fmt(i.self)} of ${fmt(i.total)} citations (${pcTxt(i.self, i.total)}).`) : L(`Autocitas calculadas. Desde el conjunto llegan ${fmt(i.pairs)} citas.`, `Self-citations counted. ${fmt(i.pairs)} citations come from the dataset.`)); };
  const change = (crit) => { setPick(crit); if (info) run(crit); };
  const clear = () => { clearSelfCitations(ws); afterDataChange(ws); };
  // the two columns are shown in the sheet, next to the citation counts
  const toSheet = () => {
    const cur = ws.settings.columns || DEFAULT_COLUMNS;
    if (!cur.includes('citesIn') || !cur.includes('selfIn')) { ws.settings.columns = FIELDS.map((x) => x.id).filter((id) => cur.includes(id) || id === 'citesIn' || id === 'selfIn'); touchMeta(ws); }
    setState({ section: 'sheet' });
  };
  const Row = (label, value, sub, strong) => html`<div class="opt" style="align-items:baseline"><span style=${strong ? 'color:var(--ink);font-weight:600' : null}>${label}</span><span><b class="num">${value}</b>${sub && html` <span class="small muted">${sub}</span>`}</span></div>`;
  return html`<div class="card pad">
    <div class="row"><${Icon} name="quote" size=${20} style="color:var(--ink-3)" /><h3 class="grow">${L('Autocitas', 'Self-citations')}</h3>${info && info.total > 0 && html`<span class="badge">${pcTxt(info.self, info.total)}</span>`}</div>
    <p class="small muted" style="margin:6px 0 14px">${L('Estima qué parte de las citas de cada documento son autocitas. Del total que da la base de datos, mira cuáles llegan desde otros documentos de este mismo conjunto, que son las que se pueden ver, y cuenta como autocita las que cumplen la condición que elijas. No se conecta a internet.', 'Estimates what part of the citations of each document are self-citations. Out of the total the database gives, it looks at which ones come from other documents of this same dataset, the ones that can be seen, and counts as self-citations those that meet the condition you choose. It does not go online.')}</p>
    <div class="field" style="margin-bottom:14px"><span>${L('Es autocita la cita que…', 'A citation is a self-citation when it…')}</span>
      <select class="select" value=${by} onChange=${(e) => change(e.target.value)}>${Object.entries(SELF_BY).map(([id, c]) => html`<option key=${id} value=${id}>${inLang(c.label, lang)}</option>`)}</select>
      <span class="tiny faint">${by === 'set' ? L('Para cuando el conjunto es la producción de una persona, un grupo, una institución o una revista, y toda cita que llega desde él es propia.', 'For when the dataset is the output of one person, one group, one institution or one journal, and every citation coming from it is its own.')
        : by === 'authors' ? L('La autocita de autor, la más habitual. Sirve para cualquier conjunto.', 'Author self-citation, the most usual one. It works for any dataset.')
          : by === 'source' ? L('La autocita de revista, es decir, cuánto se cita cada fuente a sí misma.', 'Journal self-citation, that is, how much each source cites itself.')
            : L('La misma cuenta a otra escala, para ver cuánto se citan entre sí quienes comparten institución o país.', 'The same count at another scale, to see how much those sharing an institution or a country cite one another.')}</span></div>
    ${withRefs === 0 ? html`<${Note} kind="plain">${L('Los registros no incluyen referencias citadas, así que no se puede saber qué citas llegan desde el conjunto. Expórtalas desde Web of Science o Scopus, o añádelas con OpenAlex.', 'Records include no cited references, so there is no telling which citations come from the dataset. Export them from Web of Science or Scopus, or add them with OpenAlex.')}<//>`
      : info ? html`<div class="col" style="gap:7px">
          ${info.total > 0 ? html`
            ${Row(L('Citas totales de los documentos', 'Total citations of the documents'), fmt(info.total), L(`según las bases de datos, en ${fmt(info.counted)} documentos`, `as the databases give them, in ${fmt(info.counted)} documents`))}
            ${Row(L('Llegan desde este conjunto', 'Come from this dataset'), fmt(info.inside), pcTxt(info.inside, info.total))}
            ${Row(L('Son autocitas', 'Are self-citations'), fmt(info.self), pcTxt(info.self, info.total), true)}
            <div class="meter" style="height:8px;margin-top:2px" title=${L('Autocitas sobre el total de citas', 'Self-citations over total citations')}><i style=${`width:${Math.min(100, (info.self / info.total) * 100)}%`}></i></div>`
            : html`${Row(L('Citas que llegan desde este conjunto', 'Citations that come from this dataset'), fmt(info.pairs))}${Row(L('Son autocitas', 'Are self-citations'), fmt(info.all), null, true)}
              <div class="small muted">${L('Los registros no traen recuento de citas, así que no hay total con el que compararlas.', 'Records carry no citation count, so there is no total to compare them with.')}</div>`}
          <div class="small muted">${L('Es un mínimo. Solo se ven las citas que llegan desde documentos de este conjunto, así que la estimación mejora cuanto más completa esté aquí la producción de quien se estudia.', 'It is a minimum. Only citations coming from documents of this dataset can be seen, so the estimate improves the more complete the output of whoever is studied is here.')}</div>
          ${info.stale && html`<div class="small" style="color:var(--warn)">${L('Los datos han cambiado desde que se calculó. Vuelve a calcular para ponerlo al día.', 'The data have changed since it was counted. Count again to bring it up to date.')}</div>`}
        </div>` : html`<div class="small muted">${L(`${fmt(withRefs)} de ${fmt(total)} registros traen referencias citadas.`, `${fmt(withRefs)} of ${fmt(total)} records carry cited references.`)}</div>`}
    <div class="row" style="margin-top:14px">${info && html`<a class="small" onClick=${clear}>${L('Quitar', 'Remove')}</a>`}<div class="grow"></div>
      ${info && html`<button class="btn" onClick=${toSheet} title=${L('Añade a la hoja las columnas «Citas desde el conjunto» y «Autocitas»', 'Adds the columns "Citations from the dataset" and "Self-citations" to the sheet')}>${L('Ver por documento en la hoja', 'See per document in the sheet')}</button>`}
      <button class="btn primary" disabled=${!withRefs} onClick=${() => run()}>${info ? L('Volver a calcular', 'Count again') : L('Calcular autocitas', 'Count self-citations')}</button></div>
    <div class="tiny faint" style="margin-top:10px">${L('Los nombres se comparan tal como están escritos, así que conviene unificar antes las variantes en Limpieza. Citarse es habitual y legítimo. Método de Aksnes (2003) y de Glänzel, Thijs y Schlemmer (2004).', 'Names are compared as written, so unify the variants under Cleaning first. Citing oneself is common and legitimate. Method after Aksnes (2003) and Glänzel, Thijs and Schlemmer (2004).')}</div>
  </div>`;
}

/* ---------- inferred gender ---------- */
function ShareBar({ title, c }) {
  const total = c.F + c.M + c.U || 1; const known = c.F + c.M; const pc = (n, t = total) => (t ? Math.round((n / t) * 100) : 0);
  return html`<div style="margin-top:12px">
    <div class="row small" style="margin-bottom:5px"><b>${title}</b><span class="grow"></span><span class="muted num">${fmt(total)}</span></div>
    <div style="display:flex;height:12px;gap:2px">${['F', 'M', 'U'].map((k) => c[k] > 0 && html`<i key=${k} title=${inLang(GENDER[k], state.lang)} style=${`flex:${c[k]} 0 0;min-width:2px;background:${genderColor(k)}`}></i>`)}</div>
    <div class="row wrap small" style="gap:4px 16px;margin-top:6px">${['F', 'M', 'U'].map((k) => html`<span key=${k} class="row" style="gap:6px"><i style=${`width:9px;height:9px;background:${genderColor(k)}`}></i>${inLang(GENDER[k], state.lang)} <b class="num">${pc(c[k])} %</b> <span class="muted num">${fmt(c[k])}</span></span>`)}</div>
    ${known > 0 && html`<div class="tiny faint" style="margin-top:4px">${L('Entre los determinados,', 'Among the determined,')} ${pc(c.F, known)} % ${L('mujeres', 'women')} | ${pc(c.M, known)} % ${L('hombres', 'men')}</div>`}
  </div>`;
}
function GenderReview({ ws, list }) {
  const [q, setQ] = useState(''); const [show, setShow] = useState('U'); const lang = state.lang;
  const needle = q.trim().toLowerCase();
  const rows = list.filter(([a]) => (show === 'all' || (ws.gender[a]?.g || 'U') === show) && (!needle || a.toLowerCase().includes(needle)));
  const pick = (a, g) => { setAuthorGender(ws, a, g); afterDataChange(ws); };
  return html`<div style="margin-top:14px;border-top:1px solid var(--line);padding-top:14px">
    <div class="row wrap" style="gap:8px"><${Seg} value=${show} onChange=${setShow} options=${[['U', inLang(GENDER.U, lang)], ['F', inLang(GENDER.F, lang)], ['M', inLang(GENDER.M, lang)], ['all', L('Todos', 'All')]]} />
      <input class="input sm grow" style="min-width:160px" value=${q} placeholder=${L('Buscar un autor…', 'Search an author…')} onInput=${(e) => setQ(e.target.value)} /></div>
    <div class="tiny faint" style="margin:8px 0">${L('Corrige solo lo que sepas con certeza (por ejemplo, por la web institucional de la persona). Lo asignado a mano se conserva al volver a inferir.', 'Correct only what you know for certain (for instance, from the person\'s institutional page). Values set by hand are kept when inferring again.')}</div>
    <div style="max-height:340px;overflow:auto;border:1px solid var(--line)"><table class="tbl" style="width:100%"><tbody>
      ${rows.slice(0, 150).map(([a, n]) => { const v = ws.gender[a]; const g = v?.g || 'U'; return html`<tr key=${a}>
        <td><span class="row" style="gap:8px"><i style=${`width:9px;height:9px;flex:none;background:${genderColor(g)}`}></i><span class="ellipsis">${a}</span></span></td>
        <td class="num muted" style="width:54px;text-align:right" title=${L('Documentos', 'Documents')}>${fmt(n)}</td>
        <td class="small muted" style="width:190px">${v ? inLang(SOURCES[v.s], lang) : L('Sin inferir todavía', 'Not inferred yet')}${v && v.g !== 'U' && v.s !== 'm' ? ` | ${Math.round(v.p * 100)} %` : ''}</td>
        <td style="width:210px;text-align:right"><${Seg} value=${g} onChange=${(x) => pick(a, x)} options=${[['F', inLang(GENDER.F.one, lang)], ['M', inLang(GENDER.M.one, lang)], ['U', '?']]} /></td></tr>`; })}
      ${!rows.length && html`<tr><td class="muted small" style="padding:14px">${L('Ningún autor en este grupo.', 'No authors in this group.')}</td></tr>`}
    </tbody></table></div>
    ${rows.length > 150 && html`<div class="tiny faint" style="margin-top:6px">${L(`Se muestran 150 de ${fmt(rows.length)}, ordenados por documentos. Usa el buscador para llegar al resto.`, `Showing 150 of ${fmt(rows.length)}, sorted by documents. Use the search box to reach the rest.`)}</div>`}
  </div>`;
}
function GenderCard({ ws }) {
  const info = ws.genderInfo; const has = !!ws.gender && Object.keys(ws.gender).length > 0; const lang = state.lang;
  const [tau, setTau] = useState(info?.tau || 0.9); const [useCountry, setUseCountry] = useState(info?.useCountry !== false);
  const [fb, setFb] = useState(info?.fallback === 'genderize'); const [key, setKey] = useState(prefs.get('genderizeKey', '') || '');
  const [busy, setBusy] = useState(null); const [error, setError] = useState(''); const [review, setReview] = useState(false);
  // every author with the number of documents signed; statistics over the current records
  const list = useMemo(() => { const m = new Map(); for (const r of ws.records) for (const a of r.authors) m.set(a, (m.get(a) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); }, [ws.dataVersion]);
  const st = useMemo(() => {
    const authors = { F: 0, M: 0, U: 0 }; const ships = { F: 0, M: 0, U: 0 }; const by = {}; let fresh = 0;
    for (const [a, n] of list) { const v = ws.gender?.[a]; const g = v?.g || 'U'; authors[g]++; ships[g] += n; if (v) by[v.s] = (by[v.s] || 0) + 1; else fresh++; }
    return { authors, ships, by, fresh };
  }, [list, ws.dataVersion]);
  const run = async () => {
    setError(''); setBusy({ stage: 'wgnd', done: 0, total: 1 });
    try {
      const fallback = fb ? 'genderize' : 'none'; if (fb) prefs.set('genderizeKey', key.trim());
      const res = await inferGender(ws, { tau, useCountry, fallback, apiKey: key.trim(), onProgress: (stage, done, total) => setBusy({ stage, done, total }) });
      const s = setGender(ws, res.map, { tau, useCountry, fallback, asked: res.asked });
      afterDataChange(ws);
      if (res.error) setError(L('genderize.io no completó la consulta y se conserva lo resuelto con el diccionario. ', 'genderize.io did not complete the query and what the dictionary resolved is kept. ') + res.error);
      toast(L(`Género inferido para ${fmt(s.authors.F + s.authors.M)} de ${fmt(s.total)} autores`, `Gender inferred for ${fmt(s.authors.F + s.authors.M)} of ${fmt(s.total)} authors`));
    } catch (e) { setError(String(e.message || e)); }
    setBusy(null);
  };
  const clear = () => { clearGender(ws); afterDataChange(ws); setReview(false); };
  const srcLine = Object.entries(SOURCES).filter(([k]) => st.by[k]).map(([k, l]) => `${inLang(l, lang)} ${fmt(st.by[k])}`).join(' | ');
  return html`<div class="card pad" style="grid-column:1 / -1">
    <div class="row"><${Icon} name="user" size=${20} /><h3 class="grow">${L('Inferir el género de los autores', 'Infer the gender of authors')}</h3>
      <span class="badge">${has ? `${fmt(st.authors.F + st.authors.M)} / ${fmt(list.length)}` : `${fmt(list.length)} ${L('autores', 'authors')}`}</span></div>
    <div class="grid c2" style="gap:28px;margin-top:8px;align-items:start">
      <div>
        <p class="small muted" style="margin:0 0 12px">${L('Estima, a partir del nombre de pila, si cada firma corresponde con mayor probabilidad a una mujer o a un hombre, para poder analizar el conjunto con perspectiva de género (porcentaje de autorías de mujeres, primera y última firma, composición de los equipos). Usa el World Gender-Name Dictionary 2.0 de la OMPI (4,1 millones de nombres de 195 países y territorios), que va incluido en Bib-a-Viz, así que no se envía nada a internet.', 'Estimates, from the given name, whether each signature more likely belongs to a woman or a man, so the dataset can be analysed with a gender perspective (share of authorships by women, first and last author, team composition). It uses WIPO\'s World Gender-Name Dictionary 2.0 (4.1 million names from 195 countries and territories), which ships with Bib-a-Viz, so nothing is sent online.')}</p>
        <${Note} kind="warn"><b>${L('Qué es y qué no es.', 'What it is and what it is not.')}</b> ${L('Es una estimación estadística y binaria, no la identidad de género de nadie. No reconoce a las personas no binarias, acierta menos con los nombres de algunos orígenes y no puede decir nada de quien firma solo con iniciales. Úsala para describir conjuntos, nunca para etiquetar a personas concretas, e informa siempre de la parte que queda sin determinar.', 'It is a statistical, binary estimate, not anyone\'s gender identity. It does not recognise non-binary people, it is less accurate for names of some origins, and it cannot say anything about authors who sign with initials only. Use it to describe sets, never to label individuals, and always report the share left undetermined.')}<//>
        <div class="col" style="gap:10px;margin-top:14px">
          <${Opt} label=${L('Confianza mínima', 'Minimum confidence')} tip=${L('Solo se asigna un género cuando el diccionario lo respalda con al menos este peso; por debajo, el autor queda «sin determinar». 0,90 es el umbral que emplea el Leiden Ranking.', 'A gender is only assigned when the dictionary supports it with at least this weight; below it, the author stays "undetermined". 0.90 is the threshold used by the Leiden Ranking.')}><${Seg} value=${tau} onChange=${setTau} options=${[[0.8, '0,80'], [0.9, '0,90'], [0.95, '0,95']].map(([v, l]) => [v, lang === 'en' ? l.replace(',', '.') : l])} /><//>
          <${Opt} label=${L('Tener en cuenta el país del autor', 'Take the author\'s country into account')} tip=${L('El mismo nombre puede ser de mujer en un país y de hombre en otro (Andrea, en España y en Italia). Se usa el país más frecuente en las afiliaciones de cada autor.', 'The same name can be a woman\'s in one country and a man\'s in another (Andrea, in Spain and in Italy). The most frequent country in each author\'s affiliations is used.')}><${Switch} on=${useCountry} onChange=${setUseCountry} /><//>
          <${Opt} label=${L('Consultar en genderize.io los nombres no resueltos', 'Ask genderize.io about unresolved names')} tip=${L('Servicio externo de Demografix. Opcional.', 'External service by Demografix. Optional.')}><${Switch} on=${fb} onChange=${setFb} /><//>
        </div>
        ${fb && html`<div class="sp-8"></div><label class="field"><span>${L('Clave de API de genderize.io (opcional)', 'genderize.io API key (optional)')}</span>
          <input class="input sm" value=${key} placeholder=${L('Sin clave, cupo gratuito muy limitado', 'Without a key, very small free quota')} onInput=${(e) => setKey(e.target.value)} /></label>
          <div class="tiny faint" style="margin-top:6px">${L('Se envían a genderize.io únicamente los nombres de pila sin resolver y el código de país, sin apellidos ni documentos. La clave se guarda solo en este ordenador.', 'Only the unresolved given names and the country code are sent to genderize.io, with no surnames and no documents. The key is stored on this computer only.')}</div>`}
      </div>
      <div>
        ${has ? html`<${ShareBar} title=${L('Autores (cada persona cuenta una vez)', 'Authors (each person counts once)')} c=${st.authors} />
            <${ShareBar} title=${L('Autorías (cada firma en cada documento)', 'Authorships (each signature on each document)')} c=${st.ships} />
            <div class="small muted" style="margin-top:12px">${srcLine}</div>
            ${st.fresh > 0 && html`<div class="sp-8"></div><${Note} kind="warn">${L(`${fmt(st.fresh)} autores se han añadido o renombrado después de la última inferencia y cuentan como «sin determinar». Vuelve a inferir para incluirlos.`, `${fmt(st.fresh)} authors were added or renamed after the last inference and count as "undetermined". Infer again to include them.`)}<//>`}`
          : html`<div class="small muted" style="border:1px dashed var(--line-strong);padding:18px">${L('Aún no se ha inferido el género. Cuando lo hagas, aquí verás cuántos autores y autorías quedan en cada grupo, y se activarán los indicadores, desgloses y gráficos de género en todas las visualizaciones.', 'Gender has not been inferred yet. Once you do, this will show how many authors and authorships fall in each group, and the gender indicators, breakdowns and charts will become available in every visualisation.')}</div>`}
        ${error && html`<div class="sp-8"></div><${Note} kind="danger">${error}<//>`}
        ${busy ? html`<${Progress} busy=${busy} label=${busy.stage === 'genderize' ? 'genderize.io' : L('Leyendo el diccionario', 'Reading the dictionary')} onStop=${null} />`
          : html`<div class="row" style="margin-top:16px;gap:8px">
            ${has && html`<button class="btn sm ghost" onClick=${clear}>${L('Quitar', 'Remove')}</button>`}
            <div class="grow"></div>
            ${has && html`<button class="btn sm" onClick=${() => setReview(!review)}>${review ? L('Ocultar la revisión', 'Hide review') : L('Revisar y corregir', 'Review and correct')}</button>`}
            <button class="btn primary" disabled=${!list.length} onClick=${run}>${has ? L('Volver a inferir', 'Infer again') : L('Inferir el género', 'Infer gender')}</button></div>`}
      </div>
    </div>
    ${has && review && html`<${GenderReview} ws=${ws} list=${list} />`}
    <div class="tiny faint" style="margin-top:12px">${L('El método busca el nombre con su país, después el nombre solo, y aplica un umbral de confianza, en la línea del que emplean la OMPI y el CWTS Leiden Ranking. Fuentes y referencias en «Acerca de». Unifica antes las variantes de nombre en Limpieza, porque «García, M.» no se puede inferir y «García, María», sí.', 'The method looks the name up with its country, then the name alone, and applies a confidence threshold, in line with the one used by WIPO and the CWTS Leiden Ranking. Sources and references under "About". Unify name variants under Cleaning first, because "García, M." cannot be inferred and "García, María" can.')}</div>
  </div>`;
}

export { GenderCard };
// The four things that can be added, each with the same room: what it is, what it gives, where
// it stands and whether it goes online. The one chosen opens below, with its options.
const TOOLS = [
  { id: 'openalex', icon: 'layers', Card: OpenAlexCard, label: { es: 'Completar con OpenAlex', en: 'Complete with OpenAlex' },
    text: { es: 'Temas, impacto normalizado, campos vacíos y referencias, buscando cada DOI.', en: 'Topics, normalised impact, empty fields and references, looking each DOI up.' }, net: { es: 'Consulta OpenAlex', en: 'Queries OpenAlex' } },
  { id: 'geo', icon: 'pin', Card: GeoCard, label: { es: 'Geolocalizar instituciones', en: 'Geocode institutions' },
    text: { es: 'Las coordenadas de cada institución, para situarla en el mapa.', en: 'The coordinates of each institution, to place it on the map.' }, net: { es: 'Consulta OpenAlex y ROR', en: 'Queries OpenAlex and ROR' } },
  { id: 'gender', icon: 'user', Card: GenderCard, label: { es: 'Inferir el género de los autores', en: 'Infer the gender of authors' },
    text: { es: 'Una estimación a partir del nombre de pila, para analizar con perspectiva de género.', en: 'An estimate from the given name, to analyse with a gender perspective.' }, net: { es: 'Sin conexión', en: 'Offline' } },
  { id: 'self', icon: 'quote', Card: SelfCiteCard, label: { es: 'Autocitas', en: 'Self-citations' },
    text: { es: 'Qué parte de las citas de cada documento llega del propio conjunto.', en: 'What part of the citations of each document comes from the dataset itself.' }, net: { es: 'Sin conexión', en: 'Offline' } },
];
export function EnrichPanel({ ws }) {
  const open = TOOLS.some((t) => t.id === state.enrichTool) ? state.enrichTool : 'openalex';
  // where each one stands, counted without building anything heavy
  const status = useMemo(() => {
    if (!ws.records.length) return {};
    let doi = 0; let done = 0; for (const r of ws.records) if (r.doi) { doi++; if (r.topic || r.fwci != null) done++; }
    const insts = countUnits(ws.records, 'institutions'); const located = Object.values(ws.geo || {}).filter(Boolean).length;
    const g = ws.genderInfo?.stats?.authors; const si = ws.selfInfo;
    return {
      openalex: [doi ? L(`${fmt(done)} de ${fmt(doi)} con DOI`, `${fmt(done)} of ${fmt(doi)} with DOI`) : L('Ningún registro tiene DOI', 'No record has a DOI'), doi > 0 && done >= doi],
      geo: [insts ? L(`${fmt(Math.min(located, insts))} de ${fmt(insts)} ubicadas`, `${fmt(Math.min(located, insts))} of ${fmt(insts)} located`) : L('Sin instituciones', 'No institutions'), insts > 0 && located >= insts],
      gender: [g ? L(`${fmt(g.F + g.M)} autores con género inferido`, `${fmt(g.F + g.M)} authors with inferred gender`) : L('Sin inferir', 'Not inferred'), !!g],
      self: [si ? (si.total ? L(`${fmt(si.self)} autocitas de ${fmt(si.total)} citas`, `${fmt(si.self)} self-citations out of ${fmt(si.total)} citations`) : L('Calculadas', 'Counted')) : L('Sin calcular', 'Not counted'), !!si],
    };
  }, [ws.dataVersion, ws.gender, ws.geo, ws.selfInfo]);
  if (!ws.records.length) return html`<div class="pane"><${Empty} icon="globe" title=${L('Nada que enriquecer todavía', 'Nothing to enrich yet')} text=${L('Importa datos desde «Fuentes».', 'Import data from "Sources".')} /></div>`;
  const T = TOOLS.find((t) => t.id === open);
  return html`<div class="pane">
    <${PaneHead} title=${L('Enriquecer', 'Enrich')} text=${L('Cuatro cosas que puedes añadir a tus registros, tomadas de fuentes abiertas y gratuitas o calculadas a partir de ellos. Todas son opcionales. Elige una para ver sus opciones.', 'Four things you can add to your records, taken from free, open sources or worked out from the records themselves. All are optional. Choose one to see its options.')} />
    <div class="enrich-tools" role="tablist">${TOOLS.map((t) => { const [line, done] = status[t.id] || ['', false]; return html`<button type="button" key=${t.id} role="tab" aria-selected=${open === t.id ? 'true' : 'false'} data-help=${'enrich-' + t.id}
        class=${'choice' + (open === t.id ? ' sel' : '')} onClick=${() => setState({ enrichTool: t.id })}>
      <div class="row" style="gap:10px"><${Icon} name=${t.icon} size=${20} /><h3 class="grow">${inLang(t.label, state.lang)}</h3></div>
      <p>${inLang(t.text, state.lang)}</p>
      <div class="enrich-foot"><span class=${done ? 'done' : ''}>${done && html`<${Icon} name="check" size=${12} />`}${line}</span><span class="grow"></span><span class="faint">${inLang(t.net, state.lang)}</span></div>
    </button>`; })}</div>
    <div class="enrich-body" key=${open}><${T.Card} ws=${ws} /></div>
    <p class="tiny faint" style="margin-top:14px;max-width:820px">${L('Enriquecer es el único momento en que Bib-a-Viz se conecta a internet, y solo envía lo imprescindible, que son los DOI, los nombres de las instituciones o, si lo pides, los nombres de pila sin resolver.', 'Enriching is the only moment Bib-a-Viz goes online, and it only sends what is strictly needed, which is the DOIs, the names of the institutions or, if you ask for it, the unresolved given names.')}</p>
  </div>`;
}
