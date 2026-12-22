// Scene cuts (seconds), placed just before the first word of each beat.
// The voice is the master clock: every time below comes from words.json.
export const FPS = 30;
export const DURATION = 74.2;

export type Cut = {id: string; s: number; e: number; bed: 'war' | 'jungle' | 'sea' | 'street' | 'night' | 'shop' | 'fire' | 'storm'};
export const CUTS: Cut[] = [
  {id: 'war', s: 0, e: 2.58, bed: 'war'},
  {id: 'hook', s: 2.58, e: 6.05, bed: 'jungle'},
  {id: 'name', s: 6.05, e: 9.6, bed: 'jungle'},
  {id: 'island', s: 9.6, e: 13.2, bed: 'sea'},
  {id: 'orders', s: 13.2, e: 18.65, bed: 'sea'},
  {id: 'surrender', s: 18.65, e: 21.25, bed: 'street'},
  {id: 'leaflets', s: 21.25, e: 28.62, bed: 'jungle'},
  {id: 'letters', s: 28.62, e: 32.55, bed: 'fire'},
  {id: 'years', s: 32.55, e: 38.8, bed: 'jungle'},
  {id: 'alone', s: 38.8, e: 41.3, bed: 'storm'},
  {id: 'village', s: 41.3, e: 44.75, bed: 'night'},
  {id: 'suzuki', s: 44.75, e: 52.8, bed: 'jungle'},
  {id: 'refuse', s: 52.8, e: 59.0, bed: 'fire'},
  {id: 'commander', s: 59.0, e: 64.35, bed: 'jungle'},
  {id: 'rifle', s: 64.35, e: 67.95, bed: 'jungle'},
  {id: 'waiting', s: 67.95, e: 71.6, bed: 'sea'},
  {id: 'books', s: 71.6, e: 74.2, bed: 'shop'},
];
export const f = (s: number) => Math.round(s * FPS);
