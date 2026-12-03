// A dashboard: a sheet of its own where the figures of the project are placed, sized at will
// and joined by blocks of text written in Markdown. The figures are the ones of the project,
// drawn again at the size of their box, so a change in a figure or in the data reaches the
// dashboard on its own.
import { html, useState, useEffect, useRef, useMemo } from '../core/ui.js';
import { state, setState, toast } from '../core/store.js';
import { L, tx } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { uid } from '../core/util.js';
import { applyTheme } from '../core/theme.js';
import { touchMeta } from '../data/workspace.js';
import { makeContext, renderView } from '../viz/render.js';
import { hideTip } from '../viz/frame.js';
import { FAMILIES, TYPES } from '../viz/catalog.js';
import { LazyInput, Empty } from './components.js';
import { markdown } from './md.js';

export const COLS = 12; const ROW = 34; const GAP = 10;
const titleOf = (v) => v.name || v.opts?.title || tx(TYPES[v.type]?.label);

/** A new, empty dashboard. */
export function newBoard(ws) {
  const n = (ws.boards || []).length + 1;
  return { id: uid('b'), name: L(`Dashboard ${n}`, `Dashboard ${n}`), items: [], rev: 0 };
}
export function touchBoard(ws, board) { board.rev = (board.rev || 0) + 1; (ws.dirty.boards || (ws.dirty.boards = new Set())).add(board.id); touchMeta(ws); }
const bottomOf = (board) => board.items.reduce((m, it) => Math.max(m, it.y + it.h), 0);
/** The first place, reading the sheet from the top, where a block of that size fits without covering another. */
function freeSpot(board, w, h) {
  const hits = (x, y) => board.items.some((it) => x < it.x + it.w && it.x < x + w && y < it.y + it.h && it.y < y + h);
  for (let y = 0; y <= bottomOf(board); y++) for (let x = 0; x + w <= COLS; x++) if (!hits(x, y)) return { x, y };
  return { x: 0, y: bottomOf(board) };
}

/** A figure of the project, drawn at the size of its box. */
function BoardChart({ ws, view }) {
  const box = useRef(null); const [size, setSize] = useState(null); const lang = state.lang;
  useEffect(() => {
    const el = box.current; const measure = () => { const r = el.getBoundingClientRect(); if (r.width > 40 && r.height > 40) setSize((cur) => (cur && cur.w === Math.round(r.width) && cur.h === Math.round(r.height) ? cur : { w: Math.round(r.width), h: Math.round(r.height) })); };
    measure(); const ro = new ResizeObserver(measure); ro.observe(el); return () => ro.disconnect();
  }, []);
  const filterKey = JSON.stringify(view.filters || {});
  const ctx = useMemo(() => makeContext(ws, view, lang, {}), [ws.dataVersion, filterKey, lang, view.id]);
  useEffect(() => { if (!size) return; hideTip(); renderView(box.current, view, ctx, size.w, size.h); }, [view.rev, ctx, size?.w, size?.h, state.theme]);
  return html`<div class="board-chart" ref=${box}></div>`;
}
/** A block of text. A double click opens it to be written, in Markdown. */
function BoardText({ item, onChange }) {
  const [edit, setEdit] = useState(!item.md); const [text, setText] = useState(item.md || '');
  const done = () => { setEdit(false); if (text !== (item.md || '')) onChange(text); };
  if (edit) return html`<textarea class="board-md-edit" value=${text} ref=${(el) => el && document.activeElement !== el && !el.dataset.f && (el.dataset.f = 1, el.focus())}
    placeholder=${L('Escribe aquí. Admite Markdown, con # para un título, **negrita**, *cursiva*, listas con guion y [enlaces](https://…)', 'Write here. It takes Markdown, with # for a heading, **bold**, *italics*, lists with a dash and [links](https://…)')}
    onInput=${(e) => setText(e.target.value)} onBlur=${done} onKeyDown=${(e) => { if (e.key === 'Escape') { e.preventDefault(); done(); } }} onMouseDown=${(e) => e.stopPropagation()}></textarea>`;
  return html`<div class="board-md prose" onDblClick=${() => setEdit(true)} title=${L('Doble clic para escribir', 'Double-click to write')}>${markdown(item.md)}</div>`;
}

export function BoardTab({ ws, board }) {
  const canvas = useRef(null); const [width, setWidth] = useState(0); const [live, setLive] = useState(null); const [over, setOver] = useState(false); const [, bump] = useState(0);
  useEffect(() => {
    const el = canvas.current; if (!el) return undefined; const measure = () => setWidth(el.clientWidth);
    measure(); const ro = new ResizeObserver(measure); ro.observe(el); return () => ro.disconnect();
  }, []);
  const colW = width ? (width - GAP) / COLS : 0;
  const change = (fn) => { fn(board); touchBoard(ws, board); bump((x) => x + 1); };
  const cell = (clientX, clientY) => { const r = canvas.current.getBoundingClientRect(); return { x: Math.floor((clientX - r.left - GAP / 2) / colW), y: Math.floor((clientY - r.top + canvas.current.scrollTop - GAP / 2) / ROW) }; };
  const add = (item, at) => change((b) => {
    const w = Math.min(item.w, COLS); const free = at ? null : freeSpot(b, w, item.h); const x = at ? Math.max(0, Math.min(COLS - w, at.x)) : free.x; const y = at ? Math.max(0, at.y) : free.y;
    b.items.push({ id: uid('i'), ...item, x, y, w });
  });
  const addView = (id, at) => add({ kind: 'view', view: id, w: 6, h: 10 }, at);
  const addText = (at) => add({ kind: 'text', md: '', w: 6, h: 4 }, at);
  // moving and resizing follow the pointer and snap to the grid when it is let go
  const start = (item, mode, e) => {
    if (e.button !== 0) return; e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX; const y0 = e.clientY; const from = { x: item.x, y: item.y, w: item.w, h: item.h }; let next = from;
    const move = (ev) => {
      const dx = Math.round((ev.clientX - x0) / colW); const dy = Math.round((ev.clientY - y0) / ROW);
      next = mode === 'move' ? { ...from, x: Math.max(0, Math.min(COLS - from.w, from.x + dx)), y: Math.max(0, from.y + dy) }
        : { ...from, w: Math.max(2, Math.min(COLS - from.x, from.w + dx)), h: Math.max(2, from.h + dy) };
      setLive({ id: item.id, ...next });
    };
    const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); setLive(null); if (next !== from) change(() => Object.assign(item, next)); };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
  };
  const print = () => {
    const was = state.theme; const back = () => { window.removeEventListener('afterprint', back); document.documentElement.classList.remove('print-board'); if (was === 'dark') applyTheme('dark', false); };
    document.documentElement.classList.add('print-board'); if (was === 'dark') applyTheme('light', false);
    window.addEventListener('afterprint', back);
    setTimeout(() => { try { window.print(); } catch (e) { back(); toast(String(e.message || e), 'err'); } }, was === 'dark' ? 500 : 120);
  };
  const rows = Math.max(bottomOf(board), live ? live.y + live.h : 0) + 6;
  const used = new Set(board.items.filter((i) => i.kind === 'view').map((i) => i.view));
  return html`<div class="board">
    <aside class="board-side">
      <h4>${L('Figuras del proyecto', 'Figures of the project')}</h4>
      <p class="tiny faint">${L('Arrastra una figura a la hoja, o haz clic para ponerla al final.', 'Drag a figure onto the sheet, or click to put it at the end.')}</p>
      ${ws.views.length === 0 && html`<p class="small muted" style="margin-top:10px">${L('Aún no hay figuras. Crea una con «Nueva visualización» y vuelve aquí.', 'No figures yet. Create one with "New visualisation" and come back here.')}</p>`}
      ${ws.views.map((v) => html`<div key=${v.id} class=${'board-pick' + (used.has(v.id) ? ' used' : '')} draggable="true" title=${titleOf(v)}
          onDragStart=${(e) => { e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', 'view:' + v.id); }} onClick=${() => addView(v.id)}>
        <${Icon} name=${FAMILIES[v.family]?.icon || 'summary'} size=${15} /><span class="ellipsis grow">${titleOf(v)}</span>${used.has(v.id) && html`<${Icon} name="check" size=${12} />`}</div>`)}
      <h4 style="margin-top:18px">${L('Texto', 'Text')}</h4>
      <div class="board-pick" draggable="true" onDragStart=${(e) => { e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', 'text'); }} onClick=${() => addText()}>
        <${Icon} name="text" size=${15} /><span class="grow">${L('Bloque de texto', 'Block of text')}</span></div>
      <p class="tiny faint" style="margin-top:6px">${L('Se escribe en Markdown, con títulos, negritas, listas y enlaces.', 'It is written in Markdown, with headings, bold, lists and links.')}</p>
    </aside>
    <section class="board-main">
      <div class="board-bar"><${Icon} name="board" size=${17} style="color:var(--accent)" />
        <${LazyInput} value=${board.name} cls="input board-name" onCommit=${(v) => change((b) => { b.name = String(v || '').trim() || b.name; })} />
        <span class="tiny faint">${L('Mueve cada bloque por su cabecera y cambia su tamaño desde la esquina inferior derecha', 'Move each block by its head and resize it from its bottom right corner')}</span>
        <div class="grow"></div>
        <button class="btn sm" onClick=${print} disabled=${!board.items.length}><${Icon} name="download" size=${15} /> ${L('Imprimir o guardar como PDF', 'Print or save as PDF')}</button></div>
      <div class=${'board-canvas' + (over ? ' over' : '')} ref=${canvas}
          onDragOver=${(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; if (!over) setOver(true); }} onDragLeave=${() => setOver(false)}
          onDrop=${(e) => { e.preventDefault(); setOver(false); const what = e.dataTransfer.getData('text/plain'); const at = cell(e.clientX, e.clientY); if (what === 'text') addText(at); else if (what.startsWith('view:')) addView(what.slice(5), at); }}>
        <div class="board-sheet" style=${`height:${rows * ROW + GAP}px`}>
          ${board.items.length === 0 && html`<div class="board-empty"><${Empty} icon="board" title=${L('Un dashboard vacío', 'An empty dashboard')} text=${L('Arrastra aquí las figuras del proyecto y añade bloques de texto para contar lo que enseñan.', 'Drag the figures of the project here and add blocks of text to tell what they show.')} /></div>`}
          ${colW > 0 && board.items.map((it) => {
            const g = live?.id === it.id ? live : it; const v = it.kind === 'view' ? ws.views.find((x) => x.id === it.view) : null;
            return html`<div key=${it.id} class=${'board-item' + (live?.id === it.id ? ' live' : '') + (it.kind === 'text' ? ' text' : '')}
                style=${`left:${g.x * colW + GAP}px;top:${g.y * ROW + GAP}px;width:${g.w * colW - GAP}px;height:${g.h * ROW - GAP}px`}>
              <div class="board-head" onMouseDown=${(e) => start(it, 'move', e)}><${Icon} name="drag" size=${13} /><span class="ellipsis grow">${it.kind === 'text' ? L('Texto', 'Text') : v ? titleOf(v) : L('Figura eliminada', 'Deleted figure')}</span>
                ${v && html`<a onMouseDown=${(e) => e.stopPropagation()} onClick=${() => setState({ tab: v.id })} title=${L('Abrir la figura para cambiarla', 'Open the figure to change it')}><${Icon} name="edit" size=${13} /></a>`}
                <a onMouseDown=${(e) => e.stopPropagation()} onClick=${() => change((b) => { b.items = b.items.filter((x) => x !== it); })} title=${L('Quitar del dashboard', 'Remove from the dashboard')}><${Icon} name="x" size=${13} /></a></div>
              <div class="board-body">${it.kind === 'text' ? html`<${BoardText} item=${it} onChange=${(md) => change(() => { it.md = md; })} />`
                : v ? html`<${BoardChart} key=${v.id} ws=${ws} view=${v} />` : html`<div class="small muted" style="padding:14px">${L('La figura de este bloque se eliminó del proyecto.', 'The figure of this block was deleted from the project.')}</div>`}</div>
              <span class="board-grip" onMouseDown=${(e) => start(it, 'size', e)} title=${L('Cambiar el tamaño', 'Resize')}></span>
            </div>`; })}
        </div>
      </div>
    </section>
  </div>`;
}
