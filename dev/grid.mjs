// node dev/grid.mjs out.jpg cols thumbW file...   (contact grid)
import {execFileSync} from 'node:child_process';
const [out, cols, w, ...f] = process.argv.slice(2); const n = f.length, c = +cols, h = Math.round((+w * 16) / 9);
const fc = f.map((_, i) => `[${i}]scale=${w}:${h}[v${i}]`).join(';') + ';' + f.map((_, i) => `[v${i}]`).join('') + `xstack=inputs=${n}:fill=black:layout=` + f.map((_, i) => `${(i % c) * +w}_${Math.floor(i / c) * h}`).join('|');
execFileSync('ffmpeg', ['-y', '-v', 'error', ...f.flatMap((x) => ['-i', x]), '-filter_complex', fc, '-frames:v', '1', '-q:v', '3', out], {stdio: 'inherit'});
