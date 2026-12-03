// Import assistant: files → duplicates → database priority → result.
// It asks only what cannot be decided for the user, and warns about the consequences.
import { html, useState, useMemo, useEffect } from '../core/ui.js';
import { state, openModal, closeModal, toast, setState, notify } from '../core/store.js';
import { L, plural } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { fmt, tick } from '../core/util.js';
import { pickFiles, asSource, isDesktop } from '../core/platform.js';
import { parseSource } from '../data/parsers.js';
import { importBatch } from '../data/workspace.js';
import { overlap } from '../data/merge.js';
import { DBS, DB_ORDER } from '../data/schema.js';
import { findIssues } from '../data/issues.js';
import { Modal, Choice, Note, Steps, DropZone } from './components.js';
import { Brand, Formats } from './brands.js';
import { OpenAlexSearch } from './openalex.js';

export const DB_NOTES = {
  wos: { es: 'Colección curada y selectiva. Afiliaciones normalizadas y categorías temáticas propias.', en: 'Curated, selective collection. Normalised affiliations and its own subject categories.' },
  scopus: { es: 'Cobertura amplia de revistas y congresos. Nombres completos de autor e identificadores.', en: 'Broad coverage of journals and proceedings. Full author names and identifiers.' },
  openalex: { es: 'La mayor cobertura y abierta, pero sin filtro editorial y con metadatos menos cuidados.', en: 'The widest, open coverage, but with no editorial filter and less curated metadata.' },
  ris: { es: 'Formato de intercambio de gestores bibliográficos. Metadatos básicos.', en: 'Exchange format of reference managers. Basic metadata.' },
  bibtex: { es: 'Formato de intercambio de gestores bibliográficos. Metadatos básicos.', en: 'Exchange format of reference managers. Basic metadata.' },
  csv: { es: 'Tabla genérica en la que solo se reconocen las columnas habituales.', en: 'Generic table where only the usual columns are recognised.' },
};
export function DbPill({ db }) { return html`<span class=${'dbpill db-' + db}>${DBS[db]?.short || db}</span>`; }

// How to get the file out of each database, as the steps to follow on its website. `say` is
// what to do and `ui` the exact words of the button or option to look for there.
const HOW = [
  { id: 'wos', file: '.txt', steps: [
    { say: { es: 'Haz la búsqueda', en: 'Run the search' } },
    { say: { es: 'Pulsa', en: 'Press' }, ui: { es: 'Exportar', en: 'Export' } },
    { say: { es: 'Elige', en: 'Choose' }, ui: { es: 'Archivo delimitado por tabulaciones', en: 'Tab delimited file' }, or: { es: 'Texto sin formato', en: 'Plain text file' } },
    { say: { es: 'En el contenido,', en: 'As content,' }, ui: { es: 'Registro completo y referencias citadas', en: 'Full Record and Cited References' } },
  ], note: { es: 'Cada archivo admite entre 500 y 1.000 registros. Si hay más, expórtalos por tramos y añade aquí todos los archivos.', en: 'Each file takes between 500 and 1,000 records. If there are more, export them in ranges and add all the files here.' } },
  { id: 'scopus', file: '.csv', steps: [
    { say: { es: 'Haz la búsqueda', en: 'Run the search' } },
    { say: { es: 'Pulsa', en: 'Press' }, ui: { es: 'Exportar', en: 'Export' } },
    { say: { es: 'Elige', en: 'Choose' }, ui: { es: 'CSV', en: 'CSV' } },
    { say: { es: 'Marca toda la información', en: 'Tick all the information' }, ui: { es: 'Citas, afiliaciones, resumen, palabras clave y referencias', en: 'Citation, affiliations, abstract, keywords and references' } },
  ], note: { es: 'Sin las referencias no se pueden hacer redes de citación, y sin las afiliaciones, ni mapas ni colaboración.', en: 'Without the references no citation networks can be built, and without affiliations, neither maps nor collaboration.' } },
  { id: 'openalex', file: '.csv', steps: [
    { say: { es: 'Haz la búsqueda en openalex.org', en: 'Run the search on openalex.org' } },
    { say: { es: 'Pulsa', en: 'Press' }, ui: { es: 'Export', en: 'Export' } },
    { say: { es: 'Elige', en: 'Choose' }, ui: { es: 'CSV', en: 'CSV' } },
  ], note: { es: 'También se admite el JSON de su API. O sáltate la exportación y recupera los registros desde aquí con «Buscar en OpenAlex».', en: 'JSON from its API is accepted too. Or skip the export and retrieve the records from here with "Search OpenAlex".' } },
  { id: 'ris', name: 'RIS, BibTeX', file: '.ris .bib', steps: [
    { say: { es: 'En Zotero, Mendeley, Dialnet, Dimensions o PubMed, selecciona los registros', en: 'In Zotero, Mendeley, Dimensions or PubMed, select the records' } },
    { say: { es: 'Expórtalos en', en: 'Export them as' }, ui: { es: 'RIS', en: 'RIS' }, or: { es: 'BibTeX', en: 'BibTeX' } },
  ], note: { es: 'Son formatos de intercambio con metadatos básicos, sin citas ni referencias, así que no todo se puede analizar con ellos.', en: 'They are exchange formats with basic metadata, with no citations or references, so not everything can be analysed with them.' } },
];
/** The steps to export from each database, drawn as a path of numbered boxes. */
export function HowToExport() {
  return html`<div class="how">${HOW.map((h) => html`<div class="how-db" key=${h.id}>
    <div class="how-head">${h.name ? html`<b>${h.name}</b>` : html`<${Brand} id=${h.id} />`}<span class="grow"></span><span class="tiny faint">${L('Archivo que obtienes', 'File you get')}</span><span class="dbpill">${h.file}</span></div>
    <div class="how-steps">${h.steps.map((st, i) => html`<div class="how-pair" key=${i}>${i > 0 && html`<${Icon} name="arrowR" size=${14} cls="how-arrow" />`}<div class="how-step">
      <span class="num">${i + 1}</span><span>${L(st.say.es, st.say.en)}${st.ui && html` <span class="how-ui">${L(st.ui.es, st.ui.en)}</span>`}${st.or && html` ${L('o', 'or')} <span class="how-ui">${L(st.or.es, st.or.en)}</span>`}</span></div></div>`)}</div>
    <div class="tiny faint">${L(h.note.es, h.note.en)}</div>
  </div>`)}</div>`;
}
function HowToModal() {
  return html`<${Modal} size="wide" title=${L('Cómo exportar los datos de cada base', 'How to export the data from each database')}
      subtitle=${L('Exporta siempre el registro completo. Lo que no se exporta no se puede analizar después.', 'Always export the full record. What is not exported cannot be analysed later.')}
      footer=${html`<div class="grow"></div><button class="btn primary" onClick=${closeModal}>${L('Entendido', 'Got it')}</button>`}>
    <${HowToExport} /><//>`;
}
/** Opens the export instructions on their own. */
export const openHowTo = () => openModal(() => html`<${HowToModal} />`);

export const ACCEPT = '.txt,.csv,.tsv,.ris,.bib,.json,.jsonl,.ciw';
/** What happens to the files that are imported, in one line with no full stop. */
export function whereRead(ws) {
  const read = L('Se leen en este ordenador y no se envían a ningún servidor', 'They are read on this computer and are not sent to any server');
  if (ws?.kind !== 'project') return read;
  return read + (isDesktop ? L(', y el proyecto guarda una copia en su carpeta', ', and the project keeps a copy in its folder') : L(', y el proyecto guarda una copia en este navegador', ', and the project keeps a copy in this browser'));
}
/**
 * Reads the files chosen or dropped, one after another and each in pieces, so that a file of
 * hundreds of megabytes is read without freezing the window. onProgress receives { name, share },
 * with the share of all the bytes already read. Resolves to what the import assistant takes.
 */
export async function readPicked(picked, onProgress) {
  const srcs = picked.map(asSource); let total = 0; for (const f of srcs) total += f.size || 0;
  const out = []; let done = 0;
  for (const src of srcs) {
    onProgress?.({ name: src.name, share: total ? done / total : 0 });
    const p = await parseSource(src, { onProgress: (x) => onProgress?.({ name: src.name, share: total ? (done + x * src.size) / total : x }) });
    // the file itself is kept at hand, not its text: a project stores a copy of it when it is saved
    out.push({ name: src.name, ...p, raw: src });
    done += src.size; await tick();
  }
  return out;
}

function ImportFlow({ ws, initial = [], picked = null, onDone, search = false, query = '' }) {
  const [step, setStep] = useState(0);
  const [files, setFiles] = useState(initial);
  const [reading, setReading] = useState(picked?.length ? { name: '', share: 0 } : null);
  const [issues, setIssues] = useState(0);
  const [useTitle, setUseTitle] = useState(ws.settings.useTitle);
  const [priority, setPriority] = useState(ws.settings.priority);
  const [result, setResult] = useState(null);
  const [api, setApi] = useState(search);   // the OpenAlex search, instead of the files
  const [how, setHow] = useState(false);
  const good = files.filter((f) => !f.error);
  const incoming = good.reduce((s, f) => s + f.records.length, 0);

  const addFiles = async (list) => {
    if (!list?.length) return;
    setReading({ name: list[0].name, share: 0 }); await tick();
    try {
      const parsed = await readPicked(list, setReading);
      setFiles((cur) => [...cur.filter((c) => !parsed.some((p) => p.name === c.name)), ...parsed]);
    } catch (e) { console.error(e); toast(L('No se han podido leer los archivos', 'The files could not be read') + ` (${e.message || e})`, 'err'); }
    setReading(null);
  };
  useEffect(() => { if (picked?.length) addFiles(picked); }, []);
  const preview = useMemo(() => (step >= 1 && good.length ? {
    doi: importBatch(ws, good, { useTitle: false, dryRun: true }),
    title: importBatch(ws, good, { useTitle: true, dryRun: true }),
  } : null), [step, files]);
  const dbsAfter = DB_ORDER.filter((d) => ws.records.some((r) => r.db.includes(d)) || good.some((f) => f.db === d));
  const needPriority = dbsAfter.length > 1;
  const stepNames = [L('Archivos', 'Files'), L('Duplicados', 'Duplicates'), ...(needPriority ? [L('Prioridad', 'Priority')] : []), L('Resultado', 'Result')];
  const lastStep = stepNames.length - 1;

  const [busy, setBusy] = useState(false);
  const commit = async () => {
    setBusy(true); await tick(); await tick();
    const stats = importBatch(ws, good, { useTitle, priority });
    setIssues(findIssues(ws).filter((i) => i.severity !== 'info').length);
    setBusy(false); setResult(stats); setStep(lastStep); notify();
  };
  const next = () => { if (step === 0) setStep(1); else if (step === 1 && needPriority) setStep(2); else commit(); };
  const move = (i, d) => { const p = [...priority]; const j = i + d; if (j < 0 || j >= p.length) return; [p[i], p[j]] = [p[j], p[i]]; setPriority(p); };

  let body;
  if (step === 0) {
    body = api ? html`<${OpenAlexSearch} initial=${query} onCancel=${() => setApi(false)} onResult=${(f) => { setFiles((cur) => [...cur, f]); setApi(false); }} />` : html`
      <${DropZone} reading=${reading} where=${whereRead(ws)} onFiles=${addFiles} onPick=${async () => addFiles(await pickFiles({ multiple: true, accept: ACCEPT }))}
        title=${L('Suelta aquí tus archivos o haz clic para elegirlos', 'Drop your files here or click to choose them')}
        text=${html`<${Formats} /><br />${L('Puedes mezclar varias bases de datos y se combinarán en un único conjunto', 'You can mix several databases and they will be combined into a single dataset')}`} />
      <div class="sp-8"></div>
      <div class="row wrap"><span class="small muted">${L('¿No tienes archivo?', 'No file at hand?')}</span>
        <button class="btn sm" onClick=${() => setApi(true)}><${Icon} name="search" size=${15} /> ${L('Buscar en OpenAlex', 'Search OpenAlex')}</button>
        <button class=${'btn sm' + (how ? ' primary' : '')} onClick=${() => setHow(!how)}><${Icon} name="help" size=${15} /> ${L('Cómo exportar de cada base', 'How to export from each database')}</button></div>
      ${how && html`<div class="sp-16"></div><${HowToExport} />`}
      ${files.length > 0 && html`<div class="sp-16"></div><div class="card list">${files.map((f) => html`<div class="item" key=${f.name}>
        <${Icon} name=${f.error ? 'alert' : 'check'} style=${`color:${f.error ? 'var(--danger)' : 'var(--ok)'}`} />
        <div class="grow" style="min-width:0"><div class="ellipsis" style="font-weight:600">${f.name}</div>
          <div class="small muted">${f.error ? (f.format === 'unknown' ? L('No se reconoce el formato de este archivo.', 'The format of this file is not recognised.') : L('No se han podido leer registros', 'No records could be read') + (f.error !== 'empty' ? ` (${f.error})` : '.'))
            : html`${f.db && html`<${DbPill} db=${f.db} />`} ${fmt(f.records.length)} ${plural(f.records.length, 'registro', 'registros', 'record', 'records')}`}</div></div>
        <button class="btn ghost sm icon" onClick=${() => setFiles(files.filter((x) => x !== f))}><${Icon} name="x" size=${15} /></button></div>`)}</div>`}
`;
  } else if (step === 1 && preview) {
    const extra = preview.title.mergedTitle; const noDoi = preview.title.noDoi;
    body = html`
      <div class="tiles">
        <div class="tile"><div class="k">${L('Registros a importar', 'Records to import')}</div><div class="v num">${fmt(incoming)}</div>${ws.records.length > 0 && html`<div class="s">${L('sobre', 'on top of')} ${fmt(ws.records.length)} ${L('existentes', 'existing')}</div>`}</div>
        <div class="tile"><div class="k">${L('Duplicados por DOI', 'Duplicates by DOI')}</div><div class="v num">${fmt(preview.doi.mergedDoi)}</div><div class="s">${L('se fusionan siempre', 'always merged')}</div></div>
        ${preview.doi.mergedId > 0 && html`<div class="tile"><div class="k">${L('Ya estaban', 'Already there')}</div><div class="v num">${fmt(preview.doi.mergedId)}</div><div class="s">${L('mismo identificador de su base', 'same identifier of their database')}</div></div>`}
        <div class="tile"><div class="k">${L('Sin DOI', 'Without DOI')}</div><div class="v num">${fmt(noDoi)}</div><div class="s">${incoming ? Math.round(noDoi / incoming * 100) : 0} % ${L('de lo importado', 'of the import')}</div></div>
      </div>
      <div class="sp-24"></div>
      <h3>${L('¿Cómo identifico los duplicados que no tienen DOI?', 'How should duplicates without a DOI be identified?')}</h3>
      <p class="muted small" style="margin:4px 0 14px">${L('El DOI es el criterio más fiable, pero no todos los registros lo tienen. Para ellos puedo comparar los títulos tras homogeneizarlos (minúsculas, sin acentos ni signos de puntuación).', 'The DOI is the most reliable criterion, but not every record has one. For those I can compare titles after homogenising them (lowercase, no accents or punctuation).')}</p>
      <div class="col" style="gap:12px">
        <${Choice} row sel=${useTitle} onClick=${() => setUseTitle(true)} art=${html`<${Icon} name="text" size=${30} style="color:var(--teal-ink)" />`} tint="tint-teal"
          title=${L('Comparar también por título', 'Also compare by title')} kicker=${L('Recomendado', 'Recommended')}
          text=${L('Une registros de bases distintas con el mismo título, año (±1) y primer autor.', 'Merges records from different databases with the same title, year (±1) and first author.')}>
          <span class="small"><b>${fmt(extra)}</b> ${L('duplicados adicionales detectados así', 'additional duplicates found this way')} → <b>${fmt(preview.title.after)}</b> ${L('registros únicos', 'unique records')}</span><//>
        <${Choice} row sel=${!useTitle} onClick=${() => setUseTitle(false)} art=${html`<${Icon} name="link" size=${30} style="color:var(--ink-2)" />`}
          title=${L('Solo por DOI', 'DOI only')} text=${L('Más conservador. Nunca une por error, pero deja duplicados entre los registros sin DOI.', 'More conservative. It never merges by mistake, but leaves duplicates among records lacking a DOI.')}>
          <span class="small">→ <b>${fmt(preview.doi.after)}</b> ${L('registros únicos', 'unique records')}</span><//>
      </div>
      <div class="sp-16"></div>
      <${Note} kind="warn"><b>${L('Ten en cuenta.', 'Keep in mind.')}</b> ${L('La comparación por título puede dejar pasar variantes (subtítulos, traducciones) y nunca une dos registros de la misma base de datos ni un artículo con la comunicación de congreso o el preprint que lo precedió. Esos casos se listan luego en «Problemas» para que decidas tú.', 'Title comparison can miss variants (subtitles, translations) and never merges two records from the same database, or an article with the conference paper or preprint that preceded it. Those cases are listed later under "Problems" for you to decide.')}
        ${preview.title.conflicts.length > 0 && html` <b>${fmt(preview.title.conflicts.length)}</b> ${L('posibles versiones detectadas.', 'possible versions detected.')}`}<//>`;
  } else if (step === 2 && needPriority) {
    const present = priority.filter((d) => dbsAfter.includes(d));
    body = html`
      <h3>${L('Cuando un mismo documento está en varias bases, ¿cuál manda?', 'When the same document is in several databases, which one rules?')}</h3>
      <p class="muted small" style="margin:4px 0 14px">${L('Ordena las bases de datos. Para título, año, fuente, tipo documental, autores, afiliaciones, palabras clave de autor y acceso abierto se usa el dato de la primera; las siguientes solo rellenan huecos.', 'Order the databases. For title, year, source, document type, authors, affiliations, author keywords and open access, the value from the first one is used; the following ones only fill gaps.')}</p>
      <div class="card list">${present.map((d, i) => html`<div class="item" key=${d}>
        <span class="badge ${i === 0 ? 'teal' : ''}" style="min-width:26px;justify-content:center">${i + 1}</span>
        <div class="grow"><div style="font-weight:620"><${Brand} id=${d} /></div><div class="small muted">${L(DB_NOTES[d].es, DB_NOTES[d].en)}</div></div>
        <button class="btn ghost sm icon" disabled=${i === 0} onClick=${() => move(priority.indexOf(d), priority.indexOf(present[i - 1]) - priority.indexOf(d))}><${Icon} name="chevU" size=${15} /></button>
        <button class="btn ghost sm icon" disabled=${i === present.length - 1} onClick=${() => move(priority.indexOf(d), priority.indexOf(present[i + 1]) - priority.indexOf(d))}><${Icon} name="chevD" size=${15} /></button></div>`)}</div>
      <div class="sp-16"></div>
      <${Note}><b>${L('Lo que no se elige se conserva entero.', 'What is not chosen is kept in full.')}</b> ${L('Las citas de cada base se guardan en columnas separadas (Citas WoS, Citas Scopus, Citas OpenAlex), igual que los identificadores, las referencias citadas y las clasificaciones temáticas. Los valores alternativos de título o autores quedan guardados y puedes cambiar la prioridad más adelante.', 'Citations from each database are kept in separate columns (WoS, Scopus, OpenAlex citations), as are identifiers, cited references and subject classifications. Alternative values for title or authors are stored and you can change the priority later.')}<//>`;
  } else if (step === lastStep && result) {
    const ov = overlap(ws.records); const max = Math.max(...ov.map((o) => o.n));
    body = html`
      <div class="tiles">
        <div class="tile"><div class="k">${L('Registros únicos', 'Unique records')}</div><div class="v num">${fmt(result.after)}</div></div>
        <div class="tile"><div class="k">${L('Nuevos', 'New')}</div><div class="v num">${fmt(result.added)}</div></div>
        <div class="tile"><div class="k">${L('Duplicados fusionados', 'Duplicates merged')}</div><div class="v num">${fmt(result.mergedDoi + result.mergedTitle + (result.mergedId || 0))}</div><div class="s">${fmt(result.mergedDoi)} DOI, ${fmt(result.mergedTitle)} ${L('título', 'title')}${result.mergedId ? `, ${fmt(result.mergedId)} ${L('ya estaban', 'already there')}` : ''}</div></div>
      </div>
      ${ov.length > 1 && html`<div class="sp-24"></div><h3>${L('Solapamiento entre bases de datos', 'Overlap between databases')}</h3><div class="sp-8"></div>
        <div class="col" style="gap:7px">${ov.map((o) => html`<div class="row" key=${o.dbs.join('+')}>
          <div style="width:190px;flex:none">${o.dbs.map((d) => html`<${DbPill} db=${d} />`)}</div>
          <div class="meter grow" style="height:10px"><i style=${`width:${o.n / max * 100}%`}></i></div><span class="num small" style="width:48px;text-align:right">${fmt(o.n)}</span></div>`)}</div>`}
      <div class="sp-16"></div>
      ${issues > 0 ? html`<${Note} kind="warn"><b>${fmt(issues)} ${plural(issues, 'aspecto que revisar', 'aspectos que revisar', 'point to review', 'points to review')}.</b> ${L('He detectado campos vacíos o problemas de normalización que pueden afectar a tus análisis. Míralos en «Problemas» antes de visualizar.', 'I found empty fields or normalisation problems that may affect your analyses. Look at them under "Problems" before visualising.')}<//>`
        : html`<${Note}>${L('No he detectado problemas relevantes en los datos.', 'No relevant problems were detected in the data.')}<//>`}`;
  }

  const footer = step === lastStep && result
    ? html`<div class="grow"></div><button class="btn primary lg" onClick=${() => { closeModal(); onDone?.(result); }}>${L('Continuar', 'Continue')}</button>`
    : api ? null : html`${step > 0 && html`<button class="btn" onClick=${() => setStep(step - 1)}><${Icon} name="arrowL" size=${15} /> ${L('Atrás', 'Back')}</button>`}
      <div class="grow"></div>
      ${busy && html`<div class="spinner"></div><span class="small muted">${L('Combinando los registros…', 'Combining the records…')}</span>`}
      <button class="btn primary lg" disabled=${!good.length || !!reading || busy} onClick=${next}>${step === lastStep - 1 ? L('Importar', 'Import') + ` ${fmt(incoming)}` : L('Continuar', 'Continue')} <${Icon} name="arrowR" size=${15} /></button>`;

  return html`<${Modal} size="wide" eyebrow=${api ? null : html`<${Steps} steps=${stepNames} current=${step} />`}
    title=${api ? html`${L('Buscar en', 'Search')} <${Brand} id="openalex" />` : [L('Importar datos', 'Import data'), L('Duplicados', 'Duplicates'), needPriority ? L('Prioridad entre bases de datos', 'Database priority') : L('Datos importados', 'Data imported'), L('Datos importados', 'Data imported')][step]}
    subtitle=${api ? L('Recupera los registros desde aquí, sin pasar por su web. Después se importan como cualquier otro archivo.', 'Retrieve the records from here, without going through its website. They are then imported like any other file.') : null}
    footer=${footer}>${body}<div class="sp-8"></div><//>`;
}

/**
 * Opens the import assistant on a workspace. onDone receives the merge statistics. With
 * `search` it opens straight on the OpenAlex search, with `query` already written in it.
 */
export function openImport(ws, { files = [], picked = null, onDone, search = false, query = '' } = {}) {
  openModal(() => html`<${ImportFlow} ws=${ws} initial=${files} picked=${picked} search=${search} query=${query} onDone=${(stats) => { afterDataChange(ws, true); onDone?.(stats); }} />`);
}
/** Opens the OpenAlex search on its own. */
export const openSearch = (ws, opts = {}) => openImport(ws, { ...opts, search: true });

/** Warns once per project that visualisations are linked to the data. */
export function afterDataChange(ws, fromImport = false) {
  if (ws.views.length && !ws.flags.linkWarned) {
    ws.flags.linkWarned = true; ws.dirty.meta = true;
    setTimeout(() => openModal(() => html`<${Modal} size="slim" title=${L('Tus visualizaciones se actualizarán', 'Your visualisations will update')}
      subtitle=${L('Las visualizaciones de este proyecto están ligadas a la hoja de datos, de modo que cualquier cambio (nuevos registros, limpieza, celdas editadas) se refleja en todas ellas automáticamente. Revisa las que ya tenías, porque sus resultados pueden haber cambiado.', 'The visualisations in this project are linked to the data sheet, so any change (new records, cleaning, edited cells) is reflected in all of them automatically. Review the ones you already had, as their results may have changed.')}
      footer=${html`<div class="grow"></div><button class="btn primary" onClick=${closeModal}>${L('Entendido', 'Got it')}</button>`} />`), fromImport ? 250 : 0);
  }
  if (state.ws === ws) setState({});
}
export { toast };
