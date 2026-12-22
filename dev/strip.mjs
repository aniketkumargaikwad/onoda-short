// node dev/strip.mjs <scene> <from> <to> [step]  -> out/dev/strip_<scene>.jpg : motion review sheet
import {execFileSync} from 'node:child_process'; import fs from 'node:fs';
const [s, a, b, st = '0.25'] = process.argv.slice(2); const t = []; for (let x = +a; x < +b - 0.02; x += +st) t.push(x.toFixed(2)); if (t.length < 2) t.push((+a + 0.05).toFixed(2));
const d = `out/dev/st_${s}`; fs.rmSync(d, {recursive: true, force: true});
const o = execFileSync('node', ['dev/shot.mjs', 'film', '324', '576', `${d}/f.jpg`, `s=${s}&scale=0.3`, t.join(',')], {env: {...process.env, LIMIT: '80'}}).toString(); const e = o.split('\n').filter((l) => /error|ERR|warn/i.test(l)); if (e.length) console.log(s, e.slice(0, 3).join('\n'));
execFileSync('node', ['dev/grid.mjs', `out/dev/strip_${s}.jpg`, '9', '216', ...t.map((x) => `${d}/f_${x}.jpg`)]); console.log(s, t.length, 'frames');
