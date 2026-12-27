import { buyIn } from '../../sim/evening';
import { CUPS } from '../../sim/room';
import { money } from '../../money';
import { $, button, el } from '../../ui/dom';
import type { Panel } from '../../ui/panels';
import { onPage } from '../pins';
import { eligible, prize } from './rules';
import { shuffle } from './sound';

export function panel(): Panel {
  let last = '';
  return {
    service: true,
    key: (w, p, t) => [eligible(w, p), p.cash, t.result],
    build({ ui, p, w, t, bet, head, body, big }) {
      const fee = buyIn(w), ready = eligible(w, p) && p.cash < fee;
      const key = t.phase + t.since;
      const sound = ui.sound();
      if (key !== last && sound && w.clock - t.since < 0.18) shuffle(sound, t);
      last = key;
      head.push(el('b', '', `${money(fee - p.cash)} to enter`));
      const open = t.phase === 'open';
      const picking = t.phase === 'deal' && !!bet;
      const text = !eligible(w, p) ? 'Alley guests only'
        : t.phase === 'done' && bet ? `${bet.pick === t.result[0] ? 'Found it' : 'Consolation'} · +${money(bet.pay ?? 0)}`
        : !ready ? 'Buy-in ready' : open ? `Play free · Win ${money(prize(fee, p.cash, true))}` : picking ? 'Pick a cup' : 'Follow the ball';
      const play = big(text, 'go only', () => ui.act({ k: 'roll' }));
      play.disabled = !open || !ready;
      body.push(play);
      if (!picking) return;
      const choices = ['Left', 'Middle', 'Right'].map((name, tile) => {
        const b = button('', 'shell', () => ui.act({ k: 'open', tile }));
        b.setAttribute('aria-label', name + ' cup');
        return b;
      });
      body.push(...choices);
      ui.main = () => choices[1].click();
      ui.live.push(() => {
        const panel = $('panel').getBoundingClientRect();
        choices.forEach((b, i) => {
          const x = CUPS.x + (i - 1) * 0.54;
          const at = onPage(x, 1.1, CUPS.z), side = onPage(x + 0.48, 1.1, CUPS.z);
          if (!at || !side) return;
          b.style.width = `${side[0] - at[0]}px`;
          b.style.translate = `calc(${at[0] - panel.left - 3}px - 50%) calc(${at[1] - panel.top - 3}px - 50%)`;
        });
      });
    },
  };
}
