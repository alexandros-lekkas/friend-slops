import type { Panel } from '../../ui/panels';
import { button, el } from '../../ui/dom';
import { money } from '../../money';
import { who } from '../friends';
import { MONEY_COLORS, MONEY_PRIZES, MONEY_WHEEL } from './rules';

export const panel = (): Panel => ({
  key: (_w, _p, t) => t.bets.map((b) => [b.p, b.pick]),
  build({ ui, w, p, t, mine, open, body, wait, line }) {
    // The buttons wear the colours of their wedges, with my money and the friends who are on them.
    const row = el('div', 'wedges');
    MONEY_PRIZES.forEach((prize, pick) => {
      const b = button(`${prize}×`, 'big wedge', () => ui.act({ k: 'bet', amt: ui.amount(), pick }));
      b.disabled = !open || !ui.amount();
      b.style.setProperty('--c', `#${MONEY_COLORS[pick].toString(16).padStart(6, '0')}`);
      b.setAttribute('aria-label', `${prize}×`);
      const amt = mine.reduce((n, bet) => n + (bet.pick === pick ? bet.amt : 0), 0);
      b.classList.toggle('backed', amt > 0);
      if (amt && (open || mine.length > 1 || t.phase === 'done')) b.append(el('em', '', money(amt)));
      if (t.phase === 'done') b.classList.add(MONEY_WHEEL[t.result[0]] === pick ? 'won' : 'lost');
      const friends = el('span', 'on-wedge');
      for (const bet of t.bets) if (bet.pick === pick && bet.p !== p.id) friends.append(who(w, bet.p));
      if (friends.childElementCount) b.append(friends);
      row.append(b);
    });
    const rules = el('details', 'table-rules');
    rules.append(el('summary', '', 'Rules'), el('p', '', 'Pick a payout. The wheel lands on 2× half the time, 4× a quarter, 6× a sixth, and 12× a twelfth.'));
    const bank = line(open);
    if (!p.cash && !mine.length && w.phase !== 'last') bank.append(el('span', 'closed', 'No cash'));
    body.push(bank, row, rules);
    wait();
  },
});
