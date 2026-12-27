/** Everybody's face and money, the richest first, and an empty chair for whoever is still to come. */
import { cleanLook } from '../../../safe';
import { money } from '../money';
import { MOST, standings, type Stand, type World } from '../sim/world';
import { $, COLORS, el, icon } from './dom';

/** The head of whoever wears this look. */
export function face(look: number): HTMLElement {
  const e = el('i', 'face');
  e.style.backgroundImage = `url(/art/face-${cleanLook(look)}.webp)`;
  e.style.setProperty('--shirt', COLORS[look]);
  return e;
}

export class Ranks {
  private list = $('ranks').firstElementChild as HTMLElement;
  private rows = new Map<string, HTMLElement>();

  constructor(touch: boolean, invite: () => void) {
    const ask = $('ask');
    ask.append(icon('invite'));
    if (!touch) ask.append(el('kbd', '', 'I'));
    ask.onclick = invite;
  }

  frame(w: World, me: number, talking: { has(id: number): boolean }): void {
    const playing = w.phase === 'day' || w.phase === 'last', all = playing ? standings(w) : [], here = w.players.filter((p) => p.here).length;
    $('ask').hidden = here >= MOST;
    const keys = all.map((s) => `${s.p}:${s.look}`);
    for (const [key, row] of this.rows) if (!keys.includes(key)) { row.remove(); this.rows.delete(key); }
    all.forEach((s, i) => {
      let row = this.rows.get(keys[i]);
      if (!row) {
        this.rows.set(keys[i], (row = el('li')));
        row.append(face(s.look), el('b'));
        this.list.append(row);
      }
      row.style.setProperty('--row', String(i));
      row.classList.toggle('me', s.p === me);
      row.classList.toggle('talks', talking.has(s.p));
      this.fill(row, s, w, i === 0 && !s.out && (!!all[1]?.out || s.worth !== all[1]?.worth), all.some((o) => o !== s && o.look === s.look));
      row.ariaLabel = `${s.name} ${s.out ?? money(s.cash)}${talking.has(s.p) ? ', speaking' : ''}`;
    });
    this.list.style.setProperty('--rows', String(all.length));
  }

  private fill(row: HTMLElement, s: Stand, w: World, first: boolean, twin: boolean): void {
    const p = w.players[s.p];
    const key = JSON.stringify([s.cash, first, twin, p?.paid, s.out, s.name]);
    if (row.dataset.key === key) return;
    row.dataset.key = key;
    const [head, sum] = row.children;
    head.replaceChildren(...(first ? [icon('crown')] : []));
    sum.replaceChildren(s.out === 'house' ? 'House' : money(s.cash));
    if (p?.paid) sum.append(icon('ready'));
    if (twin) sum.append(el('small', '', s.name));
    row.setAttribute('aria-label', `${s.name} ${s.out ?? money(s.cash)}`);
  }
}
