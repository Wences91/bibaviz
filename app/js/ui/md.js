// A small Markdown reader for the blocks of text of a dashboard: headings, emphasis, code,
// links, lists, quotes and rules. It builds elements, never markup from the text, so nothing
// written in a block can run.
import { h } from '../core/ui.js';
import { openExternal } from '../core/platform.js';

const INLINE = /(\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\s][^*]*)\*|_([^_\s][^_]*)_|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))/g;
function inline(text) {
  const out = []; let last = 0; let m; INLINE.lastIndex = 0;
  while ((m = INLINE.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[2] || m[3]) out.push(h('b', null, m[2] || m[3]));
    else if (m[4] || m[5]) out.push(h('i', null, m[4] || m[5]));
    else if (m[6]) out.push(h('code', null, m[6]));
    else if (m[7]) { const url = m[8]; out.push(h('a', { onClick: (e) => { e.preventDefault(); e.stopPropagation(); openExternal(url); }, href: url }, m[7])); }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
/** The elements a Markdown text reads as. */
export function markdown(text) {
  const out = []; let para = []; let list = null;
  const flushPara = () => { if (para.length) { out.push(h('p', null, ...para.flatMap((l, i) => (i ? [h('br'), ...inline(l)] : inline(l))))); para = []; } };
  const flushList = () => { if (list) { out.push(h(list.tag, null, ...list.items.map((t) => h('li', null, ...inline(t))))); list = null; } };
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trimEnd(); let m;
    if (!line.trim()) { flushPara(); flushList(); continue; }
    if ((m = /^(#{1,3})\s+(.*)$/.exec(line))) { flushPara(); flushList(); out.push(h('h' + (m[1].length + 1), null, ...inline(m[2]))); continue; }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { flushPara(); flushList(); out.push(h('hr')); continue; }
    if ((m = /^\s*[-*+]\s+(.*)$/.exec(line))) { flushPara(); if (list?.tag !== 'ul') { flushList(); list = { tag: 'ul', items: [] }; } list.items.push(m[1]); continue; }
    if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(line))) { flushPara(); if (list?.tag !== 'ol') { flushList(); list = { tag: 'ol', items: [] }; } list.items.push(m[1]); continue; }
    if ((m = /^>\s?(.*)$/.exec(line))) { flushPara(); flushList(); out.push(h('blockquote', null, ...inline(m[1]))); continue; }
    flushList(); para.push(line.trim());
  }
  flushPara(); flushList();
  return out;
}
