import type {Gfx, V3} from '../world/gfx';
import {World, fbm, sm, rand, Pl} from '../world/kit';
import {ONODA_OLD} from '../paint/cast';
import {bell, blink, cl, lerp, path, ramp, seq, shakeAt, back, inn} from './anim';

/** shared jungle clearing: trail, giant trees, palms, real undergrowth, mist */
export const jungle = (w: World, seed = 1, o: {path?: number; open?: number; dense?: number; big?: boolean} = {}) => {
  const open = o.open ?? 2.6, trail = (z: number) => Math.sin(z * 0.22 + seed) * 0.9 * sm(-3, -9, z);
  const h = (x: number, z: number) => { const d = Math.abs(x - trail(z)); return (fbm(x * 0.32 + seed * 9, z * 0.32) - 0.5) * 0.5 * sm(0.8, 4, d) + sm(3, 11, d) * 1.1 + (fbm(x * 1.7, z * 1.7) - 0.5) * 0.09; };
  w.ground('forest_ground_04', h, {rep: 2.6, tint: '#e8c8a0', paint: (x, z) => { const k = sm(1.5, 0.3, Math.abs(x - trail(z)) + (fbm(x * 2, z * 2) - 0.5) * 1.2); return [1 + 0.28 * k, 1 + 0.06 * k, 1 - 0.06 * k]; }});
  const r = rand(seed * 101), D = o.dense ?? 1;
  const ring = (n: number, r0: number, r1: number, z0 = 3.4): Pl[] => { const out: Pl[] = []; let g = 0; while (out.length < n && g++ < n * 40) { const x = (r() - 0.5) * 2 * r1, z = z0 - r() * (r1 + 6), d = Math.hypot(x, z * 0.8); if (d < r0 || Math.abs(x - trail(z)) < r0 * (z > -3 ? 0.62 : 0.46)) continue; out.push({x, z, s: 0.75 + r() * 0.6, r: r() * 7}); } return out; };
  w.scatter('fern_02', ring(40 * D, open, 9), {sway: 0.16, variants: true, size: 0.62, tint: '#e8f0a8'});
  w.scatter('calathea_orbifolia_01', ring(18 * D, open, 7), {sway: 0.12, variants: true, size: 0.6, tint: '#e4f2b8'});
  w.scatter('anthurium_botany_01', ring(10 * D, open, 7), {sway: 0.12, variants: true, size: 0.8, tint: '#e8f0b0'});
  w.scatter('shrub_02', ring(12 * D, open + 1.2, 11), {sway: 0.1, variants: true, size: 1.35, tint: '#e8dfa0'});
  w.scatter('pachira_aquatica_01', ring(8 * D, open + 1.4, 10), {sway: 0.06, size: 2.6, tint: '#e6f0b0'});
  w.scatter('weed_plant_02', ring(46 * D, open * 0.6, 6), {sway: 0.1, variants: true, size: 0.22, tint: '#f0f0b0', cast: false});
  w.scatter('rock_moss_set_01', ring(9, open + 0.4, 9), {variants: true, size: 0.55, sink: 0.12, tint: '#e0d0e0'});
  w.scatter('rock_07', ring(16, open * 0.7, 6), {size: 0.14, tint: '#e0cfd8'});
  w.scatter('dry_branches_medium_01', ring(9, open * 0.7, 6), {variants: true, size: 0.2, tint: '#e8c8a8'});
  w.scatter('root_cluster_01', [{x: -3.9, z: -4.4, s: 1, r: 0.6}], {size: 0.75, sink: 0.12, tint: '#d8b8a0'});
  w.bigLeaves(ring(9 * D, open + 0.7, 7), 'banana', 1.9, 7); w.bigLeaves(ring(9 * D, open + 0.4, 7), 'broad', 0.95, 7);
  w.grass(ring(110 * D, open * 0.62, 9), 0.42); w.litter(420, [-6, 6, -12, 5], seed + 3);
  w.trees([{x: -3.5, z: -3.2, s: 1}, {x: 3.9, z: -4.6, s: 1.1}, {x: -5.8, z: -7.5, s: 1.05}, {x: 6.6, z: -8.8, s: 1.2}, {x: -1.9, z: -12.5, s: 1.1}, {x: 2.7, z: -14, s: 1.05}, {x: -8.6, z: -12, s: 1.2}, {x: 9.8, z: -14, s: 1.25}, {x: -5, z: -17, s: 1.1}, {x: 6, z: -19, s: 1.2}], 9.5);
  w.palms([{x: 2.9, z: -7.2, s: 1.02}, {x: -3, z: -9.6, s: 1.15}, {x: 5.2, z: -11.6, s: 1.2}, {x: -7.4, z: -5.2, s: 0.95}, {x: 7.6, z: -5.4, s: 1}, {x: 0.6, z: -18, s: 1.3}], 5.6);
  w.treeline(-27, 90, 11, '#6f7f5a', seed); w.treeline(-34, 110, 16, '#7f86a0', seed + 4);
  return {h, trail};
};
export const lens = (w: World, k: number[], t: number, sh: [number, number] = [0, 0]) => { // [px,py,pz, tx,ty,tz, fov, focus?]
  const c = w.g.cam, dr = 0.012; c.position.set(k[0] + Math.sin(t * 0.7) * dr + sh[0], k[1] + Math.sin(t * 0.9 + 1) * dr + sh[1], k[2]); c.fov = k[6]; c.updateProjectionMatrix(); c.lookAt(k[3] + sh[0] * 0.4, k[4] + sh[1] * 0.4, k[5]); c.updateMatrixWorld(); if (k[7]) w.focus = k[7];
};

/** 0-6.05 "Duniya ki sabse badi war khatam ho chuki thi... lekin ek soldier agle 29 saal tak jungle mein ladta raha." */
export const hook = async (g: Gfx) => {
  const w = new World(g, 'gold', {}, 10, [0, 0, -1.5]); const {h} = jungle(w, 1);
  const s = w.actor(ONODA_OLD, 4.4);
  // the fallen log he hides behind, a helmet-shaped fern, a coconut palm right above him
  w.prop('dead_tree_trunk', [0.15, h(0, 0.55) - 0.05, 0.55], {size: 0.44, r: [0, 0.06, 0], tint: '#d8b090'});
  w.palms([{x: 1.75, z: -1.0, s: 0.72}], 5.6); w.bigLeaves([{x: -1.75, z: 0.9, s: 0.8, r: 1}, {x: 1.75, z: 1.2, s: 0.7, r: 4}], 'broad', 0.95, 7); w.scatter('fern_02', [{x: -1.05, z: 1.15, s: 1}, {x: 1.15, z: 1.0, s: 0.95, r: 2}, {x: 0.75, z: 1.45, s: 0.7, r: 4}], {sway: 0.16, variants: true, size: 0.6, tint: '#e8f0a8'});
  w.motes(150, [[-3.5, 0.1, -6], [3.5, 4, 3.5]]); w.leafFall(16, [[-3, 0, -5], [3, 5, 2.5]]);
  const nut = w.mesh(new (await import('three')).SphereGeometry(0.13, 18, 14), w.surface('palm_bark', [2, 1], {tint: '#9a7a58'}), [1.2, 4, 0]); const gy = h(0.5, 0.55);
  w.puff([0.5, gy + 0.32, 0.6], 4.36, {r: 0.55, c: '#d9a878'}); w.on((t) => { const f = cl((t - 3.8) / 0.56), y = 4.4 - 4.3 * f * f, b = t > 4.36 ? Math.abs(Math.sin((t - 4.36) * 7)) * 0.32 * Math.exp(-(t - 4.36) * 3.2) : 0; nut.position.set(0.5 + Math.max(0, t - 4.36) * 0.22 * Math.exp(-(t - 4.36) * 1.5), gy + 0.42 + (t < 4.36 ? y : b), 0.6); nut.rotation.set(t * 5 * Math.exp(-Math.max(0, t - 4.4)), 0, t * 3 * Math.exp(-Math.max(0, t - 4.4))); nut.visible = t > 3.8; });
  await w.ready();
  return {w, at(t: number) {
    lens(w, path(t, [[0, 0.9, 2.5, 7.4, -0.15, 1.15, -4, 40, 7.2], [1.7, 0.45, 1.65, 5.2, -0.05, 0.95, -1.5, 39, 5.1], [3.3, 0.05, 1.12, 3.5, 0, 0.95, 0, 38, 3.4], [4.4, 0.1, 1.1, 3.3, 0.12, 0.92, 0, 38, 3.2], [6.05, 0.42, 1.12, 2.8, 0.06, 0.98, 0, 38, 2.75]]), t, shakeAt(t, 4.36, 0.03));
    const scared = t > 4.36, dart = Math.sin(t * 2.1) > 0 ? 0.55 : -0.55;
    const p = seq<any>(t, [[0, {turn: -0.35, crouch: 0.62, hl: [30, -40], hr: [-22, -34], brow: [0, 0.4], headY: 0}], [2.3, {turn: 0.4, crouch: 0.62, hl: [30, -40], hr: [-22, -34], brow: [0, 0.45], headY: 0}], [3.55, {turn: -0.3, crouch: 0.62, hl: [30, -40], hr: [-22, -34], brow: [0.1, 0.4], headY: 0}], [4.4, {turn: 0.75, crouch: 0.42, hl: [32, -34], hr: [-20, -30], brow: [0.9, 0.1], headY: 7}], [5.2, {turn: 0.7, crouch: 0.55, hl: [32, -34], hr: [-20, -30], brow: [0, 0.55], headY: 0}]], 0.24);
    const aim = ramp(t, 4.4, 4.62, back);
    s.set([0, h(0, 0.05), 0.05], {...p, eyes: scared && t < 5.15 ? 'ring' : 'lid', lid: 0.25 + blink(t, 1) * 0.7 + (t > 5.2 ? 0.25 : 0), look: [scared ? 0.8 : dart, scared ? 0.5 : 0], mouth: scared && t < 5.15 ? 'grit' : 'frown', sweat: t > 1.6 ? 1 : 0, held: [{id: 'rifle', at: [lerp(6, 12, aim), lerp(-27, -20, aim)], rot: lerp(-0.62, 0.16, aim), arg: {}}], fl: [-20, 0], fr: [20, 0]}, t);
    w.aperture = 0.62; w.near = 0.9;
  }};
};
void bell; void inn; void lerp;
