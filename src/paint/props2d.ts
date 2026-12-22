// Hand-held props painted in the same ink style. Origin = the grip point.
import {C2, P, INK, brush, curve, ink, poly, rand, rgba, shade, smooth, volume} from './brush';

export type PropId = 'rifle' | 'paper' | 'photo' | 'book' | 'machete' | 'camera' | 'flag' | 'lantern' | 'binoculars' | 'magnifier' | 'phone' | 'cap' | 'sword' | 'stick' | 'candle' | 'ball' | 'mug';
const DISP = '"Anton","Impact",sans-serif';

const rr = (x: C2, X: number, Y: number, w: number, h: number, r: number) => { x.beginPath(); x.roundRect(X, Y, w, h, r); };
const box = (x: C2, X: number, Y: number, w: number, h: number, r: number, col: string, o: any = {}, lw = 3) => {
  const path = () => rr(x, X, Y, w, h, r);
  volume(x, path, {x: X, y: Y, w, h}, col, o);
  ink(x, path, lw);
};
const text = (x: C2, s: string, X: number, Y: number, size: number, col = '#2a1a1c', maxW = 999, align: CanvasTextAlign = 'center') => {
  x.font = `${size}px ${DISP}`;
  const w = x.measureText(s).width;
  x.save(); x.translate(X, Y); if (w > maxW) x.scale(maxW / w, 1);
  x.fillStyle = col; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(s, 0, 0); x.restore();
};
const scribble = (x: C2, X: number, Y: number, w: number, lines: number, gap: number, seed = 3) => {
  const r = rand(seed);
  for (let i = 0; i < lines; i++) {
    const L = w * (i === lines - 1 ? 0.55 : 0.86 + r() * 0.14);
    brush(x, [...Array(14)].map((_, k) => [X + (k / 13) * L, Y + i * gap + Math.sin(k * 2.1 + i * 3) * 0.8] as P), 0.8, 1.3, 0.6, 'rgba(50,36,70,0.75)');
  }
};
export const stampInk = (x: C2, s: string, X: number, Y: number, size: number, a: number, w: number) => {
  x.save(); x.translate(X, Y); x.rotate(a); x.globalAlpha = 0.92;
  x.strokeStyle = '#c4231f'; x.lineWidth = size * 0.12; rr(x, -w / 2, -size * 0.72, w, size * 1.44, size * 0.14); x.stroke();
  text(x, s, 0, size * 0.03, size, '#c4231f', w * 0.88); x.restore();
};

export const sheetSize = (k: string): [number, number] => (k === 'news' ? [92, 122] : k === 'letter' ? [56, 70] : k === 'env' ? [58, 38] : [66, 88]);
/** any paper; origin at its centre. Also used as a texture for flying sheets. */
export const drawPaper = (x: C2, a: {k: string; n?: number; bend?: number}, w: number, h: number, lw = 3.2) => {
  const b = (a.bend ?? 0.05) * w;
  const path = () => { x.beginPath(); x.moveTo(-w / 2, -h / 2 + b); x.quadraticCurveTo(0, -h / 2 - b, w / 2, -h / 2 + b * 0.5); x.lineTo(w / 2 - b * 0.4, h / 2 - b * 0.3); x.quadraticCurveTo(0, h / 2 - b * 1.6, -w / 2 + b * 0.3, h / 2); x.closePath(); };
  volume(x, path, {x: -w / 2, y: -h / 2 - 3, w, h: h + 6}, a.k === 'env' ? '#ecdcb4' : a.k === 'news' ? '#ece2c8' : '#f7edd2', {fabric: 'canvas', scale: 0.28, dark: 0.34, sheen: 0.3});
  x.save(); path(); x.clip();
  const n = a.n ?? 9, u = w / 66;
  if (a.k === 'orders') {
    text(x, 'ORDERS', 0, -h * 0.36, 13 * u); x.fillStyle = '#2a1a1c'; x.fillRect(-w * 0.4, -h * 0.25, w * 0.8, 1.3 * u);
    if (n >= 1) text(x, '1. NO SURRENDER', -w * 0.42, -h * 0.13, 9.4 * u, '#b3231d', w * 0.84, 'left');
    if (n >= 2) text(x, '2. NO DYING', -w * 0.42, h * 0.02, 9.4 * u, '#b3231d', w * 0.84, 'left');
    if (n >= 3) { text(x, 'WE WILL COME', -w * 0.42, h * 0.18, 8.4 * u, '#2a1a1c', w * 0.84, 'left'); text(x, 'BACK FOR YOU', -w * 0.42, h * 0.3, 8.4 * u, '#2a1a1c', w * 0.84, 'left'); }
    x.strokeStyle = '#b3231d'; x.lineWidth = 1.4 * u; x.beginPath(); x.arc(w * 0.32, h * 0.4, 5 * u, 0, 7); x.stroke();
  } else if (a.k === 'leaflet') {
    x.fillStyle = '#b3231d'; x.fillRect(-w / 2, -h * 0.5, w, h * 0.15); text(x, 'NOTICE', 0, -h * 0.41, 8 * u, '#fff6df');
    text(x, 'THE WAR', 0, -h * 0.19, 17 * u, '#2a1a1c', w * 0.88); text(x, 'IS OVER', 0, h * 0.05, 17 * u, '#b3231d', w * 0.88);
    x.fillStyle = '#2a1a1c'; x.fillRect(-w * 0.38, h * 0.19, w * 0.76, 1.2 * u); text(x, 'COME HOME', 0, h * 0.32, 10 * u, '#2a1a1c', w * 0.8);
  } else if (a.k === 'final') {
    text(x, 'ORDER', 0, -h * 0.36, 14 * u); x.fillStyle = '#2a1a1c'; x.fillRect(-w * 0.4, -h * 0.25, w * 0.8, 1.3 * u);
    text(x, 'STOP ALL', 0, -h * 0.12, 12 * u, '#2a1a1c', w * 0.85); text(x, 'FIGHTING', 0, h * 0.04, 12 * u, '#2a1a1c', w * 0.85); scribble(x, -w * 0.36, h * 0.18, w * 0.7, 2, 5 * u, 5);
    if (n >= 1) stampInk(x, 'MISSION OVER', 0, h * 0.28, 9.6 * u, -0.2, w * 0.86);
  } else if (a.k === 'list') {
    for (let i = 0; i < 7; i++) { x.fillStyle = 'rgba(70,120,190,0.4)'; x.fillRect(-w / 2, -h * 0.22 + i * h * 0.105, w, 0.8 * u); }
    x.fillStyle = 'rgba(200,60,60,0.5)'; x.fillRect(-w * 0.36, -h / 2, 0.9 * u, h);
    text(x, 'TO FIND', 4 * u, -h * 0.36, 12 * u);
    ['ONODA', 'PANDA', 'YETI'].forEach((s, i) => { if (n > i) { text(x, `${i + 1}.  ${s}`, -w * 0.3, -h * 0.13 + i * h * 0.2, 12.5 * u, i ? '#23427c' : '#b3231d', w * 0.74, 'left'); } });
  } else if (a.k === 'news') {
    text(x, 'THE EVENING NEWS', 0, -h * 0.43, 8.5 * u, '#2a1a1c', w * 0.86); x.fillStyle = '#2a1a1c'; x.fillRect(-w * 0.45, -h * 0.385, w * 0.9, 1.1 * u);
    text(x, 'JAPAN', 0, -h * 0.26, 24 * u, '#2a1a1c', w * 0.86); text(x, 'SURRENDERS', 0, -h * 0.08, 17 * u, '#2a1a1c', w * 0.88); text(x, 'THE WAR IS OVER', 0, h * 0.05, 9 * u, '#b3231d', w * 0.86);
    [-0.44, 0.03].forEach((q, i) => scribble(x, w * q, h * 0.16, w * 0.4, 9, 4.2 * u, 5 + i));
  } else if (a.k === 'letter') { scribble(x, -w * 0.38, -h * 0.34, w * 0.76, 7, 7.2, a.n ?? 4); }
  else if (a.k === 'env') { brush(x, curve([[-w / 2, -h / 2], [0, h * 0.24], [w / 2, -h / 2]]), 2, 2.4, 2, 'rgba(80,50,60,0.7)'); x.fillStyle = '#b3231d'; x.beginPath(); x.arc(0, h * 0.02, 5, 0, 7); x.fill(); }
  x.restore();
  ink(x, path, lw);
};

/** the family photo: his parents and brother, painted like the cast */
export const drawPhoto = (x: C2, w: number, h: number) => {
  const path = () => rr(x, -w / 2, -h / 2, w, h, 2.5);
  volume(x, path, {x: -w / 2, y: -h / 2, w, h}, '#f5efe0', {dark: 0.3, sheen: 0.4});
  const X = -w * 0.42, Y = -h * 0.42, W = w * 0.84, H = h * 0.68;
  x.save(); rr(x, X, Y, W, H, 1.5); x.clip();
  const g = x.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, '#d8b886'); g.addColorStop(1, '#8a6748'); x.fillStyle = g; x.fillRect(X, Y, W, H);
  x.fillStyle = 'rgba(80,46,40,0.5)'; x.fillRect(X, Y + H * 0.16, W, H * 0.05); [0.1, 0.5, 0.9].forEach((q) => x.fillRect(X + W * q - 2, Y, 4, H));
  [[-0.25, 1, '#4d3b46'], [0.05, 0.94, '#8a4350'], [0.29, 0.74, '#5b6a54']].forEach(([q, s, c], i) => {
    const px = w * (q as number), k = (s as number) * w * 0.0054, by = Y + H;
    x.save(); x.translate(px, by); x.scale(k, k);
    const body = () => smooth(x, [[0, -46], [18, -40], [25, -12], [27, 6], [-27, 6], [-25, -12], [-18, -40]]);
    volume(x, body, {x: -27, y: -46, w: 54, h: 52}, c as string, {fabric: 'wool', scale: 0.3}); ink(x, body, 3.4);
    brush(x, curve([[-9, -42], [0, -26], [9, -42]]), 2, 3, 2, '#f3e6cc');
    const hd = () => { x.beginPath(); x.ellipse(0, -76, 32, 31, 0, 0, 7); };
    volume(x, hd, {x: -32, y: -107, w: 64, h: 62}, '#fbf4e8', {dark: 0.3}); ink(x, hd, 3.6);
    x.fillStyle = INK; x.beginPath();
    if (i === 1) { x.ellipse(0, -92, 32, 17, 0, Math.PI, 0); x.arc(0, -110, 10, 0, 7); } else { x.moveTo(-31, -84); x.quadraticCurveTo(0, -122, 31, -84); x.quadraticCurveTo(6, -96, -31, -84); }
    x.fill();
    [-11, 11].forEach((e) => { brush(x, curve([[e - 6, -74], [e, -80], [e + 6, -74]]), 1.6, 3, 1.6); }); brush(x, curve([[-9, -63], [0, -55], [9, -63]]), 1.6, 3, 1.6);
    x.restore();
  });
  x.restore();
  ink(x, () => rr(x, X, Y, W, H, 1.5), 1.8); ink(x, path, 3.2);
  text(x, 'HOME, 1944', 0, h * 0.375, w * 0.12, '#3a2a30', w * 0.7);
};

const rifle = (x: C2, a: any) => {
  // muzzle towards +x; grip at origin
  const wood = () => { x.beginPath(); x.moveTo(-58, 5); x.lineTo(-57, 21); x.quadraticCurveTo(-34, 14, -18, 9); x.quadraticCurveTo(-8, 13, -4, 8); x.lineTo(56, 6); x.lineTo(58, -2); x.lineTo(-6, -4); x.quadraticCurveTo(-26, -2, -58, 5); x.closePath(); };
  brush(x, curve([[-42, 14], [2, 36], [44, 7]]), 2.4, 3, 2.4, '#4a3018');
  brush(x, [[50, -2.5], [95, -3.5]], 6.4, 6, 5.6); brush(x, [[52, -4], [94, -4.6]], 1.2, 1.6, 1, '#8b8798');
  volume(x, wood, {x: -58, y: -5, w: 118, h: 26}, '#9a5a2b', {fabric: 'wool', scale: 0.3, dark: 0.5, sheen: 0.7});
  brush(x, curve([[-50, 11], [-30, 6], [-14, 3]]), 0.5, 1.3, 0.5, 'rgba(60,20,20,0.5)'); brush(x, curve([[0, 2], [26, 1], [50, 1.4]]), 0.5, 1.2, 0.5, 'rgba(60,20,20,0.5)');
  ink(x, wood, 3.4);
  box(x, -9, -8.5, 30, 6.4, 2, '#55525f', {sheen: 0.9}, 2.4);
  const bolt = (a?.bolt ?? 0) * 9; brush(x, curve([[8 - bolt, -5], [10 - bolt, 1], [9 - bolt, 6]]), 2.8, 2.6, 2.6); x.fillStyle = INK; x.beginPath(); x.arc(9 - bolt, 6.6, 2.9, 0, 7); x.fill();
  [34, 52].forEach((q) => box(x, q, -6.5, 4, 14, 1, '#6b6673', {}, 1.8)); brush(x, [[91, -4], [91, -9]], 2.4, 2.2, 2);
  brush(x, curve([[-3, 8], [3, 15], [10, 8]]), 1.8, 2, 1.8);
  if (a?.flash > 0) { x.save(); x.translate(100, -4); x.scale(a.flash, a.flash); const r = rand(3); const st = (R: number, c: string) => { poly(x, [...Array(18)].map((_, i) => { const q = (i / 18) * Math.PI * 2, d = (i % 2 ? 0.42 : 1) * R * (0.75 + r() * 0.5); return [Math.cos(q) * d * 1.5 + R * 0.7, Math.sin(q) * d] as P; })); x.fillStyle = c; x.fill(); }; st(27, '#ff8a1f'); st(19, '#ffd84a'); st(10, '#fffbe4'); x.restore(); }
};

export const drawProp = (x: C2, id: PropId, a: any, t: number) => {
  if (id === 'rifle') rifle(x, a);
  else if (id === 'paper') { const [w, h] = sheetSize(a.k); x.translate(0, -h * 0.47); drawPaper(x, a, w, h); }
  else if (id === 'photo') { x.translate(0, -35); drawPhoto(x, 62, 74); }
  else if (id === 'book') {
    const cover = () => rr(x, -46, -29, 92, 58, 4); volume(x, cover, {x: -46, y: -29, w: 92, h: 58}, '#8d2f2c', {fabric: 'canvas'}); ink(x, cover, 4);
    [-1, 1].forEach((s) => { const pg = () => { x.beginPath(); x.moveTo(0, -20); x.quadraticCurveTo(s * 20, -33, s * 41, -25); x.lineTo(s * 41, 24); x.quadraticCurveTo(s * 20, 16, 0, 26); x.closePath(); }; volume(x, pg, {x: s < 0 ? -41 : 0, y: -33, w: 41, h: 60}, '#f8eed4', {dark: 0.3}); x.save(); pg(); x.clip(); scribble(x, s < 0 ? -35 : 7, -16, 27, 6, 6.4, 5 + s); x.restore(); ink(x, pg, 2.8); });
    const f = a?.flip ?? 0; if (f > 0 && f < 1) { const q = Math.cos(f * Math.PI); const pg = () => { x.beginPath(); x.moveTo(0, -20); x.quadraticCurveTo(q * 22, -36 - 14 * Math.sin(f * 3.14), q * 41, -27 - 10 * Math.sin(f * 3.14)); x.lineTo(q * 41, 22); x.quadraticCurveTo(q * 20, 14, 0, 26); x.closePath(); }; x.fillStyle = '#fff8e4'; pg(); x.fill(); ink(x, pg, 2.8); }
  } else if (id === 'machete') { const bl = () => { x.beginPath(); x.moveTo(8, -5); x.lineTo(70, -9); x.quadraticCurveTo(86, -4, 78, 8); x.lineTo(8, 5); x.closePath(); }; volume(x, bl, {x: 8, y: -9, w: 76, h: 17}, '#a9adb8', {sheen: 1}); ink(x, bl, 3.2); box(x, -16, -5, 26, 10, 3, '#6d4024', {}, 3); }
  else if (id === 'sword') { brush(x, curve([[0, 0], [38, 2], [74, 12]]), 7.5, 7, 5); brush(x, curve([[6, -1], [38, 0.6], [70, 10]]), 0.8, 1.8, 0.8, '#7f6a4c'); box(x, -22, -4, 22, 8, 3, '#7a5a34', {fabric: 'rib', scale: 0.2}, 2.6); box(x, -2, -7, 4, 14, 1.5, '#d5a53c', {sheen: 1}, 2.2); }
  else if (id === 'camera') { box(x, -23, -15, 46, 31, 5, '#3c3a45', {fabric: 'leather', scale: 0.3}); box(x, -23, -15, 46, 9, 3, '#b9b6bf', {sheen: 1}, 2.6); x.fillStyle = INK; x.beginPath(); x.arc(0, 3, 12.4, 0, 7); x.fill(); x.fillStyle = '#58667f'; x.beginPath(); x.arc(0, 3, 8.4, 0, 7); x.fill(); x.fillStyle = '#cfe6ff'; x.beginPath(); x.arc(-3, 0, 2.8, 0, 7); x.fill(); box(x, -8, -22, 16, 8, 2, '#d9d6de', {}, 2.4); }
  else if (id === 'flag') { brush(x, [[0, 16], [0, -58]], 4.4, 4.2, 4, '#5a3a20'); const wv = (i: number) => Math.sin(t * 7 - i * 1.5) * (1.4 + i * 1.5); const fl = () => { x.beginPath(); x.moveTo(1, -58); for (let i = 1; i <= 4; i++) x.lineTo(i * 12, -58 + wv(i)); x.lineTo(46, -28 + wv(4)); for (let i = 3; i >= 0; i--) x.lineTo(i * 12, -25 + wv(i)); x.closePath(); }; volume(x, fl, {x: 0, y: -62, w: 50, h: 40}, '#fbf8f0', {fabric: 'canvas', dark: 0.4}); ink(x, fl, 3.2); }
  else if (id === 'lantern') { brush(x, curve([[-9, 12], [0, -5], [9, 12]]), 2, 2.4, 2); box(x, -12, 12, 24, 6, 2, '#6b5a3a', {}, 2.4); const gl = () => rr(x, -10.5, 18, 21, 25, 6); x.fillStyle = '#ffc75a'; gl(); x.fill(); const g = x.createRadialGradient(0, 31, 1, 0, 31, 14); g.addColorStop(0, '#fffbe0'); g.addColorStop(0.5, '#ffdc7a'); g.addColorStop(1, 'rgba(255,150,40,0.2)'); x.fillStyle = g; gl(); x.fill(); ink(x, gl, 3); box(x, -13, 43, 26, 8, 2.5, '#6b5a3a', {}, 2.6); }
  else if (id === 'binoculars') { [-1, 1].forEach((s) => box(x, s * 12 - 9, -12, 18, 27, 5, '#403c46', {fabric: 'leather', scale: 0.25, sheen: 0.9}, 3)); [-1, 1].forEach((s) => { x.fillStyle = '#5d7ea6'; x.beginPath(); x.arc(s * 12, 1, 7, 0, 7); x.fill(); x.lineWidth = 2.6; x.strokeStyle = INK; x.stroke(); x.fillStyle = '#e5f4ff'; x.beginPath(); x.arc(s * 12 - 2.5, -2, 2.2, 0, 7); x.fill(); }); }
  else if (id === 'magnifier') { brush(x, [[0, 0], [15, -17]], 6.4, 6, 5, '#6d4024'); x.fillStyle = 'rgba(190,228,246,0.45)'; x.beginPath(); x.arc(27, -31, 18, 0, 7); x.fill(); x.lineWidth = 4.6; x.strokeStyle = INK; x.stroke(); x.lineWidth = 1.6; x.strokeStyle = '#d5a53c'; x.stroke(); brush(x, curve([[17, -37], [21, -44], [29, -45]]), 1, 2.6, 1, '#fff'); }
  else if (id === 'phone') { const ph = () => { x.beginPath(); x.moveTo(-25, 8); x.quadraticCurveTo(0, -17, 25, 8); x.lineTo(15, 13); x.quadraticCurveTo(0, -2, -15, 13); x.closePath(); }; volume(x, ph, {x: -25, y: -10, w: 50, h: 24}, '#332d38', {sheen: 1}); ink(x, ph, 3.4); }
  else if (id === 'cap') { const cp = () => { x.beginPath(); x.moveTo(-26, 6); x.quadraticCurveTo(-24, -18, 2, -18); x.quadraticCurveTo(26, -16, 26, 5); x.lineTo(40, 11); x.lineTo(14, 12); x.closePath(); }; volume(x, cp, {x: -26, y: -18, w: 66, h: 30}, '#8a7a45', {fabric: 'wool'}); ink(x, cp, 3.6); }
  else if (id === 'stick') brush(x, [[-30, 6], [34, -6]], 5, 5.4, 3.4, '#6d4024');
  else if (id === 'candle') { box(x, -5, -22, 10, 24, 2, '#f6ecd0', {}, 2.4); const fk = 1 + Math.sin(t * 23) * 0.12; x.save(); x.translate(0, -24); x.scale(1, fk); const fl = (s: number, c: string) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, -18 * s); x.quadraticCurveTo(8 * s, -5 * s, 0, 0); x.quadraticCurveTo(-8 * s, -5 * s, 0, -18 * s); x.fill(); }; fl(1.15, '#ff8d24'); fl(0.75, '#ffe07a'); x.restore(); }
  else if (id === 'ball') { const b = () => smooth(x, [[0, -11], [8, -8], [11, 1], [6, 10], [-4, 10], [-11, 4], [-9, -7]]); volume(x, b, {x: -11, y: -11, w: 22, h: 22}, '#f7edd2', {dark: 0.5}); ink(x, b, 3); brush(x, [[-5, -4], [1, 1], [6, -3]], 0.7, 1.3, 0.7, 'rgba(60,40,60,0.7)'); brush(x, [[-3, 6], [1, 1]], 0.7, 1.2, 0.7, 'rgba(60,40,60,0.7)'); }
  else if (id === 'mug') { box(x, -9, -11, 18, 21, 4, '#d8dfe2', {sheen: 0.9}, 3); brush(x, curve([[9, -6], [18, -1], [9, 6]]), 2.6, 3, 2.6); }
};
export {rgba, shade};
