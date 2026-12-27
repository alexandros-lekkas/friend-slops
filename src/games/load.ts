import type { Object3D } from 'three';
import type { Library, Visit } from './gate';

export type Open = (app: Library) => Visit;
export interface Gate {
  /** A name of your own for messages and files. */
  game: string;
  /** The curtain between the plaza and the game. */
  color: string;
  /** The plaza builds this small model. Only the player who approaches downloads the game. */
  model?: () => Promise<{ default(): Object3D }>;
  load?: () => Promise<{ default: Open }>;
  /** Where it stands, in radians from the way straight ahead, right is positive. */
  turn: number;
}

/** The free places round the plaza, in the order they are given away. The other side is water. */
export const PLACES = [0, 0.84, 1.37, 2.42];

const GAMES: Omit<Gate, 'turn'>[] = [
  { game: 'hungry-totem', color: '#e0762a' },
  { game: 'broke-by-midnight', color: '#8f2d32', model: () => import('../plaza/casino'), load: () => import('./broke-by-midnight/entrance') },
  // Append yours here. Room numbers follow this order, so never reorder.
];

/** Each game takes the next free place. The plaza clears the ground, the path and the trees for it. */
export const GATES: Gate[] = GAMES.map((game, i) => ({ ...game, turn: PLACES[i] }));
