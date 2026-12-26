/** Small marks for people in the panels: a disc in their shirt's colour with their initial. */
import { COLORS, el } from '../ui/dom';
import { GUESTS, type World } from '../sim/world';

/** A guest of the house is -1 - look, as in a hand of poker. */
const look = (w: World, p: number) => (p < 0 ? -1 - p : w.players[p]?.look ?? 0);
export const nameOf = (w: World, p: number) => (p < 0 ? GUESTS[-1 - p] : w.players[p]?.name) ?? '';
export const colorOf = (w: World, p: number) => COLORS[look(w, p) % COLORS.length];

export function who(w: World, p: number): HTMLElement {
  const name = nameOf(w, p);
  const mark = el('i', 'who', [...name][0]?.toUpperCase() ?? '');
  const color = colorOf(w, p);
  mark.style.setProperty('--c', color);
  mark.style.setProperty('--on', color === COLORS[3] || color === COLORS[5] ? '#1a0b10' : '#fff');
  mark.title = name;
  return mark;
}
