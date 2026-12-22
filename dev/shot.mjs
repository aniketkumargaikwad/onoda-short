// Fast look-dev driver: bundles dev/<entry>.ts(x), opens it in headless Chrome on the GPU, saves PNG/JPG.
// node dev/shot.mjs <entry> <w> <h> <out> [query] [frames t1,t2,...]   (page exposes window.ready and window.at(t))
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import {spawn} from 'node:child_process'; import {globSync} from 'node:fs'; import esbuild from 'esbuild';
const [entry, W, H, out, query = '', times = ''] = process.argv.slice(2);
const root = path.resolve(import.meta.dirname, '..');
const LIMIT = +(process.env.LIMIT ?? 100) * 1000;
const src = ['ts', 'tsx'].map((e) => path.join(root, 'dev', `${entry}.${e}`)).find(fs.existsSync);
await esbuild.build({entryPoints: [src], bundle: true, outfile: path.join(root, 'dev/build', `${entry}.js`), logLevel: 'error', jsx: 'automatic', define: {'process.env.NODE_ENV': '"production"'}, loader: {'.json': 'json'}});
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.gltf': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.ttf': 'font/ttf'};
const srv = http.createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') { r.setHeader('content-type', 'text/html'); return r.end(`<style>@font-face{font-family:Anton;src:url(/public/fonts/Anton-Regular.ttf)}@font-face{font-family:Montserrat;font-weight:900;src:url(/public/fonts/Montserrat-Black.ttf)}body{margin:0;background:#000}</style><body><script src="/dev/build/${entry}.js"></script></body>`); } const f = path.join(root, p); if (!f.startsWith(root) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', mime[path.extname(f)] ?? 'application/octet-stream'); fs.createReadStream(f).pipe(r); });
await new Promise((s) => srv.listen(0, '127.0.0.1', s));
const exe = globSync('node_modules/.remotion/chrome-headless-shell/*/*/*/chrome-headless-shell*', {cwd: root}).find((f) => /shell(\.exe)?$/.test(f));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'shot-'));
const c = spawn(path.join(root, exe), [`--user-data-dir=${prof}`, '--remote-debugging-port=0', '--use-angle=' + (process.env.ANGLE ?? 'd3d11'), '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--hide-scrollbars', `--window-size=${W},${H}`, 'about:blank'], {stdio: ['ignore', 'ignore', 'pipe']});
const end = (code, msg) => { if (msg) console.log(msg); try { c.kill(); } catch {} srv.close(); setTimeout(() => { try { fs.rmSync(prof, {recursive: true, force: true}); } catch {} process.exit(code); }, 300); };
setTimeout(() => end(2, 'TIMEOUT'), LIMIT);
const ws = await new Promise((s) => { let b = ''; c.stderr.on('data', (d) => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) s(m[0]); }); });
const port = new URL(ws).port; const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
const s = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (s.onopen = r)); let id = 0; const wait = new Map();
s.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)?.(d.result ?? d.error); wait.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') console.log('ERR', d.params.exceptionDetails.exception?.description?.slice(0, 500)); else if (d.method === 'Runtime.consoleAPICalled' && /error|warn|log/.test(d.params.type)) { const t = d.params.args.map((a) => a.value ?? a.description).join(' '); if (!/Clock|PCFSoft/.test(t)) console.log(d.params.type, t.slice(0, 600)); } };
const cmd = (method, params = {}) => new Promise((r) => { wait.set(++id, r); s.send(JSON.stringify({id, method, params})); });
await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Emulation.setDeviceMetricsOverride', {width: +W, height: +H, deviceScaleFactor: 1, mobile: false});
await cmd('Page.navigate', {url: `http://127.0.0.1:${srv.address().port}/?${query}`});
const ev = async (e) => (await cmd('Runtime.evaluate', {expression: e, awaitPromise: true, returnByValue: true})).result?.value;
while (!(await ev('window.ready===true'))) await new Promise((r) => setTimeout(r, 100));
const list = times ? times.split(',') : [''];
for (const t of list) { const t0 = Date.now(); if (t !== '') await ev(`window.at(${t})`); const jpg = out.endsWith('jpg'); const q = await cmd('Page.captureScreenshot', {format: jpg ? 'jpeg' : 'png', ...(jpg ? {quality: 90} : {})}); const f = path.join(root, list.length > 1 ? out.replace(/(\.\w+)$/, `_${t}$1`) : out); fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, Buffer.from(q.data, 'base64')); console.log(path.basename(f), Date.now() - t0, 'ms'); }
end(0);
