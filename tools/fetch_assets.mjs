// Downloads the CC0 scenery used by the film from Poly Haven (https://polyhaven.com/license).
// Safe to re-run: files that already exist are skipped. Used locally and by GitHub Actions.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/assets');
const list = JSON.parse(fs.readFileSync(new URL('./assets.json', import.meta.url), 'utf8'));
const jobs = [];
const add = (url, dest, size) => jobs.push({url, dest: path.join(OUT, dest), size});
const api = async (id) => {
  for (let k = 0; k < 4; k++) {
    const r = await fetch(`https://api.polyhaven.com/files/${id}`, {headers: {'User-Agent': 'cartoon-short-renderer'}}).catch(() => null);
    if (r?.ok) return r.json();
    if (r?.status === 404) return null;
    await new Promise((s) => setTimeout(s, 800 * (k + 1)));
  }
  return null;
};
const missing = [];
await Promise.all([
  ...list.models.map(async (id) => {
    const all = await api(id);
    const f = all?.gltf?.['1k']?.gltf;
    if (!f) return missing.push(id);
    add(f.url, `models/${id}/${id}.gltf`, f.size);
    const al = all.Alpha?.['1k']?.jpg; // leaf cut-out mask
    if (al) add(al.url, `models/${id}/alpha.jpg`, al.size);
    for (const [rel, inc] of Object.entries(f.include)) add(inc.url, `models/${id}/${rel}`, inc.size);
  }),
  ...list.textures.map(async (id) => {
    const f = await api(id);
    if (!f?.Diffuse) return missing.push(id);
    const res = list.tex2k.includes(id) ? '2k' : '1k';
    add(f.Diffuse[res].jpg.url, `tex/${id}_diff.jpg`, f.Diffuse[res].jpg.size);
    if (f.nor_gl) add(f.nor_gl['1k'].jpg.url, `tex/${id}_nor.jpg`, f.nor_gl['1k'].jpg.size);
    if (f.Rough) add(f.Rough['1k'].jpg.url, `tex/${id}_rough.jpg`, f.Rough['1k'].jpg.size);
  }),
  ...list.hdris.map(async (id) => {
    const f = await api(id);
    if (!f?.hdri) return missing.push(id);
    add(f.hdri['1k'].hdr.url, `hdri/${id}.hdr`, f.hdri['1k'].hdr.size);
  }),
]);
const todo = jobs.filter((j) => !(fs.existsSync(j.dest) && fs.statSync(j.dest).size === j.size));
console.log(`${jobs.length} files, ${todo.length} to download, ${(todo.reduce((a, j) => a + j.size, 0) / 1e6).toFixed(0)} MB; missing ids: ${missing.join(', ') || 'none'}`);
let i = 0, bad = 0;
await Promise.all([...Array(16)].map(async () => {
  while (i < todo.length) {
    const j = todo[i++];
    fs.mkdirSync(path.dirname(j.dest), {recursive: true});
    let ok = false;
    for (let k = 0; k < 4 && !ok; k++) {
      try {
        const r = await fetch(j.url, {headers: {'User-Agent': 'cartoon-short-renderer'}});
        if (!r.ok) throw new Error(r.status);
        const b = Buffer.from(await r.arrayBuffer());
        if (b.length !== j.size) throw new Error('size');
        fs.writeFileSync(j.dest, b);
        ok = true;
      } catch (e) { await new Promise((s) => setTimeout(s, 700 * (k + 1))); }
    }
    if (!ok) { bad++; console.log('FAILED', j.url); }
  }
}));
console.log(bad ? `${bad} failed` : 'all assets ready');
process.exit(bad ? 1 : 0);
