/** The board in the room behind a gate: a card for everybody in the group, and under them the parts one can play. */
import type { Member } from '../net/lobby';
import { facePicture } from '../screens';
import type { Wish } from './roles';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', html = ''): HTMLElementTagNameMap[K] => Object.assign(document.createElement(tag), { className, innerHTML: html });
/** A star pressed into gold wax. */
export const SEAL = '<svg class="seal" viewBox="-50 -50 100 100" aria-hidden="true"><path d="M0-47 11-40 24-41 31-30 42-23 40-10 47 2 39 13 38 26 26 31 19 42 6 40-6 46-17 38-30 36-34 24-45 16-42 3-47-8-39-19-37-32-24-35-15-45Z" fill="#d9a514"/><circle r="33" fill="#f6cf45"/><circle r="33" fill="none" stroke="#b98508" stroke-width="2.5"/><path d="m0-22 6.5 14 15.500 2-11.500 10.500 3 15.500L0 12.500-13.500 20l3-15.500L-22-6l15.500-2Z" fill="#c8930c"/></svg>';
const PARTS: [wish: Wish | undefined, name: string, look: () => string][] = [
  ['survivor', 'Survivor', () => '<img src="/art/face-2.webp" alt="">'],
  ['killer', 'Killer', () => '<img src="/art/face-fisherman.webp" alt="">'],
  [undefined, 'Surprise', () => '<em>?</em>'],
];
/** Four of them, then others: everybody has a colour. */
export const COLORS = ['#1f8fe0', '#e23b34', '#22a558', '#f0a312', '#8a4fd0', '#ef6fae', '#12a7a0', '#7c5a3c'];

export class Board {
  private box = Object.assign(make('section'), { id: 'hall' });
  private people = make('ul', 'people');
  private parts = make('div', 'parts');
  private drawn = '';
  constructor(host: HTMLElement, wants: (wish?: Wish) => void, invite: () => void, back: () => void) {
    this.box.innerHTML = `<h2 class="ribbon">${SEAL}<span>Choose your role</span></h2>`;
    const sheet = make('div', 'sheet');
    this.parts.role = 'radiogroup';
    this.parts.ariaLabel = 'Your role';
    for (const [wish, name, look] of PARTS) {
      const b = Object.assign(make('button', 'ticket', `${look()}<b>${name}</b>`), { type: 'button', role: 'radio', onclick: () => wants(wish) });
      b.dataset.wish = wish ?? '';
      this.parts.append(b);
    }
    sheet.append(this.people);
    const out = Object.assign(make('button', 'btn', 'Back'), { type: 'button', id: 'outside', onclick: back });
    this.people.onclick = (e) => { if ((e.target as HTMLElement).closest('.free')) invite(); };
    this.box.append(sheet, this.parts, out);
    host.append(this.box);
  }
  /** `here`: who has come in already. The others are pale. */
  show(who: readonly Member[], me: number, here: readonly boolean[], most: number): void {
    const says = JSON.stringify([who.map((m) => [m.name, m.look, m.wish]), me, here, most]);
    if (says === this.drawn) return;
    this.drawn = says;
    this.people.replaceChildren(...who.map((m, i) => {
      const li = make('li', `ticket${here[i] ? '' : ' away'}`);
      li.style.setProperty('--ink', COLORS[i % COLORS.length]);
      li.append(Object.assign(make('b'), { textContent: i === me ? 'You' : m.name }), facePicture(m.look), make('i', m.wish ?? '', m.wish === 'killer' ? 'Killer' : m.wish === 'survivor' ? 'Survivor' : '?'));
      return li;
    }), ...(who.length < Math.min(4, most) ? [make('li', 'free', '<button type="button" aria-label="Invite">+</button>')] : []));
    for (const b of this.parts.children as unknown as HTMLElement[]) b.ariaChecked = String(b.dataset.wish === (who[me]?.wish ?? ''));
  }
}
