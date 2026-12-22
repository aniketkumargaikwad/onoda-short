import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import words from './data/words.json';
import {CUTS, FPS} from './timeline';

type Wd = {text: string; s: number; e: number; end: boolean; pause: boolean};
const W = words as Wd[];

// Group 1-2 words: break after punctuation, a pause > 0.25 s, or ~15 characters.
type Grp = {words: Wd[]; s: number; e: number};
const groups: Grp[] = (() => {
  const out: Grp[] = [];
  let cur: Wd[] = [];
  const flush = () => {
    if (cur.length) out.push({words: cur, s: cur[0].s, e: cur[cur.length - 1].e});
    cur = [];
  };
  W.forEach((w, i) => {
    const next = W[i + 1];
    cur.push(w);
    const chars = cur.map((x) => x.text).join(' ').length;
    const gap = next ? next.s - w.e : 9;
    const nextLen = next ? next.text.length : 0;
    if (w.pause || gap > 0.25 || cur.length >= 2 || chars + nextLen + 1 > 15) flush();
  });
  flush();
  // each group stays up until the next one starts (or 0.35 s after its last word)
  out.forEach((g, i) => {
    const n = out[i + 1];
    g.e = n ? Math.min(n.s, Math.max(g.e + 0.35, g.e)) : g.e + 0.4;
    if (n && n.s - g.e < 0.3) g.e = n.s;
    // never hang over into the next shot
    const cut = CUTS.find((c) => c.s > g.s + 0.05 && c.s < g.e);
    if (cut && g.words[g.words.length - 1].e <= cut.s + 0.02) g.e = cut.s;
  });
  return out;
})();

const clean = (s: string) => (s.endsWith('...') ? s : s.replace(/[.,]$/, ''));

// House style: bold white, dark outline, 1-2 words, synced to the voice. Centre at y ~1184 so it
// stays inside the Instagram/YouTube safe zone (x 65-960, y 269-1248).
export const Captions = () => {
  const t = useCurrentFrame() / FPS;
  const g = groups.find((x) => t >= x.s - 0.02 && t < x.e);
  if (!g) return null;
  const age = t - g.s;
  const sc = age < 0.1 ? 0.86 + (age / 0.1) * 0.14 : 1;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute', left: 65, width: 895, top: 1124, height: 120,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          transform: `scale(${sc})`, transformOrigin: '50% 50%',
        }}
      >
        <div style={{display: 'flex', gap: 22, flexWrap: 'nowrap'}}>
          {g.words.map((w, i) => {
            return (
              <span
                key={i}
                style={{
                  fontFamily: 'Montserrat', fontWeight: 900, fontSize: 82, lineHeight: 1,
                  color: '#ffffff', 
                  WebkitTextStroke: '14px #1f1712', paintOrder: 'stroke fill',
                  textShadow: '0 7px 0 #1f1712',
                  letterSpacing: 0.5,
                }}
              >
                {clean(w.text)}
              </span>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
export const CAPTION_GROUPS = groups;
