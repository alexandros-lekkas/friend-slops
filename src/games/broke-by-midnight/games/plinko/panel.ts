import type { Panel } from '../../ui/panels';
import { el } from '../../ui/dom';
import { money } from '../../money';
import { BINS, DROP, MOST_BALLS, ROWS, binOf, inAir } from './rules';

export const panel = (): Panel => ({
  build({ ui, w, p, t, mine, head, body, canBet, place1, line }) {
    const flying = inAir(t, p.id);
    const landed = mine.findLast((b) => b.pay !== undefined);
    const status = el('div', 'tray');
    if (landed) status.textContent = `${BINS[binOf(landed.pick)]}× · ${money(landed.pay!)}`;
    else if (flying) status.textContent = `${flying} in play`;
    head.push(status);
    const drop = place1('Drop');
    let prior = w.clock;
    ui.live.push((n) => {
      // Count only contacts we just saw. A late snapshot mustn't replay a whole fall.
      for (const ball of mine) {
        const row = Math.floor((n.clock - ball.out!) * ROWS / DROP);
        if (row < 1 || row >= ROWS || prior >= ball.out! + row * DROP / ROWS) continue;
        const sound = ui.sound();
        const pitch = 810 + row * 76;
        sound?.tone(pitch, 0.125, 0.052, { type: 'triangle', to: pitch * 0.99 });
        sound?.tone(pitch * 2.4, 0.035, 0.019);
      }
      prior = n.clock;
      const amt = ui.amount(), text = flying === MOST_BALLS ? 'All in play'
        : amt ? `Drop ${money(amt)}` : flying ? 'In play' : 'No cash';
      if (drop.textContent !== text) drop.textContent = text;
      drop.disabled = !canBet || !amt || flying >= MOST_BALLS;
    });
    body.push(line(canBet), drop);
  },
});
