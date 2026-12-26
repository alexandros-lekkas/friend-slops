import type { Panel } from '../../ui/panels';
import { money } from '../../money';
import { due } from '../../sim/world';

/** Pay tonight's debt while the money is there. */
export const panel = (): Panel => ({
  service: true,
  key: (w, p) => [p.cash >= due(w), p.paid],
  build({ ui, w, p, body, big }) {
    if (w.phase === 'lobby') body.push(big('Borrow money', 'gold', () => ui.act({ k: 'start' })));
    else if (w.phase === 'day') {
      const b = big(p.paid ? 'Paid' : `Pay ${money(due(w))}`, 'gold', () => ui.act({ k: 'pay' }));
      b.disabled = Boolean(p.paid) || p.cash < due(w);
      body.push(b);
    }
  },
});
