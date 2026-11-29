// Light / dark appearance of the interface and of the charts drawn inside it.
import { state, setState } from './store.js';
import { prefs } from './platform.js';
import { setChartMode } from '../viz/theme.js';

export function applyTheme(mode, persist = true) {
  mode = mode === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = mode;
  setChartMode(mode);
  if (persist) prefs.set('theme', mode);
  setState({ theme: mode });
}
/** Uses the saved choice, or the system setting the first time. */
export function initTheme() {
  const saved = prefs.get('theme');
  const system = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  applyTheme(saved || system, false);
}
export const toggleTheme = () => applyTheme(state.theme === 'dark' ? 'light' : 'dark');
