// A small Markdown reader, for the blocks of text of a dashboard and for the chapters of the
// manual: headings, emphasis, code, links, lists, quotes, rules, tables and fenced code. It
// builds elements, never markup from the text, so nothing written in a text can run.
//
// A dashboard reads a text as it is typed, so a new line is a new line and # is a heading of
// the second level. The manual asks for more through `opts`:
//   wrap    lines of a paragraph are one paragraph, as in a file written by hand
//   h1      # is the title of the page
//   ids     headings get an id, to be linked and listed
//   image   (src, alt) => element for a paragraph that is only a picture, ![alt](src)
//   clip    (src, text) => element for a paragraph that is only a link to a .webm
//   link    (target, text) => element for a link that is not a web address, or null
//   slot    (name) => element for a line that is only <!-- name -->
import { h } from '../core/ui.js';
import { openExternal } from '../core/platform.js';

const INLINE = /(\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\s][^*]*)\*|_([^_\s][^_]*)_|`([^`]+)`|\[([^\]]+)\]\(([^\s)]+)\))/g;
const WEB = /^https?:\/\//;
/** What a heading is called in an address: lower case, no accents, words joined by hyphens. */
export const slugOf = (text) => String(text || '').replace(/[*_`]/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function inline(text, opts) {
  const out = []; let last = 0; let m; INLINE.lastIndex = 0;
  while ((m = INLINE.exec(text))) {
    let el = null;
    if (m[2] || m[3]) el = h('b', null, m[2] || m[3]);
    else if (m[4] || m[5]) el = h('i', null, m[4] || m[5]);
    else if (m[6]) el = h('code', null, m[6]);
    else if (m[7] && WEB.test(m[8])) { const url = m[8]; el = h('a', { onClick: (e) => { e.preventDefault(); e.stopPropagation(); openExternal(url); }, href: url }, m[7]); }
    else if (m[7] && opts.link) el = opts.link(m[8], m[7]);
    if (el == null) continue;     // a link that leads nowhere stays as it was written
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(el); last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

/** The elements a Markdown text reads as. */
export function markdown(text, opts = {}) {
  const out = []; let para = []; let list = null; let quote = null; let table = null; let code = null;
  const il = (t) => inline(t, opts);
  const join = (lines) => lines.flatMap((l, i) => (i ? [opts.wrap ? ' ' : h('br'), ...il(l)] : il(l)));
  const flushPara = () => {
    if (!para.length) return;
    const one = para.length === 1 ? para[0] : ''; let m; let el = null;
    if (opts.image && (m = /^!\[([^\]]*)\]\(([^\s)]+)\)$/.exec(one))) el = opts.image(m[2], m[1]);
    else if (opts.clip && (m = /^\[([^\]]+)\]\(([^\s)]+\.webm)\)$/.exec(one))) el = opts.clip(m[2], m[1]);
    out.push(el || h('p', null, ...join(para))); para = [];
  };
  const flushList = () => { if (list) { out.push(h(list.tag, null, ...list.items.map((t) => h('li', null, ...join(t))))); list = null; } };
  const flushQuote = () => { if (quote) { out.push(h('blockquote', null, ...quote.filter((p) => p.length).map((p) => h('p', null, ...join(p))))); quote = null; } };
  const flushTable = () => {
    if (!table) return;
    const [head, sep, ...rows] = table; const ruled = sep && /^[\s|:-]+$/.test(sep) && sep.includes('-');
    const body = ruled ? rows : table;
    out.push(h('div', { class: 'md-table' }, h('table', null,
      ruled ? h('thead', null, h('tr', null, ...cells(head).map((c) => h('th', null, ...il(c))))) : null,
      h('tbody', null, ...body.map((r) => h('tr', null, ...cells(r).map((c) => h('td', null, ...il(c)))))))));
    table = null;
  };
  const flush = () => { flushPara(); flushList(); flushQuote(); flushTable(); };
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trimEnd(); let m;
    if (code) { if (/^\s*```/.test(line)) { out.push(h('pre', null, h('code', null, code.join('\n')))); code = null; } else code.push(raw); continue; }
    if (/^\s*```/.test(line)) { flush(); code = []; continue; }
    if (!line.trim()) { flushPara(); flushList(); flushTable(); if (quote) quote.push([]); continue; }
    if ((m = /^>\s?(.*)$/.exec(line))) { flushPara(); flushList(); flushTable(); if (!quote) quote = [[]]; if (m[1].trim()) quote[quote.length - 1].push(m[1].trim()); else quote.push([]); continue; }
    flushQuote();
    if (/^\s*\|.*\|\s*$/.test(line)) { flushPara(); flushList(); (table || (table = [])).push(line); continue; }
    flushTable();
    if ((m = /^<!--\s*([\w-]+)\s*-->$/.exec(line.trim()))) { flush(); const el = opts.slot?.(m[1]); if (el) out.push(el); continue; }
    if ((m = /^(#{1,3})\s+(.*)$/.exec(line))) { flush(); out.push(h('h' + (m[1].length + (opts.h1 ? 0 : 1)), opts.ids ? { id: slugOf(m[2]) } : null, ...il(m[2]))); continue; }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { flush(); out.push(h('hr')); continue; }
    if ((m = /^\s*[-*+]\s+(.*)$/.exec(line))) { flushPara(); if (list?.tag !== 'ul') { flushList(); list = { tag: 'ul', items: [] }; } list.items.push([m[1]]); continue; }
    if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(line))) { flushPara(); if (list?.tag !== 'ol') { flushList(); list = { tag: 'ol', items: [] }; } list.items.push([m[1]]); continue; }
    // a line set in under an item of a list goes on with that item
    if (list && /^\s{2,}\S/.test(raw) && !para.length) { list.items[list.items.length - 1].push(line.trim()); continue; }
    flushList(); para.push(line.trim());
  }
  if (code) out.push(h('pre', null, h('code', null, code.join('\n'))));
  flush();
  return out;
}
