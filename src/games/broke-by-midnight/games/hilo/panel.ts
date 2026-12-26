import type { Panel } from '../../ui/panels';
import { button, el } from '../../ui/dom';
import { boxes, times } from './boxes';
import { hiLoPay } from './rules';

const NAMES = ['Higher', 'Lower'];

/** Both the cloth and the two thumb buttons place the same bet. */
export const panel = (): Panel => ({
  clear: () => boxes.close(),
  key: (_w, _p, t) => t.rank,
  build({ ui, t, bet, open, body, head, line, wait }) {
    const rank = t.rank ?? 7, choices = el('div', 'hi-low');
    const names = NAMES.map((name, pick) => `${name}  ${times(hiLoPay(pick, rank, rank + 1 - pick * 2))}`);
    const place = (pick: number) => ui.act({ k: 'bet', amt: ui.amount(), pick });
    if (open && !bet) ui.live.push(() => boxes.offer(names, place));
    else boxes.close();

    for (const pick of [1, 0]) {
      const b = button(names[pick], 'big', () => place(pick));
      b.disabled = !open || !!bet;
      b.classList.toggle('chosen', bet?.pick === pick);
      choices.append(b);
    }
    const stake = line();
    if (bet && bet.pay === undefined) stake.firstElementChild?.prepend(`${NAMES[bet.pick]} · `);
    if (bet && bet.pay === bet.amt) stake.firstElementChild!.textContent = 'Tie · Money back';
    if (!bet && !stake.childElementCount) stake.textContent = t.phase === 'open' ? 'No cash' : 'Next hand soon';
    const rules = el('details', 'table-rules');
    rules.append(el('summary', '', 'Rules'), el('p', '', 'Guess the next rank. Aces are low. Ties return your bet. After an ace or king, the dealer draws again.'));
    head.push(rules);
    wait();
    body.push(stake, choices);
  },
});
