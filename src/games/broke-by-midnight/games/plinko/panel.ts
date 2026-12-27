import type { Panel } from '../../ui/panels';
import { el } from '../../ui/dom';
import { money } from '../../money';
import { BINS, MOST_BALLS, binOf, inAir } from './rules';

export const panel = (): Panel => ({
  build({ ui, p, t, mine, head, body, canBet, place1, line }) {
    const flying = inAir(t, p.id);
    const landed = mine.findLast((b) => b.pay !== undefined);
    const status = el('div', 'tray');
    if (landed) status.textContent = `${BINS[binOf(landed.pick)]}× · ${money(landed.pay!)}`;
    else if (flying) status.textContent = `${flying} in play`;
    head.push(status);
    const drop = place1('Drop');
    ui.live.push(() => {
      const amt = ui.amount(), text = flying === MOST_BALLS ? 'All in play'
        : amt ? `Drop ${money(amt)}` : flying ? 'In play' : 'No cash';
      if (drop.textContent !== text) drop.textContent = text;
      drop.disabled = !canBet || !amt || flying >= MOST_BALLS;
    });
    body.push(line(canBet), drop);
  },
});
