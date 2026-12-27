import type { Object3D } from 'three';
import type { Library, Visit } from './gate';

export type Open = (app: Library) => Visit;
export interface Gate {
  /** A name of your own for messages and files. */
  game: string;
  /** One short word under its patch.webp round Slop. Defaults to the name of its folder. */
  name?: string;
  /** The curtain between the plaza and the game. */
  color: string;
  /** The plaza builds this small model. Only the player who approaches downloads the game. */
  model?: () => Promise<{ default(): Object3D & { openGate?(amount: number): void } }>;
  /** Without a setting, a curtain in the game's colour, sparks and voices. */
  life?: 'embers' | 'cards';
  load?: () => Promise<{ default: Open }>;
  /** Where it stands, in radians from the way straight ahead, right is positive. */
  turn: number;
  /** Centre of its clearing on the east path, for gates beyond the original plaza. */
  clearing?: number;
}

export function gatePlace(index: number): Pick<Gate, 'turn' | 'clearing'> {
  if (index < 2) return { turn: index === 0 ? 0 : 0.84 };
  return { turn: index % 2 ? Math.PI : 0, clearing: 24 + 12 * Math.floor((index - 2) / 2) };
}

const GAMES: Omit<Gate, 'turn' | 'clearing'>[] = [
  { game: 'hungry-totem', name: 'Totem', life: 'embers', color: '#e0762a' },
  { game: 'broke-by-midnight', name: 'Casino', life: 'cards', color: '#8f2d32', model: () => import('../plaza/casino'), load: () => import('./broke-by-midnight/entrance') },
  { game: 'keel-over', name: 'Raft', color: '#396b69', model: () => import('./keel-over/gate'), load: () => import('./keel-over/entrance') },
  { game: 'snow', name: 'Snow', color: '#82cde9', model: () => import('./snow/gate'), load: () => import('./snow/entrance') },
  { game: 'sheep', name: 'Fleece', color: '#6a805d', model: () => import('./sheep/gate'), load: () => import('./sheep/entrance') },
  { game: 'golf', name: 'Putt', color: '#b58d55', model: () => import('./golf/gate'), load: () => import('./golf/entrance') },
  { game: 'honey-hush', name: 'Honey', color: '#536575', model: () => import('./honey-hush/gate'), load: () => import('./honey-hush/entrance') },
  { game: 'mind-the-stairs', name: 'Moving', color: '#397a75', model: () => import('./mind-the-stairs/gate-model'), load: () => import('./mind-the-stairs/mind-the-stairs') },
  { game: 'floor', name: 'Glass', color: '#357d74', model: () => import('./floor/gate'), load: () => import('./floor/entrance') },
  { game: 'sold-as-seen', name: 'Market', color: '#aa543a', model: () => import('./sold-as-seen/gate'), load: () => import('./sold-as-seen/entrance') },
  { game: 'last-post-express', name: 'Post', color: '#234b48', model: () => import('./last-post-express/gate'), load: () => import('./last-post-express/entrance') },
  { game: 'last-gasket', name: 'Sub', color: '#346b68', model: () => import('./last-gasket/gate-model'), load: () => gamesAt['last-gasket']() },
  { game: 'galley-roll', name: 'Galley', color: '#294b51', model: () => import('./galley-roll/gate'), load: () => import('./galley-roll/entrance') },
  { game: 'last-light-inn', name: 'Inn', color: '#bda16b', model: () => import('./last-light-inn/gate'), load: () => import('./last-light-inn/entrance') },
  { game: 'heist', name: 'Heist', color: '#312740', model: () => import('./heist/gate'), load: () => import('./heist/entrance') },
  // Append yours here. Room numbers follow this order, so never reorder.
];

/** Each game takes the next free place. The plaza clears the ground, the path and the trees for it. */
export const GATES: Gate[] = GAMES.map((game, i) => ({ ...game, ...gatePlace(i) }));

/** Register each GateGame's import here. Its offline file list lives in tools/packs.mjs. */
export const gamesAt = {
  'hungry-totem': () => import('./hungry-totem'),
  'broke-by-midnight': () => import('./broke-by-midnight/entrance'),
  'keel-over': () => import('./keel-over/entrance'),
  'snow': () => import('./snow/entrance'),
  'sheep': () => import('./sheep/entrance'),
  'golf': () => import('./golf/entrance'),
  'honey-hush': () => import('./honey-hush/entrance'),
  'mind-the-stairs': () => import('./mind-the-stairs/mind-the-stairs'),
  'floor': () => import('./floor/entrance'),
  'sold-as-seen': () => import('./sold-as-seen/entrance'),
  'last-post-express': () => import('./last-post-express/entrance'),
  'last-gasket': () => import('./last-gasket/last-gasket'),
  'galley-roll': () => import('./galley-roll/entrance'),
  'last-light-inn': () => import('./last-light-inn/entrance'),
  'heist': () => import('./heist/entrance'),
};
export type GameName = keyof typeof gamesAt;
type Code<G extends GameName> = Awaited<ReturnType<(typeof gamesAt)[G]>>;

const coming = new Map<GameName, Promise<unknown>>();
/** Every game comes this way: once, when somebody nears its gate or a friend calls them in. After a lost line, ask again. */
export function bring<G extends GameName>(game: G): Promise<Code<G>> {
  let code = coming.get(game) as Promise<Code<G>> | undefined;
  if (!code) {
    coming.set(game, code = gamesAt[game]() as Promise<Code<G>>);
    code.then(() => keepGame(game), () => coming.delete(game));
  }
  return code;
}

interface Connection { saveData?: boolean; effectiveType?: string; downlink?: number; rtt?: number }
export function fastEnough(line?: Connection): boolean {
  return !!line && !line.saveData && line.effectiveType === '4g' && (line.downlink ?? 0) >= 5 && (line.rtt ?? Infinity) < 150;
}

export function keepGame(game: GameName | 'plaza'): void {
  if (import.meta.env.PROD && navigator.serviceWorker) {
    void navigator.serviceWorker.ready.then(({ active }) => {
      // The first player may have arrived before the worker took control.
      const seen = game === 'plaza' ? performance.getEntriesByType('resource').map(({ name }) => new URL(name).pathname) : undefined;
      active?.postMessage({ game, seen });
    });
  }
}

export function keepGames(ready: Promise<void>, here: () => boolean): void {
  if (!import.meta.env.PROD || !navigator.serviceWorker) return;
  void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  const line = (navigator as Navigator & { connection?: Connection }).connection;
  if (!line) return;
  let last = performance.now();
  const moved = () => { last = performance.now(); };
  for (const event of ['pointermove', 'keydown', 'pointerdown']) addEventListener(event, moved, { passive: true });
  void ready.then(() => {
    moved();
    const idle = setInterval(() => {
      if (!here() || document.hidden || !fastEnough(line)) return moved();
      if (performance.now() - last < 8000) return;
      clearInterval(idle);
      for (const event of ['pointermove', 'keydown', 'pointerdown']) removeEventListener(event, moved);
      for (const game of Object.keys(gamesAt) as GameName[]) keepGame(game);
    }, 2000);
  });
}
