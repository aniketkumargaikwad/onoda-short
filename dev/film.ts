import {Gfx} from '../src/world/gfx';
import * as S1 from '../src/film/s01';
import * as S0 from '../src/film/s00';
import * as S2 from '../src/film/s02';
import * as S8 from '../src/film/s08';
const all: Record<string, any> = {...S1, ...S0, ...S2, ...S8};
const q = new URLSearchParams(location.search), sc = +(q.get('scale') ?? 0.5);
const c = document.createElement('canvas'); c.style.cssText = `width:${1080 * sc}px;height:${1920 * sc}px;display:block`; document.body.append(c);
(async () => {
  await document.fonts.load('20px Anton'); const g = new Gfx(c, sc); const t0 = performance.now(); const s = await all[q.get('s')!](g); console.log('built', Math.round(performance.now() - t0), 'ms');
  (window as any).at = async (t: number) => { const a = performance.now(); s.at(t); s.w.tick(t); g.render(s.w.scene, s.w.look, {t, focus: s.w.focus, aperture: s.w.aperture, near: s.w.near, flash: s.w.flash, flashCol: s.w.flashCol, fade: s.w.fade}); const px = new Uint8Array(4); g.r.getContext().readPixels(0, 0, 1, 1, 6408, 5121, px); console.log('t', t, Math.round(performance.now() - a), 'ms', 'tris', g.r.info.render.triangles, 'calls', g.r.info.render.calls); };
  (window as any).ready = true;
})().catch((e) => { console.error(String(e?.stack ?? e)); });
