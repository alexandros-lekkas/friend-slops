/** The picture that index.html shows before the first script runs: the title of the plaza, with you in it. tools/still.mjs takes it. */
import { breathe, within } from '../render/warm';

const photo = () => (typeof document === 'undefined' ? null : document.getElementById?.('photo') ?? null) as HTMLImageElement | null;

/** For tools/still.mjs: the first moment of the title goes on for ever. */
export const HOLD = typeof location !== 'undefined' && new URLSearchParams(location.search).has('hold');
/** Seconds the live title stands still while the picture before it fades. As long as the transition of #scene in plaza.css. */
export const FADE = 0.45;

/** The page has been seen once, picture included. Starting the graphics card before that would hold it up. */
export async function seen(): Promise<void> {
  const one = photo();
  const there = one?.getAttribute('src') ? one.decode().catch(() => undefined) : Promise.resolve();
  await within(250, there.then(() => new Promise((done) => requestAnimationFrame(done))).then(breathe));
}
/** Somebody else is chosen while the picture still stands. */
export function pose(look: number): void {
  if (photo()) (window as { pose?: (look: number) => void }).pose?.(look);
}
/** Whether the picture is what one sees now. */
export const stands = (): boolean => !!photo()?.getAttribute('src');
/** Straight over to the living scene. Nobody sees it, as both show the same: for whoever walks off at once. */
export function skip(): void {
  document.getElementById('scene')!.style.transition = 'none';
}
/** The living scene has taken over. It does not come back. The service worker keeps this one for a start without a line. */
export function gone(): void {
  const one = photo();
  if (!one) return;
  const scene = one.parentElement;
  const path = one.currentSrc && new URL(one.currentSrc).pathname;
  if (path && import.meta.env.PROD) void navigator.serviceWorker?.ready.then(({ active }) => active?.postMessage({ photo: path }));
  setTimeout(() => {
    // Said twice, or the picture never came: then it is out of the page already.
    if (scene) scene.style.transition = '';
    one.remove();
  }, FADE * 1000 + 100);
}
