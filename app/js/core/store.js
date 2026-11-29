// One small global store. Any change re-renders the app root; heavy views (sheet,
// charts) memoise on `ws.dataVersion` / `view.rev` so this stays cheap.
import { useEffect, useReducer } from './ui.js';

export const state = {
  lang: 'es',
  theme: 'light',        // light | dark
  screen: 'home',        // home | guided | project | quick
  ws: null,              // the open workspace (see data/workspace.js)
  section: 'sources',    // active data section inside a workspace
  tab: 'data',           // 'data' or a view id
  modal: null,           // { render: (close) => vnode }
  toasts: [],
  busy: null,            // { label, progress } while a long task runs
};

const listeners = new Set();
let scheduled = false;

export function notify() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => { scheduled = false; listeners.forEach((l) => l()); });
}
export function setState(patch) {
  Object.assign(state, typeof patch === 'function' ? patch(state) : patch);
  notify();
}
export function useStore() {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => { listeners.add(force); return () => listeners.delete(force); }, []);
  return state;
}

export function toast(text, kind = '') {
  const id = Math.random().toString(36).slice(2);
  setState({ toasts: [...state.toasts, { id, text, kind }] });
  setTimeout(() => setState({ toasts: state.toasts.filter((t) => t.id !== id) }), kind === 'err' ? 6000 : 3200);
}
export function openModal(renderFn) { setState({ modal: { render: renderFn } }); }
export function closeModal() { setState({ modal: null }); }
export function setBusy(label, progress = null) { setState({ busy: label ? { label, progress } : null }); }
export function go(screen, extra = {}) { setState({ screen, ...extra }); }
