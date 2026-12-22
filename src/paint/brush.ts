// Low-level "ink and paint" tools: brush strokes with pressure, fabric patterns, soft volume.
export type C2 = CanvasRenderingContext2D;
export type P = [number, number];
export const INK = '#1b1217';

export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

const hex = (c: string) => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const shade = (c: string, k: number) => {
  // k<0 darker (towards plum), k>0 lighter (towards warm white)
  const [r, g, b] = hex(c);
  const t = k < 0 ? [38, 20, 52] : [255, 246, 224];
  const m = Math.abs(k);
  return `rgb(${Math.round(mix(r, t[0], m))},${Math.round(mix(g, t[1], m))},${Math.round(mix(b, t[2], m))})`;
};
export const rgba = (c: string, a: number) => {
  const [r, g, b] = hex(c);
  return `rgba(${r},${g},${b},${a})`;
};

export const rand = (seed: number) => {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let r = Math.imul(a ^ (a >>> 15), 1 | a);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
};

/** sample a quadratic/cubic bezier into points */
export const curve = (p: P[], n = 18): P[] => {
  const out: P[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    let q = p.map((v) => [v[0], v[1]] as P);
    while (q.length > 1) q = q.slice(1).map((v, j) => [mix(q[j][0], v[0], t), mix(q[j][1], v[1], t)] as P);
    out.push(q[0]);
  }
  return out;
};

/** pressure-sensitive brush stroke: width runs w0 -> wm -> w1 along the points */
export const brush = (x: C2, pts: P[], w0: number, wm: number, w1: number, col: string = INK) => {
  const n = pts.length;
  const L: P[] = [], R: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    const t = i / (n - 1);
    const w = (t < 0.5 ? mix(w0, wm, Math.sin(t * Math.PI)) : mix(w1, wm, Math.sin(t * Math.PI))) / 2;
    L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]);
    R.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  x.fillStyle = col;
  x.beginPath();
  L.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
  R.reverse().forEach((p) => x.lineTo(p[0], p[1]));
  x.closePath();
  x.fill();
  // round ends
  x.beginPath(); x.arc(pts[0][0], pts[0][1], w0 / 2, 0, 7); x.fill();
  x.beginPath(); x.arc(pts[n - 1][0], pts[n - 1][1], w1 / 2, 0, 7); x.fill();
};

export const poly = (x: C2, pts: P[], close = true) => {
  x.beginPath();
  pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
  if (close) x.closePath();
};
/** smooth closed path through points (Catmull-Rom) */
export const smooth = (x: C2, p: P[], close = true) => {
  const n = p.length;
  x.beginPath();
  x.moveTo(p[0][0], p[0][1]);
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const g = (k: number) => (close ? p[(k + n) % n] : p[cl(k, 0, n - 1)]);
    const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    x.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  if (close) x.closePath();
};

/** ink contour, heavier on the lower-right like a loaded brush */
export const ink = (x: C2, path: () => void, w = 5) => {
  x.save();
  x.lineJoin = 'round';
  x.lineCap = 'round';
  x.strokeStyle = INK;
  x.lineWidth = w;
  path();
  x.stroke();
  x.translate(w * 0.16, w * 0.26);
  x.lineWidth = w * 0.92;
  path();
  x.stroke();
  x.restore();
};

// ---------- fabric ----------
type Fab = 'wool' | 'canvas' | 'knit' | 'denim' | 'straw' | 'rib' | 'plaid' | 'hair' | 'leather' | 'none';
const tiles = new Map<string, HTMLCanvasElement>();
const tile = (f: Fab) => {
  let c = tiles.get(f);
  if (c) return c;
  const S = 96;
  c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!;
  const r = rand(f.length * 91 + 7);
  const dk = (a: number) => `rgba(40,20,45,${a})`, lt = (a: number) => `rgba(255,246,225,${a})`;
  if (f === 'wool' || f === 'denim') {
    for (let i = -S; i < S * 2; i += f === 'denim' ? 4 : 5) {
      x.strokeStyle = i % 2 ? dk(0.2) : lt(0.16);
      x.lineWidth = 1.4;
      for (const o of [-S, 0, S]) { x.beginPath(); x.moveTo(i + o, 0); x.lineTo(i + o + S, S); x.stroke(); }
    }
    for (let i = 0; i < 260; i++) { x.fillStyle = r() > 0.5 ? dk(0.18) : lt(0.16); x.fillRect(r() * S, r() * S, 1 + r() * 3, 1); }
  } else if (f === 'canvas') {
    for (let i = 0; i < S; i += 4) {
      x.fillStyle = dk(0.13); x.fillRect(i, 0, 1.4, S); x.fillRect(0, i, S, 1.4);
      x.fillStyle = lt(0.12); x.fillRect(i + 2, 0, 1, S);
    }
    for (let i = 0; i < 90; i++) { x.fillStyle = dk(0.1); x.fillRect(r() * S, r() * S, 5 * r(), 1.5); }
  } else if (f === 'knit') {
    for (let j = 0; j < S; j += 8) for (let i = 0; i < S; i += 8) {
      x.strokeStyle = dk(0.3); x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(i, j); x.lineTo(i + 4, j + 6); x.lineTo(i + 8, j); x.stroke();
      x.strokeStyle = lt(0.18); x.beginPath(); x.moveTo(i + 1, j - 1.6); x.lineTo(i + 4, j + 3); x.stroke();
    }
  } else if (f === 'rib') {
    for (let i = 0; i < S; i += 6) { x.fillStyle = dk(0.22); x.fillRect(i, 0, 1.8, S); x.fillStyle = lt(0.2); x.fillRect(i + 2.6, 0, 1.2, S); }
  } else if (f === 'plaid') {
    x.fillStyle = dk(0.3); x.fillRect(0, 0, 20, S); x.fillRect(0, 0, S, 20);
    x.fillStyle = lt(0.35); x.fillRect(48, 0, 4, S); x.fillRect(0, 48, S, 4);
    x.fillStyle = dk(0.3); x.fillRect(70, 0, 4, S); x.fillRect(0, 70, S, 4);
  } else if (f === 'straw') {
    for (let j = 0; j < S; j += 7) {
      x.strokeStyle = dk(0.42); x.lineWidth = 1.6; x.beginPath(); x.moveTo(0, j); x.lineTo(S, j); x.stroke();
      for (let i = (j / 7) % 2 ? 0 : 6; i < S; i += 12) { x.strokeStyle = dk(0.3); x.beginPath(); x.moveTo(i, j); x.lineTo(i + 5, j + 7); x.stroke(); x.strokeStyle = lt(0.4); x.beginPath(); x.moveTo(i + 2, j + 1); x.lineTo(i + 7, j + 5); x.stroke(); }
    }
  } else if (f === 'leather') {
    for (let i = 0; i < 160; i++) { x.fillStyle = r() > 0.5 ? dk(0.13) : lt(0.1); x.beginPath(); x.arc(r() * S, r() * S, 1 + r() * 2.5, 0, 7); x.fill(); }
  } else if (f === 'hair') {
    for (let i = 0; i < 40; i++) { x.strokeStyle = r() > 0.6 ? lt(0.14) : dk(0.4); x.lineWidth = 1 + r() * 1.5; const a = r() * S; x.beginPath(); x.moveTo(a, 0); x.lineTo(a, S); x.stroke(); }
  }
  tiles.set(f, c);
  return c;
};
export type Fabric = Fab;

/** paint a cloth/skin volume inside a path: base, weave, soft plum shade, warm sheen, rim */
export const volume = (
  x: C2, path: () => void, b: {x: number; y: number; w: number; h: number}, col: string,
  o: {fabric?: Fab; sheen?: number; dark?: number; side?: number; scale?: number} = {},
) => {
  const {fabric = 'none', sheen = 0.5, dark = 0.55, side = 1, scale = 0.42} = o;
  x.save();
  path();
  x.clip();
  x.fillStyle = col;
  x.fillRect(b.x - 9, b.y - 9, b.w + 18, b.h + 18);
  if (fabric !== 'none') {
    x.save();
    x.translate(b.x, b.y);
    x.scale(scale, scale);
    x.fillStyle = x.createPattern(tile(fabric), 'repeat')!;
    x.fillRect(-20 / scale, -20 / scale, (b.w + 40) / scale, (b.h + 40) / scale);
    x.restore();
  }
  // core shadow: a big soft ball of light offset to the lit side
  const cx = b.x + b.w * (0.5 - 0.2 * side), cy = b.y + b.h * 0.34, R = Math.max(b.w, b.h);
  let g = x.createRadialGradient(cx, cy, R * 0.12, cx + side * b.w * 0.06, cy + b.h * 0.06, R * 0.86);
  g.addColorStop(0, 'rgba(62,28,86,0)');
  g.addColorStop(0.5, `rgba(62,28,86,${dark * 0.16})`);
  g.addColorStop(0.78, `rgba(58,26,84,${dark * 0.55})`);
  g.addColorStop(1, `rgba(44,18,70,${dark})`);
  x.fillStyle = g;
  x.fillRect(b.x - 9, b.y - 9, b.w + 18, b.h + 18);
  // sheen streak
  if (sheen > 0) {
    x.save();
    x.translate(b.x + b.w * (0.5 - 0.27 * side), b.y + b.h * 0.42);
    x.rotate(0.12 * side);
    x.scale(b.w * 0.13, b.h * 0.34);
    g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(255,250,232,${sheen * 0.62})`);
    g.addColorStop(0.55, `rgba(255,250,232,${sheen * 0.24})`);
    g.addColorStop(1, 'rgba(255,250,232,0)');
    x.fillStyle = g;
    x.fillRect(-1, -1, 2, 2);
    x.restore();
  }
  x.restore();
};

/** pre-baked hemisphere normals; drawn into the normal canvas clipped to each volume */
let sph: HTMLCanvasElement | null = null;
const sphere = () => {
  if (sph) return sph;
  const S = 256;
  sph = document.createElement('canvas');
  sph.width = sph.height = S;
  const x = sph.getContext('2d')!;
  const im = x.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    let u = ((i + 0.5) / S * 2 - 1) * 1.6, v = (1 - (j + 0.5) / S * 2) * 1.6;
    const d = Math.hypot(u, v);
    if (d > 0.9) { const f = 0.9 / d * Math.max(0, 1 - Math.max(0, d - 1) / 0.55); u *= f; v *= f; } // fades to flat outside the volume
    const k = (j * S + i) * 4;
    im.data[k] = (u * 0.5 + 0.5) * 255; im.data[k + 1] = (v * 0.5 + 0.5) * 255;
    im.data[k + 2] = (Math.sqrt(Math.max(0, 1 - u * u - v * v)) * 0.5 + 0.5) * 255; im.data[k + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return sph;
};
export const bump = (n: C2 | null, path: ((c: C2) => void) | null, b: {x: number; y: number; w: number; h: number}, under = false) => {
  if (!n) return;
  n.save();
  if (path) { path(n); n.clip(); }
  if (under) n.globalCompositeOperation = 'destination-over';
  const m = n.getTransform();
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const X = m.a * cx + m.c * cy + m.e, Y = m.b * cx + m.d * cy + m.f, s = Math.hypot(m.a, m.b), sy = Math.hypot(m.c, m.d);
  n.setTransform(1, 0, 0, 1, 0, 0);
  n.drawImage(sphere(), X - b.w * s * 0.864, Y - b.h * sy * 0.864, b.w * s * 1.728, b.h * sy * 1.728);
  n.restore();
};
