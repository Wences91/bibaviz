// The manual, inside the application: a screen with its chapters at the left and the chapter
// that is open at the right, in the language of the interface.
//
// The chapters are Markdown files in app/manual/<language>/, one folder per language with the
// same file names, so they are also read as they are on GitHub. Pictures are in
// app/manual/img/<language>/ and clips in app/manual/clips/<language>/, taken from the
// interface itself by scripts/manual-media.mjs. In a chapter, what is in bold is what is read
// on the screen, and a test checks that the interface still says it.
//
// The address of the page follows the chapter (#manual/figures), so a chapter can be linked
// and opened in another tab of the browser.
import { html, h, useEffect, useLayoutEffect, useRef, useState } from '../core/ui.js';
import { state, setState } from '../core/store.js';
import { L, tx } from '../core/i18n.js';
import { Icon } from '../core/icons.js';
import { asset } from '../core/asset.js';
import { isDesktop, openExternal, REPO_URL } from '../core/platform.js';
import { markdown } from './md.js';
import { CHAPTERS, MANUAL_LANGS, EXAMPLE } from '../data/learn.js';
import { openExample } from './example.js';

const isChapter = (id) => CHAPTERS.some((c) => c.id === id);
const langOf = () => (MANUAL_LANGS.includes(state.lang) ? state.lang : 'en');

/** Opens the manual, at a chapter and a heading of it if they are given. */
export function openManual(chapter, anchor = '') {
  const id = isChapter(chapter) ? chapter : isChapter(state.chapter) ? state.chapter : 'start';
  setState({ screen: 'manual', chapter: id, anchor, manualBack: state.screen === 'manual' ? state.manualBack : state.screen, menu: null, modal: null, tour: null, pointing: false });
}
/** Goes back to where the manual was opened from. */
export function closeManual() {
  const back = state.manualBack;
  setState({ screen: back && back !== 'manual' && (back === 'home' || state.ws) ? back : 'home' });
}
/** Reads the address of the page: #manual or #manual/<chapter> opens the manual. */
export function manualFromAddress() {
  const m = /^#manual(?:\/([\w-]+))?(?:\/([\w-]+))?$/.exec(location.hash || '');
  if (m) openManual(m[1] || 'start', m[2] || '');
  return !!m;
}
const setAddress = (hash) => { try { history.replaceState(null, '', hash || location.pathname + location.search); } catch { /* an address that cannot be rewritten is left as it is */ } };

const texts = new Map();
async function load(lang, id) {
  const key = lang + '/' + id;
  if (!texts.has(key)) {
    const res = await fetch(asset(`manual/${lang}/${id}.md`));
    if (!res.ok) throw new Error(String(res.status));
    texts.set(key, await res.text());
  }
  return texts.get(key);
}
/** The address of a picture or a clip of a chapter, only if it stays inside the manual. */
function mediaUrl(lang, src) {
  const home = asset('manual/'); let url = '';
  try { url = new URL(src, asset(`manual/${lang}/x.md`)).href; } catch { return ''; }
  return url.startsWith(home) ? url : '';
}

/** Narrated videos, if any are listed in app/manual/videos.json. They open on their own site. */
function Videos({ lang }) {
  const [list, setList] = useState(null);
  useEffect(() => { let on = true; fetch(asset('manual/videos.json')).then((r) => (r.ok ? r.json() : [])).then((j) => on && setList(Array.isArray(j) ? j.filter((v) => /^https:\/\//.test(v?.url || '')) : []), () => on && setList([])); return () => { on = false; }; }, []);
  if (!list?.length) return null;
  return html`<h2 id="videos">${L('Vídeos', 'Videos')}</h2>
    <p>${L('Explicaciones grabadas, con voz. Se abren en su propia página, fuera de la aplicación.', 'Recorded explanations, with voice. They open on their own page, outside the application.')}</p>
    <ul class="man-videos">${list.map((v) => html`<li key=${v.url}><a href=${v.url} onClick=${(e) => { e.preventDefault(); openExternal(v.url); }}><${Icon} name="play" size=${14} /> ${v.title?.[lang] || v.title?.en || v.title?.es || v.url}</a>
      ${v.minutes ? html` <span class="faint num">${v.minutes} min</span>` : null}</li>`)}</ul>`;
}
function ExampleCard() {
  return html`<div class="man-example">
    <div><b>${L('Proyecto de ejemplo', 'Example project')}</b>
      <div class="small muted">${L(`${EXAMPLE.records} artículos y revisiones sobre altmetrics, de OpenAlex. Se abre sin conexión y no se guarda hasta que tú lo digas.`, `${EXAMPLE.records} articles and reviews on altmetrics, from OpenAlex. It opens offline and is not stored until you say so.`)}</div></div>
    <button class="btn primary" onClick=${openExample}><${Icon} name="compass" size=${15} /> ${L('Abrir el ejemplo', 'Open the example')}</button>
  </div>`;
}

function Chapter({ lang, id, anchor }) {
  const [text, setText] = useState(texts.get(lang + '/' + id) ?? null); const [failed, setFailed] = useState(false);
  const body = useRef(null);
  useEffect(() => {
    let on = true; setFailed(false);
    load(lang, id).then((t) => { if (on) setText(t); }, () => { if (on) { setText(null); setFailed(true); } });
    return () => { on = false; };
  }, [lang, id]);
  // a chapter opens at its top, or at the heading it was asked for
  useLayoutEffect(() => {
    if (text == null) return;
    const page = body.current?.closest('.man-page'); if (!page) return;
    const el = anchor ? body.current.querySelector('#' + CSS.escape(anchor)) : null;
    page.scrollTop = el ? el.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop - 18 : 0;
  }, [text, id, anchor, lang]);
  if (failed) return html`<div class="man-body"><p class="muted">${L('No se ha podido leer este capítulo.', 'This chapter could not be read.')}</p></div>`;
  if (text == null) return html`<div class="man-body" ref=${body}></div>`;
  const link = (target, label) => {
    const m = /^(?:\.\/)?([\w-]+)\.md(?:#([\w-]+))?$/.exec(target);
    if (m && isChapter(m[1])) return h('a', { href: `#manual/${m[1]}${m[2] ? '/' + m[2] : ''}`, onClick: (e) => { e.preventDefault(); openManual(m[1], m[2] || ''); } }, label);
    const own = /^#([\w-]+)$/.exec(target);
    if (own) return h('a', { href: `#manual/${id}/${own[1]}`, onClick: (e) => { e.preventDefault(); openManual(id, own[1]); } }, label);
    return null;
  };
  const image = (src, alt) => { const url = mediaUrl(lang, src); return url ? h('figure', { class: 'man-fig' }, h('img', { src: url, alt, loading: 'lazy' }), alt ? h('figcaption', null, alt) : null) : null; };
  const clip = (src, label) => { const url = mediaUrl(lang, src); return url ? h('figure', { class: 'man-fig man-clip' }, h('video', { src: url, controls: true, muted: true, playsInline: true, preload: 'metadata' }), h('figcaption', null, label)) : null; };
  const slot = (name) => (name === 'example' ? h(ExampleCard) : name === 'videos' ? h(Videos, { lang }) : null);
  return html`<article class="man-body" ref=${body} lang=${lang}>${markdown(text, { wrap: true, h1: true, ids: true, image, clip, link, slot })}</article>`;
}

export function Manual() {
  const lang = langOf(); const id = isChapter(state.chapter) ? state.chapter : 'start'; const anchor = state.anchor || '';
  const i = CHAPTERS.findIndex((c) => c.id === id); const prev = CHAPTERS[i - 1]; const next = CHAPTERS[i + 1];
  useEffect(() => { setAddress(`#manual/${id}${anchor ? '/' + anchor : ''}`); }, [id, anchor]);
  useEffect(() => () => setAddress(''), []);
  const back = state.manualBack; const toWork = back && back !== 'home' && back !== 'manual' && state.ws;
  return html`<div class="manual">
    <nav class="man-nav" aria-label=${L('Capítulos del manual', 'Chapters of the manual')}>
      <button class="btn ghost sm man-back" onClick=${closeManual}><${Icon} name="chevR" size=${14} style="transform:rotate(180deg)" /> ${toWork ? L('Volver al trabajo', 'Back to the work') : L('Volver al inicio', 'Back to the start')}</button>
      <h4>${L('Manual', 'Manual')}</h4>
      ${CHAPTERS.map((c) => html`<button key=${c.id} class=${'nav' + (c.id === id ? ' on' : '')} onClick=${() => openManual(c.id)}><${Icon} name=${c.icon} size=${16} /> ${tx(c.title)}</button>`)}
      <div class="grow"></div>
      <div class="man-links">
        ${!isDesktop && html`<a href=${`#manual/${id}`} target="_blank" rel="noopener"><${Icon} name="external" size=${13} /> ${L('Abrir en otra pestaña', 'Open in another tab')}</a>`}
        <a href=${`${REPO_URL}/tree/main/app/manual/${lang}`} onClick=${(e) => { e.preventDefault(); openExternal(`${REPO_URL}/tree/main/app/manual/${lang}`); }}><${Icon} name="github" size=${13} /> ${L('Leerlo en GitHub', 'Read it on GitHub')}</a>
      </div>
    </nav>
    <main class="man-page">
      <${Chapter} key=${lang + '/' + id} lang=${lang} id=${id} anchor=${anchor} />
      <div class="man-foot">
        ${prev ? html`<button class="man-step" onClick=${() => openManual(prev.id)}><span class="tiny faint">${L('Anterior', 'Previous')}</span><b>${tx(prev.title)}</b></button>` : html`<span></span>`}
        ${next ? html`<button class="man-step next" onClick=${() => openManual(next.id)}><span class="tiny faint">${L('Siguiente', 'Next')}</span><b>${tx(next.title)}</b></button>` : html`<span></span>`}
      </div>
    </main>
  </div>`;
}
