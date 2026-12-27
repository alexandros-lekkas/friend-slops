/** Append only. The index is saved in browsers and sent over the wire. No renderer in the menu, simulation or audio worker. */
import type { Haircut, Extra, Print } from './render/cast';
import type { Manner } from './render/manners';
import type { Voice } from './audio/throats';

export interface Someone {
  skin: string;
  hair: Haircut;
  color: string;
  extra?: Extra;
  gear?: import('./render/accessories').Accessory;
  cut: import('./render/cast').Cut;
  tint: { main: string; deep: string; trousers: string };
  print: Print;
  manner: Partial<Manner>;
  voice: Voice;
}

export const PEOPLE: readonly Someone[] = [
  {
    skin: '#b27854', hair: 'curls', gear: 'band', color: '#412928',
    cut: 'track', tint: { main: '#b9d23c', deep: '#f8ce45', trousers: '#353752' }, print: 'hibiscus',
    manner: { rest: 'hip', quick: 1.2, rounds: 4, free: 'run', legs: 'run' },
    voice: { pitch: 158, size: 1.06, rough: 0.12, breath: 0.1, slow: 0.86, lively: 1.1 },
  },
  {
    skin: '#c18863', hair: 'quiff', gear: 'sunglasses', color: '#412921', extra: 'moustache',
    cut: 'broad', tint: { main: '#ffefd9', deep: '#dcbfa6', trousers: '#354f42' }, print: 'palms',
    manner: { rest: 'hips', big: 1.15, quick: 0.8, stoop: -0.14, free: 'flex' },
    voice: { pitch: 92, size: 0.86, rough: 0.3, breath: 0.05, slow: 1.2, lively: 0.75 },
  },
  {
    skin: '#be8a68', hair: 'silver', gear: 'sunhat', color: '#a6998b',
    cut: 'camp', tint: { main: '#ffe9bd', deep: '#d7b786', trousers: '#484552' }, print: 'pineapples',
    manner: { rest: 'pockets', big: 0.7, high: 0.78, stoop: 0.1, free: 'hat' },
    voice: { pitch: 252, size: 1.12, rough: 0.55, breath: 0.09, slow: 1.18, lively: 1, shaky: 0.055 },
  },
  {
    skin: '#875337', hair: 'pony', gear: 'visor', color: '#30222a',
    cut: 'sport', tint: { main: '#34838e', deep: '#fff2d6', trousers: '#e46950' }, print: 'leaves',
    manner: { rest: 'hip', big: 0.85, stoop: -0.1, free: 'hip' },
    voice: { pitch: 226, size: 1.17, rough: 0.05, breath: 0.05, slow: 1, lively: 1.05 },
  },
  {
    skin: '#e1b382', hair: 'wool', gear: 'camera', color: '#efe5d6', extra: 'glasses',
    cut: 'holiday', tint: { main: '#329d99', deep: '#20655a', trousers: '#be9158' }, print: 'hibiscus',
    manner: { rest: 'back', big: 0.55, high: 0.7, quick: 0.7, rounds: 2, stoop: 0.26, free: 'back', counts: 2 },
    voice: { pitch: 104, size: 0.9, rough: 0.8, breath: 0.12, slow: 1.12, lively: 0.85 },
  },
  {
    skin: '#e1a58d', hair: 'brush', gear: 'beanie', color: '#382522', extra: 'beard',
    cut: 'jumper', tint: { main: '#f0a52e', deep: '#cb7c25', trousers: '#3d4051' }, print: 'surf',
    manner: { rest: 'pouch', big: 0.9, stoop: -0.05, free: 'elbow', legs: 'bob' },
    voice: { pitch: 121, size: 0.95, rough: 0.35, breath: 0.12, slow: 1.12, lively: 1.3 },
  },
  {
    skin: '#d39770', hair: 'bob', gear: 'cap', color: '#3c2a2a',
    cut: 'tee', tint: { main: '#fff1d5', deep: '#ead0a9', trousers: '#b57736' }, print: 'daisies',
    manner: { rest: 'back', quick: 1.25, rounds: 4, free: 'both', legs: 'jump' },
    voice: { pitch: 325, size: 1.36, rough: 0.06, breath: 0.1, slow: 0.82, lively: 1.35 },
  },
  {
    skin: '#76462e', hair: 'locs', gear: 'headphones', color: '#422c29',
    cut: 'vest', tint: { main: '#ed8337', deep: '#d9612b', trousers: '#43455a' }, print: 'gold',
    manner: { rest: 'hip', big: 1.1, quick: 0.65, rounds: 2, free: 'pocket', legs: 'roll', counts: 2 },
    voice: { pitch: 186, size: 1.12, rough: 0.16, breath: 0.12, slow: 0.95, lively: 1.15, breaks: true },
  },
  {
    skin: '#f5cdae', hair: 'messy', gear: 'daypack', color: '#6e432c',
    cut: 'open', tint: { main: '#759ed6', deep: '#4a658d', trousers: '#3b5275' }, print: 'sails',
    manner: { rest: 'strap', big: 1.3, quick: 1.04, high: 0.88, free: 'pocket', legs: 'bob' },
    voice: { pitch: 137, size: 1, rough: 0.14, breath: 0.08, slow: 1.03, lively: 1.07 },
  },
  {
    skin: '#f8cb9f', hair: 'waves', gear: 'satchel', color: '#b98048',
    cut: 'blouse', tint: { main: '#e27c63', deep: '#b1543c', trousers: '#526488' }, print: 'blossom',
    manner: { rest: 'bag', big: 1.06, quick: 1.32, high: 1.08, free: 'hip', legs: 'roll' },
    voice: { pitch: 207, size: 1.11, rough: 0.08, breath: 0.11, slow: 0.92, lively: 1.18 },
  },
];
export const LOOKS = PEOPLE.length;
export const LOOK_IDS = PEOPLE.map((_, i) => i);
/** Body keys end in the whole look number. Killers have no number. */
export const personNumber = (key: string): number => Number(key.match(/\d+$/)?.[0]);
