// Cleaning: name normalisation (authors, institutions, keywords, sources), document
// types and period, and possible versions of the same work. Every tool proposes; the
// user decides. Decisions are logged and can be undone.
import { html, useState, useMemo } from '../core/ui.js';
import { state, setState, toast } from '../core/store.js';
import { L, tx } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { fmt, key } from '../core/util.js';
import { DOC_TYPES, SOURCE_TYPES } from '../data/schema.js';
import { DETECTORS } from '../data/clean.js';
import { findDuplicates } from '../data/merge.js';
import { addRules, removeRecords, mergeTwo, logAction, undoLast, yearRange, touchMeta, activeCleaning, canRestore, restoreRemoved } from '../data/workspace.js';
import { FIELD } from '../data/schema.js';
import { Note, Empty, Choice } from './components.js';
import { PaneHead } from './datapanels.js';
import { DbPill, afterDataChange } from './importflow.js';
import { inLang, tr } from '../core/ca.js';

// [id, icon, name, what it does, what depends on it]
const TOOLS = [
  ['authors', 'user', { es: 'Autores', en: 'Authors' }, { es: 'Une las distintas formas de escribir el nombre de una misma persona, como «García, J.» y «García, Juan».', en: 'Joins the different ways of writing one person\'s name, such as "García, J." and "García, Juan".' }, { es: 'De ello dependen los recuentos por autor y las redes de coautoría.', en: 'Counts per author and co-authorship networks depend on it.' }],
  ['institutions', 'building', { es: 'Instituciones', en: 'Institutions' }, { es: 'Unifica siglas, idiomas y variantes de cada institución, como «UGR» y «Universidad de Granada».', en: 'Unifies acronyms, languages and variants of each institution, such as "UGR" and "Universidad de Granada".' }, { es: 'Afecta a las comparativas, a los mapas y a las redes de colaboración.', en: 'It affects comparisons, maps and collaboration networks.' }],
  ['keywords', 'tag', { es: 'Palabras clave', en: 'Keywords' }, { es: 'Junta singulares y plurales, guiones y variantes del mismo término.', en: 'Joins singulars and plurals, hyphens and variants of the same term.' }, { es: 'Conviene hacerlo antes de cualquier mapa temático.', en: 'Worth doing before any thematic map.' }],
  ['sources', 'book', { es: 'Fuentes', en: 'Sources' }, { es: 'Detecta revistas escritas de más de una forma, completas y abreviadas.', en: 'Finds journals written in more than one way, in full and abbreviated.' }, { es: 'De ello dependen los recuentos por revista.', en: 'Counts per journal depend on it.' }],
  ['types', 'filter', { es: 'Tipos y periodo', en: 'Types & period' }, { es: 'Decide qué tipos documentales, qué tipos de fuente y qué años entran en el análisis, quedándote con lo que marques o eliminándolo.', en: 'Decide which document types, source types and years enter the analysis, keeping what you tick or removing it.' }, { es: 'Es donde se quita buena parte del ruido de OpenAlex.', en: 'It is where a good part of the noise of OpenAlex is removed.' }],
  ['versions', 'copy', { es: 'Posibles versiones', en: 'Possible versions' }, { es: 'Revisa trabajos con el mismo título que no se fusionaron solos, como un preprint y su artículo.', en: 'Review works with the same title that were not merged automatically, such as a preprint and its article.' }, { es: 'Tú decides si cuentan como un trabajo o como dos.', en: 'You decide whether they count as one work or two.' }],
];
// The tools by what they do to the dataset: a normalisation changes how something is written
// and removes nothing; a filter sets records aside; a review of versions settles what is one work.
const TOOL_GROUPS = [
  { ids: ['authors', 'institutions', 'keywords', 'sources'], label: { es: 'Normalizar', en: 'Normalise' },
    text: { es: 'Unifican las distintas formas de escribir lo mismo. No quitan ningún registro. Cambian cómo se cuenta, porque cada variante sin unificar cuenta como un autor, una institución o un término distinto.', en: 'They unify the different ways of writing the same thing. They remove no record. They change how things are counted, because each variant left as it is counts as a different author, institution or term.' } },
  { ids: ['types'], label: { es: 'Filtrar', en: 'Filter' },
    text: { es: 'Apartan del conjunto lo que no quieres analizar. No borran nada, y cada filtro queda arriba, en «Activo ahora», y se puede quitar cuando quieras.', en: 'They set aside what you do not want to analyse. They delete nothing, and each filter stays at the top, under "Active now", and can be removed whenever you like.' } },
  { ids: ['versions'], label: { es: 'Revisar duplicados', en: 'Review duplicates' },
    text: { es: 'Lo que la importación no pudo decidir sola. Afecta a los recuentos de producción.', en: 'What the import could not settle on its own. It affects output counts.' } },
];
const FIELD_OF = { authors: 'authors', institutions: 'institutions', sources: 'source' };

function VariantTool({ ws, tool }) {
  const groups = useMemo(() => DETECTORS[tool](ws.records), [ws.dataVersion, tool]);
  const [canon, setCanon] = useState({}); const [skip, setSkip] = useState({}); const [off, setOff] = useState({}); const [q, setQ] = useState(''); const [shown, setShown] = useState(40);
  const gid = (g) => g.field + '|' + g.variants.map((v) => v.value).sort().join('|');
  const list = groups.filter((g) => !skip[gid(g)] && (!q || g.variants.some((v) => key(v.value).includes(key(q)))));
  const apply = (gs) => {
    const byField = new Map(); let n = 0;
    for (const g of gs) {
      const id = gid(g); const target = canon[id] || g.canonical; const pairs = g.variants.filter((v) => !off[id + '|' + v.value] && v.value !== target).map((v) => [v.value, target]);
      if (!pairs.length) continue; n++;
      if (!byField.has(g.field)) byField.set(g.field, []); byField.get(g.field).push(...pairs);
    }
    let recs = 0; for (const [field, pairs] of byField) recs += addRules(ws, field, pairs, { es: 'Normalización de nombres', en: 'Name normalisation' });
    if (n) { logAction(ws, `Limpieza (${TOOLS.find((t) => t[0] === tool)[2].es.toLowerCase()}), ${n} grupos de variantes unificados.`, `Cleaning (${TOOLS.find((t) => t[0] === tool)[2].en.toLowerCase()}), ${n} variant groups unified.`); afterDataChange(ws); toast(L(`${n} grupos unificados en ${recs} registros`, `${n} groups unified across ${recs} records`)); }
  };
  const safe = list.filter((g) => g.confidence === 'high');
  if (!groups.length) return html`<${Note}>${L('No he encontrado variantes que unificar. Si echas en falta alguna, edítala directamente en la hoja de datos.', 'No variants to unify were found. If you miss one, edit it directly in the data sheet.')}<//>`;
  return html`<div>
    <div class="row" style="margin-bottom:14px">
      <span class="muted small">${fmt(list.length)} ${L('grupos de variantes', 'variant groups')}</span><div class="grow"></div>
      <input class="input sm" style="width:220px" placeholder=${L('Filtrar…', 'Filter…')} value=${q} onInput=${(e) => setQ(e.target.value)} />
      <button class="btn primary sm" disabled=${!safe.length} onClick=${() => apply(safe)}><${Icon} name="merge" size=${15} /> ${L('Unificar los', 'Unify the')} ${fmt(safe.length)} ${L('seguros', 'safe ones')}</button>
    </div>
    <${Note} kind="plain">${tool === 'authors' ? L('Se marcan como «seguros» los que tienen las mismas palabras en otro orden o un único nombre completo compatible con las iniciales. Los «a revisar» comparten apellido e inicial con más de un nombre posible, así que comprueba que son la misma persona (homónimos).', 'Groups are marked "safe" when they hold the same words in another order, or a single full name compatible with the initials. Those "to review" share surname and initial with more than one possible name, so check they are the same person (homonyms).')
      : L('Se propone como forma preferida la más frecuente o la más completa. Puedes elegir otra, o desmarcar las variantes que no correspondan.', 'The most frequent or most complete form is proposed as preferred. You can choose another, or untick the variants that do not belong.')}<//>
    <div class="sp-16"></div>
    <div class="col" style="gap:10px">${list.slice(0, shown).map((g) => { const id = gid(g); const target = canon[id] || g.canonical; return html`<div class="card" key=${id} style="padding:12px 14px">
      <div class="row" style="align-items:flex-start;gap:12px">
        <div class="grow" style="min-width:0">
          <div class="row wrap" style="gap:6px">${g.variants.map((v) => { const isOff = off[id + '|' + v.value]; const isT = v.value === target; return html`<button key=${v.value} class=${'btn sm' + (isT ? ' primary' : '')} style=${isOff ? 'opacity:.4;text-decoration:line-through' : null}
            title=${isT ? L('Forma preferida', 'Preferred form') : L('Clic para usar como forma preferida. Mayús+clic para excluir del grupo.', 'Click to use as preferred form. Shift+click to leave out of the group.')}
            onClick=${(e) => (e.shiftKey ? setOff({ ...off, [id + '|' + v.value]: !isOff }) : setCanon({ ...canon, [id]: v.value }))}>${v.value} <span class="num" style="opacity:.65">${fmt(v.n)}</span></button>`; })}</div>
          <div class="tiny faint" style="margin-top:6px">${g.field === 'kwAuthor' ? L('Palabras clave de autor', 'Author keywords') + '  ' : g.field === 'kwIndex' ? L('Palabras clave indexadas', 'Index keywords') + '  ' : ''}→ ${target}</div>
        </div>
        <span class=${'badge ' + (g.confidence === 'high' ? 'green' : 'warn')}>${g.confidence === 'high' ? L('Seguro', 'Safe') : L('A revisar', 'To review')}</span>
        <button class="btn sm" onClick=${() => apply([g])}>${L('Unificar', 'Unify')}</button>
        <button class="btn ghost sm icon" title=${L('Ignorar, no son lo mismo', 'Ignore, not the same')} onClick=${() => setSkip({ ...skip, [id]: true })}><${Icon} name="x" size=${14} /></button>
      </div></div>`; })}</div>
    ${list.length > shown && html`<div class="center" style="margin-top:14px"><button class="btn" onClick=${() => setShown(shown + 60)}>${L('Ver más', 'Show more')} (${fmt(list.length - shown)})</button></div>`}
  </div>`;
}

const some = (names, lang) => (names.length <= 4 ? names.join(', ') : names.slice(0, 4).join(', ') + tr(lang, ` y ${names.length - 4} más`, ` and ${names.length - 4} more`));

/**
 * A list to tick with the two ways of filtering by it: keep only what is ticked, or remove it.
 * rows: [{ key, name, n, sub, tag }]; apply(mode, rows) with mode 'keep' | 'remove'.
 */
function PickList({ title, text, rows, total, apply, quick, searchable, children }) {
  const [sel, setSel] = useState({}); const [q, setQ] = useState(''); const [shown, setShown] = useState(40);
  const chosen = rows.filter((r) => sel[r.key]); const nSel = chosen.reduce((t, r) => t + r.n, 0); const nRest = total - nSel;
  const k = key(q); const list = k ? rows.filter((r) => key(r.name).includes(k)) : rows;
  const run = (mode) => { apply(mode, chosen); setSel({}); };
  return html`<div class="card pad"><div class="row"><h3 class="grow">${title}</h3><span class="small muted num">${fmt(rows.length)}</span></div>
    <p class="small muted" style="margin:4px 0 12px">${text}</p>
    ${searchable && html`<input class="input sm" style="width:100%;margin-bottom:8px" placeholder=${L('Buscar…', 'Search…')} value=${q} onInput=${(e) => { setQ(e.target.value); setShown(40); }} />`}
    <div class="picklist"><table class="t"><tbody>${list.slice(0, shown).map((r) => html`<tr key=${r.key}><td style="width:28px"><input type="checkbox" checked=${!!sel[r.key]} onChange=${(e) => setSel({ ...sel, [r.key]: e.target.checked })} /></td>
      <td><span class=${r.key === '' ? 'faint' : ''}>${r.name}</span> ${r.tag && html`<span class="badge warn" style="margin-left:6px">${r.tag}</span>`}${r.sub && html`<div class="tiny faint">${r.sub}</div>`}</td>
      <td class="r">${fmt(r.n)}</td><td class="r faint">${Math.round(r.n / total * 100)} %</td></tr>`)}</tbody></table>
      ${list.length > shown && html`<div class="center" style="padding:8px"><a class="small" onClick=${() => setShown(shown + 100)}>${L('Ver más', 'Show more')} (${fmt(list.length - shown)})</a></div>`}
      ${list.length === 0 && html`<div class="small muted" style="padding:10px">${L('Nada coincide con la búsqueda.', 'Nothing matches the search.')}</div>`}</div>
    <div class="row wrap" style="margin-top:12px;gap:8px">
      ${quick && html`<button class="btn sm" onClick=${() => setSel(Object.fromEntries(rows.filter(quick.test).map((r) => [r.key, true])))}>${quick.label}</button>`}
      ${chosen.length > 0 && html`<a class="small" onClick=${() => setSel({})}>${L('Desmarcar', 'Untick')}</a>`}
      <div class="grow"></div>
      <button class="btn sm" disabled=${!chosen.length || !nRest} onClick=${() => run('keep')} title=${L('Deja en el conjunto solo lo marcado y aparta el resto', 'Leaves in the dataset only what is ticked and sets the rest aside')}><${Icon} name="check" size=${14} /> ${L('Quedarme con lo marcado', 'Keep what is ticked')}${chosen.length > 0 && html` <span class="num faint">−${fmt(nRest)}</span>`}</button>
      <button class="btn danger sm" disabled=${!nSel} onClick=${() => run('remove')} title=${L('Aparta del conjunto lo marcado', 'Sets what is ticked aside')}><${Icon} name="trash" size=${14} /> ${L('Eliminar lo marcado', 'Remove what is ticked')}${nSel > 0 && html` <span class="num">−${fmt(nSel)}</span>`}</button>
    </div>
    ${children}
  </div>`;
}

function TypesTool({ ws }) {
  const lang = state.lang; const yr = yearRange(ws.records); const total = ws.records.length;
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  // each document type with the source types it sits in, and each source type with its document types
  const { types, kinds } = useMemo(() => {
    const T = new Map(); const S = new Map(); const bump = (m, k, k2) => { let e = m.get(k); if (!e) m.set(k, e = { n: 0, by: new Map() }); e.n++; e.by.set(k2, (e.by.get(k2) || 0) + 1); };
    for (const r of ws.records) { bump(T, r.type || '', r.sourceType || ''); bump(S, r.sourceType || '', r.type || ''); }
    const typeName = (k) => (k ? (inLang(DOC_TYPES[k], lang) || k) : L('Sin tipo', 'No type')); const kindName = (k) => (k ? (inLang(SOURCE_TYPES[k], lang) || k) : L('Sin tipo de fuente', 'No source type'));
    const mix = (by, name) => [...by.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, n]) => `${name(k)} ${fmt(n)}`).join(' | ');
    return {
      types: [...T.entries()].sort((x, y) => y[1].n - x[1].n).map(([k, e]) => ({ key: k, name: typeName(k), n: e.n, minor: !!k && !DOC_TYPES[k]?.citable, tag: k && !DOC_TYPES[k]?.citable ? L('menor', 'minor') : null, sub: mix(e.by, kindName) })),
      kinds: [...S.entries()].sort((x, y) => y[1].n - x[1].n).map(([k, e]) => ({ key: k, name: kindName(k), n: e.n, sub: mix(e.by, typeName) })),
    };
  }, [ws.dataVersion, lang]);
  const guessed = useMemo(() => ws.records.filter((r) => r.x?.stGuess).length, [ws.dataVersion]);
  const junk = ws.records.filter((r) => r.x?.paratext || ['paratext', 'peer-review', 'supplementary-materials', 'component'].includes(r.x?.typeRaw));
  const del = (ids, es, en, kind) => { const n = removeRecords(ws, ids, es, en, kind); if (n) { afterDataChange(ws); toast(L(`${fmt(n)} registros apartados. El filtro queda arriba, en «Activo ahora», y se puede quitar.`, `${fmt(n)} records set aside. The filter stays at the top, under "Active now", and can be removed.`)); } };
  // keep what is ticked or remove it, by the field the list is about
  const filterBy = (field, kind, nounEs, nounEn, nameEs, nameEn) => (mode, rows) => {
    const keys = new Set(rows.map((r) => r.key)); const hit = (r) => keys.has(r[field] || '');
    const ids = ws.records.filter((r) => (mode === 'remove' ? hit(r) : !hit(r))).map((r) => r.id);
    del(ids, `${mode === 'remove' ? 'Sin' : 'Solo'} ${nounEs} ${some(rows.map(nameEs), 'es')}`, `${mode === 'remove' ? 'Without' : 'Only'} ${nounEn} ${some(rows.map(nameEn), 'en')}`, kind);
  };
  const a = from ? +from : null; const b = to ? +to : null; const inRange = (r) => r.year != null && (a == null || r.year >= a) && (b == null || r.year <= b);
  const inside = a != null || b != null ? ws.records.filter(inRange) : []; const outside = a != null || b != null ? ws.records.filter((r) => r.year != null && !inRange(r)) : [];
  const span = `${from || yr?.[0] || ''}–${to || yr?.[1] || ''}`;
  return html`<div class="grid c2" style="align-items:start">
    <${PickList} title=${L('Tipos documentales', 'Document types')} total=${total} rows=${types}
      text=${L('Lo que es cada registro. Marca tipos y decide si te quedas solo con ellos o si los eliminas. Lo habitual es quedarse con artículos y revisiones, y con comunicaciones o libros según el área. Bajo cada tipo figura en qué tipos de fuente está.', 'What each record is. Tick types and decide whether you keep only those or remove them. The usual choice is to keep articles and reviews, plus proceedings or books depending on the field. Under each type are the source types it sits in.')}
      quick=${{ label: L('Marcar los menores', 'Tick the minor ones'), test: (r) => r.minor }}
      apply=${filterBy('type', 'types', 'los tipos documentales', 'the document types', (r) => (r.key ? (DOC_TYPES[r.key]?.es || r.key) : 'sin tipo'), (r) => (r.key ? (DOC_TYPES[r.key]?.en || r.key) : 'no type'))}>
      ${junk.length > 0 && html`<div class="sp-16"></div><${Note} kind="warn">${fmt(junk.length)} ${L('registros de OpenAlex son paratextos, informes de revisión o materiales suplementarios.', 'OpenAlex records are paratexts, peer-review reports or supplementary materials.')}
        <a onClick=${() => del(junk.map((r) => r.id), 'Sin paratextos ni materiales suplementarios de OpenAlex', 'Without OpenAlex paratexts and supplementary materials', 'junk')}> ${L('Eliminarlos', 'Remove them')}</a><//>`}
    <//>
    <${PickList} title=${L('Tipos de fuente', 'Source types')} total=${total} rows=${kinds}
      text=${L('Dónde está cada registro, sea una revista, un congreso, un libro o un repositorio. Conviene mirarlo junto al tipo documental, sobre todo con OpenAlex, que trae como artículos muchos registros que en realidad son copias, preprints o datos depositados en un repositorio. Bajo cada tipo de fuente figuran sus tipos documentales.', 'Where each record sits, be it a journal, a conference, a book or a repository. It is worth reading next to the document type, above all with OpenAlex, which brings as articles many records that are in fact copies, preprints or data deposited in a repository. Under each source type are its document types.')}
      quick=${{ label: L('Marcar repositorios', 'Tick repositories'), test: (r) => r.key === 'repository' }}
      apply=${filterBy('sourceType', 'sourceTypes', 'los tipos de fuente', 'the source types', (r) => (r.key ? (SOURCE_TYPES[r.key]?.es || r.key).toLowerCase() : 'sin tipo de fuente'), (r) => (r.key ? (SOURCE_TYPES[r.key]?.en || r.key).toLowerCase() : 'no source type'))}>
      ${guessed > 0 && html`<div class="tiny faint" style="margin-top:10px">${L(`En ${fmt(guessed)} registros la base de datos no indica el tipo de fuente y se ha deducido del nombre de la fuente y del tipo documental. Al completar con OpenAlex en Enriquecer se sustituye por el suyo.`, `In ${fmt(guessed)} records the database does not give the source type, and it has been told from the name of the source and the document type. Completing from OpenAlex under Enrich replaces it with theirs.`)}</div>`}
    <//>
    <div class="card pad"><h3>${L('Periodo', 'Period')}</h3>
      <p class="small muted" style="margin:4px 0 12px">${L('Escribe los años y decide si te quedas con ese periodo o si lo eliminas. Recuerda que el año en curso está incompleto y distorsiona las tendencias.', 'Type the years and decide whether you keep that period or remove it. Remember the current year is incomplete and distorts trends.')} ${yr ? L(`Ahora va de ${yr[0]} a ${yr[1]}.`, `It now runs from ${yr[0]} to ${yr[1]}.`) : ''}</p>
      <div class="row"><input class="input" type="number" style="width:100px" placeholder=${yr ? String(yr[0]) : ''} value=${from} onInput=${(e) => setFrom(e.target.value)} /><span>–</span>
        <input class="input" type="number" style="width:100px" placeholder=${yr ? String(yr[1]) : ''} value=${to} onInput=${(e) => setTo(e.target.value)} />
        <button class="btn sm" onClick=${() => setTo(String(new Date().getFullYear() - 1))}>${L('Hasta el año pasado', 'Up to last year')}</button></div>
      <div class="row wrap" style="margin-top:14px;gap:8px"><div class="grow"></div>
        <button class="btn sm" disabled=${!outside.length} onClick=${() => { del(outside.map((r) => r.id), `Solo el periodo ${span}`, `Only the period ${span}`, 'period'); setFrom(''); setTo(''); }}><${Icon} name="check" size=${14} /> ${L('Quedarme con ese periodo', 'Keep that period')}${outside.length > 0 && html` <span class="num faint">−${fmt(outside.length)}</span>`}</button>
        <button class="btn danger sm" disabled=${!inside.length || inside.length === total} onClick=${() => { del(inside.map((r) => r.id), `Sin el periodo ${span}`, `Without the period ${span}`, 'period'); setFrom(''); setTo(''); }}><${Icon} name="trash" size=${14} /> ${L('Eliminar ese periodo', 'Remove that period')}${inside.length > 0 && html` <span class="num">−${fmt(inside.length)}</span>`}</button>
      </div>
    </div>
    <div><${Note} kind="plain">${L('Un filtro no borra nada. Aparta los registros, queda anotado arriba en «Activo ahora» y se puede quitar cuando quieras, también al volver a abrir el proyecto. Si solo quieres acotar una visualización concreta, usa su propio filtro de periodo y de tipos.', 'A filter deletes nothing. It sets the records aside, stays listed at the top under "Active now" and can be removed whenever you like, also after reopening the project. If you only want to bound one visualisation, use its own period and type filter.')}<//></div>
  </div>`;
}

function VersionsTool({ ws }) {
  const lang = state.lang;
  const pairs = useMemo(() => { const d = findDuplicates(ws.records, { useDoi: true, useTitle: true }); const kept = new Set(ws.flags.keptPairs || []); return d.conflicts.map(([i, j]) => [ws.records[i], ws.records[j]]).filter(([a, b]) => !kept.has(a.id + '|' + b.id)); }, [ws.dataVersion, (ws.flags.keptPairs || []).length]);
  if (!pairs.length) return html`<${Note}>${L('No quedan posibles versiones por revisar.', 'No possible versions left to review.')}<//>`;
  const card = (r) => html`<div class="grow" style="min-width:0;flex-basis:0"><div style="font-weight:600" class="small">${r.title}</div>
    <div class="tiny muted" style="margin-top:3px">${r.db.map((d) => html`<${DbPill} db=${d} />`)} ${r.year ?? '—'}<span class="pipe"></span>${inLang(DOC_TYPES[r.type], lang) || r.type || '—'}<span class="pipe"></span>${r.source || '—'}</div><div class="tiny faint">${r.doi || L('sin DOI', 'no DOI')}</div></div>`;
  const done = (msg) => { afterDataChange(ws); toast(msg); };
  return html`<div>
    <${Note} kind="plain">${L('Estos pares comparten título pero difieren en DOI, tipo o fuente. Suelen ser un preprint y su artículo, una comunicación y el artículo posterior, o un conjunto de datos asociado. Decide si cuentan como un trabajo o como dos, porque de ello dependen los recuentos de producción.', 'These pairs share a title but differ in DOI, type or source. They are usually a preprint and its article, a conference paper and the later article, or a companion dataset. Decide whether they count as one work or two, because output counts depend on it.')}<//>
    <div class="sp-16"></div>
    <div class="col" style="gap:10px">${pairs.slice(0, 60).map(([a, b]) => html`<div class="card" key=${a.id + b.id} style="padding:12px 14px">
      <div class="row" style="align-items:flex-start;gap:18px">${card(a)}${card(b)}</div>
      <div class="row" style="margin-top:10px;gap:8px"><div class="grow"></div>
        <button class="btn sm" onClick=${() => { mergeTwo(ws, a.id, b.id); done(L('Fusionados en un registro', 'Merged into one record')); }}><${Icon} name="merge" size=${14} /> ${L('Fusionar, son el mismo', 'Merge, same work')}</button>
        <button class="btn sm" onClick=${() => { removeRecords(ws, [b.id], 'Versión duplicada descartada', 'Duplicate version discarded', 'version'); done(L('Descartado el segundo', 'Second one discarded')); }}>${L('Quedarme con el primero', 'Keep the first')}</button>
        <button class="btn sm" onClick=${() => { removeRecords(ws, [a.id], 'Versión duplicada descartada', 'Duplicate version discarded', 'version'); done(L('Descartado el primero', 'First one discarded')); }}>${L('Quedarme con el segundo', 'Keep the second')}</button>
        <button class="btn ghost sm" onClick=${() => { ws.flags.keptPairs = [...(ws.flags.keptPairs || []), a.id + '|' + b.id]; touchMeta(ws); setState({}); }}>${L('Mantener ambos, son distintos', 'Keep both, different works')}</button></div>
    </div>`)}</div>
    ${pairs.length > 60 && html`<p class="small muted" style="margin-top:12px">${L(`Se muestran 60 de ${pairs.length}.`, `Showing 60 of ${pairs.length}.`)}</p>`}
  </div>`;
}

const RULE_TOOL = { authors: 'authors', institutions: 'institutions', source: 'sources', kwAuthor: 'keywords', kwIndex: 'keywords' };
const FILTER_TOOL = { types: 'types', sourceTypes: 'types', sources: 'types', period: 'types', junk: 'types', version: 'versions' };
/** How many active filters or rules belong to each tool. */
function toolCounts(list) { const m = {}; for (const x of list) { const t = x.kind === 'rules' ? RULE_TOOL[x.field] : FILTER_TOOL[x.sub]; if (t) m[t] = (m[t] || 0) + (x.kind === 'rules' ? x.n : 1); } return m; }

/** What is applied to the dataset right now: every filter that removed records and every set of unification rules. */
function ActiveCleaning({ ws, list }) {
  const lang = state.lang; const removed = list.filter((x) => x.kind === 'filter').reduce((s, x) => s + x.n, 0);
  const back = (x) => { const n = restoreRemoved(ws, x.id); if (n) { afterDataChange(ws); toast(L(`Filtro retirado, ${fmt(n)} registros recuperados`, `Filter taken away, ${fmt(n)} records back`)); } };
  return html`<div class="card active-clean" style="margin-bottom:18px">
    <div class="row" style="padding:11px 14px;gap:10px"><${Icon} name="filter" size=${16} style="color:var(--ink-3)" /><h3 class="grow">${L('Activo ahora', 'Active now')}</h3>
      ${list.length > 0 && html`<span class="small muted">${removed > 0 ? html`${L(`${fmt(removed)} registros fuera del conjunto`, `${fmt(removed)} records out of the dataset`)}<span class="pipe"></span>` : ''}${fmt(ws.records.length)} ${L('dentro', 'in')}</span>`}</div>
    ${list.length === 0 ? html`<div class="small muted" style="padding:0 14px 13px 40px">${L('Ningún filtro ni regla de limpieza. El conjunto está tal como se importó.', 'No cleaning filter or rule. The dataset is as it was imported.')}</div>`
      : html`<div class="list" style="border-top:1px solid var(--line)">${list.map((x) => (x.kind === 'filter' ? html`<div class="item" key=${x.id}>
          <div class="grow" style="min-width:0"><div class="ellipsis" style="font-weight:560" title=${tx(x.label)}>${tx(x.label)}</div>
            <div class="tiny faint">${L('Filtro', 'Filter')}, ${x.at.slice(0, 10)}</div></div>
          <span class="num small" style="color:var(--danger)">−${fmt(x.n)}</span>
          <button class="btn sm" disabled=${!canRestore(ws, x.id)} onClick=${() => back(x)}
            title=${canRestore(ws, x.id) ? L('Devuelve estos registros al conjunto', 'Puts these records back into the dataset') : L('Se aplicó con una versión anterior, que no guardaba los registros apartados. Para recuperarlos usa Restablecer, en Fuentes.', 'It was applied with an earlier version, which did not keep the records set aside. To get them back use Reset, under Sources.')}><${Icon} name="x" size=${13} /> ${L('Quitar filtro', 'Remove filter')}</button>
        </div>` : html`<div class="item" key=${x.id}>
          <div class="grow" style="min-width:0"><div style="font-weight:560">${inLang(FIELD[x.field]?.label, lang) || x.field}</div><div class="tiny faint">${L('Reglas de unificación', 'Unification rules')}</div></div>
          <span class="num small">${fmt(x.n)}</span>
          <span class="small muted" style="width:128px;text-align:right">${L('variantes unificadas', 'variants unified')}</span>
        </div>`))}</div>`}
  </div>`;
}

export function CleanPanel({ ws }) {
  const tool = state.cleanTool || null;
  if (!ws.records.length && !(ws.flags.cleaning || []).length) return html`<div class="pane"><${Empty} icon="sparkle" title=${L('Nada que limpiar todavía', 'Nothing to clean yet')} text=${L('Importa datos desde «Fuentes».', 'Import data from "Sources".')} /></div>`;
  const undo = () => { const l = undoLast(ws); if (l) { afterDataChange(ws); toast(L('Deshecho. ', 'Undone. ') + tx(l)); } };
  const active = activeCleaning(ws); const counts = toolCounts(active);
  const mine = tool ? active.filter((x) => (x.kind === 'rules' ? RULE_TOOL[x.field] : FILTER_TOOL[x.sub]) === tool) : active;
  return html`<div class="pane">
    <${PaneHead} title=${tool ? html`<span class="row"><a onClick=${() => setState({ cleanTool: null })} style="display:inline-flex;color:var(--ink-3)"><${Icon} name="arrowL" size=${20} /></a>${tx(TOOLS.find((t) => t[0] === tool)[2])}</span>` : L('Limpieza', 'Cleaning')}
      text=${tool ? tx(TOOLS.find((t) => t[0] === tool)[3]) : L('Un conjunto de datos depurado es aquel en el que sabes exactamente qué hay y puedes justificar cada decisión. Estas herramientas proponen; tú decides, y todo queda anotado en el registro de decisiones.', 'A clean dataset is one where you know exactly what is in it and can justify every decision. These tools propose; you decide, and everything is noted in the decisions log.')}>
      ${ws.undo.length > 0 && html`<button class="btn" onClick=${undo}><${Icon} name="undo" size=${15} /> ${L('Deshacer', 'Undo')}</button>`}
    <//>
    ${(!tool || mine.length > 0) && html`<${ActiveCleaning} ws=${ws} list=${mine} />`}
    ${!tool ? TOOL_GROUPS.map((grp) => html`<div class="tool-group" key=${grp.ids[0]}>
        <div class="tool-group-head"><h3>${tx(grp.label)}</h3><p>${tx(grp.text)}</p></div>
        <div class=${'grid ' + (grp.ids.length > 2 ? 'c4' : 'c2')}>${TOOLS.filter((t) => grp.ids.includes(t[0])).map(([id, icon, label, desc, why]) => html`<${Choice} key=${id} row=${grp.ids.length <= 2} title=${tx(label)} text=${tx(desc)} artHeight=${grp.ids.length > 2 ? 56 : null}
          tag=${counts[id] ? html`<span class="badge teal">${fmt(counts[id])} ${id === 'types' || id === 'versions' ? (counts[id] === 1 ? L('filtro activo', 'active filter') : L('filtros activos', 'active filters')) : L('reglas activas', 'active rules')}</span>` : null}
          art=${html`<${Icon} name=${icon} size=${28} style="color:var(--teal-ink)" />`} onClick=${() => setState({ cleanTool: id })}><div class="small faint">${tx(why)}</div><//>`)}</div>
      </div>`)
      : tool === 'types' ? html`<${TypesTool} ws=${ws} />` : tool === 'versions' ? html`<${VersionsTool} ws=${ws} />` : html`<${VariantTool} key=${tool} ws=${ws} tool=${tool} />`}
  </div>`;
}
export { FIELD_OF };
