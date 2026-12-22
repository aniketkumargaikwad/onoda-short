import React, {useCallback, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import {CUTS, DURATION, FPS} from './timeline';
import {Captions} from './Captions';
import {Gfx} from './world/gfx';
import {setBase} from './world/kit';
import {SCENES, Scene, draw} from './film';

export const TOTAL_FRAMES = Math.round(DURATION * FPS);
/** One WebGL canvas for the whole film. Scenes are built when their cut starts and freed afterwards. */
const Film = () => {
  const frame = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null), gfx = useRef<Gfx | null>(null), cur = useRef<{id: string; s: Promise<Scene>} | null>(null);
  const [boot] = useState(() => delayRender('film', {timeoutInMilliseconds: 900000})), first = useRef(true);
  const get = useCallback(async (id: string) => {
    if (!gfx.current) { setBase(staticFile('mix.wav').replace(/mix\.wav.*$/, '')); gfx.current = new Gfx(ref.current!); }
    if (cur.current?.id !== id) { const old = cur.current; cur.current = {id, s: (async () => { if (old) (await old.s).w.dispose(); return SCENES[id](gfx.current!); })()}; }
    return cur.current!.s;
  }, []);
  // layout effect: the hold must exist before the frame can be captured, or a slow machine grabs the old picture
  useLayoutEffect(() => {
    const h = delayRender(`frame ${frame}`, {timeoutInMilliseconds: 900000});
    const t = frame / FPS, cut = [...CUTS].reverse().find((c) => frame >= Math.round(c.s * FPS))!;
    get(cut.id).then((s) => { draw(gfx.current!, s, t); if (first.current) { first.current = false; continueRender(boot); } continueRender(h); }).catch((e) => cancelRender(e));
  }, [frame, get, boot]);
  return <canvas ref={ref} style={{width: '100%', height: '100%'}} />;
};
export const Video = () => (
  <AbsoluteFill style={{background: '#000'}}>
    <Film />
    <Captions />
    <Audio src={staticFile('mix.wav')} />
  </AbsoluteFill>
);
