import { icon } from '../../ui/dom';
import type { Panel } from '../../ui/panels';
import { money } from '../../money';
import { due } from '../../sim/world';

export const panel = (): Panel => ({
  service: true,
  key: (w, p) => [p.cash, p.paid, w.day],
  build({ ui, w, p, body, big }) {
    if (w.phase === 'lobby') body.push(big('Borrow money', 'gold', () => ui.act({ k: 'start' })));
    else {
      const short = due(w) - p.cash;
      const label = p.paid ? 'Paid tonight' : short > 0 ? `${money(short)} short` : `Pay ${money(due(w))}`;
      const b = big(label, 'gold', () => ui.act({ k: 'pay' }));
      b.disabled = Boolean(p.paid) || short > 0 || w.phase !== 'day';
      if (p.paid) b.classList.add('paid');
      b.prepend(icon(p.paid ? 'ready' : short > 0 ? 'warning' : 'bank'));
      body.push(b);
    }
  },
});
