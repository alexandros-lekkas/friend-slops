/** The casino has its own buttons and styles. The plaza remains underneath, with its room and voice chat. */
export const hall = document.createElement('div');
hall.id = 'casino';
hall.hidden = true;
const screenRoot = hall.attachShadow({ mode: 'open' });
export { screenRoot as screen };

/** All page listeners for this visit end together, including shortcuts installed by individual tables. */
let visit: AbortController;
export function openHall(): AbortSignal {
  visit = new AbortController();
  document.body.append(hall);
  return visit.signal;
}

export function closeHall(): void {
  visit.abort();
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
