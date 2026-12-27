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
    skin: '#b27854', hair: 'curls', gear: 'band', color: '#553630',
    cut: 'track', tint: { main: '#b9d23c', deep: '#f8ce45', trousers: '#353752' }, print: 'hibiscus',
    manner: {
      walk: { tempo: 0.97, bounce: 1.52, width: 0.96, swing: 1.28, lean: 0.043, sway: 0.68, bend: 1.05, flare: 0.12, roll: 0.085, nod: 0.067 },
      rest: 'hip', quick: 1.2, rounds: 4, free: 'run', legs: 'run',
    },
    voice: { pitch: 158, size: 1.06, rough: 0.12, breath: 0.1, slow: 0.86, lively: 1.1 },
  },
  {
    skin: '#c18863', hair: 'quiff', gear: 'sunglasses', color: '#6b4029', extra: 'moustache',
    cut: 'broad', tint: { main: '#ffefd9', deep: '#dcbfa6', trousers: '#354f42' }, print: 'palms',
    manner: {
      walk: { tempo: 0.91, bounce: 1.09, width: 1.23, swing: 1.45, lean: -0.075, sway: 1.35, bend: 0.35, flare: 0.31, roll: 0.23, nod: 0.058 },
      rest: 'hips', big: 1.15, quick: 0.8, stoop: -0.14, free: 'flex',
    },
    voice: { pitch: 92, size: 0.86, rough: 0.3, breath: 0.05, slow: 1.2, lively: 0.75 },
  },
  {
    skin: '#be8a68', hair: 'silver', gear: 'sunhat', color: '#a6998b',
    cut: 'camp', tint: { main: '#ffe9bd', deep: '#d7b786', trousers: '#484552' }, print: 'pineapples',
    manner: {
      walk: { tempo: 1.16, bounce: 0.58, width: 0.94, swing: 0.69, lean: 0.072, sway: 0.78, bend: 0.31, flare: 0.07, roll: 0.061, nod: 0.038 },
      rest: 'pockets', big: 0.7, high: 0.78, stoop: 0.1, free: 'hat',
    },
    voice: { pitch: 252, size: 1.12, rough: 0.55, breath: 0.09, slow: 1.18, lively: 1, shaky: 0.055 },
  },
  {
    skin: '#875337', hair: 'pony', gear: 'visor', color: '#4c332e',
    cut: 'sport', tint: { main: '#34838e', deep: '#fff2d6', trousers: '#e46950' }, print: 'leaves',
    manner: {
      walk: { tempo: 1.04, bounce: 1.12, width: 0.88, swing: 1.18, lean: -0.015, sway: 0.84, bend: 0.62, flare: 0.135, roll: 0.097, nod: 0.048 },
      rest: 'hip', big: 0.85, stoop: -0.1, free: 'hip',
    },
    voice: { pitch: 226, size: 1.17, rough: 0.05, breath: 0.05, slow: 1, lively: 1.05 },
  },
  {
    skin: '#e1b382', hair: 'wool', gear: 'camera', color: '#efe5d6', extra: 'glasses',
    cut: 'holiday', tint: { main: '#329d99', deep: '#20655a', trousers: '#be9158' }, print: 'hibiscus',
    manner: {
      walk: { tempo: 1.09, bounce: 0.74, width: 1.29, swing: 0.54, lean: 0.104, sway: 2.2, bend: 0.12, flare: 0.23, roll: 0.183, nod: 0.083 },
      rest: 'back', big: 0.55, high: 0.7, quick: 0.7, rounds: 2, stoop: 0.26, free: 'back', counts: 2,
    },
    voice: { pitch: 104, size: 0.9, rough: 0.8, breath: 0.12, slow: 1.12, lively: 0.85 },
  },
  {
    skin: '#e1a58d', hair: 'brush', gear: 'beanie', color: '#bd5a26', extra: 'beard',
    cut: 'jumper', tint: { main: '#f0a52e', deep: '#cb7c25', trousers: '#3d4051' }, print: 'surf',
    manner: {
      walk: { tempo: 0.95, bounce: 0.67, width: 1.14, swing: 0.85, lean: -0.044, sway: 1.15, bend: 0.07, flare: 0.15, roll: 0.121, nod: 0.042 },
      rest: 'pouch', big: 0.9, stoop: -0.05, free: 'elbow', legs: 'bob',
    },
    voice: { pitch: 121, size: 0.95, rough: 0.35, breath: 0.12, slow: 1.12, lively: 1.3 },
  },
  {
    skin: '#d39770', hair: 'bob', gear: 'cap', color: '#46323a',
    cut: 'tee', tint: { main: '#fff1d5', deep: '#ead0a9', trousers: '#b57736' }, print: 'daisies',
    manner: {
      walk: { tempo: 1.12, bounce: 1.4, width: 0.98, swing: 1.38, lean: 0.023, sway: 1.06, bend: 0.58, flare: 0.287, roll: 0.143, nod: 0.108 },
      rest: 'back', quick: 1.25, rounds: 4, free: 'both', legs: 'jump',
    },
    voice: { pitch: 325, size: 1.36, rough: 0.06, breath: 0.1, slow: 0.82, lively: 1.35 },
  },
  {
    skin: '#76462e', hair: 'locs', gear: 'headphones', color: '#573930',
    cut: 'vest', tint: { main: '#ed8337', deep: '#d9612b', trousers: '#43455a' }, print: 'gold',
    manner: {
      walk: { tempo: 0.93, bounce: 0.91, width: 1.08, swing: 0.76, lean: -0.024, sway: 1.68, bend: 0.19, flare: 0.086, roll: 0.169, nod: 0.192 },
      rest: 'hip', big: 1.1, quick: 0.65, rounds: 2, free: 'pocket', legs: 'roll', counts: 2,
    },
    voice: { pitch: 186, size: 1.12, rough: 0.16, breath: 0.12, slow: 0.95, lively: 1.15, breaks: true },
  },
  {
    skin: '#f5cdae', hair: 'messy', gear: 'daypack', color: '#845434',
    cut: 'open', tint: { main: '#759ed6', deep: '#4a658d', trousers: '#3b5275' }, print: 'sails',
    manner: {
      walk: { tempo: 0.99, bounce: 0.82, width: 1.03, swing: 0.9, lean: 0.055, sway: 0.91, bend: 0.2, flare: 0.068, roll: 0.06, nod: 0.046 },
      rest: 'strap', big: 1.3, quick: 1.04, high: 0.88, free: 'pocket', legs: 'bob',
    },
    voice: { pitch: 137, size: 1, rough: 0.14, breath: 0.08, slow: 1.03, lively: 1.07 },
  },
  {
    skin: '#f8cb9f', hair: 'waves', gear: 'satchel', color: '#e2b878',
    cut: 'blouse', tint: { main: '#e27c63', deep: '#b1543c', trousers: '#526488' }, print: 'blossom',
    manner: {
      walk: { tempo: 1.06, bounce: 1.04, width: 0.92, swing: 1.06, lean: 0.006, sway: 1.25, bend: 0.36, flare: 0.043, roll: 0.115, nod: 0.062 },
      rest: 'bag', big: 1.06, quick: 1.32, high: 1.08, free: 'hip', legs: 'roll',
    },
    voice: { pitch: 207, size: 1.11, rough: 0.08, breath: 0.11, slow: 0.92, lively: 1.18 },
  },
];
export const LOOKS = PEOPLE.length;
export const LOOK_IDS = PEOPLE.map((_, i) => i);
/** Body keys end in the whole look number. Killers have no number. */
export const personNumber = (key: string): number => Number(key.match(/\d+$/)?.[0]);
