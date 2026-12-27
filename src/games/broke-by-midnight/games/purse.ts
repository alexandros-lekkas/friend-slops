/** What money does off the tables: it falls, it is picked up, and the shark comes for it. */
import type { Sound } from '../audio';

const clink = (s: Sound, n: number, v: number, from: number) => { for (let i = 0; i < n; i++) s.tone(from + Math.random() * 1500, 0.06, 0.09 * v, { type: 'triangle', at: i * 0.05 + Math.random() * 0.03 }); };
export const spill = (s: Sound, v: number): void => clink(s, 10, Math.max(v, 0.3), 2200);
export const pick = (s: Sound, v: number): void => { s.tone(880, 0.1, 0.12 * v, { type: 'triangle' }); s.tone(1320, 0.2, 0.12 * v, { type: 'triangle', at: 0.07 }); };
export const paid = (s: Sound, v: number): void => { clink(s, 5, v, 1500); s.tone(196, 0.3, 0.14 * v, { type: 'triangle', at: 0.25 }); };
/** Two low steps, twice: he is up. */
export const prowl = (s: Sound): void => { for (const at of [0, 0.5, 1.4, 1.9]) { s.tone(62, 0.5, 0.42, { to: 41, at }); s.hiss(0.12, 0.12, 240, { type: 'lowpass', at }); } };
export const dragged = (s: Sound, v: number): void => { s.hiss(2.4, 0.3 * Math.max(v, 0.4), 380, { type: 'lowpass', to: 160 }); s.tone(330, 0.9, 0.16 * Math.max(v, 0.4), { type: 'sawtooth', to: 110, soft: 0.05 }); };
export const nolimit = (s: Sound): void => { for (let i = 0; i < 6; i++) s.tone(i % 2 ? 1175 : 880, 0.09, 0.1, { type: 'triangle', at: i * 0.09 }); };
