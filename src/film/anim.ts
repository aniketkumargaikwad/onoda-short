// timing helpers; everything is a pure function of the voice-over clock
import words from '../data/words.json';
export const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const io = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
export const out = (k: number) => 1 - Math.pow(1 - k, 3);
export const inn = (k: number) => k * k;
export const back = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.9 * Math.pow(k - 1, 3) + 1.9 * Math.pow(k - 1, 2));
export const lin = (k: number) => k;
/** 0 before a, 1 after b */
export const ramp = (t: number, a: number, b: number, f = io) => f(cl((t - a) / (b - a)));
/** up at a..b, down at c..d */
export const bell = (t: number, a: number, b: number, c: number, d: number) => ramp(t, a, b) * (1 - ramp(t, c, d));
type K = [number, ...number[]];
/** keyframes through a smooth monotone path: velocity stays continuous, so the camera glides */
export const path = (t: number, k: K[]): number[] => {
  const n = k.length; if (t <= k[0][0]) return k[0].slice(1); if (t >= k[n - 1][0]) return k[n - 1].slice(1);
  let i = 0; while (t > k[i + 1][0]) i++;
  const h = k[i + 1][0] - k[i][0], u = (t - k[i][0]) / h; const m = (j: number, d: number) => { if (j <= 0 || j >= n - 1) return 0; const a = (k[j][d] - k[j - 1][d]) / (k[j][0] - k[j - 1][0]), b = (k[j + 1][d] - k[j][d]) / (k[j + 1][0] - k[j][0]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  return k[i].slice(1).map((_, q) => { const d = q + 1, a = k[i][d], b = k[i + 1][d], u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * m(i, d) + (-2 * u3 + 3 * u2) * b + (u3 - u2) * h * m(i + 1, d); });
};
/** stepped acting poses blended over `d` seconds */
export const seq = <T extends Record<string, any>>(t: number, keys: [number, T][], d = 0.2): T => {
  let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
  if (i === 0) return keys[0][1]; const k = back(cl((t - keys[i][0]) / d)), hard = t - keys[i][0] > d * 0.35, a = keys[i - 1][1], b = keys[i][1], o: any = {};
  for (const q of new Set([...Object.keys(a), ...Object.keys(b)])) { const u = a[q], v = b[q]; const nu = u ?? v, nv = v ?? u; if (typeof nv === 'number') o[q] = lerp(u ?? 0, v ?? 0, k); else if (Array.isArray(nv) && typeof nv[0] === 'number') o[q] = u && v ? nv.map((_: any, j: number) => lerp(u[j], v[j], k)) : hard ? v : u; else o[q] = hard ? v : u; if (o[q] === undefined) delete o[q]; }
  return o;
};
const W = words as {text: string; s: number; e: number}[];
/** mouth opening while the narrator speaks this character's line */
export const talk = (t: number, a: number, b: number) => { if (t < a || t > b) return 0; const w = W.find((q) => t >= q.s - 0.02 && t <= q.e); return w ? 0.25 + 0.75 * Math.abs(Math.sin((t - w.s) * 15 + 0.5)) : 0.05; };
export const blink = (t: number, s = 0) => { const p = 2.7 + (s % 3) * 0.5, x = (t + s * 0.83) % p; return x < 0.13 ? Math.sin((x / 0.13) * Math.PI) : 0; };
export const shakeAt = (t: number, t0: number, a = 0.05, d = 0.35): [number, number] => { const k = (t - t0) / d; if (k < 0 || k > 1) return [0, 0]; const e = a * (1 - k) * (1 - k); return [Math.sin(k * 41) * e, Math.cos(k * 33) * e]; };
type P2 = [number, number];
export const xy = (a: number[]) => a as P2;
/** walk: feet planted on the ground plane, body bobbing, arms swinging */
export const walk = (t: number, hz: number, dir: 1 | -1, stride = 26) => { const c = (t * hz) % 1, foot = (p: number): P2 => { p = (p + 1) % 1; return p < 0.5 ? [dir * lerp(stride, -stride, p * 2), 0] : [dir * lerp(-stride, stride, io((p - 0.5) * 2)), Math.sin((p - 0.5) * 2 * Math.PI) * 15]; }; const s = Math.sin(c * 6.283); return {turn: dir * 0.62, fl: foot(c), fr: foot(c + 0.5), bob: Math.abs(Math.cos(c * 6.283)) * 4.5 - 1, lean: dir * 0.07, hl: [-8 + s * 21 * dir, -50 + Math.abs(s) * 7] as P2, hr: [8 - s * 21 * dir, -50 + Math.abs(s) * 7] as P2, tilt: Math.sin(c * 12.566) * 0.03}; };
/** metres covered per second by walk() so the planted foot never slides */
export const pace = (hz: number, stride = 26, size = 1) => stride * 4 * 0.0078 * hz * size;
