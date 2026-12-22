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
  const ring = (n: number, r0: number, r1: number, z0 = 3.4): Pl[] => { const out: Pl[] = []; let g = 0; while (out.length < n && g++ < n * 40) { const x = (r() - 0.5) * 2 * r1, z = z0 - r() * (r1 + 6), d = Math.hypot(x, z * 0.8); if (d < r0 || Math.abs(x - trail(z)) < r0 * (z > -3 ? 0.62 : o.path ?? 0.46)) continue; out.push({x, z, s: 0.75 + r() * 0.6, r: r() * 7}); } return out; };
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

