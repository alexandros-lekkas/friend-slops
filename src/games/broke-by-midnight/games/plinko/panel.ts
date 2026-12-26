import type { Panel } from '../../ui/panels';
import { el } from '../../ui/dom';
import { money } from '../../money';
import { colorOf } from '../friends';
import { BINS, DROP, MOST_BALLS, ROWS, binOf, inAir } from './rules';

export const panel = (): Panel => ({
  build({ ui, w, p, t, mine, body, canBet, place1, line }) {
    const flying = inAir(t, p.id);
    // My balls, in my colour. One leaves the row with every drop and returns when it lands.
    const row = el('div', 'balls');
    row.style.setProperty('--c', colorOf(w, p.id));
    row.setAttribute('aria-label', `${MOST_BALLS - flying} balls left`);
    for (let i = 0; i < MOST_BALLS; i++) row.append(el('i', i < MOST_BALLS - flying ? 'ready' : ''));
    const landed = mine.findLast((b) => b.pay !== undefined);
    const status = el('div', 'tray');
    status.append(row);
    if (landed) status.append(el('b', '', `${BINS[binOf(landed.pick)]}× · ${money(landed.pay!)}`));
    const drop = place1('Drop');
    let prior = w.clock;
    ui.live.push((n) => {
      // Count only contacts we just saw. A late snapshot mustn't replay a whole fall.
      for (const ball of mine) {
        const row = Math.floor((n.clock - ball.out!) * ROWS / DROP);
        if (row < 1 || row >= ROWS || prior >= ball.out! + row * DROP / ROWS) continue;
        const sound = ui.sound();
        const pitch = 1320 - row * 52;
        sound?.tone(pitch, 0.075, 0.045, { type: 'triangle', to: pitch * 0.85 });
        sound?.tone(pitch * 2.4, 0.035, 0.019);
      }
      prior = n.clock;
      const amt = ui.amount(), text = flying === MOST_BALLS ? 'All in play'
        : amt ? `Drop ${money(amt)}` : flying ? 'In play' : 'No cash';
      if (drop.textContent !== text) drop.textContent = text;
      drop.disabled = !canBet || !amt || flying >= MOST_BALLS;
    });
    body.push(line(canBet), status, drop);
  },
});
