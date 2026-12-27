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
  { game: 'athens-racing', name: 'Racing', color: '#1f6fb0', model: () => import('./athens-racing/gate'), load: () => import('./athens-racing/entrance') },
  // Append yours here. Room numbers follow this order, so never reorder.
];

/** Each game takes the next free place. The plaza clears the ground, the path and the trees for it. */
export const GATES: Gate[] = GAMES.map((game, i) => ({ ...game, ...gatePlace(i) }));

/** Register each GateGame's import here. Its offline file list lives in tools/packs.mjs. */
export const gamesAt = {
  'hungry-totem': () => import('./hungry-totem'),
  'broke-by-midnight': () => import('./broke-by-midnight/entrance'),
  'athens-racing': () => import('./athens-racing/entrance'),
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
