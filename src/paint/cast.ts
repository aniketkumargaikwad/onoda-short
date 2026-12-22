// The cast. Every role has its own silhouette, face, clothes and baggage.
import {C2, P, INK, brush, curve, ink, poly, rand, rgba, shade, smooth, volume} from './brush';
import type {B, Figure, HeadLayer, Layer} from './figure';

// ---------- tailor's tools (body frame: x centre 0, y from b.t (top) to 0 (hem)) ----------
const Y = (b: B, k: number) => b.t + b.h * k;
const seam = (x: C2, pts: P[], a = 0.6, w = 1.7) => brush(x, pts, w * 0.5, w, w * 0.4, `rgba(34,16,30,${a})`);
const stitch = (x: C2, a: P, c: P, n = 6, col = 'rgba(255,240,205,0.6)') => { for (let i = 0; i < n; i++) { const k = i / n, q = (i + 0.55) / n; brush(x, [[a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k], [a[0] + (c[0] - a[0]) * q, a[1] + (c[1] - a[1]) * q]], 1, 1.1, 1, col); } };
const button = (x: C2, X: number, y: number, r = 2.7, c = '#d9b04a') => { x.fillStyle = INK; x.beginPath(); x.arc(X, y, r + 1.2, 0, 7); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(X, y, r, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,0.85)'; x.beginPath(); x.arc(X - r * 0.35, y - r * 0.4, r * 0.34, 0, 7); x.fill(); };
const panel = (x: C2, pts: P[], col: string, o: any = {}, lw = 2.2, round = false) => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const path = () => (round ? smooth(x, pts) : poly(x, pts));
  const bb = {x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys)};
  volume(x, path, bb, col, {dark: 0.4, sheen: 0.35, ...o});
  if (lw) ink(x, path, lw);
};
const pocket = (x: C2, X: number, y: number, w: number, h: number, col: string, fab: any = 'wool') => {
  panel(x, [[X - w / 2, y], [X + w / 2, y], [X + w / 2, y + h], [X, y + h + 2], [X - w / 2, y + h]], shade(col, -0.05), {fabric: fab}, 1.8);
  panel(x, [[X - w / 2 - 1, y - 1], [X + w / 2 + 1, y - 1], [X + w / 2, y + h * 0.34], [X, y + h * 0.48], [X - w / 2, y + h * 0.34]], shade(col, 0.06), {fabric: fab}, 1.8);
  button(x, X, y + h * 0.28, 1.6);
};
const creases = (x: C2, b: B, seed: number, a = 0.34) => { const r = rand(seed); for (let i = 0; i < 9; i++) { const s = r() > 0.5 ? 1 : -1, k = 0.35 + r() * 0.6, X = s * b.w(k) * (0.55 + r() * 0.4); seam(x, curve([[X, Y(b, k)], [X - s * 7, Y(b, k) + 3], [X - s * (10 + r() * 7), Y(b, k) + 1 + r() * 5]]), a, 2); } };
const tunic = (b: B, x: C2, col: string, o: {collar?: string; tabs?: string; open?: boolean; fab?: any} = {}) => {
  const c0 = b.c(0), c1 = b.c(1), fab = o.fab ?? 'wool';
  if (b.back) { seam(x, [[0, b.t], [0, 0]], 0.5); creases(x, b, 3); return; }
  seam(x, curve([[c0 + 1, b.t], [(c0 + c1) / 2 + 2, Y(b, 0.5)], [c1 + 1, 0]]), 0.85, 2.6);
  stitch(x, [c0 + 5, b.t + 8], [c1 + 5, -2], 10, rgba('#2a1420', 0.35));
  [0.3, 0.47, 0.8, 0.94].forEach((k) => button(x, b.c(k) - 1, Y(b, k)));
  const e = b.wt * 0.33;
  [-1, 1].forEach((s) => { pocket(x, b.c(0.33) + s * e * 0.86, Y(b, 0.29), 15, 14, col, fab); pocket(x, b.c(0.8) + s * e * 1.12, Y(b, 0.75), 18, 15, col, fab); });
  creases(x, b, 5);
  // stand collar with rank tabs
  [-1, 1].forEach((s) => panel(x, [[c0, b.t + 13], [c0 + s * 4, b.t - 3], [c0 + s * 20, b.t - 2], [c0 + s * 19, b.t + 9]], shade(o.collar ?? col, 0.05), {fabric: fab}, 2.2));
  if (o.tabs) [-1, 1].forEach((s) => { panel(x, [[c0 + s * 7, b.t + 4], [c0 + s * 16, b.t + 3], [c0 + s * 16, b.t + 7.5], [c0 + s * 7, b.t + 9]], o.tabs!, {}, 1.2); x.fillStyle = '#ffd76a'; x.beginPath(); x.arc(c0 + s * 11.5, b.t + 5.8, 1.2, 0, 7); x.fill(); });
};
const beltOver = (x: C2, b: B, k: number, col: string, buckle = '#d9b04a', h = 8.5) => {
  const w = b.w(k) * 1.02, y = Y(b, k);
  panel(x, [[-w, y], [0, y + 2.4], [w, y], [w, y + h], [0, y + h + 2.6], [-w, y + h]], col, {fabric: 'leather', sheen: 0.8, scale: 0.25}, 2.8);
  if (!b.back) { const c = b.c(k); panel(x, [[c - 7, y - 0.5], [c + 7, y - 0.5], [c + 7, y + h + 4], [c - 7, y + h + 4]], buckle, {sheen: 1}, 2.2); x.fillStyle = INK; x.fillRect(c - 3.4, y + 3.4, 6.8, h - 3.4); }
};
const pouch = (x: C2, X: number, y: number, w: number, h: number, col: string) => { panel(x, [[X - w / 2, y], [X + w / 2, y], [X + w / 2 + 1, y + h], [X - w / 2 - 1, y + h]], col, {fabric: 'leather', scale: 0.25, sheen: 0.8}, 2.6); panel(x, [[X - w / 2 - 1, y - 1], [X + w / 2 + 1, y - 1], [X + w / 2 + 1, y + h * 0.45], [X, y + h * 0.62], [X - w / 2 - 1, y + h * 0.45]], shade(col, 0.08), {fabric: 'leather', scale: 0.25}, 2.2); button(x, X, y + h * 0.42, 1.7); };
const strap = (x: C2, b: B, s: number, col: string, w = 7) => { brush(x, curve([[s * b.wt * 0.4, b.t + 3], [b.c(0.4), Y(b, 0.36)], [-s * b.w(0.66) * 0.94, Y(b, 0.66)]]), w + 3, w + 3, w + 3); brush(x, curve([[s * b.wt * 0.4, b.t + 3], [b.c(0.4), Y(b, 0.36)], [-s * b.w(0.66) * 0.94, Y(b, 0.66)]]), w - 0.6, w - 0.4, w - 0.6, col); stitch(x, [s * b.wt * 0.33, b.t + 7], [-s * b.w(0.6) * 0.72, Y(b, 0.6)], 9, rgba('#fff0cd', 0.35)); };
const patch = (x: C2, X: number, y: number, w: number, h: number, a: number, col: string, fab: any = 'canvas') => { x.save(); x.translate(X, y); x.rotate(a); panel(x, [[-w / 2, -h / 2], [w / 2, -h / 2 + 1], [w / 2 - 1, h / 2], [-w / 2 + 1, h / 2 - 1]], col, {fabric: fab, scale: 0.35}, 1.6); ([[-1, 0], [1, 0], [0, -1], [0, 1]] as P[]).forEach(([u, v]) => { for (let i = -1; i <= 1; i++) { const px = u ? (u * w) / 2 : (i * w) / 3, py = v ? (v * h) / 2 : (i * h) / 3; brush(x, [[px - u * 2.4 - (v ? 0.8 : 0), py - v * 2.4], [px + u * 2.4 + (v ? 0.8 : 0), py + v * 2.4]], 1, 1.3, 1, '#2a1826'); } }); x.restore(); };
const dirt = (x: C2, b: B, seed: number, n = 9) => { const r = rand(seed); for (let i = 0; i < n; i++) { const X = (r() - 0.5) * b.wb, y = Y(b, 0.4 + r() * 0.6), R = 4 + r() * 9; const g = x.createRadialGradient(X, y, 0, X, y, R); g.addColorStop(0, 'rgba(70,40,24,0.34)'); g.addColorStop(1, 'rgba(70,40,24,0)'); x.fillStyle = g; x.fillRect(X - R, y - R, R * 2, R * 2); } };
const leaf = (x: C2, X: number, y: number, a: number, L: number, col: string) => { x.save(); x.translate(X, y); x.rotate(a); const pth = () => { x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(L * 0.5, -L * 0.3, L, 0); x.quadraticCurveTo(L * 0.5, L * 0.3, 0, 0); x.closePath(); }; volume(x, pth, {x: 0, y: -L * 0.2, w: L, h: L * 0.4}, col, {dark: 0.5}); ink(x, pth, 2.2); brush(x, [[2, 0], [L * 0.85, 0]], 0.6, 1.2, 0.4, 'rgba(30,40,20,0.7)'); x.restore(); };

// ---------- milliner ----------
const fieldCap = (col: string, o: {star?: boolean; leaves?: boolean; worn?: boolean} = {}): HeadLayer => (x, h) => {
  const T = h.turn, w = h.w, top = -h.h * 0.5, sh = T * w * 0.05;
  const crown: P[] = [[-w * 0.49, top + 20], [-w * 0.47, top - 2], [-w * 0.33, top - 20], [sh, top - 26], [w * 0.35, top - 21], [w * 0.48, top - 3], [w * 0.49, top + 19], [0, top + 13]];
  panel(x, crown, col, {fabric: 'wool', dark: 0.6, sheen: 0.55}, 5.4, true);
  seam(x, curve([[-w * 0.44, top + 1], [sh, top - 9], [w * 0.45, top + 1]]), 0.6, 2);
  seam(x, curve([[sh + T * 12, top - 25], [sh + T * 18, top - 16], [sh + T * 16, top - 6]]), 0.55, 1.8);
  [-0.3, 0.32].forEach((q) => { x.fillStyle = INK; x.beginPath(); x.arc(w * q, top - 6, 1.5, 0, 7); x.fill(); });
  // band + strap
  const band: P[] = [[-w * 0.5, top + 9], [0, top + 2], [w * 0.5, top + 9], [w * 0.5, top + 21], [0, top + 14], [-w * 0.5, top + 21]];
  panel(x, band, shade(col, -0.12), {fabric: 'wool'}, 3);
  if (!h.back) {
    const px = T * w * 0.26, pk = 1 - Math.abs(T) * 0.12;
    const peak = () => { x.beginPath(); x.moveTo(px - w * 0.33 * pk, top + 15); x.quadraticCurveTo(px, top + 8, px + w * 0.33 * pk, top + 15); x.quadraticCurveTo(px + w * 0.3 + T * 14, top + 31, px + T * 13, top + 31); x.quadraticCurveTo(px - w * 0.3 + T * 9, top + 31, px - w * 0.33 * pk, top + 15); x.closePath(); };
    volume(x, peak, {x: px - w * 0.36, y: top + 9, w: w * 0.72, h: 22}, shade(col, -0.16), {fabric: 'leather', sheen: 0.9, dark: 0.55}); ink(x, peak, 4.2);
    if (o.star) { const cx = T * w * 0.25, cy = top - 3; poly(x, [...Array(10)].map((_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, R = i % 2 ? 3.2 : 7.4; return [cx + Math.cos(a) * R, cy + Math.sin(a) * R] as P; })); x.fillStyle = '#e8ba45'; x.fill(); x.lineWidth = 2; x.strokeStyle = INK; x.stroke(); }
  }
  if (o.worn) { patch(x, -w * 0.27, top - 5, 13, 10, -0.3, shade(col, -0.25)); stitch(x, [w * 0.18, top - 15], [w * 0.36, top - 6], 5, '#2a1826'); }
  if (o.leaves) { leaf(x, -w * 0.42, top + 2, -2.2, 27, '#5f7a35'); leaf(x, -w * 0.34, top - 8, -1.75, 30, '#7c8f3c'); leaf(x, w * 0.37, top - 8, -1.1, 28, '#66803a'); leaf(x, w * 0.44, top + 1, -0.6, 25, '#8a8a3a'); leaf(x, w * 0.02, top - 21, -1.45, 20, '#73893b'); }
};
const flaps = (col: string): HeadLayer => (x, h, _p, t) => {
  const top = -h.h * 0.5; (h.back ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.42, -0.16, 0.16, 0.42]).forEach((q, i) => { const s = Math.sin(t * 2.6 + i) * 2.4 - h.turn * 5, X = q * h.w - h.turn * 8; panel(x, [[X - 11, top + 12], [X + 11, top + 12], [X + 12 + s, h.h * (h.back ? 0.5 : 0.33)], [X + s, h.h * (h.back ? 0.55 : 0.37)], [X - 12 + s, h.h * (h.back ? 0.5 : 0.33)]], shade(col, -0.1), {fabric: 'canvas'}, 3.6); });
};
const wideBrim = (o: {brim: string; crown: string; fab: any; band?: string; w?: number; ch?: number; point?: boolean; badge?: boolean; droop?: number; leaves?: boolean}) => {
  const bw = o.w ?? 0.86, ch = o.ch ?? 34, dr = o.droop ?? 5;
  const hat: HeadLayer = (x, h) => {
    const w = h.w, top = -h.h * 0.5 + 12, T = h.turn;
    if (o.point) {
      const cone = () => { x.beginPath(); x.moveTo(-w * bw, top + 9); x.quadraticCurveTo(-w * 0.3, top - ch * 0.6, T * 4, top - ch); x.quadraticCurveTo(w * 0.3, top - ch * 0.6, w * bw, top + 9); x.quadraticCurveTo(0, top + 25, -w * bw, top + 9); x.closePath(); };
      volume(x, cone, {x: -w * bw, y: top - ch, w: w * bw * 2, h: ch + 24}, o.crown, {fabric: 'straw', scale: 0.55, dark: 0.55, sheen: 0.5});
      x.save(); cone(); x.clip(); for (let i = -9; i <= 9; i++) seam(x, curve([[T * 4, top - ch], [i * w * 0.05, top - ch * 0.4], [i * w * 0.108, top + 22]]), 0.3, 1.5); x.restore(); ink(x, cone, 5.2);
      brush(x, curve([[-w * bw * 0.9, top + 9], [0, top + 21], [w * bw * 0.9, top + 9]]), 0.8, 2.2, 0.8, 'rgba(255,236,180,0.6)');
      x.fillStyle = INK; x.beginPath(); x.arc(T * 4, top - ch, 4.6, 0, 7); x.fill();
      return;
    }
    const crown: P[] = [[-w * 0.43, top + 6], [-w * 0.4, top - ch * 0.62], [-w * 0.22, top - ch], [T * 4, top - ch * 0.86], [w * 0.24, top - ch], [w * 0.41, top - ch * 0.6], [w * 0.43, top + 6]];
    panel(x, crown, o.crown, {fabric: o.fab, dark: 0.6, sheen: 0.6}, 5.2, true);
    if (o.band) panel(x, [[-w * 0.43, top - 8], [0, top - 3], [w * 0.43, top - 8], [w * 0.44, top + 5], [0, top + 10], [-w * 0.44, top + 5]], o.band, {fabric: 'canvas'}, 2.6);
    const br = () => { x.beginPath(); x.moveTo(-w * bw, top + dr); x.quadraticCurveTo(-w * 0.5, top - 5, 0, top + 1); x.quadraticCurveTo(w * 0.5, top - 5, w * bw, top + dr); x.quadraticCurveTo(w * 0.52, top + 20, 0, top + 20); x.quadraticCurveTo(-w * 0.52, top + 20, -w * bw, top + dr); x.closePath(); };
    volume(x, br, {x: -w * bw, y: top - 5, w: w * bw * 2, h: 25}, o.brim, {fabric: o.fab, dark: 0.55, sheen: 0.55}); ink(x, br, 5.2);
    brush(x, curve([[-w * bw * 0.86, top + dr + 1], [0, top + 15], [w * bw * 0.86, top + dr + 1]]), 0.7, 1.8, 0.7, 'rgba(34,16,30,0.5)');
    if (o.leaves) { leaf(x, -w * 0.4, top - 6, -2.4, 30, '#6d8238'); leaf(x, -w * 0.3, top - 14, -1.9, 26, '#8a9341'); leaf(x, w * 0.36, top - 8, -0.8, 30, '#5f7a35'); }
  };
  return hat;
};
const officerCap = (col: string): HeadLayer => (x, h) => {
  const w = h.w, top = -h.h * 0.5, T = h.turn;
  panel(x, [[-w * 0.63, top - 13], [-w * 0.4, top - 31], [T * 6, top - 37], [w * 0.42, top - 32], [w * 0.64, top - 14], [w * 0.47, top + 4], [0, top + 8], [-w * 0.47, top + 4]], col, {fabric: 'wool', dark: 0.6, sheen: 0.6}, 5.4, true);
  seam(x, curve([[-w * 0.55, top - 14], [0, top - 1], [w * 0.56, top - 14]]), 0.6, 2.2);
  panel(x, [[-w * 0.47, top - 3], [0, top + 3], [w * 0.47, top - 3], [w * 0.49, top + 13], [0, top + 19], [-w * 0.49, top + 13]], '#a5282a', {fabric: 'rib', scale: 0.3}, 3.8);
  if (h.back) return;
  const px = T * w * 0.24, cx = px, cy = top - 11;
  const pk = () => { x.beginPath(); x.moveTo(px - w * 0.38, top + 12); x.quadraticCurveTo(px, top + 20, px + w * 0.38, top + 12); x.quadraticCurveTo(px + w * 0.34, top + 34, px + T * 8, top + 35); x.quadraticCurveTo(px - w * 0.34, top + 34, px - w * 0.38, top + 12); x.closePath(); };
  volume(x, pk, {x: px - w * 0.38, y: top + 12, w: w * 0.76, h: 23}, '#2c2530', {sheen: 1.2, dark: 0.6}); ink(x, pk, 4.4);
  brush(x, curve([[px - w * 0.24, top + 23], [px - w * 0.05, top + 28], [px + w * 0.1, top + 28]]), 0.8, 3, 0.8, 'rgba(255,255,255,0.65)');
  brush(x, curve([[px - w * 0.4, top + 10], [px, top + 18], [px + w * 0.4, top + 10]]), 3.4, 4, 3.4, '#d9a83e');
  poly(x, [...Array(10)].map((_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, R = i % 2 ? 4 : 9.4; return [cx + Math.cos(a) * R, cy + Math.sin(a) * R] as P; })); x.fillStyle = '#f0c24c'; x.fill(); x.lineWidth = 2.2; x.strokeStyle = INK; x.lineJoin = 'round'; x.stroke();
};
const flatCap = (col: string): HeadLayer => (x, h) => { const w = h.w, top = -h.h * 0.5, T = h.turn; panel(x, [[-w * 0.5, top + 16], [-w * 0.55, top - 5], [-w * 0.24, top - 23], [w * 0.2, top - 22], [w * 0.54, top - 6], [w * 0.5, top + 15], [0, top + 10]], col, {fabric: 'plaid', scale: 0.3, dark: 0.6}, 5.2, true); const px = T * w * 0.24; panel(x, [[px - w * 0.32, top + 12], [px, top + 7], [px + w * 0.32, top + 12], [px + w * 0.24, top + 24], [px, top + 27], [px - w * 0.24, top + 24]], shade(col, -0.15), {fabric: 'plaid', scale: 0.3}, 4.2, true); button(x, 0, top - 21, 3, col); };

// ---------- barber ----------
const fringe = (col: string, locks: P[], hi = 'rgba(150,125,165,0.7)'): HeadLayer => (x, h) => {
  const w = h.w, H = h.h, pts: P[] = [[-w * 0.505, H * 0.02], [-w * 0.52, -H * 0.24], [-w * 0.36, -H * 0.5], [0, -H * 0.575], [w * 0.36, -H * 0.5], [w * 0.52, -H * 0.24], [w * 0.505, H * 0.02]];
  const path = () => { x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach((q, i) => { const a = pts[i]; x.quadraticCurveTo(a[0] + (q[0] - a[0]) * (i < 3 ? 0.1 : 0.9), a[1] + (q[1] - a[1]) * (i < 3 ? 0.7 : 0.3), q[0], q[1]); }); if (h.back) { x.quadraticCurveTo(w * 0.47, H * 0.3, w * 0.3, H * 0.4); x.quadraticCurveTo(0, H * 0.5, -w * 0.3, H * 0.4); x.quadraticCurveTo(-w * 0.47, H * 0.3, -w * 0.505, H * 0.02); } else locks.forEach(([u, v], i) => { const X = u * w + h.turn * 9; if (i % 2) x.lineTo(X, v * H); else x.quadraticCurveTo(X + 6, v * H + 3, X, v * H); }); x.closePath(); };
  volume(x, path, {x: -w / 2, y: -H * 0.58, w, h: H * 0.6}, col, {fabric: 'hair', dark: 0.5, sheen: 0.4}); ink(x, path, 4);
  [-0.26, -0.12, 0.05, 0.2].forEach((q, i) => brush(x, curve([[w * q, -H * 0.52], [w * q * 1.35 + 3, -H * 0.42], [w * q * 1.5, -H * (0.3 - i * 0.01)]]), 0.5, 2.2, 0.4, hi));
};
const LOCKS_NEAT: P[] = [[0.44, -0.06], [0.4, -0.2], [0.24, -0.24], [0.18, -0.3], [-0.02, -0.25], [-0.1, -0.31], [-0.26, -0.24], [-0.34, -0.29], [-0.44, -0.07]];
const LOCKS_WILD: P[] = [[0.43, 0.08], [0.37, -0.17], [0.27, -0.09], [0.17, -0.23], [0.05, -0.1], [-0.05, -0.24], [-0.17, -0.1], [-0.26, -0.22], [-0.36, -0.06], [-0.39, -0.16], [-0.44, 0.1]];
const moustache = (col: string, w = 21, drop = 5): HeadLayer => (x, h) => { const X = h.turn * h.w * 0.22, y = h.h * 0.135; [-1, 1].forEach((s) => brush(x, curve([[X, y - 1], [X + s * w * 0.5, y - 4.5], [X + s * w, y + drop]]), 7.5, 9.5, 1.4, col)); };
const stubble = (a = 0.5, seed = 4): HeadLayer => (x, h) => { const r = rand(seed); x.lineCap = 'round'; x.strokeStyle = `rgba(52,34,50,${a})`; x.lineWidth = 0.75; x.beginPath(); for (let i = 0; i < 230; i++) { const q = (r() - 0.5) * 0.92, X = q * h.w + h.turn * 8, y = h.h * (0.15 + r() * 0.33); if (Math.abs(q) < 0.14 && y < h.h * 0.29) continue; x.moveTo(X, y); x.lineTo(X + (r() - 0.5) * 1.2, y + 1.2 + r() * 1.4); } x.stroke(); };
const bags: HeadLayer = (x, h) => [-1, 1].forEach((s) => brush(x, curve([[h.turn * 20 + s * h.w * 0.12, h.h * 0.085], [h.turn * 20 + s * h.w * 0.19, h.h * 0.12], [h.turn * 20 + s * h.w * 0.27, h.h * 0.07]]), 0.6, 1.9, 0.6, 'rgba(70,40,80,0.55)'));
const wrinkles: HeadLayer = (x, h) => { [-0.245, -0.2].forEach((q, i) => brush(x, curve([[h.turn * 16 - 15 + i * 3, h.h * q], [h.turn * 16, h.h * q - 2.5], [h.turn * 16 + 15 - i * 3, h.h * q]]), 0.5, 1.6, 0.5, 'rgba(70,40,80,0.45)')); [-1, 1].forEach((s) => [0, 1].forEach((i) => brush(x, curve([[h.turn * 20 + s * h.w * 0.31, h.h * (-0.02 + i * 0.05)], [h.turn * 20 + s * h.w * 0.36, h.h * (-0.03 + i * 0.07)], [h.turn * 20 + s * h.w * 0.4, h.h * (-0.05 + i * 0.1)]]), 0.5, 1.5, 0.5, 'rgba(70,40,80,0.45)'))); };
const smudge = (X: number, y: number, R: number): HeadLayer => (x, h) => { const g = x.createRadialGradient(X * h.w, y * h.h, 0, X * h.w, y * h.h, R); g.addColorStop(0, 'rgba(110,70,40,0.42)'); g.addColorStop(1, 'rgba(110,70,40,0)'); x.fillStyle = g; x.fillRect(-h.w, -h.h, h.w * 2, h.h * 2); };
const all = (...l: HeadLayer[]): HeadLayer => (x, h, p, t) => l.forEach((f) => f(x, h, p, t));
const sword = (x: C2, b: B) => { x.save(); x.translate(b.w(0.8) * 0.75, Y(b, 0.64)); x.rotate(1.15); brush(x, curve([[0, 0], [42, 3], [78, 15]]), 8, 7.6, 5.4); brush(x, curve([[7, -1], [42, 1.4], [73, 12.5]]), 0.8, 2, 0.8, '#8a7350'); panel(x, [[-24, -4], [0, -4], [0, 4], [-24, 4]], '#8a6438', {fabric: 'rib', scale: 0.2}, 2.6); panel(x, [[-3, -7], [2, -7], [2, 7], [-3, 7]], '#e2b248', {sheen: 1}, 2.2); x.restore(); };

const KHAKI = '#b39a55', FADED = '#ab9a62', DEEP = '#6f6a3f';

// ---------- the people ----------
/** Lt. Onoda, 1944: neat, stiff, brand-new uniform */
export const ONODA: Figure = {
  id: 'onoda', head: [100, 98], jaw: 0.02, chin: 0.05, body: [46, 68, 82], leg: 64, cloth: KHAKI, fabric: 'wool', brow: 1.25,
  wear: (x, b) => tunic(b, x, KHAKI, {tabs: '#a5282a'}),
  over: (x, b) => { strap(x, b, -1, '#6d4024'); beltOver(x, b, 0.6, '#6d4024'); if (!b.back) { pouch(x, b.c(0.6) - 20, Y(b, 0.58), 15, 15, '#7a4a28'); pouch(x, b.c(0.6) + 20, Y(b, 0.58), 15, 15, '#7a4a28'); } sword(x, b); },
  hatBack: flaps(KHAKI), hat: fieldCap(KHAKI, {star: true}), hair: fringe('#2b2028', LOCKS_NEAT),
};
/** Onoda after decades in the jungle: patched, bearded, leaves in his cap */
export const ONODA_OLD: Figure = {
  ...ONODA, id: 'onodaold', skin: '#f6e6d3', body: [43, 60, 82], cloth: FADED, fabric: 'canvas', brow: 1.4,
  wear: (x, b) => { tunic(b, x, FADED, {fab: 'canvas'}); dirt(x, b, 8, 13); patch(x, b.c(0.4) + 13, Y(b, 0.45), 16, 13, 0.25, '#6d7a45'); patch(x, b.c(0.85) - 17, Y(b, 0.87), 18, 13, -0.2, '#8a5d3a', 'wool'); patch(x, b.c(0.2) - 15, Y(b, 0.22), 12, 10, 0.4, '#75683d'); [-22, -8, 7, 21].forEach((q, i) => { poly(x, [[q - 4, 3], [q + 4, 3], [q + (i % 2 ? 1 : -1), -6 - (i % 3) * 3]]); x.fillStyle = 'rgba(40,18,40,0.75)'; x.fill(); }); },
  over: (x, b) => { strap(x, b, 1, '#5c4a2c', 6); beltOver(x, b, 0.6, '#54391f', '#a08a5a', 7.5); if (!b.back) { pouch(x, b.c(0.6) - 19, Y(b, 0.58), 14, 15, '#5f3d22'); stitch(x, [b.c(0.2) + 6, Y(b, 0.18)], [b.c(0.35) + 16, Y(b, 0.3)], 4, '#2a1826'); } },
  hatBack: flaps(FADED), hat: fieldCap(FADED, {worn: true, leaves: true}), hair: fringe('#30252b', LOCKS_WILD),
  face: all(smudge(0.3, 0.2, 17), smudge(-0.34, 0.02, 13), stubble(0.55), bags),
};
/** Akatsu: soft, round, homesick */
export const AKATSU: Figure = {
  id: 'akatsu', head: [104, 92], jaw: 0.07, body: [54, 84, 74], leg: 48, cloth: '#e6dcc0', fabric: 'canvas', brow: 0.8,
  wear: (x, b) => { if (!b.back) { seam(x, curve([[-14, b.t], [b.c(0), b.t + 24], [14, b.t]]), 0.7, 2.4); [0.4, 0.55].forEach((k) => button(x, b.c(k), Y(b, k), 2.2, '#cbb98c')); } panel(x, [[-b.wb, Y(b, 0.72)], [b.wb, Y(b, 0.72)], [b.wb, 5], [-b.wb, 5]], '#7f7440', {fabric: 'wool'}, 3); seam(x, [[b.c(1), Y(b, 0.74)], [b.c(1), 0]], 0.7, 2); creases(x, b, 12); dirt(x, b, 4, 8); },
  over: (x, b) => { [-1, 1].forEach((s) => brush(x, curve([[s * b.wt * 0.34, b.t + 3], [s * b.wt * 0.42, Y(b, 0.4)], [s * b.w(0.72) * 0.55, Y(b, 0.73)]]), 6.4, 6.4, 6.4)); [-1, 1].forEach((s) => brush(x, curve([[s * b.wt * 0.34, b.t + 3], [s * b.wt * 0.42, Y(b, 0.4)], [s * b.w(0.72) * 0.55, Y(b, 0.73)]]), 3.4, 3.4, 3.4, '#6d4a2a')); },
  hair: fringe('#352630', [[0.45, -0.1], [0.33, -0.27], [-0.33, -0.27], [-0.45, -0.1]]),
  hat: (x, h) => { const w = h.w, y = -h.h * 0.28; panel(x, [[-w * 0.505, y], [0, y - 5], [w * 0.505, y], [w * 0.5, y + 11], [0, y + 6], [-w * 0.5, y + 11]], '#f1e9d6', {fabric: 'canvas'}, 3.4); [0, 0.5].forEach((q, i) => brush(x, curve([[w * 0.49, y + 5], [w * 0.62, y + 2 + i * 9], [w * 0.7, y + 12 + i * 10]]), 7, 7, 3)); },
};
/** Shimada: tall farmer-soldier, moustache, straw hat */
export const SHIMADA: Figure = {
  id: 'shimada', head: [84, 104], jaw: -0.02, chin: 0.07, skin: '#f3e0c8', body: [42, 56, 98], leg: 74, cloth: '#7f8450', fabric: 'canvas', brow: 1.1,
  wear: (x, b) => { tunic(b, x, '#7f8450', {fab: 'canvas'}); dirt(x, b, 2); patch(x, b.c(0.5) - 14, Y(b, 0.52), 15, 14, 0.1, '#9a7a48', 'plaid'); },
  over: (x, b) => { beltOver(x, b, 0.63, '#5c3a20', '#b9a26a'); pouch(x, b.c(0.6) + 18, Y(b, 0.6), 15, 16, '#6a4326'); panel(x, [[-15, b.t - 1], [15, b.t - 1], [11, b.t + 13], [0, b.t + 21], [-11, b.t + 13]], '#c9773a', {fabric: 'canvas'}, 2.8, true); },
  hair: fringe('#33262a', LOCKS_NEAT), face: all(stubble(0.35, 9), moustache('#33262a', 22, 7)), hat: wideBrim({brim: '#d9ad55', crown: '#e2b962', fab: 'straw', band: '#8a3a2c', w: 0.84, ch: 32, leaves: true}),
};
/** Kozuka: small, wiry, always angry */
export const KOZUKA: Figure = {
  id: 'kozuka', head: [92, 84], jaw: 0.11, skin: '#eed6ba', body: [50, 58, 66], leg: 56, cloth: '#5d6b4b', fabric: 'knit', brow: 1.7,
  wear: (x, b) => { panel(x, [[-b.wb, Y(b, 0.68)], [b.wb, Y(b, 0.68)], [b.wb, 5], [-b.wb, 5]], '#8a7848', {fabric: 'wool'}, 3); if (!b.back) panel(x, [[b.c(0) - 15, b.t - 3], [b.c(0) + 15, b.t - 3], [b.c(0.3), Y(b, 0.36)]], '#eed6ba', {}, 2.6); creases(x, b, 9); dirt(x, b, 14); },
  over: (x, b) => { strap(x, b, 1, '#4d3a22', 8); [0.24, 0.36, 0.48].forEach((k, i) => { x.save(); x.translate(b.wt * 0.24 - i * 13, Y(b, k)); x.rotate(0.6); panel(x, [[-3, -7], [3, -7], [3, 7], [-3, 7]], '#d5a53c', {sheen: 1}, 1.8); x.restore(); }); beltOver(x, b, 0.66, '#4d3018', '#8a8078', 7); },
  hair: fringe('#241a22', LOCKS_WILD), face: all(stubble(0.7, 21), (x, h) => { brush(x, [[h.w * 0.24, -h.h * 0.16], [h.w * 0.33, h.h * 0.16]], 1, 3, 1, '#b8615a'); [0.0, 0.07, 0.14].forEach((q) => brush(x, [[h.w * 0.24, h.h * (q - 0.06)], [h.w * 0.33, h.h * (q - 0.09)]], 0.8, 1.8, 0.8, '#b8615a')); }),
  hat: (x, h, _p, t) => { const w = h.w, y = -h.h * 0.36; [0, 1].forEach((i) => brush(x, curve([[-w * 0.47, y + 8], [-w * 0.66, y + 4 + i * 10], [-w * (0.74 + i * 0.03), y + 19 + i * 9 + Math.sin(t * 5 + i) * 3]]), 8, 9, 3, i ? '#8f2624' : '#b5322c')); panel(x, [[-w * 0.5, y + 1], [0, y - 7], [w * 0.5, y + 1], [w * 0.51, y + 15], [0, y + 9], [-w * 0.51, y + 15]], '#b5322c', {fabric: 'canvas'}, 4); },
};
/** Major Taniguchi, 1944: big, loud, polished */
export const MAJOR: Figure = {
  id: 'major', head: [106, 94], jaw: 0.1, body: [58, 88, 88], leg: 56, cloth: DEEP, fabric: 'wool', brow: 1.9,
  wear: (x, b) => { tunic(b, x, DEEP, {tabs: '#c3352f', collar: '#6f6a3f'}); if (!b.back) [0, 1, 2, 3].forEach((i) => { const X = b.c(0.25) - 27 + i * 7.6; panel(x, [[X, Y(b, 0.2)], [X + 6.6, Y(b, 0.2)], [X + 6.6, Y(b, 0.2) + 5.6], [X, Y(b, 0.2) + 5.6]], ['#b5322c', '#2f5f95', '#d9a83e', '#3d7a52'][i], {}, 1.3); }); },
  over: (x, b) => { [-1, 1].forEach((s) => { panel(x, [[s * b.wt * 0.22, b.t - 1], [s * b.wt * 0.54, b.t + 5], [s * b.wt * 0.56, b.t + 13], [s * b.wt * 0.24, b.t + 7]], '#c3352f', {fabric: 'rib', scale: 0.2}, 2.6); }); strap(x, b, 1, '#54301c', 8); beltOver(x, b, 0.62, '#54301c', '#f0c24c', 10); sword(x, b); if (!b.back) { x.save(); x.translate(b.c(0.35) + 17, Y(b, 0.42)); panel(x, [[-4, -13], [4, -13], [4, -3], [-4, -3]], '#b5322c', {}, 1.6); button(x, 0, 3, 5.4, '#f0c24c'); x.restore(); } },
  hair: fringe('#2b2028', [[0.45, 0.02], [0.4, -0.3], [-0.4, -0.3], [-0.45, 0.02]]), face: moustache('#2b2028', 27, -5), hat: officerCap(DEEP),
};
const specs: HeadLayer = (x, h) => { const c = h.turn * h.w * 0.2, g = h.w * 0.185, y = -h.h * 0.015; [-1, 1].forEach((s) => { x.fillStyle = 'rgba(205,232,240,0.2)'; x.beginPath(); x.arc(c + s * g, y, h.w * 0.148, 0, 7); x.fill(); x.lineWidth = 4.8; x.strokeStyle = INK; x.stroke(); x.lineWidth = 2; x.strokeStyle = '#c99b45'; x.stroke(); brush(x, curve([[c + s * g - 9, y - 6], [c + s * g - 6, y - 10], [c + s * g - 1, y - 11]]), 0.8, 2.2, 0.8, 'rgba(255,255,255,0.9)'); }); brush(x, curve([[c - g + h.w * 0.145, y - 2], [c, y - 6], [c + g - h.w * 0.145, y - 2]]), 3, 3.4, 3); };
const oldHair: HeadLayer = (x, h) => { [-1, 1].forEach((s) => panel(x, [[s * h.w * 0.43, -h.h * 0.24], [s * h.w * 0.56, -h.h * 0.2], [s * h.w * 0.62, -h.h * 0.06], [s * h.w * 0.6, h.h * 0.08], [s * h.w * 0.52, h.h * 0.17], [s * h.w * 0.46, h.h * 0.04]], '#e9e5e2', {fabric: 'hair', dark: 0.4}, 4, true)); if (h.back) return; [0, 1, 2].forEach((i) => brush(x, curve([[-h.w * 0.1 + i * 7, -h.h * 0.5], [h.w * 0.04 + i * 7, -h.h * 0.6 - i * 2], [h.w * 0.18 + i * 5, -h.h * 0.51]]), 0.8, 2.6, 0.6, i % 2 ? '#e9e5e2' : INK)); };
/** the same Major, 1974: a gentle bookseller */
export const BOOKSELLER: Figure = {
  id: 'bookseller', head: [106, 96], jaw: 0.08, skin: '#fbeee2', body: [54, 82, 84], leg: 54, cloth: '#7d4a5a', fabric: 'knit', brow: 1.3, browCol: '#cfc9c6',
  wear: (x, b) => { if (b.back) return; panel(x, [[b.c(0) - 18, b.t - 4], [b.c(0) + 18, b.t - 4], [b.c(0.4) + 1, Y(b, 0.46)]], '#f5efe0', {fabric: 'canvas'}, 2.8); seam(x, [[b.c(0.45), Y(b, 0.45)], [b.c(1), 0]], 0.85, 2.6); [0.56, 0.7, 0.85].forEach((k) => button(x, b.c(k) + 6, Y(b, k), 3, '#c99b45')); [-1, 1].forEach((s) => { panel(x, [[b.c(0.8) + s * 24 - 9, Y(b, 0.74)], [b.c(0.8) + s * 24 + 9, Y(b, 0.74)], [b.c(0.8) + s * 24 + 9, Y(b, 0.94)], [b.c(0.8) + s * 24 - 9, Y(b, 0.94)]], '#6a3c4b', {fabric: 'rib', scale: 0.25}, 2); }); creases(x, b, 7, 0.25); },
  over: (x, b) => { if (b.back) return; const c = b.c(0.05), y = b.t + 7; [-1, 1].forEach((s) => panel(x, [[c, y], [c + s * 14, y - 7], [c + s * 16, y], [c + s * 14, y + 7]], '#c9983a', {fabric: 'rib', scale: 0.2}, 2.6)); button(x, c, y, 2.8, '#c9983a'); brush(x, curve([[b.c(0.6) - 26, Y(b, 0.6)], [b.c(0.6) - 14, Y(b, 0.72)], [b.c(0.6), Y(b, 0.6)]]), 1.4, 2, 1.4, '#c99b45'); },
  hair: oldHair, face: all(wrinkles, (x, h, p, t) => { moustache('#e9e5e2', 23, 4)(x, h, p, t); }), hat: specs,
};
/** ...and when he travels to the island */
export const MAJOR_OLD: Figure = {
  ...BOOKSELLER, id: 'majorold', cloth: '#c9ad78', fabric: 'canvas',
  wear: (x, b) => tunic(b, x, '#c9ad78', {fab: 'canvas'}),
  over: (x, b) => { beltOver(x, b, 0.63, '#6d4024'); strap(x, b, 1, '#7a4a28', 5); panel(x, [[-b.w(0.7) - 9, Y(b, 0.62)], [-b.w(0.7) + 15, Y(b, 0.62)], [-b.w(0.7) + 15, Y(b, 0.9)], [-b.w(0.7) - 9, Y(b, 0.9)]], '#8a5630', {fabric: 'leather', sheen: 0.9}, 3); panel(x, [[-13, b.t - 1], [13, b.t - 1], [9, b.t + 12], [0, b.t + 18], [-9, b.t + 12]], '#a8452f', {fabric: 'canvas'}, 2.8, true); },
  hat: (x, h, p, t) => { specs(x, h, p, t); wideBrim({brim: '#b89a62', crown: '#c9ad78', fab: 'canvas', band: '#6d4024', w: 0.78, ch: 30})(x, h, p, t); },
};
/** Norio Suzuki, 24: hippie traveller, everything he owns on his back */
export const SUZUKI: Figure = {
  id: 'suzuki', head: [98, 102], jaw: -0.05, chin: 0.05, body: [44, 60, 86], leg: 74, cloth: '#e9a23b', fabric: 'rib', brow: 0.9,
  wear: (x, b) => { [0.2, 0.42, 0.64].forEach((k, i) => panel(x, [[-b.wb, Y(b, k)], [0, Y(b, k) + 4], [b.wb, Y(b, k)], [b.wb, Y(b, k + 0.1)], [0, Y(b, k + 0.1) + 4], [-b.wb, Y(b, k + 0.1)]], ['#c8452f', '#f5e6c0', '#2c7f86'][i], {fabric: 'rib', scale: 0.4}, 0)); panel(x, [[-b.wb, Y(b, 0.82)], [b.wb, Y(b, 0.82)], [b.wb, 5], [-b.wb, 5]], '#3c5f92', {fabric: 'denim'}, 3); if (!b.back) { seam(x, [[b.c(1), Y(b, 0.84)], [b.c(1), 0]], 0.7); [-1, 1].forEach((s) => { const pts: P[] = [[s * b.wt * 0.14 + b.c(0), b.t - 3], [s * b.wb * 0.6, b.t], [s * b.wb * 0.62, Y(b, 0.86)], [b.c(0.8) + s * 15, Y(b, 0.86)], [b.c(0.3) + s * 10, Y(b, 0.4)]]; panel(x, pts, '#4a6fa5', {fabric: 'denim', dark: 0.5}, 2.8); stitch(x, [b.c(0.3) + s * 13, Y(b, 0.42)], [b.c(0.8) + s * 18, Y(b, 0.82)], 7); }); button(x, b.c(0.25) - 17, Y(b, 0.3), 5, '#e8d9a0'); brush(x, [[b.c(0.25) - 17, Y(b, 0.3) - 4], [b.c(0.25) - 17, Y(b, 0.3) + 4]], 1, 1.2, 1); } },
  over: (x, b) => { if (b.back) return; [-1, 1].forEach((s) => { const c = curve([[s * b.wt * 0.42, b.t + 3], [s * b.wt * 0.48, Y(b, 0.3)], [s * b.w(0.5) * 0.98, Y(b, 0.56)]]); brush(x, c, 9, 9, 9); brush(x, c, 5.6, 5.6, 5.6, '#c4622d'); }); panel(x, [[-15, b.t - 2], [15, b.t - 2], [10, b.t + 11], [b.c(0), b.t + 19], [-10, b.t + 11]], '#c8302c', {fabric: 'canvas'}, 2.8, true); [-7, 0, 7].forEach((q) => { x.fillStyle = '#fff3da'; x.beginPath(); x.arc(q, b.t + 5 + Math.abs(q) * -0.2 + 1, 1.5, 0, 7); x.fill(); }); },
  pack: (x, b, _p, t) => { const s = -Math.sign(b.turn || 0.001) * Math.min(1, Math.abs(b.turn) * 1.4), X = s * 28, sw = Math.sin(t * 6) * 0.6; const top = b.t - 16; panel(x, [[X - 46, top + 10], [X - 38, top], [X + 38, top], [X + 46, top + 10], [X + 49, -8 + sw], [X, -4 + sw], [X - 49, -8 + sw]], '#d0642c', {fabric: 'canvas', dark: 0.6}, 5, false); const roll: P[] = [[X - 53, top - 18], [X + 53, top - 18], [X + 57, top - 8], [X + 53, top + 3], [X - 53, top + 3], [X - 57, top - 8]]; panel(x, roll, '#3f7a6a', {fabric: 'plaid', scale: 0.3}, 4.6, true); [-26, 26].forEach((q) => panel(x, [[X + q - 4, top - 20], [X + q + 4, top - 20], [X + q + 4, top + 6], [X + q - 4, top + 6]], '#6d4024', {}, 2.2)); panel(x, [[X - 47, -44], [X - 58, -42], [X - 60, -14], [X - 48, -12]], '#b5532a', {fabric: 'canvas'}, 3.6); panel(x, [[X + 47, -44], [X + 58, -42], [X + 60, -14], [X + 48, -12]], '#b5532a', {fabric: 'canvas'}, 3.6); x.save(); x.translate(X + 57, -26); x.rotate(Math.sin(t * 5) * 0.1); panel(x, [[-7, -2], [7, -2], [8, 17], [-8, 17]], '#c9ced4', {sheen: 1}, 3); x.restore(); },
  hairBack: (x, h, _p, t) => { const s = Math.sin(t * 2.2) * 1.6 - h.turn * 9; panel(x, [[-h.w * 0.5, -h.h * 0.36], [0, -h.h * 0.58], [h.w * 0.5, -h.h * 0.36], [h.w * 0.62 + s, h.h * 0.14], [h.w * 0.58 + s, h.h * 0.44], [h.w * 0.42 + s, h.h * 0.36], [h.w * 0.3 + s, h.h * 0.52], [0, h.h * 0.42], [-h.w * 0.3 + s, h.h * 0.52], [-h.w * 0.42 + s, h.h * 0.36], [-h.w * 0.58 + s, h.h * 0.44], [-h.w * 0.62 + s, h.h * 0.14]], '#3b2529', {fabric: 'hair', dark: 0.55, scale: 0.5}, 5, true); },
  hair: fringe('#46292c', LOCKS_WILD), face: (x, h) => { const X = h.turn * h.w * 0.22; [-3, 0, 3].forEach((q) => brush(x, curve([[X + q, h.h * 0.35], [X + q * 1.3, h.h * 0.4], [X + q * 0.6, h.h * 0.46]]), 1.6, 2.2, 0.6)); [-1, 1].forEach((s) => brush(x, curve([[X + s * 3, h.h * 0.145], [X + s * 9, h.h * 0.13], [X + s * 14, h.h * 0.16]]), 1.2, 2, 0.6)); },
};
/** islanders */
export const FARMER: Figure = {
  id: 'farmer', head: [90, 94], skin: '#ecc9a2', body: [46, 64, 80], leg: 62, cloth: '#d8cfae', fabric: 'canvas', jaw: 0.04,
  wear: (x, b) => { if (!b.back) { panel(x, [[b.c(0) - 11, b.t - 3], [b.c(0) + 11, b.t - 3], [b.c(0.3), Y(b, 0.3)]], '#ecc9a2', {}, 2.4); seam(x, [[b.c(0.3), Y(b, 0.3)], [b.c(1), 0]], 0.6); [0.42, 0.56].forEach((k) => button(x, b.c(k), Y(b, k), 2, '#8a6a3a')); } panel(x, [[-b.wb, Y(b, 0.74)], [b.wb, Y(b, 0.74)], [b.wb, 5], [-b.wb, 5]], '#3f5f7a', {fabric: 'canvas'}, 3); creases(x, b, 2); dirt(x, b, 7, 6); },
  hair: fringe('#2b2028', LOCKS_NEAT), hat: wideBrim({brim: '#caa14e', crown: '#caa14e', fab: 'straw', point: true, w: 0.78, ch: 36}), face: moustache('#2b2028', 15, 4),
};
export const WOMAN: Figure = {
  id: 'woman', head: [92, 92], skin: '#efcfa8', body: [42, 80, 92], leg: 50, cloth: '#2f7f80', fabric: 'canvas', brow: 0.7,
  wear: (x, b) => { panel(x, [[-b.wb, Y(b, 0.48)], [b.wb, Y(b, 0.48)], [b.wb, 6], [-b.wb, 6]], '#b8453a', {fabric: 'canvas'}, 3); for (let i = 0; i < 9; i++) seam(x, curve([[-30 + i * 7.5, Y(b, 0.5)], [-34 + i * 8.6, Y(b, 0.75)], [-38 + i * 9.6, 2]]), 0.32, 1.8); panel(x, [[-b.wb, -13], [b.wb, -13], [b.wb, -8], [-b.wb, -8]], '#f0c45a', {}, 1.6); if (!b.back) panel(x, [[b.c(0) - 13, b.t - 3], [b.c(0) + 13, b.t - 3], [b.c(0.15), Y(b, 0.18)]], '#efcfa8', {}, 2.4); },
  hairBack: (x, h) => panel(x, [[-h.w * 0.54, -h.h * 0.3], [0, -h.h * 0.6], [h.w * 0.54, -h.h * 0.3], [h.w * 0.56, h.h * 0.25], [h.w * 0.36, h.h * 0.52], [-h.w * 0.36, h.h * 0.52], [-h.w * 0.56, h.h * 0.25]], '#2b2028', {fabric: 'hair'}, 4.6, true), hair: fringe('#2b2028', [[0.47, 0.1], [0.38, -0.12], [0.02, -0.36], [0, -0.37], [-0.38, -0.12], [-0.47, 0.1]]),
  hat: (x, h) => panel(x, [[-h.w * 0.53, -h.h * 0.2], [-h.w * 0.4, -h.h * 0.52], [0, -h.h * 0.63], [h.w * 0.4, -h.h * 0.52], [h.w * 0.53, -h.h * 0.2], [h.w * 0.3, -h.h * 0.33], [0, -h.h * 0.38], [-h.w * 0.3, -h.h * 0.33]], '#f0dcb0', {fabric: 'plaid', scale: 0.3}, 4.6, true),
};
/** 1945 street: the newspaper boy */
export const NEWSBOY: Figure = {
  id: 'newsboy', head: [98, 90], jaw: 0.05, body: [42, 56, 58], leg: 44, cloth: '#efe3c8', fabric: 'canvas', brow: 0.8,
  wear: (x, b) => { panel(x, [[-b.wb, Y(b, 0.62)], [b.wb, Y(b, 0.62)], [b.wb, 5], [-b.wb, 5]], '#5a4660', {fabric: 'wool'}, 3); creases(x, b, 4); },
  over: (x, b) => { [-1, 1].forEach((s) => { const c = curve([[s * b.wt * 0.3, b.t + 3], [s * b.wt * 0.36, Y(b, 0.3)], [s * b.wb * 0.28, Y(b, 0.64)]]); brush(x, c, 6.4, 6.4, 6.4); brush(x, c, 3.4, 3.4, 3.4, '#a8452f'); }); panel(x, [[b.w(1) * 0.1, Y(b, 0.5)], [b.w(1) * 1.2, Y(b, 0.44)], [b.w(1) * 1.24, 2], [b.w(1) * 0.1, 6]], '#a5713f', {fabric: 'canvas'}, 3.4); panel(x, [[b.w(1) * 0.2, Y(b, 0.36)], [b.w(1) * 1.1, Y(b, 0.31)], [b.w(1) * 1.12, Y(b, 0.52)], [b.w(1) * 0.2, Y(b, 0.56)]], '#efe6cd', {}, 2.6); },
  hair: fringe('#4a2f28', LOCKS_WILD), hat: flatCap('#7a6a86'),
};
export const GENT: Figure = { id: 'gent', head: [94, 96], body: [50, 72, 88], leg: 70, cloth: '#4e5f86', fabric: 'wool', wear: (x, b) => { panel(x, [[b.c(0) - 14, b.t - 4], [b.c(0) + 14, b.t - 4], [b.c(0.5), Y(b, 0.5)]], '#f5efe0', {}, 2.6); panel(x, [[b.c(0) - 4, b.t + 5], [b.c(0) + 4, b.t + 5], [b.c(0.4) + 5, Y(b, 0.36)], [b.c(0.4), Y(b, 0.45)], [b.c(0.4) - 5, Y(b, 0.36)]], '#b5322c', {fabric: 'rib', scale: 0.3}, 2); seam(x, [[b.c(0.5), Y(b, 0.5)], [b.c(1), 0]], 0.8, 2.6); [0.62, 0.78].forEach((k) => button(x, b.c(k) + 5, Y(b, k), 2.8, '#2c2530')); creases(x, b, 6); }, hair: fringe('#2b2028', LOCKS_NEAT), face: moustache('#2b2028', 17, -3), hat: wideBrim({brim: '#5b4a5e', crown: '#67546b', fab: 'wool', band: '#2c2530', w: 0.68, ch: 32, droop: 3}) };
export const LADY: Figure = { ...WOMAN, id: 'lady', skin: '#fbf1e6', cloth: '#d9788a', hat: (x, h) => { panel(x, [[-h.w * 0.5, -h.h * 0.26], [-h.w * 0.44, -h.h * 0.62], [0, -h.h * 0.7], [h.w * 0.44, -h.h * 0.62], [h.w * 0.5, -h.h * 0.26], [0, -h.h * 0.36]], '#7a3d6b', {fabric: 'wool'}, 4.8, true); panel(x, [[-h.w * 0.5, -h.h * 0.36], [0, -h.h * 0.45], [h.w * 0.5, -h.h * 0.36], [h.w * 0.5, -h.h * 0.27], [0, -h.h * 0.36], [-h.w * 0.5, -h.h * 0.27]], '#f0c45a', {}, 2.4); } };
/** Suzuki's other two wishes */
export const PANDA: Figure = {
  id: 'panda', head: [108, 92], jaw: 0.07, body: [70, 92, 72], leg: 30, cloth: '#fbf7ef', fabric: 'none', limb: 13,
  wear: (x, b) => panel(x, [[-b.wb, b.t - 2], [b.wb, b.t - 2], [b.wb * 0.7, Y(b, 0.34)], [0, Y(b, 0.42)], [-b.wb * 0.7, Y(b, 0.34)]], '#2b2430', {fabric: 'hair'}, 0, true),
  hairBack: (x, h) => [-1, 1].forEach((s) => panel(x, [...Array(10)].map((_, i) => [s * h.w * 0.38 + Math.cos(i * 0.628) * 17, -h.h * 0.46 + Math.sin(i * 0.628) * 16] as P), '#2b2430', {fabric: 'hair'}, 4.6, true)),
  face: (x, h) => { [-1, 1].forEach((s) => { x.save(); x.translate(s * h.w * 0.19, h.h * 0.0); x.rotate(s * 0.5); x.fillStyle = '#2b2430'; x.beginPath(); x.ellipse(0, 0, 15, 21, 0, 0, 7); x.fill(); x.restore(); }); x.fillStyle = INK; x.beginPath(); x.ellipse(0, h.h * 0.13, 6, 4.4, 0, 0, 7); x.fill(); },
};
export const YETI: Figure = {
  id: 'yeti', head: [96, 88], jaw: 0.1, skin: '#9fb8cf', body: [96, 116, 104], leg: 34, cloth: '#eef5fa', fabric: 'hair', limb: 12, brow: 2, browCol: '#eef5fa',
  wear: (x, b) => { const r = rand(5); for (let i = 0; i < 44; i++) { const X = (r() - 0.5) * b.wb, y = Y(b, 0.1 + r() * 0.85); brush(x, curve([[X, y], [X + 2, y + 6], [X - 2, y + 12]]), 0.8, 2.6, 0.4, 'rgba(110,140,175,0.5)'); } },
  hairBack: (x, h) => { const n = 20; const p: P[] = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, R = i % 2 ? 0.58 : 0.7; p.push([Math.cos(a) * h.w * R, Math.sin(a) * h.h * R]); } panel(x, p, '#eef5fa', {fabric: 'hair', dark: 0.4}, 4.6); },
  face: (x, h) => [-1, 1].forEach((s) => { poly(x, [[s * 12 - 4, h.h * 0.25], [s * 12 + 4, h.h * 0.25], [s * 12, h.h * 0.36]]); x.fillStyle = '#fffdf4'; x.fill(); x.lineWidth = 2; x.strokeStyle = INK; x.stroke(); }),
};
export const PILOT: Figure = { ...GENT, id: 'pilot', cloth: '#7a5230', fabric: 'leather', wear: (x, b) => { panel(x, [[-20, b.t - 4], [20, b.t - 4], [14, b.t + 16], [-14, b.t + 16]], '#f1e6cc', {fabric: 'hair'}, 3, true); }, face: undefined, hat: (x, h) => { panel(x, [[-h.w * 0.54, h.h * 0.12], [-h.w * 0.52, -h.h * 0.36], [0, -h.h * 0.62], [h.w * 0.52, -h.h * 0.36], [h.w * 0.54, h.h * 0.12], [h.w * 0.4, -h.h * 0.2], [0, -h.h * 0.3], [-h.w * 0.4, -h.h * 0.2]], '#7a4a28', {fabric: 'leather', sheen: 0.8}, 5, true); [-1, 1].forEach((s) => { x.fillStyle = '#9fd3e6'; x.beginPath(); x.arc(s * 17, -h.h * 0.38, 13, 0, 7); x.fill(); x.lineWidth = 5; x.strokeStyle = INK; x.stroke(); }); } };

/** steel helmet with strap, dents and net */
const helmet = (col: string, o: {brim?: number; net?: boolean; strap?: boolean} = {}): HeadLayer => (x, h) => {
  const w = h.w, top = -h.h * 0.5, T = h.turn, br = o.brim ?? 0.56; const dome = () => { x.beginPath(); x.moveTo(-w * br, top + 24); x.bezierCurveTo(-w * 0.6, top - 34, w * 0.6, top - 34, w * br, top + 24); x.quadraticCurveTo(0, top + 13, -w * br, top + 24); x.closePath(); };
  volume(x, dome, {x: -w * br, y: top - 20, w: w * br * 2, h: 44}, col, {fabric: 'leather', scale: 0.4, dark: 0.55, sheen: 1.1});
  x.save(); dome(); x.clip(); if (o.net) for (let i = -7; i <= 7; i++) { seam(x, curve([[i * w * 0.09 - 20, top - 26], [i * w * 0.1, top], [i * w * 0.1 + 20, top + 26]]), 0.4, 1.3); seam(x, curve([[i * w * 0.09 + 20, top - 26], [i * w * 0.1, top], [i * w * 0.1 - 20, top + 26]]), 0.4, 1.3); } brush(x, curve([[-w * 0.2 + T * 10, top - 12], [-w * 0.12 + T * 10, top - 7], [-w * 0.05 + T * 10, top - 10]]), 0.8, 2.4, 0.8, 'rgba(30,16,30,.5)'); x.restore(); ink(x, dome, 5.4);
  const rim: P[] = [[-w * (br + 0.03), top + 21], [0, top + 10], [w * (br + 0.03), top + 21], [w * (br + 0.02), top + 29], [0, top + 19], [-w * (br + 0.02), top + 29]]; panel(x, rim, shade(col, -0.18), {sheen: 0.9}, 4.2);
  if (o.strap && !h.back) [-1, 1].forEach((k) => brush(x, curve([[k * w * 0.49, top + 26], [k * w * 0.47, h.h * 0.2], [k * w * 0.16 + T * 14, h.h * 0.47]]), 3.4, 3.4, 3, '#4a2f22'));
};
const webbing = (x: C2, b: B, c: string) => { [-1, 1].forEach((k) => { const q = curve([[k * b.wt * 0.34, b.t + 3], [k * b.wt * 0.3, Y(b, 0.35)], [k * b.w(0.6) * 0.5, Y(b, 0.62)]]); brush(x, q, 8, 8, 8); brush(x, q, 4.6, 4.6, 4.6, c); }); beltOver(x, b, 0.61, c, '#c9b07a', 8); if (!b.back) [-22, -8, 8, 22].forEach((q) => pouch(x, b.c(0.6) + q, Y(b, 0.59), 12, 13, shade(c, -0.08))); };
/** the last day of the war: four ordinary soldiers from two sides */
export const TOM: Figure = { id: 'tom', head: [104, 92], jaw: 0.1, skin: '#fbe6d6', body: [52, 74, 80], leg: 60, cloth: '#66724a', fabric: 'canvas', brow: 1.3, wear: (x, b) => { tunic(b, x, '#66724a', {fab: 'canvas'}); dirt(x, b, 3); }, over: (x, b) => webbing(x, b, '#a8935c'), hair: fringe('#a8622f', LOCKS_NEAT), hat: helmet('#5d6a45', {net: true, strap: true, brim: 0.57}), face: (x, h) => { const r = rand(5); for (let i = 0; i < 16; i++) { x.fillStyle = 'rgba(190,100,60,.55)'; x.beginPath(); x.arc((r() - 0.5) * 62 + h.turn * 18, 9 + r() * 12, 1.3, 0, 7); x.fill(); } } };
export const BILL: Figure = { ...TOM, id: 'bill', head: [90, 106], jaw: -0.03, skin: '#c98f63', body: [46, 60, 94], leg: 72, cloth: '#7a7a4c', wear: (x, b) => { tunic(b, x, '#7a7a4c', {fab: 'canvas'}); dirt(x, b, 9); }, hair: fringe('#2b2028', LOCKS_NEAT), face: moustache('#2b2028', 20, 3) };
export const KENJI: Figure = { id: 'kenji', head: [96, 94], jaw: 0.05, skin: '#f8ead6', body: [48, 66, 78], leg: 60, cloth: '#b08d4c', fabric: 'wool', brow: 1.5, wear: (x, b) => { tunic(b, x, '#b08d4c'); dirt(x, b, 5); }, over: (x, b) => { strap(x, b, 1, '#6d4024', 6); beltOver(x, b, 0.61, '#6d4024'); if (!b.back) [-19, 19].forEach((q) => pouch(x, b.c(0.6) + q, Y(b, 0.59), 15, 14, '#7a4a28')); }, hair: fringe('#2b2028', LOCKS_NEAT), hat: helmet('#a5824a', {strap: true, brim: 0.53}), face: stubble(0.3, 6) };
export const GORO: Figure = { ...KENJI, id: 'goro', head: [108, 88], jaw: 0.12, body: [58, 86, 76], leg: 48, cloth: '#9a7f4a', wear: (x, b) => { tunic(b, x, '#9a7f4a'); dirt(x, b, 12); }, face: moustache('#2b2028', 24, -4) };
/** Onoda some ten years in: first patches, first beard */
export const ONODA_MID: Figure = { ...ONODA, id: 'onodamid', skin: '#faeedd', cloth: '#a8945a', wear: (x, b) => { tunic(b, x, '#a8945a'); dirt(x, b, 8, 9); patch(x, b.c(0.45) + 13, Y(b, 0.48), 15, 12, 0.25, '#7a8450'); }, hat: fieldCap('#a8945a', {worn: true}), hatBack: flaps('#a8945a'), hair: fringe('#2b2028', LOCKS_WILD), face: all(smudge(0.3, 0.2, 14), stubble(0.35)) };
/** a helmet on its own, for throwing */
export const drawHelmet = (x: C2, k: number) => { const c = k % 2 ? '#b08d50' : '#66744a', in0 = () => { x.beginPath(); x.ellipse(0, 0, 54, 13, 0, 0, 7); }, dome = () => { x.beginPath(); x.moveTo(-54, 0); x.bezierCurveTo(-54, -66, 54, -66, 54, 0); x.quadraticCurveTo(0, 25, -54, 0); x.closePath(); }; volume(x, in0, {x: -54, y: -13, w: 108, h: 26}, '#3b2c30', {dark: 0.6, sheen: 0}); volume(x, dome, {x: -54, y: -50, w: 108, h: 62}, c, {fabric: 'leather', scale: 0.4, dark: 0.5, sheen: 1.1}); x.save(); dome(); x.clip(); if (k % 2 === 0) for (let i = -8; i <= 8; i++) { seam(x, [[i * 11 - 26, -52], [i * 11 + 18, 14]], 0.4, 1.4); seam(x, [[i * 11 + 26, -52], [i * 11 - 18, 14]], 0.4, 1.4); } x.restore(); ink(x, dome, 5.4); brush(x, curve([[-57, -1], [0, 26], [57, -1]]), 6, 9, 6, shade(c, -0.25)); brush(x, curve([[-44, 8], [-24, 44], [6, 40]]), 3.2, 3.4, 2.4, '#4a2f22'); };

export const CAST = {ONODA, ONODA_OLD, AKATSU, SHIMADA, KOZUKA, MAJOR, BOOKSELLER, MAJOR_OLD, SUZUKI, FARMER, WOMAN, NEWSBOY, GENT, LADY, PANDA, YETI, PILOT};
