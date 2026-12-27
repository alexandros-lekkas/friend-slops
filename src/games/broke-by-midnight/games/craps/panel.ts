import type { Panel } from '../../ui/panels';
import { button, el } from '../../ui/dom';
import { money } from '../../money';
import { who } from '../friends';
import { boxes } from './boxes';
import { shooter } from './rules';

const NAMES = ['Pass', 'Don’t pass'];

/** The bets are on the cloth: see boxes.ts. */
export const panel = (): Panel => ({
  clear: () => boxes.close(),
  key: (w, p, t) => {
    const roller = shooter(w, t, p.at);
    // Friends the dice can go to matter only to whoever holds them.
    return [t.point, roller, roller === p.id && w.players.filter((q) => q.here && q.at === p.at && t.bets.some((b) => b.p === q.id)).map((q) => q.id)];
  },
  build({ ui, w, t, p, body, big, open, bet }) {
    const roller = shooter(w, t, p.at), said = el('div', 'said'), deck = el('div', 'pair'), left = el('div', 'left');
    if (t.phase === 'done' && t.result.length) {
      const total = t.result[0] + t.result[1];
      said.append(el('span', '', t.point ? `Point ${t.point}` : bet ? NAMES[bet.pick] : ''), el('span', '', `Rolled ${total}`));
    } else if (t.point) {
      // Green is what I want to see, red is what I do not.
      const [on, off] = !bet ? ['', ''] : bet.pick === 0 ? ['good', 'bad'] : ['bad', 'good'];
      said.append(el('span', on, `${t.point} ${bet?.pick === 1 ? 'loses' : 'wins'}`), el('span', off, `7 ${bet?.pick === 1 ? 'wins' : 'loses'}`));
    }

    const free = open && !bet && !t.point, mine = roller === p.id && t.phase === 'count';
    deck.append(left);
    if (free) {
      left.append(ui.stakes(w));
      ui.live.push(() => boxes.offer(NAMES.map((n) => `${n} · 2×`), (pick) => ui.act({ k: 'bet', amt: ui.amount(), pick })));
      // The two lanes are narrow on a phone. Offer the same bets at thumb height.
      const lanes = el('div', 'lanes');
      NAMES.forEach((name, pick) => {
        const b = button(name, `big ${pick ? 'stop' : 'go'}`, () => ui.act({ k: 'bet', amt: ui.amount(), pick }));
        b.append(el('small', '', pick ? '2 or 3' : '7 or 11'));
        lanes.append(b);
      });
      deck.append(lanes);
    } else {
      boxes.close();
      const friends = mine && bet ? w.players.filter((q) => q.id !== p.id && q.here && q.at === p.at && t.bets.some((b) => b.p === q.id)) : [];
      if (!bet && !p.cash) left.append(el('span', 'closed', 'No cash'));
      else if (friends.length) left.append(el('span', 'money', `${NAMES[bet!.pick]} · ${money(bet!.amt)}`));
      else if (bet && t.phase === 'done') {
        const net = (bet.pay ?? 0) - bet.amt;
        left.append(el('span', `money ${net > 0 ? 'win' : net < 0 ? 'lose' : ''}`, net ? `${net > 0 ? '+' : ''}${money(net)}` : 'Push'));
      } else if (bet) left.append(el('span', 'money', `${NAMES[bet.pick]} · ${money(bet.amt)}`));
      if (friends.length) {
        const pass = el('div', 'pass-to');
        pass.append(el('span', '', 'Give dice to'), ...friends.map((q) => {
          const b = button('', '', () => ui.act({ k: 'pass', p: q.id }));
          b.setAttribute('aria-label', `Pass the dice to ${q.name}`);
          b.append(who(w, q.id));
          return b;
        }));
        left.append(pass);
      }
      // One button, always there: it says who rolls, and is mine to press when I do.
      const roll = big('', 'go main', () => ui.act({ k: 'roll' })), time = el('b', 'countdown');
      if (roller !== undefined && roller !== p.id) roll.append(who(w, roller));
      const verb = el('span', '', 'Roll');
      roll.append(verb, time);
      ui.live.push((n) => {
        const q = n.tables[p.at];
        time.textContent = q.phase === 'count' ? `${Math.max(0, Math.ceil(q.until - n.clock))}s` : '';
        const waiting = !t.point && n.players.some((o) => o.here && o.cash > 0 && o.at === p.at && !q.bets.some((b) => b.p === o.id));
        roll.disabled = !mine || waiting;
        verb.textContent = mine && waiting ? 'Waiting' : 'Roll';
      });
      deck.append(roll);
    }
    const rules = el('details', 'table-rules');
    rules.append(el('summary', '', 'Rules'), el('p', '', 'Pass wins on 7 or 11, loses on 2, 3 or 12. Otherwise repeat the number before 7. Don’t pass bets the opposite, except 12 ties on the first roll. Unfinished bets tie at midnight.'));
    body.push(said, deck, rules);
  },
});
