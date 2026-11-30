// Locating institutions on the map with open services, from most to least reliable:
//   1. OpenAlex, for records that already carry ROR identifiers (exact match by name);
//   2. ROR affiliation matching (ror.org), which resolves a name to a research organisation;
//   3. OpenStreetMap Nominatim, a general place search, only if the user asks for it.
// Only institution names and ROR identifiers are sent. Nothing about the user.
import { getJson } from '../core/platform.js';
import { fold, sleep } from '../core/util.js';
import { institutionsByRor } from './openalex-api.js';

const nk = (s) => fold(s).replace(/[^a-z0-9]+/g, ' ').trim();

async function rorMatch(name) {
  const url = 'https://api.ror.org/v2/organizations?affiliation=' + encodeURIComponent(name);
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await getJson(url);
      const hit = (res.items || []).find((i) => i.chosen) || null;
      const loc = hit?.organization?.locations?.[0]?.geonames_details;
      if (!loc || loc.lat == null) return null;
      const label = hit.organization.names?.find((n) => n.types?.includes('ror_display'))?.value || hit.organization.names?.[0]?.value || name;
      return { lat: loc.lat, lng: loc.lng, cc: loc.country_code || '', src: 'ror', label: `${label} | ${loc.name || ''}`, ror: (hit.organization.id || '').replace('https://ror.org/', '') };
    } catch (e) {
      if (/429|50\d/.test(String(e.message))) { await sleep(4000 * (attempt + 1)); continue; }
      return null;
    }
  }
  return null;
}
async function osmSearch(name) {
  try {
    const res = await getJson('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&q=' + encodeURIComponent(name));
    const hit = res?.[0]; if (!hit) return null;
    return { lat: +hit.lat, lng: +hit.lon, cc: (hit.address?.country_code || '').toUpperCase(), src: 'osm', label: hit.display_name };
  } catch { return null; }
}

/**
 * Geocodes institution names. Returns { name: { lat, lng, cc, src, label } } for those found.
 * onProgress(done, total, stage).
 */
export async function geocodeInstitutions(ws, names, { useOsm = false, onProgress, isCancelled } = {}) {
  const out = {}; const pending = new Map(names.map((n) => [nk(n), n])); const total = names.length;
  const report = (stage) => onProgress?.(total - pending.size, total, stage);
  // 1. OpenAlex institutions for the ROR ids present in the records
  const rors = [...new Set(ws.records.flatMap((r) => r.x?.ror || []))];
  if (rors.length) {
    report('openalex');
    try {
      const insts = await institutionsByRor(rors, { isCancelled });
      for (const inst of insts.values()) {
        const k = nk(inst.display_name || ''); const name = pending.get(k);
        if (name && inst.geo?.latitude != null) { out[name] = { lat: inst.geo.latitude, lng: inst.geo.longitude, cc: inst.country_code || inst.geo.country_code || '', src: 'openalex', label: `${inst.display_name} | ${inst.geo.city || ''}` }; pending.delete(k); }
      }
    } catch { /* continue with the other services */ }
  }
  // 2. ROR affiliation matching
  for (const [k, name] of [...pending]) {
    if (isCancelled?.()) return out;
    report('ror');
    const hit = await rorMatch(name);
    if (hit) { out[name] = hit; pending.delete(k); }
    await sleep(260);
  }
  // 3. OpenStreetMap (one request per second, as its usage policy requires)
  if (useOsm) {
    for (const [k, name] of [...pending]) {
      if (isCancelled?.()) return out;
      report('osm');
      const hit = await osmSearch(name);
      if (hit) { out[name] = hit; pending.delete(k); }
      await sleep(1100);
    }
  }
  report('done');
  return out;
}
