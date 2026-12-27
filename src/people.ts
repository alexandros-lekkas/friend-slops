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
  brow?: 'round' | 'bold' | 'straight' | 'fine' | 'arched';
  freckles?: string;
  tint: { main: string; deep: string; trousers: string };
  print: Print;
  manner: Partial<Manner>;
  voice: Voice;
}

export const PEOPLE: readonly Someone[] = [
  {
    skin: '#8f5836', hair: 'curls', gear: 'band', color: '#46322a', brow: 'round',
    tint: { main: '#f2b632', deep: '#cf8f1d', trousers: '#5b74ad' }, print: 'hibiscus',
    manner: { quick: 1.2, rounds: 4, free: 'run', legs: 'run' },
    voice: { pitch: 158, size: 1.06, rough: 0.12, breath: 0.1, slow: 0.86, lively: 1.1 },
  },
  {
    skin: '#c17f58', hair: 'quiff', gear: 'sunglasses', color: '#6e4431', extra: 'moustache', brow: 'bold',
    tint: { main: '#d8492f', deep: '#a93421', trousers: '#596480' }, print: 'palms',
    manner: { big: 1.15, quick: 0.8, stoop: -0.14, free: 'flex' },
    voice: { pitch: 92, size: 0.86, rough: 0.3, breath: 0.05, slow: 1.2, lively: 0.75 },
  },
  {
    skin: '#d2946e', hair: 'silver', gear: 'sunhat', color: '#99918f', brow: 'fine',
    tint: { main: '#8d5fc0', deep: '#6b4499', trousers: '#6f6a86' }, print: 'orchids',
    manner: { big: 0.7, high: 0.78, stoop: 0.1, free: 'hat' },
    voice: { pitch: 252, size: 1.12, rough: 0.55, breath: 0.09, slow: 1.18, lively: 1, shaky: 0.055 },
  },
  {
    skin: '#bd7e54', hair: 'pony', gear: 'visor', color: '#5e3826', brow: 'arched',
    tint: { main: '#2f9e8f', deep: '#1f786d', trousers: '#d9c39c' }, print: 'leaves',
    manner: { big: 0.85, stoop: -0.1, free: 'hip' },
    voice: { pitch: 226, size: 1.17, rough: 0.05, breath: 0.05, slow: 1, lively: 1.05 },
  },
  {
    skin: '#d99c80', hair: 'wool', gear: 'camera', color: '#d8d0c6', extra: 'glasses',
    tint: { main: '#5fa043', deep: '#44772f', trousers: '#8a6a4c' }, print: 'pineapples',
    manner: { big: 0.55, high: 0.7, quick: 0.7, rounds: 2, stoop: 0.26, free: 'back', counts: 2 },
    voice: { pitch: 104, size: 0.9, rough: 0.8, breath: 0.12, slow: 1.12, lively: 0.85 },
  },
  {
    skin: '#dc9f7e', hair: 'brush', gear: 'beanie', color: '#b0552a', extra: 'beard', brow: 'bold',
    tint: { main: '#3470cf', deep: '#2452a0', trousers: '#4c5160' }, print: 'surf',
    manner: { big: 0.9, stoop: -0.05, free: 'elbow', legs: 'bob' },
    voice: { pitch: 121, size: 0.95, rough: 0.35, breath: 0.12, slow: 1.12, lively: 1.3 },
  },
  {
    skin: '#e0ac84', hair: 'bob', gear: 'cap', color: '#3d3036', freckles: '#ca8158',
    tint: { main: '#ec78a2', deep: '#c0507b', trousers: '#4e5a86' }, print: 'daisies',
    manner: { quick: 1.25, rounds: 4, free: 'both', legs: 'jump' },
    voice: { pitch: 325, size: 1.36, rough: 0.06, breath: 0.1, slow: 0.82, lively: 1.35 },
  },
  {
    skin: '#6b3f2a', hair: 'locs', gear: 'headphones', color: '#4b3331', brow: 'round',
    tint: { main: '#ef7f2b', deep: '#bd5a14', trousers: '#5d6470' }, print: 'gold',
    manner: { big: 1.1, quick: 0.65, rounds: 2, free: 'pocket', legs: 'roll', counts: 2 },
    voice: { pitch: 186, size: 1.12, rough: 0.16, breath: 0.12, slow: 0.95, lively: 1.15, breaks: true },
  },
  {
    skin: '#efb18a', hair: 'messy', gear: 'daypack', color: '#69402b', brow: 'straight',
    tint: { main: '#27a2d0', deep: '#157d9e', trousers: '#434c64' }, print: 'sails',
    manner: { big: 1.3, quick: 1.04, high: 0.88, free: 'pocket', legs: 'bob' },
    voice: { pitch: 137, size: 1, rough: 0.14, breath: 0.08, slow: 1.03, lively: 1.07 },
  },
  {
    skin: '#f3bf9e', hair: 'waves', gear: 'satchel', color: '#b17a46', brow: 'round', freckles: '#bb6349',
    tint: { main: '#fa7057', deep: '#cb4531', trousers: '#536b91' }, print: 'blossom',
    manner: { big: 1.06, quick: 1.32, high: 1.08, free: 'hip', legs: 'roll' },
    voice: { pitch: 207, size: 1.11, rough: 0.08, breath: 0.11, slow: 0.92, lively: 1.18 },
  },
];
export const LOOKS = PEOPLE.length;
export const LOOK_IDS = PEOPLE.map((_, i) => i);
/** Body keys end in the whole look number. Killers have no number. */
export const personNumber = (key: string): number => Number(key.match(/\d+$/)?.[0]);
