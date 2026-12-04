// Development check of the desktop shell, run only when BIBAVIZ_SELFTEST is set:
//
//   BIBAVIZ_SELFTEST='{"dir":"/tmp/x","files":["samples/wos.txt"],"shot":"/tmp/x/shot.png"}' electron .
//
// It creates a project in `dir` through the real bridge (app:// protocol, preload, file
// system), imports the files, adds one visualisation, saves, exports the figure from the
// interface (its method note must land next to it), opens the example and the manual, plays a
// clip of it, captures the window and quits.
const path = require('node:path');
const fs = require('node:fs/promises');
const { app, ipcMain } = require('electron');

module.exports = function selftest(getWindow, grant, describePicked) {
  const cfg = JSON.parse(process.env.BIBAVIZ_SELFTEST);
  ipcMain.removeHandler('pick-files');
  // nobody is there to answer the dialog: the files of the test are the ones chosen
  ipcMain.handle('pick-files', () => describePicked(cfg.files.map((p) => path.resolve(p))));
  const page = `(async () => {
    const sess = await import('./js/ui/session.js'); const P = await import('./js/data/parsers.js'); const W = await import('./js/data/workspace.js');
    const U = await import('./js/core/util.js'); const cat = await import('./js/viz/catalog.js'); const { state, setState } = window.__bibaviz;
    await sess.createProject('Selftest', ${JSON.stringify(cfg.dir.split(path.sep).join('/'))});
    const plat0 = await import('./js/core/platform.js');
    const ws = state.ws; const picked = await plat0.pickFiles({});
    const files = []; for (const src of picked) files.push({ name: src.name, ...(await P.parseSource(src, { piece: 65536 })), raw: src });
    const stats = W.importBatch(ws, files, {});
    const v = cat.newView(${JSON.stringify(cfg.view || 'timeBars')}, cat.profile(ws.records, ws.geo)); ${cfg.patch || ''}
    ws.views.push(v); ws.dirty.views.add(v.id); setState({ tab: v.id });
    const G = await import('./js/data/gender.js'); const g = await G.inferGender(ws); W.setGender(ws, g.map, { tau: 0.9, useCountry: true, fallback: 'none' });
    const t0 = performance.now(); await sess.saveNow(); const saveMs = Math.round(performance.now() - t0);
    // read the project back from disk and compare
    const io = await import('./js/data/projectio.js'); const t1 = performance.now(); const back = await io.loadProject(ws.dir); const loadMs = Math.round(performance.now() - t1);
    const same = back.records.length === ws.records.length && JSON.stringify(back.records[0]) === JSON.stringify(ws.records[0]) && JSON.stringify(back.records[back.records.length - 1]) === JSON.stringify(ws.records[ws.records.length - 1]);
    // export through the interface, as a person would: Export → SVG
    const pause = (ms) => new Promise((r) => setTimeout(r, ms)); const plat = await import('./js/core/platform.js');
    const press = (sel, re) => { const b = [...document.querySelectorAll(sel)].find((x) => re.test(x.textContent.trim())); if (!b) throw new Error('button not found ' + re); b.click(); };
    await pause(700); press('.b-bar button', /^(Exportar|Export)$/); await pause(250); press('.menu button', /^SVG/); await pause(900);
    const exported = (await plat.fs.list(plat.joinPath(ws.dir, 'exports'))).sort();
    if (!exported.some((n) => /\.svg$/.test(n)) || !exported.some((n) => /-(metodo|method)\.md$/.test(n))) throw new Error('figure or method note missing in exports: ' + exported.join(', '));
    // the copy of each imported file is in the project, whole, and the dataset can be rebuilt from it
    for (const src of picked) { const kept = await plat.fs.size(plat.joinPath(ws.dir, 'sources', src.name)); if (kept !== src.size) throw new Error('copy of ' + src.name + ' holds ' + kept + ' bytes of ' + src.size); }
    const before = ws.records.length; const rebuilt = await sess.resetProject(ws); if (rebuilt !== before) throw new Error('reset gave ' + rebuilt + ' records of ' + before);
    W.undoLast(ws);
    // the status bar reads the memory of the application through the bridge, and self-citations run on the imported references
    const mem = await window.bibavizDesktop.memory(); if (!(mem.app > 0) || !document.querySelector('.statusbar .mem')) throw new Error('memory reading missing');
    const SC = await import('./js/data/selfcite.js'); const self = SC.annotateSelfCitations(ws);
    // a cleaning filter sets records aside, they are saved with the project and the filter can be taken away after reopening it
    const all = ws.records.length; const gone = ws.records.filter((r) => r.type !== 'article').map((r) => r.id);
    W.removeRecords(ws, gone, 'Solo los tipos documentales Artículo', 'Only the document types Article', 'types'); await sess.saveNow();
    const again = await io.loadProject(ws.dir); const fid = again.flags.cleaning[0]?.id; const aside = again._removed.get(fid)?.length || 0;
    if (!gone.length || aside !== gone.length || W.restoreRemoved(again, fid) !== gone.length || again.records.length !== all) throw new Error('records set aside by a filter did not come back after reopening');
    W.restoreRemoved(ws, ws.flags.cleaning[0].id); await sess.saveNow();
    if (await plat.fs.exists(plat.joinPath(ws.dir, 'data', 'removed.jsonl'))) throw new Error('removed.jsonl left behind with no filter');
    // the manual and the example travel with the application: the example opens with no connection, a chapter
    // is read through app:// and one of its clips plays and can be moved through (it is asked for by ranges)
    const X = await import('./js/ui/example.js'); const Mn = await import('./js/ui/manual.js'); const L0 = await import('./js/data/learn.js');
    setState({ screen: 'home', ws: null }); await pause(200); await X.openExample();
    if (state.ws?.records.length !== L0.EXAMPLE.records || !state.guide) throw new Error('the example did not open with its ' + L0.EXAMPLE.records + ' records and its walk');
    Mn.openManual('figures'); await pause(1200);
    const clip = document.querySelector('.man-fig video'); if (!document.querySelector('.man-body h1') || !clip) throw new Error('the chapter of the manual or its clip is missing');
    await new Promise((res, rej) => { if (clip.readyState >= 1) res(); else { clip.onloadedmetadata = res; clip.onerror = () => rej(new Error('the clip does not load: ' + (clip.error?.message || ''))); setTimeout(() => rej(new Error('the clip does not load')), 8000); } });
    const half = clip.duration / 2; clip.currentTime = half; await new Promise((res, rej) => { clip.onseeked = res; setTimeout(() => rej(new Error('the clip cannot be moved through')), 8000); });
    if (!(clip.duration > 5) || Math.abs(clip.currentTime - half) > 1) throw new Error('the clip lasts ' + clip.duration + ' s and is at ' + clip.currentTime);
    const manual = L0.CHAPTERS.length + ' chapters, clip of ' + Math.round(clip.duration) + ' s';
    return { manual, filter: aside + ' set aside and back', memMB: Math.round(mem.app / 1048576), self: self.self + ' of ' + self.total + ' citations', exported, records: ws.records.length, stats: { added: stats.added, mergedDoi: stats.mergedDoi, mergedTitle: stats.mergedTitle }, gender: g.stats.authors, saveMs, loadMs, reloaded: back.records.length, skipped: back.skippedLines, roundTrip: same, views: back.views.length, dir: ws.dir, desktop: !!window.bibavizDesktop };
  })()`;
  app.whenReady().then(async () => {
    await fs.mkdir(cfg.dir, { recursive: true }); await grant(cfg.dir);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 100 && !getWindow(); i++) await wait(100);
    const win = getWindow();
    win.webContents.once('did-finish-load', async () => {
      try {
        await wait(800);
        const result = await win.webContents.executeJavaScript(page, true);
        await wait(1800);
        if (cfg.shot) await fs.writeFile(cfg.shot, (await win.webContents.capturePage()).toPNG());
        console.log('SELFTEST_OK ' + JSON.stringify(result));
      } catch (e) { console.log('SELFTEST_FAIL ' + (e && e.stack || e)); }
      app.quit();
    });
  });
};
