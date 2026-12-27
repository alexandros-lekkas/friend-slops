import { onPad } from '../../gamepad';
import { follow, reducedMotion } from '../../settings';
/** The casino has its own buttons and styles. The plaza remains underneath, with its room and voice chat. */
export const hall = document.createElement('div');
hall.id = 'casino';
hall.hidden = true;
follow(() => { hall.dataset.motion = reducedMotion() ? 'reduced' : 'full'; hall.toggleAttribute('data-pad', onPad()); });
const screenRoot = hall.attachShadow({ mode: 'open' });
export { screenRoot as screen };

/** All page listeners for this visit end together, including shortcuts installed by individual tables. */
let visit = new AbortController();
export function openHall(): AbortSignal {
  document.body.append(hall);
  return visit.signal;
}

export function closeHall(): void {
  visit.abort();
  // Chrome keeps the caller of abort() alive through the signal's reason.
  visit = new AbortController();
  screenRoot.replaceChildren();
  hall.remove();
}

/** Keys of one table, while its panel is open and no menu is over it. The answer says whether the key was used. */
export function keys(kind: string, on: (code: string) => boolean): void {
  addEventListener('keydown', (e) => {
    const panel = screenRoot.getElementById('panel');
    if (hall.hidden || panel?.hidden || panel?.dataset.kind !== kind || screenRoot.querySelector('#pause:not([hidden])')) return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.composedPath()[0] instanceof HTMLInputElement || !on(e.code)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, { capture: true, signal: visit.signal });
}
