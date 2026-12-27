import { money } from '../../money';
import { el } from '../../ui/dom';
import type { Panel } from '../../ui/panels';
import { COIN } from './rules';

export function panel(): Panel {
  return {
    key: (_w, p) => p.cash >= COIN,
    build({ ui, p, t, body, head, open, big, bet }) {
      const row = el('div', 'lanes');
      const labels = ['Left', 'Middle', 'Right'];
      const status = t.phase === 'done' ? t.result[0] ? `${t.result[0]} fell` : 'None fell'
        : t.phase !== 'open' ? 'Pushing…' : p.cash < COIN ? 'Need $5' : 'Drop $5';
      head.push(el('b', '', status));
      const buttons = labels.map((label, pick) => {
        const b = big(label, bet?.pick === pick ? 'gold' : 'go', () => ui.act({ k: 'bet', pick, amt: COIN }));
        b.disabled = !open || p.cash < COIN;
        return b;
      });
      ui.main = () => buttons[1].click();
      row.append(...buttons);
      if (bet?.pay !== undefined && bet.pay > 0) head[0].textContent += ` · ${money(bet.pay)}`;
      body.push(row);
    },
  };
}
