import type { Panel } from '../../ui/panels';
import { el } from '../../ui/dom';
import { money } from '../../money';
import type { Table, World } from '../../sim/world';
import { who } from '../friends';
import { payout } from '../../sim/settle';
import { rocketHeight, rocketPay } from './rules';

/** Who still rides, who got out and how high, who burned. */
function riders(w: World, t: Table): HTMLElement {
  const row = el('div', 'riders');
  const riding = t.bets.filter((b) => b.pay === undefined).length;
  const best = riding ? 0 : Math.max(0, ...t.bets.map((b) => b.pay ? b.out! : 0));
  for (const b of t.bets) {
    const state = b.pay === undefined ? (riding === 1 && t.phase === 'run' ? 'riding last' : 'riding') : b.pay && b.out ? (b.out === best ? 'out best' : 'out') : 'burned';
    const one = el('div', state);
    one.append(who(w, b.p), el('span', '', state.startsWith('out') ? `${b.out!.toFixed(2)}×` : ''));
    row.append(one);
  }
  return row;
}

export const panel = (): Panel => ({
  key: (_w, _p, t) => t.bets.map((b) => [b.p, b.out, b.pay]),
  build({ ui, w, p, t, bet, body, head, big, place1, wait, line }) {
    if (t.bets.length > 1) head.push(riders(w, t));
    const stake = line();
    if (bet?.pay !== undefined && stake.firstElementChild) stake.firstElementChild.textContent = `Bet ${money(bet.amt)}`;
    body.push(stake);
    if (bet && t.phase === 'run' && bet.pay === undefined) {
      const b = big('', 'grab only', () => ui.act({ k: 'grab' }));
      b.setAttribute('aria-label', 'Take');
      ui.live.push((n) => {
        const meter = stake.firstElementChild;
        const height = rocketHeight(n.tables[p.at], n.clock).toFixed(2);
        const info = `${money(bet.amt)} · ${height}×`;
        if (meter && meter.textContent !== info) meter.textContent = info;
        const pay = rocketPay(n.tables[p.at], n.clock, bet.amt);
        const text = `Take ${money(payout(n, p.at, bet.amt, pay, p.id))}`;
        if (b.textContent !== text) b.textContent = text;
      });
      body.push(b);
    } else {
      const b = place1(bet?.out ? `Took ${money(bet.pay!)}` : t.phase === 'done' ? 'Burst'
        : bet ? 'Take before it bursts' : t.phase === 'run' ? 'In flight' : ui.amount() ? `Launch ${money(ui.amount())}` : 'No cash');
      if (bet) b.disabled = true;
      body.push(b);
    }
    wait();
  },
});
