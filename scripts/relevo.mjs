#!/usr/bin/env node
// Handoff between the two computers that share this folder through OneDrive.
//
//   node scripts/relevo.mjs cerrar   writes .relevo.json with what this computer leaves behind
//   node scripts/relevo.mjs abrir    checks that this computer sees exactly that
//
// .relevo.json is ignored by Git and travels only through OneDrive. Finding it here with a state that
// matches .git (also carried by OneDrive) and GitHub (reached over the network) means the folder has
// finished synchronising. When they disagree, nothing should be edited yet.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = join(ROOT, '.relevo.json');
const SYSTEM = { darwin: 'Mac', win32: 'Windows', linux: 'Linux' }[process.platform] || process.platform;

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).replace(/\s+$/, '');
const tryGit = (...args) => { try { return git(...args); } catch { return null; } };
const two = (n) => String(n).padStart(2, '0');
const when = (d) => { d = new Date(d); return `${two(d.getDate())}-${two(d.getMonth() + 1)}-${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}`; };
const short = (hash) => (hash || '').slice(0, 7);

/** Files that differ from the last commit, with a hash of their content so the other computer can compare. */
function pending() {
  const out = [];
  const parts = git('status', '--porcelain=v1', '-z', '-uall').split('\0').filter(Boolean);
  for (let i = 0; i < parts.length; i++) {
    const state = parts[i].slice(0, 2), path = parts[i].slice(3);
    if (state[0] === 'R' || state[0] === 'C') i++; // the next field is the path it was renamed from
    const full = join(ROOT, path);
    const here = existsSync(full) && statSync(full).isFile();
    out.push({ path, state: state.trim(), hash: here ? createHash('sha256').update(readFileSync(full)).digest('hex') : null, modified: here ? statSync(full).mtime.toISOString() : null });
  }
  return out.sort((a, b) => (a.path < b.path ? -1 : 1));
}

function snapshot() {
  const fetched = tryGit('fetch', '--quiet', 'origin') !== null;
  return {
    commit: git('rev-parse', 'HEAD'),
    subject: git('log', '-1', '--format=%s'),
    commitDate: git('log', '-1', '--format=%cI'),
    branches: git('for-each-ref', '--format=%(refname:short)', 'refs/heads').split('\n').filter(Boolean),
    remote: tryGit('rev-parse', 'origin/main'),
    fetched,
    pending: pending(),
  };
}

function cerrar() {
  const now = snapshot();
  const data = { version: 1, system: SYSTEM, computer: hostname(), date: new Date().toISOString(), ...now };
  writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');
  console.log(`Relevo escrito en ${SYSTEM} el ${when(data.date)}.`);
  console.log(`  Último commit   ${short(now.commit)}  ${when(now.commitDate)}  ${now.subject}`);
  const notes = [];
  if (!now.fetched) notes.push('No se ha podido consultar GitHub, así que no consta si está subido.');
  else if (now.remote !== now.commit) notes.push('El último commit NO está en GitHub. Falta git push.');
  if (now.pending.length) notes.push(`Quedan ${now.pending.length} archivos sin guardar en un commit. Viajarán solo por OneDrive.`);
  if (now.branches.join() !== 'main') notes.push(`Hay ramas locales además de main (${now.branches.join(', ')}).`);
  if (notes.length) notes.forEach((n) => console.log('  Atención. ' + n));
  else console.log('  Todo guardado y subido a GitHub.');
  console.log('Deja que OneDrive termine de sincronizar antes de apagar.');
}

function abrir() {
  if (!existsSync(FILE)) {
    console.log('No hay relevo en esta carpeta. Toca la comprobación manual, con la hora del último cambio.');
    lastChange(snapshot());
    process.exit(2);
  }
  const left = JSON.parse(readFileSync(FILE, 'utf8'));
  const now = snapshot();
  const problems = [], notes = [];
  console.log(`Relevo escrito en ${left.system} (${left.computer}) el ${when(left.date)}.`);
  if (left.computer === hostname()) notes.push('El último cierre se hizo en este mismo equipo. Si después se trabajó en el otro, allí no se cerró la sesión.');

  if (now.commit !== left.commit) {
    const known = tryGit('cat-file', '-e', left.commit + '^{commit}') !== null;
    const ahead = known && tryGit('merge-base', '--is-ancestor', left.commit, now.commit) !== null;
    if (!known) problems.push(`Esta carpeta no tiene el commit ${short(left.commit)} del relevo. OneDrive no ha terminado con .git.`);
    else if (ahead) problems.push(`Hay commits posteriores al relevo, así que se trabajó sin cerrar la sesión.\n${git('log', '--format=      %h  %cd  %s', '--date=format:%d-%m-%Y %H:%M', left.commit + '..' + now.commit)}`);
    else problems.push(`El commit de esta carpeta (${short(now.commit)}) va por detrás o por otro camino que el del relevo (${short(left.commit)}).`);
  }
  if (!now.fetched) notes.push('No se ha podido consultar GitHub.');
  else if (now.remote !== now.commit) problems.push(`GitHub está en ${short(now.remote)} y esta carpeta en ${short(now.commit)}.`);
  if (now.branches.join() !== 'main') problems.push(`Hay ramas locales además de main (${now.branches.join(', ')}), quizá copias en conflicto de OneDrive.`);

  const before = new Map(left.pending.map((p) => [p.path, p])), after = new Map(now.pending.map((p) => [p.path, p]));
  for (const [path, p] of before) {
    if (!after.has(path)) problems.push(`Falta el cambio sin guardar de ${path}.`);
    else if (after.get(path).hash !== p.hash) problems.push(`${path} no tiene el mismo contenido que al cerrar.`);
  }
  for (const path of after.keys()) if (!before.has(path)) problems.push(`${path} está cambiado aquí y no lo estaba al cerrar.`);

  lastChange(now);
  notes.forEach((n) => console.log('  Nota. ' + n));
  if (problems.length) {
    console.log('NO COINCIDE con lo que dejó el otro equipo.');
    problems.forEach((p) => console.log('  - ' + p));
    console.log('No se edita nada hasta aclararlo. Lo habitual es que OneDrive no haya terminado.');
    process.exit(1);
  }
  console.log(`COINCIDE. Esta carpeta está como se dejó${left.pending.length ? `, con sus ${left.pending.length} archivos sin guardar` : ''}.`);
}

/** The moment of the last change, which the author confirms when there is nothing else to compare with. */
function lastChange(now) {
  console.log(`  Último commit   ${short(now.commit)}  ${when(now.commitDate)}  ${now.subject}`);
  const touched = now.pending.filter((p) => p.modified).sort((a, b) => (a.modified < b.modified ? 1 : -1))[0];
  console.log(touched ? `  Sin guardar     ${now.pending.length} archivos, el último ${touched.path} a las ${when(touched.modified)}` : '  Sin guardar     nada');
}

const command = process.argv[2];
if (command === 'cerrar') cerrar();
else if (command === 'abrir') abrir();
else { console.error('uso: node scripts/relevo.mjs [cerrar|abrir]'); process.exit(64); }
