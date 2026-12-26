import type { Panel } from '../../ui/panels';
import { el } from '../../ui/dom';
import { money } from '../../money';
import { boxes, times } from './boxes';
import { hiLoPay } from './rules';

const NAMES = ['Higher', 'Lower'];

/** The cards and the bets are on the cloth: see boxes.ts. */
export const panel = (): Panel => ({
  clear: () => boxes.close(),
  key: (_w, _p, t) => t.rank,
  build({ ui, w, p, t, bet, open, body }) {
    const rank = t.rank ?? 7, deck = el('div', 'pair'), left = el('div', 'left'), time = el('div', 'clock');
    if (open && !bet) {
      const names = NAMES.map((n, pick) => `${n} · ${times(hiLoPay(pick, rank, rank + 1 - pick * 2))}`);
      left.append(ui.stakes(w));
      ui.live.push(() => boxes.offer(names, (pick) => ui.act({ k: 'bet', amt: ui.amount(), pick })));
    } else {
      boxes.close();
      const net = bet?.pay === undefined ? undefined : bet.pay - bet.amt;
      if (net !== undefined) left.append(el('span', `money ${net > 0 ? 'win' : net < 0 ? 'lose' : ''}`, net ? `${net > 0 ? '+' : ''}${money(net)}` : 'Push'));
      else if (bet) left.append(el('span', 'money', `${NAMES[bet.pick]} · ${money(bet.amt)}`));
    }
    ui.live.push((n) => { const q = n.tables[p.at]; time.textContent = q.phase === 'count' ? String(Math.max(0, Math.ceil(q.until - n.clock))) : ''; });
    deck.append(left, time);
    const rules = el('details', 'table-rules');
    rules.append(el('summary', '', 'Rules'), el('p', '', 'Bet on the next rank. All 13 ranks are equally likely each draw. Aces are low and ties return your stake. An ace or a king is turned over again before the next bet.'));
    body.push(deck, rules);
  },
});
