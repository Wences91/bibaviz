// Bib-a-Viz desktop shell (Electron main process).
// It opens one window, serves the interface from the app/ folder through a private
// app:// scheme, and gives the interface native dialogs and file access limited to
// the folders the user has chosen. No local server, no ports.
const { app, BrowserWindow, dialog, ipcMain, protocol, net, shell, Menu, nativeTheme } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const { pathToFileURL } = require('node:url');

const APP_DIR = path.join(__dirname, '..', 'app');
const isMac = process.platform === 'darwin';
const USER_AGENT = `BibaViz/${app.getVersion()} (open-source bibliometrics desktop app)`;
const ALLOWED_HOSTS = new Set(['api.openalex.org', 'api.ror.org', 'nominatim.openstreetmap.org', 'api.genderize.io']);

// The development self-test never touches the real profile (recent projects, authorised folders).
const SELFTEST = !!process.env.BIBAVIZ_SELFTEST && !app.isPackaged; // development only: installers do not carry it
if (SELFTEST) app.setPath('userData', path.join(app.getPath('temp'), 'bibaviz-selftest-profile'));
// The app is shown as Bib-a-Viz, but its profile stays in the folder it has always used.
else app.setPath('userData', path.join(app.getPath('appData'), 'BibaViz'));

// `stream` lets a <video> of the interface play: the clips of the manual are files of the application.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

/* ---------- folders the interface may touch ---------- */
const granted = new Set();
const grantsFile = () => path.join(app.getPath('userData'), 'granted-folders.json');
const exists = (p) => fs.access(p).then(() => true, () => false);
let grantsReady = null;
/** Reads the authorised folders once; folders that no longer exist are dropped. */
function loadGrants() {
  if (!grantsReady) {
    grantsReady = (async () => {
      try { for (const d of JSON.parse(await fs.readFile(grantsFile(), 'utf8'))) if (await exists(d)) granted.add(d); } catch { /* first run */ }
    })();
  }
  return grantsReady;
}
async function grant(dir) {
  await loadGrants(); // never overwrite the saved list before it has been read
  granted.add(path.resolve(dir));
  await fs.writeFile(grantsFile(), JSON.stringify([...granted].slice(-60))).catch(() => {});
}
function check(p) {
  const full = path.resolve(p);
  for (const g of granted) if (full === g || full.startsWith(g + path.sep)) return full;
  throw new Error('Folder not authorised: ' + full);
}

let win = null; let quitting = false;
app.on('before-quit', () => { quitting = true; });
function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1024, minHeight: 680, show: false, backgroundColor: nativeTheme.shouldUseDarkColors ? '#101214' : '#ffffff',
    title: 'Bib-a-Viz', titleBarStyle: isMac ? 'hiddenInset' : 'default',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.once('ready-to-show', () => win.show());
  win.loadURL('app://bibaviz/index.html');
  // external links open in the system browser, never inside the app
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://bibaviz/')) e.preventDefault(); });
  // Closing waits for the page to finish saving the open project (at most 20 s).
  let closing = false;
  win.on('close', (e) => {
    if (closing || !win || win.webContents.isDestroyed() || win.webContents.isCrashed()) return;
    e.preventDefault(); closing = true;
    const finish = () => { if (win && !win.isDestroyed()) win.close(); if (quitting) app.quit(); };  // a quit that was held back goes on
    const timer = setTimeout(finish, 20000);
    ipcMain.once('close-ready', () => { clearTimeout(timer); finish(); });
    win.webContents.send('before-close');
  });
  win.on('closed', () => { win = null; });
}

function buildMenu() {
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }, ...(app.isPackaged ? [] : [{ type: 'separator' }, { role: 'reload' }, { role: 'toggleDevTools' }])] },
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(async () => {
  await loadGrants();
  protocol.handle('app', async (request) => {
    const url = new URL(request.url);
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.normalize(path.join(APP_DIR, rel));
    if (!file.startsWith(APP_DIR)) return new Response('Forbidden', { status: 403 });
    // A clip is asked for by ranges, which is what lets the player move through it.
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
    if (range && /\.webm$/i.test(file)) {
      try {
        // read whole and cut: a clip is small, and readFile also reads from inside the packed application
        const whole = await fs.readFile(file); const size = whole.length;
        const start = range[1] === '' ? Math.max(0, size - Number(range[2])) : Number(range[1]);
        const end = range[1] === '' || range[2] === '' ? size - 1 : Math.min(Number(range[2]), size - 1);
        if (!(start <= end) || start >= size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
        const part = whole.subarray(start, end + 1);
        return new Response(part, { status: 206, headers: { 'Content-Type': 'video/webm', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': String(part.length) } });
      } catch { return new Response('Not found', { status: 404 }); }
    }
    return net.fetch(pathToFileURL(file).toString());
  });
  buildMenu();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (!isMac) app.quit(); });

/* ---------- dialogs ---------- */
ipcMain.handle('pick-files', async (e, { multiple = true } = {}) => {
  const res = await dialog.showOpenDialog(win, {
    properties: ['openFile', ...(multiple ? ['multiSelections'] : [])],
    filters: [{ name: 'Bibliographic data', extensions: ['txt', 'csv', 'tsv', 'ris', 'bib', 'json', 'jsonl', 'ciw'] }, { name: 'All files', extensions: ['*'] }],
  });
  if (res.canceled) return [];
  return describePicked(res.filePaths);
});
// A file is not sent whole: the interface asks for it in ranges, so its size does not matter.
// Only the files the user has just chosen in the dialog can be read this way.
const picked = new Set();
const describePicked = (paths) => Promise.all(paths.map(async (p) => { picked.add(p); return { name: path.basename(p), path: p, size: (await fs.stat(p)).size }; }));
const checkPicked = (p) => { if (!picked.has(p)) throw new Error('File not chosen: ' + p); return p; };
async function readRange(full, pos, len) {
  const fh = await fs.open(full, 'r');
  try { const buf = Buffer.alloc(len); const { bytesRead } = await fh.read(buf, 0, len, pos); return new Uint8Array(buf.buffer, buf.byteOffset, bytesRead); } finally { await fh.close(); }
}
ipcMain.handle('read-picked', (e, p, pos, len) => readRange(checkPicked(p), pos, Math.min(len, 64 * 1024 * 1024)));
ipcMain.handle('pick-folder', async (e, { create = false } = {}) => {
  const res = await dialog.showOpenDialog(win, { properties: ['openDirectory', ...(create ? ['createDirectory'] : [])] });
  if (res.canceled || !res.filePaths[0]) return null;
  await grant(res.filePaths[0]);
  return res.filePaths[0].split(path.sep).join('/');
});
ipcMain.handle('save-file', async (e, { name, data, binary, dir, also }) => {
  let defaultPath = name;
  if (dir) { try { const d = check(dir); await fs.mkdir(d, { recursive: true }); defaultPath = path.join(d, name); } catch { /* fall back to the default folder */ } }
  // the self-test has nobody to answer the dialog: it saves where the dialog would have opened
  const res = SELFTEST ? { filePath: path.isAbsolute(defaultPath) ? defaultPath : path.join(app.getPath('temp'), name) } : await dialog.showSaveDialog(win, { defaultPath });
  if (res.canceled || !res.filePath) throw new Error('cancelled');
  await fs.writeFile(res.filePath, binary ? Buffer.from(data, 'base64') : data, binary ? undefined : 'utf8');
  // a companion text (the method note of a figure) goes next to it under the same name, in the
  // place the user has just chosen. Only a plain suffix is accepted, never a path.
  if (also && typeof also.data === 'string' && /^[-\w]{1,40}\.(md|txt)$/.test(String(also.suffix))) {
    try { await fs.writeFile(res.filePath.replace(/\.[^./\\]+$/, '') + also.suffix, also.data, 'utf8'); } catch { throw new Error('companion-failed'); }
  }
  return res.filePath;
});

/* ---------- file system, restricted to granted folders ---------- */
ipcMain.handle('fs', async (e, op, p, payload) => {
  // asking whether something exists is never an error: outside the authorised folders the answer is no
  if (op === 'exists') { try { return await exists(check(p)); } catch { return false; } }
  const full = check(p);
  switch (op) {
    case 'readText': return fs.readFile(full, 'utf8');
    case 'writeText': await fs.mkdir(path.dirname(full), { recursive: true }); { const tmp = full + '.tmp'; await fs.writeFile(tmp, payload, 'utf8'); await fs.rename(tmp, full); } return true;
    // large files travel in pieces: a whole dataset does not fit in one string
    case 'appendText': await fs.appendFile(full, payload, 'utf8'); return true;
    case 'appendBytes': await fs.appendFile(full, Buffer.from(payload.buffer, payload.byteOffset, payload.byteLength)); return true;
    // the copy of an imported file kept in the project is made here, without passing through the interface
    case 'copyPicked': await fs.mkdir(path.dirname(full), { recursive: true }); await fs.copyFile(checkPicked(payload), full); return true;
    case 'rename': await fs.rename(full, check(payload)); return true;
    case 'size': return (await fs.stat(full)).size;
    case 'readBytes': return readRange(full, payload.pos, payload.len);
    case 'list': return fs.readdir(full).catch(() => []);
    case 'mkdirp': await fs.mkdir(full, { recursive: true }); return true;
    case 'remove': await fs.rm(full, { force: true }); return true;
    default: throw new Error('Unknown operation');
  }
});

/* ---------- network (enrichment APIs only) ---------- */
ipcMain.handle('get-json', async (e, url) => {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !ALLOWED_HOSTS.has(u.hostname)) throw new Error('Host not allowed');
  const res = await net.fetch(url, { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } });
  if (!res.ok) {
    let detail = '';
    try { const j = await res.json(); const m = j.error || j.message; if (m) detail = ': ' + String(m).slice(0, 140); } catch { /* no JSON body */ }
    throw new Error('HTTP ' + res.status + detail);
  }
  return res.json();
});
// links open in the browser of the system; the only other thing allowed is writing to an address
ipcMain.handle('open-external', (e, url) => { if (/^https:\/\//.test(url) || /^mailto:[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(url)) shell.openExternal(url); });
ipcMain.on('version', (e) => { e.returnValue = app.getVersion(); });
// memory held by the whole application (every process of it), in bytes, for the status bar
ipcMain.handle('mem', () => ({ app: app.getAppMetrics().reduce((s, m) => s + (m.memory?.workingSetSize || 0), 0) * 1024 }));

if (SELFTEST) require('./selftest.js')(() => win, grant, describePicked);
