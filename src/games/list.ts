import type { Object3D } from 'three';
import type { Library, Visit } from './gate';

export type Open = (app: Library) => Visit;
export interface Gate {
  game: string;
  turn: number;
  color: string;
  /** The plaza builds this small model. Only the player who approaches downloads the game. */
  model?: () => Promise<{ default(): Object3D }>;
  load?: () => Promise<{ default: Open }>;
}

/** Room numbers follow this order, starting at one. Keep old numbers and append new games. */
export const GATES: Gate[] = [
  { game: 'hungry-totem', turn: -0.55, color: '#e0762a' },
  { game: 'broke-by-midnight', turn: 0.55, color: '#3f8fd0', model: () => import('../plaza/casino'), load: () => import('./broke-by-midnight/entrance') },
];
