import type { Panel } from '../../ui/panels';
import { el } from '../../ui/dom';
import { money } from '../../money';
import { colorOf } from '../friends';
import { MOST_BALLS, inAir } from './rules';

export const panel = (): Panel => ({
  build({ ui, w, p, t, body, canBet, place1, line }) {
    const flying = inAir(t, p.id);
    // My balls, in my colour. One leaves the row with every drop and returns when it lands.
    const row = el('div', 'balls');
    row.style.setProperty('--c', colorOf(w, p.id));
    row.setAttribute('aria-label', `${MOST_BALLS - flying} balls left`);
    for (let i = 0; i < MOST_BALLS; i++) row.append(el('i', i < MOST_BALLS - flying ? 'ready' : ''));
    const drop = place1('Drop');
    ui.live.push(() => {
      const amt = ui.amount(), text = flying === MOST_BALLS ? 'All in play'
        : amt ? `Drop ${money(amt)}` : flying ? 'In play' : 'No cash';
      if (drop.textContent !== text) drop.textContent = text;
      drop.disabled = !canBet || !amt || flying >= MOST_BALLS;
    });
    body.push(line(canBet), row, drop);
  },
});
