// The data sheet: every record of the unified dataset in an editable, virtualised grid.
import { html, useState, useMemo, useRef, useEffect } from '../core/ui.js';
import { state, setState, toast, openModal } from '../core/store.js';
import { L, tx } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { fmt, fold, toCsv } from '../core/util.js';
import { saveFile } from '../core/platform.js';
import { FIELDS, FIELD, FIELD_GROUPS, DEFAULT_COLUMNS, DOC_TYPES, OA, DBS, SOURCE_TYPES } from '../data/schema.js';
import { editCell, formatCell, undoLast, touchMeta, recordById } from '../data/workspace.js';
import { hasValue } from '../data/issues.js';
import { countryName } from '../data/countries.js';
import { Modal, Empty, openMenu, focusNow } from './components.js';
import { DbPill, afterDataChange } from './importflow.js';
import { KINDS, kindOf, kindsFor, setKind, checkColumn, fixColumn } from '../data/coltypes.js';
import { activeCleaning } from '../data/workspace.js';
import { inLang } from '../core/ca.js';

const ROW_H = 30; const IDX_W = 52;
const colWidth = (ws, f) => ws.settings.widths?.[f] || Math.max(FIELD[f].w, 88); // room for the type icon in the header

function cellText(r, f, lang) {
  const v = r[f];
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '';
  if (f === 'type') return inLang(DOC_TYPES[v], lang) || v;
  if (f === 'sourceType') return inLang(SOURCE_TYPES[v], lang) || v;
  if (f === 'oa') return inLang(OA[v], lang) || v;
  return Array.isArray(v) ? v.join('; ') : String(v);
}
function matchesFilter(r, f, now) {
  if (!f) return true;
  if (f.missing) return !hasValue(r, f.missing);
  if (f.yearFrom != null) return r.year != null && r.year >= f.yearFrom;
  if (f.oddYears) return r.year != null && (r.year < 1900 || r.year > now + 1);
  if (f.ids) return f.ids.has(r.id);
  return true;
}

function RecordModal({ ws, id }) {
  const r = recordById(ws, id); const lang = state.lang;
  if (!r) return null;
  const alt = r.alt || {};
  return html`<${Modal} size="wide" title=${r.title || r.id} subtitle=${html`${r.db.map((d) => html`<${DbPill} db=${d} />`)} <span class="faint">${r.id}</span>`}>
    <table class="t"><tbody>${FIELDS.filter((f) => hasValue(r, f.id) && f.id !== 'title' && f.id !== 'db').map((f) => html`<tr key=${f.id}>
      <th style="width:190px;vertical-align:top">${tx(f.label)}${r.prov?.[f.id] && html`<div class="tiny faint" style="font-weight:400">${r.prov[f.id] === 'manual' ? L('editado a mano', 'edited by hand') : DBS[r.prov[f.id]]?.short}</div>`}</th>
      <td>${f.id === 'countries' ? r.countries.map((c) => countryName(c, lang)).join('; ') : cellText(r, f.id, lang)}
        ${Object.entries(alt).filter(([, vals]) => vals[f.id] != null).map(([db, vals]) => html`<div class="small muted" style="margin-top:4px"><${DbPill} db=${db} /> ${formatCell(f.id, vals[f.id])}</div>`)}</td></tr>`)}
      ${Object.entries(r.refs || {}).map(([db, list]) => html`<tr key=${'refs' + db}><th style="vertical-align:top">${L('Referencias', 'References')} <${DbPill} db=${db} /></th>
        <td class="small muted">${list.slice(0, 6).join(' | ')}${list.length > 6 ? ` … (+${list.length - 6})` : ''}</td></tr>`)}
    </tbody></table><div class="sp-16"></div><//>`;
}

export function SheetPanel({ ws }) {
  const lang = state.lang;
  const [q, setQ] = useState('');
  const [scope, setScope] = useState('all');   // 'all' is every column shown, or the id of one field
  const [found, setFound] = useState('');      // the text actually looked for, a moment after typing
  const texts = useRef({ key: '', list: null });
  useEffect(() => { const t = setTimeout(() => setFound(q), ws.records.length > 5000 ? 260 : 90); return () => clearTimeout(t); }, [q]);
  const [sort, setSort] = useState(null);
  const [sel, setSel] = useState(null);
  const [edit, setEdit] = useState(null);
  const [view, setView] = useState({ top: 0, h: 600 });
  const [, bump] = useState(0);
  const box = useRef(null);
  const filter = state.sheetFilter || null;
  const cols = (ws.settings.columns || DEFAULT_COLUMNS).filter((c) => FIELD[c]);

  const rows = useMemo(() => {
    const now = new Date().getFullYear(); const k = fold(found);
    let list = filter ? ws.records.filter((r) => matchesFilter(r, filter, now)) : ws.records;
    if (k) {
      // the text of each record, as the sheet shows it, is folded once and kept while the data
      // and the place to look in stay the same: typing must not read the whole dataset again
      const where = scope === 'all' ? cols : FIELD[scope] ? [scope] : cols; const tk = `${ws.dataVersion}|${lang}|${where.join()}`;
      if (texts.current.key !== tk) { const map = new Map(); for (const r of ws.records) map.set(r, fold(where.map((c) => (c === 'db' ? r.db.map((d) => DBS[d]?.short || d).join(' ') : c === 'countries' ? r.countries.map((x) => countryName(x, lang)).join('; ') + ' ' + r.countries.join(' ') : cellText(r, c, lang))).join(' \u2502 '))); texts.current = { key: tk, list: map }; }
      const map = texts.current.list; list = list.filter((r) => map.get(r).includes(k));
    }
    if (sort) {
      const f = sort.field; const num = FIELD[f].type === 'num';
      const val = (r) => { const v = r[f]; return num ? (v == null ? -Infinity : v) : cellText(r, f, lang).toLowerCase(); };
      list = [...list].sort((a, b) => { const x = val(a); const y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * sort.dir; });
    }
    return list;
  }, [ws.dataVersion, found, scope, sort, filter, lang, scope === 'all' ? cols.join() : '']);

  useEffect(() => {
    const el = box.current; if (!el) return undefined;
    const measure = () => setView({ top: el.scrollTop, h: el.clientHeight });
    measure();
    let raf = 0; const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure); };
    el.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(measure); ro.observe(el);
    return () => { el.removeEventListener('scroll', onScroll); ro.disconnect(); cancelAnimationFrame(raf); };
  }, [ws.records.length > 0]);

  if (!ws.records.length) return html`<div class="pane"><${Empty} icon="table" title=${L('La hoja de datos está vacía', 'The data sheet is empty')} text=${L('Importa datos desde «Fuentes» para verlos y editarlos aquí.', 'Import data from "Sources" to see and edit them here.')}>
    <button class="btn primary" onClick=${() => setState({ section: 'sources' })}>${L('Ir a Fuentes', 'Go to Sources')}</button><//></div>`;

  // what each visible column holds and which of its values do not fit
  const checks = useMemo(() => Object.fromEntries(cols.map((c) => [c, checkColumn(ws.records, c)])), [ws.dataVersion, cols.join()]);
  const typeMenu = (c, e) => {
    e.stopPropagation(); const ck = checks[c]; const kind = kindOf(ws, c); const options = kindsFor(c);
    const fix = () => { const n = fixColumn(ws, c); if (n) { afterDataChange(ws); toast(n === 1 ? L('Un valor corregido. Puedes deshacerlo.', 'One value mended. You can undo it.') : L(`${fmt(n)} valores corregidos. Puedes deshacerlo.`, `${fmt(n)} values mended. You can undo it.`)); } };
    openMenu(e.currentTarget, [
      { head: L('Tipo de dato', 'Data type') },
      ...options.map((k) => ({ label: tx(KINDS[k].label), hint: tx(KINDS[k].desc), on: k === kind, onClick: () => { setKind(ws, c, k); touchMeta(ws); bump((x) => x + 1); } })),
      ...(options.length === 1 ? [{ label: L('Este tipo no se puede cambiar', 'This type cannot be changed'), hint: L('Lo fija el dato que guarda la columna', 'It is set by the data the column holds'), off: true }] : []),
      { sep: true }, { head: L('Contenido', 'Content') },
      { label: `${fmt(ck.filled)} ${L('con dato', 'filled')} | ${fmt(ck.empty)} ${L('vacías', 'empty')}`, hint: ck.distinct != null ? `${fmt(ck.distinct)} ${L('valores distintos', 'distinct values')}` : null, off: true },
      ...(ck.empty ? [{ label: L('Ver los registros sin dato', 'See the records without a value'), icon: 'eye', onClick: () => setState({ sheetFilter: { missing: c, label: L('Sin dato en ', 'No value in ') + tx(FIELD[c].label) } }) }] : []),
      ...(ck.bad.length ? [{ sep: true }, { head: L('No encajan con el tipo', 'They do not fit the type') },
        { label: L('Valores que ', 'Values that ') + tx(ck.why), icon: 'alert', hint: L('Ver esos registros', 'See those records'), right: html`<span class="num small">${fmt(ck.bad.length)}</span>`, onClick: () => setState({ sheetFilter: { ids: new Set(ck.bad), label: `${tx(FIELD[c].label)}, ${tx(ck.why)}` } }) },
        ...(ck.fix ? [{ label: tx(ck.fix), icon: 'sparkle', hint: L('Se aplica a esos registros y se puede deshacer', 'Applied to those records, and it can be undone'), onClick: fix }] : [])] : []),
    ], { width: 310 });
  };
  const cleaned = activeCleaning(ws).filter((x) => x.kind === 'filter'); const cleanedN = cleaned.reduce((a, x) => a + x.n, 0);
  const totalW = IDX_W + cols.reduce((s, c) => s + colWidth(ws, c), 0);
  const first = Math.max(0, Math.floor(view.top / ROW_H) - 6);
  const last = Math.min(rows.length, Math.ceil((view.top + view.h) / ROW_H) + 6);

  const commit = () => {
    if (!edit) return;
    if (editCell(ws, edit.id, edit.field, edit.text)) afterDataChange(ws);
    setEdit(null);
  };
  const startEdit = (r, f) => { if (FIELD[f].readonly) { toast(L('Esta columna no se puede editar', 'This column cannot be edited')); return; } setEdit({ id: r.id, field: f, text: formatCell(f, r[f]) }); };
  const toggleSort = (f) => setSort(sort?.field === f ? (sort.dir === 1 ? { field: f, dir: -1 } : null) : { field: f, dir: 1 });
  const setCols = (list) => { ws.settings.columns = list; touchMeta(ws); bump((x) => x + 1); };
  const columnsMenu = (e) => {
    const items = [];
    for (const [g, label] of Object.entries(FIELD_GROUPS)) {
      items.push({ head: tx(label) });
      for (const f of FIELDS.filter((x) => x.group === g)) {
        const on = cols.includes(f.id);
        items.push({ label: tx(f.label), on, keep: true, onClick: () => { const cur = (ws.settings.columns || DEFAULT_COLUMNS); setCols(on ? cur.filter((c) => c !== f.id) : FIELDS.map((x) => x.id).filter((id) => cur.includes(id) || id === f.id)); columnsMenu(e); } });
      }
    }
    openMenu(e.currentTarget || e, items, { right: true });
  };
  const startResize = (f, e) => {
    e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX; const w0 = colWidth(ws, f);
    const move = (ev) => { ws.settings.widths = { ...(ws.settings.widths || {}), [f]: Math.max(48, w0 + ev.clientX - x0) }; bump((x) => x + 1); };
    const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); touchMeta(ws); };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
  };
  const exportCsv = async () => {
    const data = [cols.map((c) => tx(FIELD[c].label)), ...rows.map((r) => cols.map((c) => formatCell(c, r[c])))];
    try { await saveFile({ name: `${ws.name || 'bibaviz'}-datos.csv`, mime: 'text/csv', data: '\uFEFF' + toCsv(data) }); } catch { /* cancelled */ }
  };
  const undo = () => { const l = undoLast(ws); if (l) { afterDataChange(ws); toast(L('Deshecho. ', 'Undone. ') + tx(l)); } };

  return html`<div class="pane" style="display:flex;flex-direction:column;padding-bottom:18px">
    <div class="row" style="margin-bottom:12px">
      <h2>${L('Hoja de datos', 'Data sheet')}</h2>
      <span class="badge num">${rows.length === ws.records.length ? fmt(rows.length) : `${fmt(rows.length)} / ${fmt(ws.records.length)}`} ${L('registros', 'records')}</span>
      ${cleaned.length > 0 && html`<a class="badge box" style="text-decoration:none" title=${L('Registros que la limpieza ha dejado fuera del conjunto', 'Records the cleaning has left out of the dataset')} onClick=${() => state.screen === 'project' && setState({ section: 'clean', cleanTool: null })}><${Icon} name="filter" size=${12} /> ${cleaned.length === 1 ? L('1 filtro de limpieza', '1 cleaning filter') : L(`${cleaned.length} filtros de limpieza`, `${cleaned.length} cleaning filters`)}, −${fmt(cleanedN)}</a>`}
      ${filter && html`<span class="badge box" style="max-width:380px;color:var(--danger);border-color:var(--danger)"><span class="ellipsis">${filter.label}</span> <a onClick=${() => setState({ sheetFilter: null })} style="color:inherit;display:inline-flex"><${Icon} name="x" size=${12} /></a></span>`}
      <div class="grow"></div>
      <div class="sheet-search" data-help="sheet-search"><${Icon} name="search" size=${15} />
        <input class="input" placeholder=${scope === 'all' ? L('Buscar en toda la hoja…', 'Search the whole sheet…') : L('Buscar en ', 'Search in ') + tx(FIELD[scope].label).toLowerCase() + '…'} value=${q} onInput=${(e) => setQ(e.target.value)} />
        ${q && html`<a class="sheet-search-x" onClick=${() => setQ('')} title=${L('Borrar la búsqueda', 'Clear the search')}><${Icon} name="x" size=${13} /></a>`}
        <select class="select" value=${scope} onChange=${(e) => setScope(e.target.value)} title=${L('Dónde se busca. «Toda la hoja» mira en las columnas que se ven.', 'Where to look. "The whole sheet" looks in the columns shown.')}>
          <option value="all">${L('En toda la hoja', 'In the whole sheet')}</option>
          <optgroup label=${L('Columnas a la vista', 'Columns shown')}>${cols.filter((c) => c !== 'db').map((c) => html`<option value=${c}>${tx(FIELD[c].label)}</option>`)}</optgroup>
          <optgroup label=${L('Otros campos', 'Other fields')}>${FIELDS.filter((f) => !cols.includes(f.id) && f.id !== 'db').map((f) => html`<option value=${f.id}>${tx(f.label)}</option>`)}</optgroup>
        </select></div>
      ${ws.undo.length > 0 && html`<button class="btn" onClick=${undo} title=${L('Deshacer el último cambio', 'Undo the last change')}><${Icon} name="undo" size=${15} /> ${L('Deshacer', 'Undo')}</button>`}
      <button class="btn" onClick=${columnsMenu}><${Icon} name="sliders" size=${15} /> ${L('Columnas', 'Columns')}</button>
      <button class="btn icon" onClick=${exportCsv} title=${L('Exportar a CSV', 'Export as CSV')}><${Icon} name="download" size=${16} /></button>
    </div>
    <div class="sheet" ref=${box} tabindex="0" onKeyDown=${(e) => { if (e.key === 'Enter' && sel && !edit) { const r = recordById(ws, sel.id); if (r) startEdit(r, sel.field); } }}>
      <div class="sheet-head" style=${`width:${totalW}px`}>
        <div class="sheet-cell idx">#</div>
        ${cols.map((c) => html`<div key=${c} class=${'sheet-cell' + (FIELD[c].type === 'num' ? ' num' : '')} style=${`width:${colWidth(ws, c)}px`} onClick=${() => toggleSort(c)} title=${tx(FIELD[c].label)}>
          ${(() => { const k = KINDS[kindOf(ws, c)]; const bad = checks[c]?.bad.length > 0; return html`<span class=${'ty' + (bad ? ' bad' : '')} onClick=${(e) => typeMenu(c, e)} title=${tx(k.label) + (bad ? L(`, con ${fmt(checks[c].bad.length)} valores que no encajan`, `, with ${fmt(checks[c].bad.length)} values that do not fit`) : '') + L('. Clic para ver el tipo y el contenido.', '. Click to see the type and content.')}>${k.icon ? html`<${Icon} name=${k.icon} size=${13} />` : k.glyph}</span>`; })()}${tx(FIELD[c].label)}${sort?.field === c ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}<span class="resize" onMouseDown=${(e) => startResize(c, e)} onClick=${(e) => e.stopPropagation()}></span></div>`)}
      </div>
      <div style=${`position:relative;height:${rows.length * ROW_H}px;width:${totalW}px`}>
        ${rows.slice(first, last).map((r, i) => html`<div class="sheet-row" key=${r.id} style=${`top:${(first + i) * ROW_H}px;width:${totalW}px`}>
          <div class="sheet-cell idx" style="cursor:pointer" title=${L('Ver registro completo', 'See full record')} onClick=${() => openModal(() => html`<${RecordModal} ws=${ws} id=${r.id} />`)}>${first + i + 1}</div>
          ${cols.map((c) => {
            const F = FIELD[c]; const editing = edit && edit.id === r.id && edit.field === c;
            const text = c === 'db' ? null : cellText(r, c, lang);
            const empty = c !== 'db' && text === '' && (!F.db || r.db.includes(F.db));
            const hasAlt = r.alt && Object.values(r.alt).some((v) => v[c] != null);
            const cls = 'sheet-cell' + (F.type === 'num' ? ' num' : '') + (empty ? ' empty' : '') + (r.edited?.[c] ? ' edited' : '') + (sel && sel.id === r.id && sel.field === c ? ' sel' : '');
            return html`<div key=${c} class=${cls} style=${`width:${colWidth(ws, c)}px`} title=${editing ? null : (hasAlt ? L('Otras bases de datos dan un valor distinto (clic en el n.º de fila para verlo). ', 'Other databases give a different value (click the row number to see it). ') : '') + (text || '')}
                onClick=${() => setSel({ id: r.id, field: c })} onDblClick=${() => startEdit(r, c)}>
              ${editing ? html`<input ref=${focusNow} value=${edit.text} onInput=${(e) => setEdit({ ...edit, text: e.target.value })} onBlur=${commit}
                  onKeyDown=${(e) => { e.stopPropagation(); if (e.key === 'Enter') commit(); else if (e.key === 'Escape') setEdit(null); }} />`
                : c === 'db' ? r.db.map((d) => html`<${DbPill} db=${d} />`) : html`${text}${hasAlt && html`<span style="color:var(--ochre-ink);margin-left:4px">≠</span>`}`}
            </div>`;
          })}
        </div>`)}
      </div>
    </div>
    <div class="tiny faint" style="margin-top:8px">${L('Doble clic para editar una celda | el icono de cada columna dice su tipo de dato y se pone en ámbar si hay valores que no encajan | los valores múltiples se separan con punto y coma | las celdas rayadas están vacías | ≠ indica que otra base de datos da un valor distinto.', 'Double-click to edit a cell | the icon of each column tells its data type and turns amber when values do not fit | multiple values are separated by semicolons | striped cells are empty | ≠ means another database gives a different value.')}</div>
  </div>`;
}
