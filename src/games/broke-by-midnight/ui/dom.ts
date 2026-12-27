import { el } from '../../../dom';
import { PEOPLE } from '../../../people';
import { screen } from '../screen';
import { FACES } from '../render/art';
import { SUIT_ART, iconSvg, type IconName } from './icons';

export { el, button } from '../../../dom';

export const $ = (id: string) => screen.getElementById(id)!;
/** Shirt colours, by `look`. */
export const COLORS = PEOPLE.map((p) => p.tint.main);
/** A small picture, as big as the text around it. Its button or the words next to it say what it means. */
export function icon(name: IconName): HTMLElement {
  const e = el('span', 'icon');
  e.innerHTML = iconSvg(name);
  return e;
}

export function cards(list: number[], keep = 0, toggle?: (i: number) => void) {
  const row = el('div', 'cards');
  list.forEach((c, i) => {
    const card = el(toggle ? 'button' : 'div', `card${Math.floor(c / 13) % 2 ? ' red' : ''}${toggle && (keep >> i) & 1 ? ' kept' : ''}`);
    const suit = SUIT_ART[Math.floor(c / 13)];
    card.append(el('b', '', FACES[c % 13]), icon(suit));
    if (toggle) {
      card.setAttribute('aria-label', `Keep ${FACES[c % 13]} ${suit}`);
      card.setAttribute('aria-pressed', String(Boolean(keep & 1 << i)));
      card.onclick = () => { toggle(i); };
    }
    row.append(card);
  });
  return row;
}
