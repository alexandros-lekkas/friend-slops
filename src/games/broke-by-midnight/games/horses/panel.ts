import type { Panel } from '../../ui/panels';
import { button, el } from '../../ui/dom';
import { money } from '../../money';
import { limit, most } from '../../sim/world';
import { who } from '../friends';
import { HORSES, SILKS } from './rules';

/** The local ticket, only while the panel is open. */
export let backed = -1;
const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

export const panel = (): Panel => ({
  clear() { backed = -1; },
  key: (_w, _p, t) => t.bets.map((b) => [b.p, b.pick]),
  build({ ui, w, p, t, mine, body, open, wait, line }) {
    backed = mine[0]?.pick ?? -1;
    const list = el('div', 'runners');
    let now = w;
    ui.live.push((n) => { now = n; });
    // With everything on one horse there is no money left, but it can still change horses.
    const moves = t.phase === 'count' && mine.length > 0;
    /** The row that was clicked says why not, in place of its name. */
    const refuse = (b: HTMLElement, text: string) => {
      const line = b.firstElementChild as HTMLElement, name = line.dataset.name ??= line.textContent!;
      line.textContent = text;
      b.classList.add('refused');
      b.animate([{ translate: '-5px' }, { translate: '5px' }, { translate: '-3px' }, { translate: '0' }], 200);
      clearTimeout(Number(b.dataset.timer));
      b.dataset.timer = String(setTimeout(() => { line.textContent = name; b.classList.remove('refused'); }, 1800));
    };
    /** One horse each: another click there adds, a click on another horse takes everything along. */
    const back = (b: HTMLElement, i: number) => {
      if (t.phase === 'run') return refuse(b, 'They are off');
      if (t.phase === 'done') return refuse(b, 'Next race in a moment');
      if (moves && mine.some((m) => m.pick !== i)) return ui.act({ k: 'move', pick: i });
      const amt = ui.amount(), top = most(now, p.at, p.id);
      if (!open) return refuse(b, 'No money left');
      if (top < Math.max(1, amt)) return refuse(b, `${money(limit(now))} at most`);
      ui.act({ k: 'bet', amt, pick: i });
    };
    HORSES.forEach((h, i) => {
      const b: HTMLButtonElement = button('', 'runner', () => back(b, i));
      if (t.phase === 'done') b.classList.add(i === t.result[0] ? 'won' : 'lost');
      b.style.setProperty('--c', css(SILKS[i]));
      b.setAttribute('aria-label', `${h.name} ${h.pay}×`);
      const friends = el('span', 'friends');
      for (const bet of t.bets) if (bet.pick === i && bet.p !== p.id) friends.append(who(w, bet.p));
      const name = el('span', '', h.name);
      name.setAttribute('aria-live', 'polite');
      b.append(name, friends, el('b', '', `${h.pay}×`));
      const on = mine.find((m) => m.pick === i);
      if (on) {
        b.classList.add('backed');
        if (open || t.phase === 'done') friends.before(el('em', '', money(on.amt)));
      }
      b.classList.toggle('shut', !open && !moves);
      list.append(b);
    });
    const bank = line(open);
    if (!p.cash && !mine.length && w.phase !== 'last') bank.append(el('span', 'closed', 'No cash'));
    body.push(list, bank);
    wait();
  },
});
