/** Register each GateGame's import here. Its offline file list lives in tools/packs.mjs. */
export const gamesAt = {
  'hungry-totem': () => import('./hungry-totem'),
};
export type GameName = keyof typeof gamesAt;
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
