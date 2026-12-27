import { money } from '../../money';
import { $, button, el } from '../../ui/dom';
import { PUSHER } from '../../sim/room';
import type { Panel } from '../../ui/panels';
import { onPage } from '../pins';
import { COIN, lane } from './rules';

export function panel(): Panel {
  let selected = 1;
  let choose: ((n: number) => void) | undefined;
  return {
    key: (_w, p) => p.cash >= COIN,
    clear: () => { choose = undefined; },
    pad(n) {
      if (!choose || n !== 14 && n !== 15) return false;
      choose((selected + (n === 14 ? 2 : 1)) % 3);
      return true;
    },
    build({ ui, p, t, body, head, open, big, bet }) {
      const active = open && p.cash >= COIN;
      const labels = ['Left', 'Middle', 'Right'];
      const buttons = labels.map((label, pick) => {
        const b = button(label, 'chute', () => choose?.(pick));
        b.disabled = !active;
        return b;
      });
      const light = (n: number) => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(n === i)));
      choose = active ? (n) => light(selected = n) : undefined;
      light(bet?.pick ?? selected);
      const label = t.phase === 'done' ? t.result[0] ? `${t.result[0]} fell · ${money(bet?.pay ?? t.result[0] * COIN)}` : 'None fell'
        : t.phase !== 'open' ? 'Pushing…' : p.cash < COIN ? 'Need $5' : 'Drop $5';
      const drop = big(label, 'go only', () => ui.act({ k: 'bet', pick: selected, amt: COIN }));
      drop.disabled = !active;
      head.push(el('b', '', '$5 per coin'));
      body.push(...buttons, drop);
      ui.live.push(() => {
        const panel = $('panel').getBoundingClientRect();
        buttons.forEach((b, i) => {
          const at = onPage(PUSHER.x + lane(i), 2.13, PUSHER.z - 0.39);
          const next = onPage(PUSHER.x + lane(i) + 0.92, 2.13, PUSHER.z - 0.39);
          if (at && next) b.style.width = `${Math.min(108, next[0] - at[0] - 4)}px`;
          if (at) b.style.translate = `calc(${at[0] - panel.left - 3}px - 50%) calc(${at[1] - panel.top - 3}px - 50%)`;
        });
      });
    },
  };
}
