/** In a game's lobby: what you would like to be, and the way back to the plaza. */
import { cleanLook } from '../safe';
import './roles.css';
import { says } from '../told';
import type { Wish } from './roles';

const PARTS: [wish: Wish | undefined, name: string, tell: string, look: string][] = [
  ['survivor', 'Survivor', 'You would rather flee.', '<img src="/art/face-0.webp" alt="">'],
  ['killer', 'Killer', 'You would like to hunt.', '<img src="/art/face-fisherman.webp" alt="">'],
  [undefined, 'Surprise', 'Luck decides.', '<b>?</b>'],
];

export class Board {
  private parts = Object.assign(document.createElement('div'), { id: 'roles', role: 'radiogroup', ariaLabel: 'Your role' });
  constructor(before: HTMLElement, wants: (wish?: Wish) => void) {
    for (const [wish, name, tell, look] of PARTS) {
      const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn round', role: 'radio', ariaLabel: name, innerHTML: look, onclick: () => { wants(wish); this.show(wish); } });
      b.dataset.wish = wish ?? '';
      says(b, `${name}|${tell}`);
      this.parts.append(b);
    }
    this.parts.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const buttons = [...this.parts.querySelectorAll('button')];
      const next = buttons[(buttons.indexOf(event.target as HTMLButtonElement) + step + buttons.length) % buttons.length];
      next.focus();
      next.click();
    });
    before.before(this.parts);
    this.show();
  }
  /** The survivor is you. */
  wear(look: number): void {
    this.parts.querySelector('img')!.src = `/art/face-${cleanLook(look)}.webp`;
  }
  show(wish?: Wish): void {
    for (const b of this.parts.children as unknown as HTMLElement[]) b.ariaChecked = String(b.dataset.wish === (wish ?? ''));
  }
}
