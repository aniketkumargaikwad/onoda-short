// The illustrated actor: big egg head, bean body, noodle limbs, expressive lids.
// Units "u": head is ~100u wide, feet stand on y=0, canvas y grows downwards.
import {C2, P, INK, brush, bump, cl, curve, ink, mix, poly, rgba, shade, smooth, volume, Fabric} from './brush';
import {drawProp, PropId} from './props2d';

export type Eyes = 'lid' | 'ring' | 'happy' | 'shut' | 'dot';
export type Mouth = 'flat' | 'smirk' | 'smile' | 'grin' | 'frown' | 'o' | 'grit' | 'wobble' | 'shout' | 'talk';
export type Held = {id: PropId; hand?: 'l' | 'r'; at?: P; rot?: number; s?: number; layer?: 'behind' | 'mid' | 'front'; arg?: any};
export type Pose = {
  turn: number; back: boolean; tilt: number; headX: number; headY: number;
  lean: number; crouch: number; squash: number; bob: number;
  hl: P; hr: P; bendL: number; bendR: number; lBack: boolean; rBack: boolean; top: '' | 'l' | 'r' | 'lr'; point: '' | 'l' | 'r' | 'lr';
  fl: P; fr: P; kneeL: number; kneeR: number; toe: number;
  eyes: Eyes; lid: number; look: P; brow: P; mouth: Mouth; open: number;
  sweat: number; tear: number; vein: number; blush: number; held: Held[]; hatOff: boolean; hatLift: number; side: number;
};
export const BASE: Pose = {
  turn: 0, back: false, tilt: 0, headX: 0, headY: 0, lean: 0, crouch: 0, squash: 1, bob: 0,
  hl: [-15, -56], hr: [15, -56], bendL: 1, bendR: 1, lBack: false, rBack: false, top: '', point: '',
  fl: [-15, 0], fr: [15, 0], kneeL: 1, kneeR: 1, toe: 0,
  eyes: 'lid', lid: 0.35, look: [0, 0], brow: [0, 0], mouth: 'flat', open: 0,
  sweat: 0, tear: 0, vein: 0, blush: 0, held: [], hatOff: false, hatLift: 0, side: 1,
};

/** body box handed to the tailor functions */
export type B = {t: number; b: number; wt: number; wb: number; h: number; c: (k: number) => number; w: (k: number) => number; turn: number; back: boolean};
export type Layer = (x: C2, b: B, p: Pose, t: number) => void;
export type HeadLayer = (x: C2, h: {w: number; h: number; turn: number; back: boolean}, p: Pose, t: number) => void;
export type Figure = {
  id: string; head: P; jaw?: number; chin?: number; skin?: string; body: [number, number, number]; leg: number;
  cloth: string; fabric: Fabric; sleeve?: string;
  wear?: Layer; over?: Layer; pack?: Layer;
  hairBack?: HeadLayer; hair?: HeadLayer; hatBack?: HeadLayer; hat?: HeadLayer; face?: HeadLayer; limb?: number; brow?: number; browCol?: string;
};

const headPts = (w: number, h: number, jaw = 0, chin = 0): P[] =>
  [...Array(28)].map((_, i) => {
    const a = (i / 28) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), n = 2.25;
    const px = Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * (w / 2) * (1 + jaw * s);
    return [px, Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * (h / 2) * (s > 0 ? 1 + chin : 1)] as P;
  });

const beanPts = (b: B): P[] => {
  const {t, b: bt, wt, wb, h} = b;
  const r: P[] = [[0, t], [wt * 0.36, t + 2.5], [wt * 0.52, t + h * 0.17], [mix(wt, wb, 0.62) * 0.52, t + h * 0.45], [wb * 0.51, t + h * 0.74], [wb * 0.46, bt - h * 0.07], [wb * 0.3, bt], [0, bt + 1.2]];
  return [...r, ...r.slice(1, -1).reverse().map(([x, y]) => [-x, y] as P)];
};

const limbJoint = (a: P, b: P, len: number, bend: number): P => {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(1, Math.hypot(dx, dy));
  const h = Math.sqrt(Math.max(0, (len * len) / 4 - (d * d) / 4));
  return [(a[0] + b[0]) / 2 - (dy / d) * h * bend, (a[1] + b[1]) / 2 + (dx / d) * h * bend];
};
const noodle = (x: C2, a: P, j: P, b: P, w: number) => {
  // pull the control past the joint so the curve really passes through it
  const c: P = [2 * j[0] - (a[0] + b[0]) / 2, 2 * j[1] - (a[1] + b[1]) / 2];
  const pts = curve([a, [mix(j[0], c[0], 0.75), mix(j[1], c[1], 0.75)], b], 22);
  brush(x, pts, w * 1.06, w, w * 0.9, INK);
  brush(x, pts.slice(3, 17).map(([u, v]) => [u - w * 0.17, v - w * 0.12]), 0.3, w * 0.24, 0.3, 'rgba(168,140,170,0.55)');
};
const hand = (x: C2, at: P, from: P, r: number, point: boolean) => {
  if (point) {
    const a = Math.atan2(at[1] - from[1], at[0] - from[0]);
    brush(x, [[at[0], at[1]], [at[0] + Math.cos(a) * r * 2.5, at[1] + Math.sin(a) * r * 2.5]], r * 0.9, r * 0.85, r * 0.65);
    brush(x, [[at[0], at[1]], [at[0] + Math.cos(a - 1.5) * r * 1.4, at[1] + Math.sin(a - 1.5) * r * 1.4]], r * 0.8, r * 0.7, r * 0.6);
  }
  x.fillStyle = INK;
  x.beginPath(); x.arc(at[0], at[1], r, 0, 7); x.fill();
  x.fillStyle = 'rgba(190,165,190,0.5)';
  x.beginPath(); x.ellipse(at[0] - r * 0.32, at[1] - r * 0.36, r * 0.32, r * 0.2, -0.6, 0, 7); x.fill();
};

const paintFace = (x: C2, f: Figure, p: Pose, w: number, h: number) => {
  const T = p.turn, far = Math.sign(T) || 1;
  const cx = T * w * 0.2, ey = -h * 0.02;
  const gap = w * 0.185 * (1 - 0.16 * Math.abs(T));
  const eye = (s: number) => {
    const isFar = s === far && Math.abs(T) > 0.15;
    const k = isFar ? 1 - 0.26 * Math.abs(T) : 1;
    const ex = cx + s * gap * (isFar ? 1 - 0.1 * Math.abs(T) : 1 + 0.1 * Math.abs(T));
    const lx = p.look[0], ly = p.look[1];
    x.save();
    x.translate(ex, ey);
    x.scale(k, 1);
    if (p.eyes === 'ring') {
      const R = w * 0.118;
      x.fillStyle = '#fffdf8'; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill();
      x.save(); x.beginPath(); x.arc(0, 0, R, 0, 7); x.clip();
      x.fillStyle = 'rgba(90,60,120,0.16)'; x.fillRect(-R, -R, R * 2, R * 0.75);
      x.fillStyle = INK; x.beginPath(); x.arc(lx * R * 0.42, ly * R * 0.42, R * 0.5, 0, 7); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(lx * R * 0.42 - R * 0.17, ly * R * 0.42 - R * 0.19, R * 0.16, 0, 7); x.fill();
      const lid = cl(p.lid - 0.35) / 0.65; // wide eyes are fully open at the resting lid
      if (lid > 0.02) { x.fillStyle = shade(f.skin ?? '#fbf7f2', -0.1); x.fillRect(-R - 2, -R - 2, R * 2 + 4, R * 2 * lid + 2); }
      x.restore();
      if (lid > 0.02) brush(x, [[-R, -R + R * 2 * lid], [0, -R + R * 2 * lid - 1], [R, -R + R * 2 * lid]], 3, 4.2, 3);
      x.strokeStyle = INK; x.lineWidth = 3.6; x.beginPath(); x.arc(0, 0, R, 0, 7); x.stroke();
      x.strokeStyle = 'rgba(60,40,70,0.4)'; x.lineWidth = 1.4; x.beginPath(); x.arc(0, 2, R + 4.2, 0.35, Math.PI - 0.35); x.stroke();
    } else if (p.eyes === 'happy' || p.eyes === 'shut') {
      const u = p.eyes === 'happy' ? -1 : 1;
      brush(x, curve([[-w * 0.095, 0], [0, u * w * 0.1], [w * 0.095, 0]]), 2.6, 5.2, 2.6);
      if (u > 0) [-0.06, 0, 0.06].forEach((o) => brush(x, [[w * o, w * 0.045], [w * o * 1.35, w * 0.085]], 2, 1.7, 1));
    } else {
      // heavy-lidded eye: dark half disc hanging from a thick lid line
      const lw = w * 0.115, op = mix(0.13, 0.03, cl(p.lid)) * w, tilt = -s * p.brow[1] * 0.4;
      x.rotate(tilt);
      x.save();
      x.beginPath(); x.rect(-lw * 1.3, -op * 0.55, lw * 2.6, w); x.clip();
      x.fillStyle = '#fffefa'; x.beginPath(); x.ellipse(0, -op * 0.2, lw * 0.94, op * 1.22, 0, 0, 7); x.fill();
      x.fillStyle = INK; x.beginPath(); x.ellipse(lx * lw * 0.42, ly * op * 0.24 - op * 0.1, w * 0.063, Math.min(op * 1.15, w * 0.088), 0, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.92)'; x.beginPath(); x.ellipse(lx * lw * 0.42 - w * 0.02, ly * op * 0.24 + op * 0.1, w * 0.017, w * 0.02, 0, 0, 7); x.fill();
      x.restore();
      brush(x, curve([[-lw, -op * 0.38], [0, -op * 0.72], [lw * 1.04, -op * 0.38]]), 3, 5, 3);
      brush(x, curve([[-lw * 0.6, op * 1.04], [0, op * 1.24], [lw * 0.6, op * 1.04]]), 0.6, 1.5, 0.6, 'rgba(60,40,70,0.55)');
    }
    x.restore();
    // brow
    const by = ey - w * (p.eyes === 'ring' ? 0.2 : 0.165) - p.brow[0] * w * 0.1, bw = w * 0.115 * k, a = -s * p.brow[1];
    x.save(); x.translate(ex, by); x.rotate(a);
    const th = (f.brow ?? 1) * 6.4;
    brush(x, curve([[-s * bw, 1.5], [0, -3.6], [s * bw, 2]]), th * 1.05, th, th * 0.35, f.browCol ?? INK);
    x.restore();
  };
  if (T > -0.93) eye(1);
  if (T < 0.93) eye(-1);
  // mouth
  const mx = cx * 1.12, my = h * 0.215;
  x.save();
  x.translate(mx, my);
  x.scale(1 - 0.18 * Math.abs(T), 1);
  const o = cl(p.open), m = p.mouth;
  const mouthHole = (rw: number, rh: number, teeth = true, tongue = true) => {
    const path = () => { x.beginPath(); x.ellipse(0, 0, rw, rh, 0, 0, 7); };
    x.fillStyle = '#4a1220'; path(); x.fill();
    x.save(); path(); x.clip();
    if (tongue) { x.fillStyle = '#d9606a'; x.beginPath(); x.ellipse(0, rh * 0.85, rw * 0.72, rh * 0.62, 0, 0, 7); x.fill(); }
    if (teeth) { x.fillStyle = '#fffdf4'; x.fillRect(-rw * 0.72, -rh * 1.1, rw * 1.44, rh * 0.52); }
    x.restore();
    x.strokeStyle = INK; x.lineWidth = 4; path(); x.stroke();
  };
  if (m === 'talk') {
    if (o < 0.12) brush(x, curve([[-9, 0], [0, 2], [9, -1]]), 2.6, 4.6, 2.6);
    else mouthHole(mix(9, 11.5, o), mix(3.5, 10.5, o), o > 0.3);
  } else if (m === 'shout') mouthHole(15, mix(9, 17, o));
  else if (m === 'o') mouthHole(mix(5, 9, o), mix(6, 12, o), false, o > 0.4);
  else if (m === 'grin') {
    const path = () => { x.beginPath(); x.moveTo(-17, -5); x.quadraticCurveTo(0, 0, 17, -5); x.quadraticCurveTo(13, 14, 0, 14); x.quadraticCurveTo(-13, 14, -17, -5); x.closePath(); };
    x.fillStyle = '#4a1220'; path(); x.fill();
    x.save(); path(); x.clip(); x.fillStyle = '#fffdf4'; x.fillRect(-20, -8, 40, 10); x.fillStyle = '#d9606a'; x.beginPath(); x.ellipse(0, 14, 10, 6, 0, 0, 7); x.fill(); x.restore();
    x.lineJoin = 'round'; x.strokeStyle = INK; x.lineWidth = 3.8; path(); x.stroke();
  } else if (m === 'grit') {
    const path = () => { x.beginPath(); x.roundRect(-15, -6, 30, 13, 5); };
    x.fillStyle = '#fffdf4'; path(); x.fill();
    x.strokeStyle = INK; x.lineWidth = 1.8; [-7.5, 0, 7.5].forEach((i) => { x.beginPath(); x.moveTo(i, -6); x.lineTo(i, 7); x.stroke(); });
    x.beginPath(); x.moveTo(-15, 0.5); x.lineTo(15, 0.5); x.stroke(); x.lineWidth = 3.8; path(); x.stroke();
  } else if (m === 'wobble') brush(x, [...Array(17)].map((_, i) => [-14 + i * 1.75, Math.sin(i * 1.15) * 2.6] as P), 2.6, 4, 2.6);
  else {
    const q: Record<string, P[]> = {flat: [[-10, 0], [0, 0.5], [10, -0.5]], smirk: [[-11, 2], [3, 4.5], [14, -5]], smile: [[-14, -4], [0, 9], [14, -4]], frown: [[-12, 5], [0, -6], [12, 5]]};
    brush(x, curve(q[m] ?? q.flat), 2.4, 4.8, 2.4);
    brush(x, curve([[-5, 7], [0, 8.6], [5, 7]]), 0.5, 1.7, 0.5, 'rgba(60,40,70,0.45)');
  }
  x.restore();
  if (p.blush > 0) [-1, 1].forEach((s) => { const g = x.createRadialGradient(cx + s * gap * 1.45, h * 0.13, 0, cx + s * gap * 1.45, h * 0.13, w * 0.11); g.addColorStop(0, `rgba(240,90,90,${0.42 * p.blush})`); g.addColorStop(1, 'rgba(240,90,90,0)'); x.fillStyle = g; x.fillRect(-w, -h, w * 2, h * 2); });
};

const drop = (x: C2, X: number, Y: number, s: number) => {
  x.save(); x.translate(X, Y); x.scale(s, s);
  const path = () => { x.beginPath(); x.moveTo(0, -12); x.bezierCurveTo(3, -5, 8, -1, 8, 4); x.arc(0, 4, 8, 0, Math.PI); x.bezierCurveTo(-8, -1, -3, -5, 0, -12); x.closePath(); };
  x.fillStyle = '#8fd6f2'; path(); x.fill();
  x.fillStyle = 'rgba(255,255,255,0.85)'; x.beginPath(); x.ellipse(-3, 3, 1.8, 3.6, 0.3, 0, 7); x.fill();
  x.strokeStyle = INK; x.lineWidth = 2.6; path(); x.stroke(); x.restore();
};

/** draws one frame of an actor. x: colour canvas, n: surface-normal canvas (same transform) */
export const drawFigure = (x: C2, n: C2 | null, f: Figure, pose: Partial<Pose>, t: number) => {
  const p: Pose = {...BASE, ...pose};
  const lw = f.limb ?? 6.8, [HW, HH] = f.head, [wt, wb, bh0] = f.body;
  const both = (fn: (c: C2) => void) => { fn(x); if (n) fn(n); };
  const hipY = -f.leg * (1 - 0.55 * p.crouch) - p.bob;
  const sq = p.squash * (1 + Math.sin(t * 2.4 + f.id.length) * 0.008);
  const bh = bh0 * sq, ws = 1 / Math.sqrt(sq);
  const b: B = {
    t: -bh, b: 0, wt: wt * ws, wb: wb * ws, h: bh, turn: p.turn, back: p.back,
    c: (k) => p.turn * mix(wt, wb, k) * 0.2, w: (k) => mix(wt, wb, Math.min(1, k * 1.5)) * ws * 0.5,
  };

  // ---- legs (behind the body)
  const leg = (s: number, foot: P, knee: number) => {
    const a: P = [s * wb * 0.2 + p.lean * 4, hipY - 6], e: P = [foot[0], -foot[1] - lw * 0.42];
    const j = limbJoint(a, e, f.leg * 1.04, knee * (s > 0 ? -1 : 1) * (Math.abs(p.turn) > 0.4 ? Math.sign(p.turn) * (s > 0 ? 1 : -1) * -1 : 0.55));
    noodle(x, a, j, e, lw);
    const dir = Math.abs(p.turn) > 0.3 ? Math.sign(p.turn) : s;
    const tw = p.toe * dir;
    brush(x, curve([[e[0] - dir * 2, e[1]], [e[0] + dir * 8, e[1] - 0.5 - tw * 5], [e[0] + dir * 15, e[1] + 0.6 - tw * 10]]), lw * 1.05, lw * 1.12, lw * 0.8);
  };
  if (p.fl) leg(-1, p.fl, p.kneeL);
  if (p.fr) leg(1, p.fr, p.kneeR);

  // ---- upper body frame
  both((c) => { c.save(); c.translate(0, hipY); c.rotate(p.lean); });
  const sy = -bh + 15;
  const sh = (s: number): P => [s * wt * 0.5 * (1 - 0.25 * Math.abs(p.turn)) + p.turn * 3, sy];
  const HL: P = [p.hl[0] * 1 + -wt * 0.5, sy - p.hl[1]], HR: P = [p.hr[0] + wt * 0.5, sy - p.hr[1]];
  const arm = (s: number) => {
    const a = sh(s), h = s < 0 ? HL : HR, bd = (s < 0 ? p.bendL : -p.bendR) * cl((h[1] - a[1] + 6) / 16, -1, 1); // elbows always point away from the body
    const j = limbJoint(a, h, bh * 0.86, bd);
    noodle(x, a, j, h, lw * 0.94);
    hand(x, h, j, lw * 1.02, p.point.includes(s < 0 ? 'l' : 'r'));
  };
  const held = (layer: string) => p.held.filter((q) => (q.layer ?? 'mid') === layer).forEach((q) => {
    const at = q.at ? ([q.at[0], sy - q.at[1]] as P) : q.hand === 'l' ? HL : HR;
    x.save(); x.translate(at[0], at[1]); x.rotate(q.rot ?? 0); x.scale(q.s ?? 1, q.s ?? 1);
    drawProp(x, q.id, q.arg, t);
    x.restore();
  });
  held('behind');
  if (f.pack && !p.back) f.pack(x, b, p, t);
  if (p.lBack) arm(-1);
  if (p.rBack) arm(1);
  const bp = beanPts(b), path = (c: C2) => smooth(c, bp);
  const box = {x: -Math.max(b.wt, b.wb) * 0.53, y: -bh, w: Math.max(b.wt, b.wb) * 1.06, h: bh};
  volume(x, () => path(x), box, f.cloth, {fabric: f.fabric, side: p.side, dark: 0.42, sheen: f.fabric === 'leather' ? 0.8 : 0.5});
  bump(n, null, {x: -box.w * 0.62, y: -bh * 1.12, w: box.w * 1.24, h: bh * 1.24});
  x.save(); path(x); x.clip();
  f.wear?.(x, b, p, t);
  // head casts a soft shade on the chest
  const g = x.createLinearGradient(0, -bh, 0, -bh * 0.62);
  g.addColorStop(0, 'rgba(46,18,70,0.4)'); g.addColorStop(1, 'rgba(46,18,70,0)');
  x.fillStyle = g; x.fillRect(-wb, -bh - 4, wb * 2, bh * 0.45);
  x.restore();
  ink(x, () => path(x), 5.4);
  f.over?.(x, b, p, t);
  if (f.pack && p.back) f.pack(x, b, p, t);
  held('mid');
  if (!p.lBack && !p.top.includes('l')) arm(-1);
  if (!p.rBack && !p.top.includes('r')) arm(1);

  // ---- head
  const nod = Math.sin(t * 2.4 + f.id.length + 0.5) * 0.5;
  both((c) => { c.save(); c.translate(p.headX + p.turn * 4, -bh - HH * 0.4 - p.headY + nod); c.rotate(p.tilt - p.lean * 0.45); });
  const hh = {w: HW, h: HH, turn: p.turn, back: p.back};
  if (!p.back) f.hairBack?.(x, hh, p, t);
  if (!p.hatOff && !p.back) { x.save(); x.translate(0, -p.hatLift); f.hatBack?.(x, hh, p, t); x.restore(); }
  const hp = headPts(HW, HH, f.jaw ?? 0.03, f.chin ?? 0), hpath = (c: C2) => smooth(c, hp);
  const hb = {x: -HW / 2, y: -HH / 2, w: HW, h: HH * (1 + (f.chin ?? 0) / 2)};
  volume(x, () => hpath(x), hb, f.skin ?? '#fbf7f2', {side: p.side, dark: 0.3, sheen: 0.25});
  // one surface for head + hat + hair, so light wraps the whole silhouette without a seam
  const hs = {x: -HW * 0.72, y: -HH * 0.86, w: HW * 1.44, h: HH * 1.5};
  bump(n, hpath, hs);
  bump(n, (c) => { c.beginPath(); c.rect(-HW * 1.4, -HH * 1.6, HW * 2.8, HH * 1.62); }, hs);
  bump(n, null, hs, true);
  x.save(); hpath(x); x.clip();
  if (!p.back) {
    // hat shade over the forehead
    if (f.hat && !p.hatOff) { const q = x.createLinearGradient(0, -HH * 0.36, 0, -HH * 0.08); q.addColorStop(0, 'rgba(60,26,84,0.42)'); q.addColorStop(1, 'rgba(60,26,84,0)'); x.fillStyle = q; x.fillRect(-HW, -HH, HW * 2, HH); }
    f.face?.(x, hh, p, t);
    paintFace(x, f, p, HW, HH);
  }
  x.restore();
  ink(x, () => hpath(x), 5.8);
  if (p.back) f.hairBack?.(x, hh, p, t);
  f.hair?.(x, hh, p, t);
  if (p.back && !p.hatOff) f.hatBack?.(x, hh, p, t);
  if (!p.hatOff) { x.save(); x.translate(0, -p.hatLift); f.hat?.(x, hh, p, t); x.restore(); }
  if (p.sweat > 0) { const k = (t * 0.75) % 1; drop(x, HW * 0.36 * (p.turn > 0.3 ? -1 : 1), -HH * 0.2 + k * 20, p.sweat * (0.8 + 0.3 * Math.sin(k * 3.1))); if (p.sweat > 0.8) drop(x, HW * 0.24 * (p.turn > 0.3 ? -1 : 1), -HH * 0.05 + ((k + 0.5) % 1) * 16, 0.62); }
  if (p.tear > 0) { const k = (t * 0.55) % 1; drop(x, p.turn * HW * 0.2 - HW * 0.21, HH * 0.09 + k * 22, 0.7 * p.tear); }
  if (p.vein > 0) { x.save(); x.translate(HW * 0.3, -HH * 0.12); x.scale(p.vein, p.vein); [0, 1, 2, 3].forEach((i) => { x.save(); x.rotate(i * Math.PI / 2 + 0.4); brush(x, curve([[3, 9], [4, 4], [9, 3]]), 1.6, 3.4, 1.6, '#cf2b2b'); x.restore(); }); x.restore(); }
  both((c) => c.restore());
  held('front');
  // fingers over the edge of whatever is held up
  p.held.filter((q) => q.layer === 'front' && q.hand && !p.top.includes(q.hand)).forEach((q) => { const h = q.hand === 'l' ? HL : HR; hand(x, h, [h[0], h[1] - 9], lw * 1.02, false); });
  if (p.top.includes('l')) arm(-1); // raised hands pass in front of the face
  if (p.top.includes('r')) arm(1);
  both((c) => c.restore());
};

export {brush, curve, ink, volume, smooth, poly, rgba, shade, mix, cl, INK};
export type {C2, P};
