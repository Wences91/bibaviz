// The data sheet: every record of the unified dataset in an editable, virtualised grid.
import { html, useState, useMemo, useRef, useEffect } from '../core/ui.js';
import { state, setState, toast, openModal } from '../core/store.js';
import { L, tx } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { fmt, key, toCsv } from '../core/util.js';
import { saveFile } from '../core/platform.js';
import { FIELDS, FIELD, FIELD_GROUPS, DEFAULT_COLUMNS, DOC_TYPES, OA, DBS } from '../data/schema.js';
import { editCell, formatCell, undoLast, touchMeta, recordById } from '../data/workspace.js';
import { hasValue } from '../data/issues.js';
import { countryName } from '../data/countries.js';
import { Modal, Empty, openMenu, focusNow } from './components.js';
import { DbPill, afterDataChange } from './importflow.js';

const ROW_H = 30; const IDX_W = 52;
const colWidth = (ws, f) => ws.settings.widths?.[f] || FIELD[f].w;

function cellText(r, f, lang) {
  const v = r[f];
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '';
  if (f === 'type') return DOC_TYPES[v]?.[lang] || v;
  if (f === 'oa') return OA[v]?.[lang] || v;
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
        <td class="small muted">${list.slice(0, 6).join(' · ')}${list.length > 6 ? ` … (+${list.length - 6})` : ''}</td></tr>`)}
    </tbody></table><div class="sp-16"></div><//>`;
}

export function SheetPanel({ ws }) {
  const lang = state.lang;
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(null);
  const [sel, setSel] = useState(null);
  const [edit, setEdit] = useState(null);
  const [view, setView] = useState({ top: 0, h: 600 });
  const [, bump] = useState(0);
  const box = useRef(null);
  const filter = state.sheetFilter || null;
  const cols = (ws.settings.columns || DEFAULT_COLUMNS).filter((c) => FIELD[c]);

  const rows = useMemo(() => {
    const now = new Date().getFullYear(); const k = key(q);
    let list = ws.records.filter((r) => matchesFilter(r, filter, now));
    if (k) list = list.filter((r) => key([r.title, r.authors.join(' '), r.source, r.doi, r.kwAuthor.join(' '), r.institutions.join(' ')].join(' ')).includes(k));
    if (sort) {
      const f = sort.field; const num = FIELD[f].type === 'num';
      const val = (r) => { const v = r[f]; return num ? (v == null ? -Infinity : v) : cellText(r, f, lang).toLowerCase(); };
      list = [...list].sort((a, b) => { const x = val(a); const y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * sort.dir; });
    }
    return list;
  }, [ws.dataVersion, q, sort, filter, lang]);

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
      ${filter && html`<span class="badge box" style="max-width:380px;color:var(--danger);border-color:var(--danger)"><span class="ellipsis">${filter.label}</span> <a onClick=${() => setState({ sheetFilter: null })} style="color:inherit;display:inline-flex"><${Icon} name="x" size=${12} /></a></span>`}
      <div class="grow"></div>
      <div style="position:relative"><${Icon} name="search" size=${15} style="position:absolute;left:10px;top:9.5px;color:var(--ink-3)" />
        <input class="input" style="padding-left:30px;width:230px" placeholder=${L('Buscar…', 'Search…')} value=${q} onInput=${(e) => setQ(e.target.value)} /></div>
      ${ws.undo.length > 0 && html`<button class="btn" onClick=${undo} title=${L('Deshacer el último cambio', 'Undo the last change')}><${Icon} name="undo" size=${15} /> ${L('Deshacer', 'Undo')}</button>`}
      <button class="btn" onClick=${columnsMenu}><${Icon} name="sliders" size=${15} /> ${L('Columnas', 'Columns')}</button>
      <button class="btn icon" onClick=${exportCsv} title=${L('Exportar a CSV', 'Export as CSV')}><${Icon} name="download" size=${16} /></button>
    </div>
    <div class="sheet" ref=${box} tabindex="0" onKeyDown=${(e) => { if (e.key === 'Enter' && sel && !edit) { const r = recordById(ws, sel.id); if (r) startEdit(r, sel.field); } }}>
      <div class="sheet-head" style=${`width:${totalW}px`}>
        <div class="sheet-cell idx">#</div>
        ${cols.map((c) => html`<div key=${c} class=${'sheet-cell' + (FIELD[c].type === 'num' ? ' num' : '')} style=${`width:${colWidth(ws, c)}px`} onClick=${() => toggleSort(c)} title=${tx(FIELD[c].label)}>
          ${tx(FIELD[c].label)}${sort?.field === c ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}<span class="resize" onMouseDown=${(e) => startResize(c, e)} onClick=${(e) => e.stopPropagation()}></span></div>`)}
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
    <div class="tiny faint" style="margin-top:8px">${L('Doble clic para editar una celda · los valores múltiples se separan con punto y coma · las celdas rayadas están vacías · ≠ indica que otra base de datos da un valor distinto.', 'Double-click to edit a cell · multiple values are separated by semicolons · striped cells are empty · ≠ means another database gives a different value.')}</div>
  </div>`;
}
