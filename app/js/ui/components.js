// Shared UI building blocks.
import { html, useState, useEffect, useRef } from '../core/ui.js';
import { Icon } from '../core/icons.js';
import { state, setState, closeModal, toast } from '../core/store.js';
import { L } from '../core/i18n.js';
import { readDropped } from '../core/platform.js';

/** Copies a text to the clipboard and says so. */
export async function copyText(text, done) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } finally { ta.remove(); }
  }
  toast(done || L('Copiado', 'Copied'));
}
/** Focuses an element when it is first shown. */
export const focusNow = (el) => { if (el && document.activeElement !== el) el.focus(); };

export function Modal({ title, subtitle, children, footer, size = '', onClose = closeModal, eyebrow }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, []);
  return html`<div class="overlay" onMouseDown=${(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
    <div class=${'modal ' + size} role="dialog" aria-modal="true">
      <div class="modal-head">
        <div class="grow">
          ${eyebrow && html`<div class="eyebrow" style="margin-bottom:6px">${eyebrow}</div>`}
          <h2>${title}</h2>
          ${subtitle && html`<p>${subtitle}</p>`}
        </div>
        <button class="btn ghost icon" onClick=${onClose} aria-label=${L('Cerrar', 'Close')}><${Icon} name="x" /></button>
      </div>
      <div class="modal-body">${children}</div>
      ${footer && html`<div class="modal-foot">${footer}</div>`}
    </div>
  </div>`;
}

export function ModalHost() {
  const m = state.modal;
  return m ? m.render(closeModal) : null;
}
export function Toasts() {
  return html`<div class="toasts">${state.toasts.map((t) => html`<div key=${t.id} class=${'toast ' + (t.kind || '')}>${t.text}</div>`)}</div>`;
}
export function BusyOverlay() {
  const b = state.busy; if (!b) return null;
  return html`<div class="overlay" style="z-index:70"><div class="card pad" style="min-width:280px">
    <div class="row"><div class="spinner"></div><b>${b.label}</b></div>
    ${b.progress != null && html`<div class="sp-16"></div><div class="progress"><i style=${`width:${Math.round(b.progress * 100)}%`}></i></div>`}
  </div></div>`;
}

/** Share of records holding the data an option needs: "83 %" with a thin meter. */
export function Cov({ value, title }) {
  if (value == null) return null;
  const pc = Math.round(value * 100); const text = value > 0 && pc === 0 ? '<1' : String(pc);
  const tip = title || L(`El ${text} % de los registros tiene los datos que esta opción necesita`, `${text}% of records hold the data this option needs`);
  return html`<span class=${'cov' + (value <= 0 ? ' none' : value < 0.8 ? ' part' : '')} title=${tip}><i style=${`--cov:${Math.max(0, Math.min(100, pc))}%`}></i>${text} %</span>`;
}
/** Big selectable block: an optional header line (kicker, data coverage), an illustration,
 *  a title and a plain-language description. `center` centres it and puts the kicker under the title. */
export function Choice({ title, text, art, tag, off, why, sel, onClick, row, children, artHeight, kicker, cov, covTitle, center, help }) {
  const head = (kicker && !center) || cov != null || tag;
  return html`<button type="button" class=${'choice' + (row ? ' row-layout' : '') + (center ? ' center' : '') + (sel ? ' sel' : '') + (off ? ' off' : '')}
      onClick=${off ? null : onClick} aria-disabled=${off ? 'true' : null} data-help=${help || null}>
    ${head && html`<div class="choice-head">${kicker && !center && html`<span>${kicker}</span>`}<span class="grow"></span>${tag}${cov != null && html`<${Cov} value=${cov} title=${covTitle} />`}</div>`}
    ${art && html`<div class="art" style=${artHeight ? `height:${artHeight}px` : null}>${art}</div>`}
    <div class="col grow" style="gap:6px">
      <h3>${title}</h3>
      ${kicker && center && html`<div class="choice-kicker">${kicker}</div>`}
      ${text && html`<p>${text}</p>`}
      ${children}
    </div>
    ${off && why && html`<div class="why-wrap"><div class="why">${why}</div></div>`}
  </button>`;
}

export function Seg({ value, options, onChange, title }) {
  return html`<div class="seg" role="tablist" title=${title}>${options.map(([v, label]) => html`<button key=${v} type="button" class=${v === value ? 'on' : ''} onClick=${() => onChange(v)}>${label}</button>`)}</div>`;
}
export function Switch({ on, onChange, label }) {
  return html`<button type="button" class=${'switch' + (on ? ' on' : '')} role="switch" aria-checked=${on ? 'true' : 'false'} aria-label=${label} onClick=${() => onChange(!on)}></button>`;
}
/** A notice: a plain box with a corner in the colour of its kind ('' | 'warn' | 'danger' | 'plain'). */
export function Note({ kind = '', icon, children }) {
  return html`<div class=${'note ' + kind}>${icon && html`<${Icon} name=${icon} size=${16} />`}<div class="grow">${children}</div></div>`;
}
/** The steps of a flow, as names with a thin bar between them. `canGo(i)` makes a step clickable. */
export function Steps({ steps, current, canGo, onGo }) {
  return html`<div class="steps">${steps.map((s, i) => { const can = canGo?.(i) && i !== current; return html`
    ${i > 0 && html`<span class="bar"></span>`}
    <a class=${'st' + (i === current ? ' on' : i < current ? ' done' : '') + (can ? ' can' : '')} style="color:inherit;text-decoration:none" onClick=${() => can && onGo(i)}>${s}</a>`; })}</div>`;
}

/**
 * Where files are dropped or chosen. While they are being read (`reading` is { name, share })
 * it shows how far the reading has got. `where` says in one line what happens to the files.
 */
export function DropZone({ onFiles, title, text, onPick, compact, reading, where }) {
  const [over, setOver] = useState(false);
  if (reading) {
    const pc = Math.round((reading.share || 0) * 100);
    return html`<div class="drop busy" style=${compact ? 'padding:18px 16px' : null} aria-busy="true">
      <${Icon} name="upload" size=${compact ? 30 : 44} style="color:var(--teal-ink)" />
      <h3 class="ellipsis" style="max-width:100%">${L('Leyendo', 'Reading')} ${reading.name}</h3>
      <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${pc}><i style=${`width:${pc}%`}></i></div>
      <p class="num">${pc} %</p>
    </div>`;
  }
  return html`<div class=${'drop' + (over ? ' over' : '')} style=${compact ? 'padding:18px 16px' : null}
      onClick=${onPick}
      onDragOver=${(e) => { e.preventDefault(); setOver(true); }} onDragLeave=${() => setOver(false)}
      onDrop=${async (e) => { e.preventDefault(); setOver(false); if (e.dataTransfer?.files?.length) onFiles(await readDropped(e.dataTransfer.files)); }}>
    <${Icon} name="upload" size=${compact ? 30 : 44} style="color:var(--teal-ink)" />
    <h3>${title}</h3>
    ${text && html`<p>${text}</p>`}
    ${where && html`<p class="drop-where"><${Icon} name="lock" size=${13} /> ${where}</p>`}
  </div>`;
}
/* ---------- popover menu ---------- */
export function openMenu(anchor, items, opts = {}) {
  let x; let y;
  if (anchor?.getBoundingClientRect) { const r = anchor.getBoundingClientRect(); x = opts.right ? r.right : r.left; y = r.bottom + 6; } else { x = anchor.x; y = anchor.y; }
  setState({ menu: { x, y, items, right: !!opts.right, width: opts.width } });
}
export function closeMenu() { if (state.menu) setState({ menu: null }); }
export function MenuHost() {
  const m = state.menu; const ref = useRef(null);
  useEffect(() => {
    if (!m) return undefined;
    const el = ref.current;
    if (el) {
      const r = el.getBoundingClientRect(); let left = m.right ? m.x - r.width : m.x; let top = m.y;
      if (left + r.width > window.innerWidth - 8) left = window.innerWidth - r.width - 8;
      if (top + r.height > window.innerHeight - 8) top = Math.max(8, window.innerHeight - r.height - 8);
      el.style.left = Math.max(8, left) + 'px'; el.style.top = top + 'px'; el.style.visibility = 'visible';
    }
    const off = (e) => { if (!ref.current?.contains(e.target)) closeMenu(); };
    const esc = (e) => { if (e.key === 'Escape') closeMenu(); };
    setTimeout(() => window.addEventListener('mousedown', off), 0); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('mousedown', off); window.removeEventListener('keydown', esc); };
  }, [m]);
  if (!m) return null;
  return html`<div class="menu" ref=${ref} style=${`visibility:hidden;left:${m.x}px;top:${m.y}px;${m.width ? `width:${m.width}px` : ''}`}>
    ${m.items.map((it, i) => (it.sep ? html`<hr key=${i} />` : it.head ? html`<h4 key=${i}>${it.head}</h4>` : it.sub ? html`<div class="menu-sub" key=${i}>${it.sub}</div>`
      : html`<button key=${i} type="button" class=${(it.on ? 'on' : '') + (it.indent ? ' in' : '')} aria-disabled=${it.off ? 'true' : null} style=${it.off ? 'color:var(--ink-3);cursor:not-allowed' : null}
          onClick=${() => { if (it.off) return; if (!it.keep) closeMenu(); it.onClick?.(); }}>
        ${it.icon && html`<${Icon} name=${it.icon} size=${16} />`}${it.swatch && html`<span class="dot" style=${`background:${it.swatch}`}></span>`}
        <span class="grow">${it.label}${it.hint && html`<div class="tiny faint">${it.hint}</div>`}</span>
        ${it.right}${it.on && html`<${Icon} name="check" size=${15} />`}
      </button>`))}
  </div>`;
}

/** Collapsible section used in option panels. */
export function Acc({ title, icon, open: initial = false, children, badge, cls = '' }) {
  const [open, setOpen] = useState(initial);
  return html`<div class=${'acc ' + cls}>
    <button type="button" onClick=${() => setOpen(!open)}>
      ${icon && html`<${Icon} name=${icon} size=${16} style="color:var(--ink-3)" />`}<span class="grow">${title}</span>
      ${badge != null && html`<span class="badge teal">${badge}</span>`}
      <${Icon} name=${open ? 'chevU' : 'chevD'} size=${14} style="color:var(--ink-3)" />
    </button>
    ${open && html`<div>${children}</div>`}
  </div>`;
}
export function Opt({ label, children, tip }) {
  return html`<div class="opt" title=${tip}><span>${label}</span>${children}</div>`;
}
export function Empty({ icon = 'table', title, text, children }) {
  return html`<div class="empty-state"><${Icon} name=${icon} size=${34} style="color:var(--ink-3)" /><h3>${title}</h3><p>${text}</p>${children && html`<div class="sp-16"></div>${children}`}</div>`;
}
/** Text input that commits on blur/Enter (avoids recomputing a chart on every keystroke). */
export function LazyInput({ value, onCommit, type = 'text', cls = 'input sm', ...rest }) {
  const [v, setV] = useState(value ?? '');
  useEffect(() => { setV(value ?? ''); }, [value]);
  const commit = () => { if (String(v) !== String(value ?? '')) onCommit(type === 'number' ? (v === '' ? null : Number(v)) : v); };
  return html`<input class=${cls} type=${type} value=${v} onInput=${(e) => setV(e.target.value)} onBlur=${commit}
    onKeyDown=${(e) => { if (e.key === 'Enter') { commit(); e.target.blur(); } }} ...${rest} />`;
}
