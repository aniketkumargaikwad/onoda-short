import {CAST} from '../src/paint/cast';
import {drawFigure, Pose} from '../src/paint/figure';
const P: Record<string, Partial<Pose>> = {
  ONODA: {brow: [0, 0.35], hr: [-28, 40], bendR: 1, lid: 0.3, side: 1},
  ONODA_OLD: {turn: 0.45, brow: [0, 0.5], look: [0.6, 0], held: [{id: 'rifle', at: [4, -30], rot: -0.55}], hl: [30, -44], hr: [2, -14], mouth: 'frown'},
  AKATSU: {eyes: 'ring', mouth: 'wobble', brow: [0.6, -0.4], sweat: 1, hl: [-10, 60], hr: [10, 60], held: [{id: 'flag', hand: 'r'}]},
  SHIMADA: {eyes: 'lid', lid: 0.55, mouth: 'smile', turn: -0.3},
  KOZUKA: {brow: [-0.3, 0.6], mouth: 'grit', vein: 1, turn: 0.3, held: [{id: 'machete', hand: 'r', rot: -0.9}], hr: [22, -10]},
  MAJOR: {brow: [0, 0.5], mouth: 'shout', open: 0.8, point: 'r', hr: [24, 26], held: [{id: 'paper', hand: 'l', arg: {k: 'orders', n: 2}, rot: -0.1}], hl: [-26, -18]},
  BOOKSELLER: {mouth: 'smile', lid: 0.3, held: [{id: 'book', at: [0, -48], arg: {}}], hl: [-14, -40], hr: [14, -40]},
  MAJOR_OLD: {turn: -0.5, lid: 0.35, mouth: 'flat', held: [{id: 'paper', at: [-34, -34], arg: {k: 'final', n: 1}}], hl: [-22, -46], hr: [-34, -46]},
  SUZUKI: {eyes: 'ring', mouth: 'grin', turn: 0.35, brow: [0.5, 0], hl: [-24, -20], hr: [16, 10], held: [{id: 'paper', hand: 'r', arg: {k: 'list', n: 3}}]},
  FARMER: {eyes: 'lid', lid: 0.2}, WOMAN: {eyes: 'ring', mouth: 'o', open: 0.5}, NEWSBOY: {eyes: 'happy', mouth: 'shout', open: 1, hr: [14, 52], held: [{id: 'paper', hand: 'r', arg: {k: 'news'}, s: 0.7}]},
  GENT: {eyes: 'ring', mouth: 'o', open: 0.6, hatLift: 16}, LADY: {eyes: 'happy', mouth: 'smile', blush: 1}, PANDA: {eyes: 'ring', mouth: 'smile'}, YETI: {eyes: 'ring', mouth: 'grin', hl: [-10, 40], hr: [10, 40]}, PILOT: {mouth: 'smirk'},
};
const only = new URLSearchParams(location.search).get('only')?.split(',');
const names = Object.keys(CAST).filter((k) => !only || only.includes(k));
const cols = only ? names.length : 6, cw = only ? 520 : 300, ch = only ? 700 : 400, s = only ? 2.35 : 1.32;
const c = document.createElement('canvas'); c.width = cols * cw; c.height = Math.ceil(names.length / cols) * ch; document.body.style.margin = '0'; document.body.append(c);
document.fonts.load('20px Anton').finally(() => {
  const x = c.getContext('2d')!; const g = x.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, '#c98f5c'); g.addColorStop(1, '#8d6a86'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  names.forEach((k, i) => { x.save(); x.translate((i % cols) * cw + cw / 2, Math.floor(i / cols) * ch + ch - 24); x.scale(s, s); x.fillStyle = 'rgba(50,20,70,0.35)'; x.beginPath(); x.ellipse(0, 2, 44, 7, 0, 0, 7); x.fill(); drawFigure(x, null, (CAST as any)[k], P[k] ?? {}, 0.4); x.restore(); });
  (window as any).ready = true;
});
