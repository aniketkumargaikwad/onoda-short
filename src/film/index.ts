// scene registry: one builder per cut in timeline.ts
import type {Gfx} from '../world/gfx';
import type {World} from '../world/kit';
import {war, hook} from './s00';
import {name, island, orders, surrender, leaflets, letters} from './s02';
import {years, alone, village, suzuki, refuse, commander, rifle, waiting, books} from './s08';
export type Scene = {w: World; at(t: number): void};
export const SCENES: Record<string, (g: Gfx) => Promise<Scene>> = {war, hook, name, island, orders, surrender, leaflets, letters, years, alone, village, suzuki, refuse, commander, rifle, waiting, books};
export const draw = (g: Gfx, s: Scene, t: number) => { s.at(t); s.w.tick(t); const w = s.w; g.render(w.scene, w.look, {t, focus: w.focus, aperture: w.aperture, near: w.near, flash: w.flash, flashCol: w.flashCol, fade: w.fade}); };
