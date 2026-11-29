// Import assistant: files → duplicates → database priority → result.
// It asks only what cannot be decided for the user, and warns about the consequences.
import { html, useState, useMemo } from '../core/ui.js';
import { state, openModal, closeModal, toast, setState, notify } from '../core/store.js';
import { L, plural } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { decodeBytes, fmt, tick } from '../core/util.js';
import { pickFiles } from '../core/platform.js';
import { parseFile } from '../data/parsers.js';
import { importBatch } from '../data/workspace.js';
import { overlap } from '../data/merge.js';
import { DBS, DB_ORDER } from '../data/schema.js';
import { findIssues } from '../data/issues.js';
import { Modal, Choice, Note, Steps, DropZone, Acc } from './components.js';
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

function HowToExport() {
  return html`<div class="card" style="overflow:hidden"><${Acc} title=${L('¿Cómo exporto los datos de cada base?', 'How do I export data from each database?')} icon="help">
    <div class="prose small">
      <p><b>Web of Science.</b> ${L('Exportar → «Archivo delimitado por tabulaciones» o «Texto sin formato», eligiendo «Registro completo y referencias citadas». Máximo 500–1000 registros por archivo, aunque puedes añadir varios.', 'Export → "Tab delimited file" or "Plain text file", choosing "Full Record and Cited References". Up to 500–1000 records per file, though you can add several.')}</p>
      <p><b>Scopus.</b> ${L('Exportar → CSV, marcando toda la información (citas, afiliaciones, resumen, palabras clave y referencias).', 'Export → CSV, ticking all the information (citation, affiliations, abstract, keywords and references).')}</p>
      <p><b>OpenAlex.</b> ${L('En la web, Exportar → CSV. También admite JSON de la API, o puedes recuperarlos aquí mismo con «Buscar en OpenAlex».', 'On the website, Export → CSV. API JSON is also accepted, or you can retrieve them right here with "Search OpenAlex".')}</p>
      <p><b>RIS / BibTeX.</b> ${L('Exportaciones de Zotero, Mendeley, Dialnet, Dimensions, PubMed… con metadatos básicos.', 'Exports from Zotero, Mendeley, Dimensions, PubMed… with basic metadata.')}</p>
    </div><//></div>`;
}

function ImportFlow({ ws, initial = [], onDone }) {
  const [step, setStep] = useState(0);
  const [files, setFiles] = useState(initial);
  const [reading, setReading] = useState(false);
  const [useTitle, setUseTitle] = useState(ws.settings.useTitle);
  const [priority, setPriority] = useState(ws.settings.priority);
  const [result, setResult] = useState(null);
  const [api, setApi] = useState(false);
  const good = files.filter((f) => !f.error);
  const incoming = good.reduce((s, f) => s + f.records.length, 0);

  const addFiles = async (picked) => {
    if (!picked?.length) return;
    setReading(true); await tick();
    const parsed = [];
    for (const f of picked) {
      const text = decodeBytes(f.bytes);
      const p = parseFile(f.name, text);
      parsed.push({ name: f.name, ...p, raw: ws.kind === 'project' ? text : null });
      await tick();
    }
    setFiles((cur) => [...cur.filter((c) => !parsed.some((p) => p.name === c.name)), ...parsed]);
    setReading(false);
  };
  const preview = useMemo(() => (step >= 1 && good.length ? {
    doi: importBatch(ws, good, { useTitle: false, dryRun: true }),
    title: importBatch(ws, good, { useTitle: true, dryRun: true }),
  } : null), [step, files]);
  const dbsAfter = DB_ORDER.filter((d) => ws.records.some((r) => r.db.includes(d)) || good.some((f) => f.db === d));
  const needPriority = dbsAfter.length > 1;
  const stepNames = [L('Archivos', 'Files'), L('Duplicados', 'Duplicates'), ...(needPriority ? [L('Prioridad', 'Priority')] : []), L('Resultado', 'Result')];
  const lastStep = stepNames.length - 1;

  const commit = async () => {
    setReading(true); await tick();
    const stats = importBatch(ws, good, { useTitle, priority });
    setReading(false); setResult(stats); setStep(lastStep); notify();
  };
  const next = () => { if (step === 0) setStep(1); else if (step === 1 && needPriority) setStep(2); else commit(); };
  const move = (i, d) => { const p = [...priority]; const j = i + d; if (j < 0 || j >= p.length) return; [p[i], p[j]] = [p[j], p[i]]; setPriority(p); };

  let body;
  if (step === 0) {
    body = api ? html`<${OpenAlexSearch} onCancel=${() => setApi(false)} onResult=${(f) => { setFiles((cur) => [...cur, f]); setApi(false); }} />` : html`
      <${DropZone} onFiles=${addFiles} onPick=${async () => addFiles(await pickFiles({ multiple: true, accept: '.txt,.csv,.tsv,.ris,.bib,.json,.jsonl,.ciw' }))}
        title=${L('Suelta aquí tus archivos o haz clic para elegirlos', 'Drop your files here or click to choose them')}
        text=${L('Web of Science, Scopus, OpenAlex, RIS o BibTeX. Puedes mezclar varias bases de datos y se combinarán en un único conjunto.', 'Web of Science, Scopus, OpenAlex, RIS or BibTeX. You can mix several databases and they will be combined into a single dataset.')} />
      <div class="sp-8"></div>
      <div class="row"><span class="small muted">${L('¿No tienes archivo?', 'No file at hand?')}</span>
        <button class="btn sm" onClick=${() => setApi(true)}><${Icon} name="search" size=${15} /> ${L('Buscar en OpenAlex', 'Search OpenAlex')}</button></div>
      ${reading && html`<div class="sp-16"></div><div class="row"><div class="spinner"></div><span class="muted">${L('Leyendo archivos…', 'Reading files…')}</span></div>`}
      ${files.length > 0 && html`<div class="sp-16"></div><div class="card list">${files.map((f) => html`<div class="item" key=${f.name}>
        <${Icon} name=${f.error ? 'alert' : 'check'} style=${`color:${f.error ? 'var(--danger)' : 'var(--ok)'}`} />
        <div class="grow" style="min-width:0"><div class="ellipsis" style="font-weight:600">${f.name}</div>
          <div class="small muted">${f.error ? (f.format === 'unknown' ? L('No se reconoce el formato de este archivo.', 'The format of this file is not recognised.') : L('No se han podido leer registros', 'No records could be read') + (f.error !== 'empty' ? ` (${f.error})` : '.'))
            : html`${f.db && html`<${DbPill} db=${f.db} />`} ${fmt(f.records.length)} ${plural(f.records.length, 'registro', 'registros', 'record', 'records')}`}</div></div>
        <button class="btn ghost sm icon" onClick=${() => setFiles(files.filter((x) => x !== f))}><${Icon} name="x" size=${15} /></button></div>`)}</div>`}
      <div class="sp-16"></div><${HowToExport} />`;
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
        <div class="grow"><div style="font-weight:620">${DBS[d].name}</div><div class="small muted">${L(DB_NOTES[d].es, DB_NOTES[d].en)}</div></div>
        <button class="btn ghost sm icon" disabled=${i === 0} onClick=${() => move(priority.indexOf(d), priority.indexOf(present[i - 1]) - priority.indexOf(d))}><${Icon} name="chevU" size=${15} /></button>
        <button class="btn ghost sm icon" disabled=${i === present.length - 1} onClick=${() => move(priority.indexOf(d), priority.indexOf(present[i + 1]) - priority.indexOf(d))}><${Icon} name="chevD" size=${15} /></button></div>`)}</div>
      <div class="sp-16"></div>
      <${Note}><b>${L('Lo que no se elige se conserva entero.', 'What is not chosen is kept in full.')}</b> ${L('Las citas de cada base se guardan en columnas separadas (Citas WoS, Citas Scopus, Citas OpenAlex), igual que los identificadores, las referencias citadas y las clasificaciones temáticas. Los valores alternativos de título o autores quedan guardados y puedes cambiar la prioridad más adelante.', 'Citations from each database are kept in separate columns (WoS, Scopus, OpenAlex citations), as are identifiers, cited references and subject classifications. Alternative values for title or authors are stored and you can change the priority later.')}<//>`;
  } else if (step === lastStep && result) {
    const ov = overlap(ws.records); const max = Math.max(...ov.map((o) => o.n));
    const issues = findIssues(ws).filter((i) => i.severity !== 'info').length;
    body = html`
      <div class="tiles">
        <div class="tile"><div class="k">${L('Registros únicos', 'Unique records')}</div><div class="v num">${fmt(result.after)}</div></div>
        <div class="tile"><div class="k">${L('Nuevos', 'New')}</div><div class="v num">${fmt(result.added)}</div></div>
        <div class="tile"><div class="k">${L('Duplicados fusionados', 'Duplicates merged')}</div><div class="v num">${fmt(result.mergedDoi + result.mergedTitle + (result.mergedId || 0))}</div><div class="s">${fmt(result.mergedDoi)} DOI · ${fmt(result.mergedTitle)} ${L('título', 'title')}${result.mergedId ? ` · ${fmt(result.mergedId)} ${L('ya estaban', 'already there')}` : ''}</div></div>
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
      ${reading && step > 0 && html`<div class="spinner"></div>`}
      <button class="btn primary lg" disabled=${!good.length || reading} onClick=${next}>${step === lastStep - 1 ? L('Importar', 'Import') + ` ${fmt(incoming)}` : L('Continuar', 'Continue')} <${Icon} name="arrowR" size=${15} /></button>`;

  return html`<${Modal} size="wide" eyebrow=${html`<${Steps} steps=${stepNames} current=${step} />`}
    title=${[L('Importar datos', 'Import data'), L('Duplicados', 'Duplicates'), needPriority ? L('Prioridad entre bases de datos', 'Database priority') : L('Datos importados', 'Data imported'), L('Datos importados', 'Data imported')][step]}
    footer=${footer}>${body}<div class="sp-8"></div><//>`;
}

/** Opens the import assistant on a workspace. onDone receives the merge statistics. */
export function openImport(ws, { files = [], onDone } = {}) {
  openModal(() => html`<${ImportFlow} ws=${ws} initial=${files} onDone=${(stats) => { afterDataChange(ws, true); onDone?.(stats); }} />`);
}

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
