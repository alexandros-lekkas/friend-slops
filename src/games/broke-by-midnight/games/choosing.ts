import { el } from '../ui/dom';
import type { Panels } from '../ui/panels';
import { choosing } from './types';

/** Who the table is waiting for and for how long, for bettors and late arrivals alike. */
export function choosingLine(ui: Panels, s: number, me: number): HTMLElement {
  const line = el('div', 'sum small');
  ui.live.push((w) => {
    const t = w.tables[s];
    if (t.phase !== 'run') return;
    const left = choosing(w, t, s), slow = new Set(left.map((b) => b.p));
    const time = Math.max(0, Math.ceil(t.until - w.clock));
    const total = new Set(t.bets.map((b) => b.p)).size;
    line.textContent = slow.has(me) ? (total > 1 ? `${total - slow.size} of ${total} ready · ${time}` : String(time))
      : slow.size === 1 ? `${w.players[left[0].p].name} is choosing · ${time}`
        : slow.size ? `${slow.size} still choosing · ${time}` : '';
  });
  return line;
}
