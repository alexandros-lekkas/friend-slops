import { screen } from '../screen';
/** Keys of one table, while its panel is open and no menu is over it. The answer says whether the key was used. */
export function keys(kind: string, on: (code: string) => boolean): void {
  addEventListener('keydown', (e) => {
    const panel = screen.getElementById('panel');
    if (panel?.hidden || panel?.dataset.kind !== kind || !screen.getElementById('pause')?.hidden) return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLInputElement || !on(e.code)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
}
