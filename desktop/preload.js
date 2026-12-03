// Bridge between the interface and the desktop shell. Only these functions are exposed;
// the page itself has no Node.js access.
const { contextBridge, ipcRenderer } = require('electron');

const fsCall = (op) => (p, payload) => ipcRenderer.invoke('fs', op, p, payload);

contextBridge.exposeInMainWorld('bibavizDesktop', {
  version: ipcRenderer.sendSync('version'),
  pickFiles: (opts) => ipcRenderer.invoke('pick-files', opts || {}),
  readPicked: (path, pos, len) => ipcRenderer.invoke('read-picked', path, pos, len),
  pickFolder: (opts) => ipcRenderer.invoke('pick-folder', opts || {}),
  saveFile: (opts) => ipcRenderer.invoke('save-file', opts),
  getJson: (url) => ipcRenderer.invoke('get-json', url),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  memory: () => ipcRenderer.invoke('mem'),
  // the page is told before the window closes, and says when it has finished saving
  onBeforeClose: (fn) => ipcRenderer.on('before-close', async () => { try { await fn(); } finally { ipcRenderer.send('close-ready'); } }),
  fs: {
    readText: fsCall('readText'), writeText: fsCall('writeText'), exists: fsCall('exists'),
    list: fsCall('list'), mkdirp: fsCall('mkdirp'), remove: fsCall('remove'),
    appendText: fsCall('appendText'), appendBytes: fsCall('appendBytes'), copyPicked: fsCall('copyPicked'), rename: fsCall('rename'), size: fsCall('size'), readBytes: fsCall('readBytes'),
  },
});
