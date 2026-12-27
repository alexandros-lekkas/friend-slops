import { money } from '../../money';
import { PLACES } from '../../sim/room';
import type { Panel } from '../../ui/panels';
import { button, el } from '../../ui/dom';
import { nameOf } from '../friends';
import { Tags } from '../tags';
import { ANTE, DICE, encode, face, maximum, quantity, SEATS } from './rules';
import { rattle } from './sound';

const pips = (pip: number) => String.fromCodePoint(0x267f + pip);
const claim = (bid: number) => `${quantity(bid)} × ${pips(face(bid))}`;

export function panel(): Panel {
  const tags = new Tags();
  let stamp = '';
  let adjust: ((n: number) => void) | undefined;
  return {
    service: true,
    clear() { tags.clear(); adjust = undefined; },
    pad(n) {
      if (!adjust || n < 12 || n > 15) return false;
      adjust(n);
      return true;
    },
    key: (_w, p, t) => [t.liars, p.cash, t.bets.length],
    build({ ui, w, p, t, bet, head, body, open, big, wait }) {
      tags.clear();
      adjust = undefined;
      const r = t.liars;
      if (!r) {
        const join = big(bet ? 'Rolling…' : `Roll for ${money(ANTE)}`, 'go only', () => ui.act({ k: 'bet', amt: ANTE, pick: 0 }));
        join.disabled = !open || !!bet || p.cash < ANTE || t.bets.length >= SEATS;
        if (t.phase === 'count') wait();
        if (p.cash < ANTE && !bet) join.textContent = 'Need ' + money(ANTE);
        body.push(el('b', '', 'Bid on all dice. Catch a bluff.'), join);
        return;
      }
      const event = `${t.since}/${r.bid}/${t.phase}`;
      const sound = ui.sound();
      if (event !== stamp && sound && w.clock - Math.max(t.since, r.since) < 0.3) rattle(sound, t);
      stamp = event;
      const turn = r.hands[r.turn], mine = p.id === turn.p;
      const name = (id: number) => id === p.id ? 'You' : nameOf(w, id);
      const n = r.hands.length * DICE;
      const bidder = r.hands[r.bidder];
      const last = bidder ? `${name(bidder.p)} bid ${claim(r.bid)}` : `${n} dice in play`;
      const over = r.total !== undefined, calling = t.phase === 'deal';
      const text = over ? `${r.total} × ${pips(face(r.bid))} · ${r.total! < quantity(r.bid) ? 'Bluff!' : 'True!'}` : last;
      head.push(el('b', 'claim', text));
      const due = el('b', 'clock');
      if (!over && !calling) head.push(due);
      const active = r.winner ?? r.turn;
      ui.live.push((world) => {
        due.textContent = mine ? String(Math.max(0, Math.ceil(t.until - world.clock))) : '';
        const h = r.hands[active], seat = PLACES[p.at].seats[h.seat];
        if (h.p !== p.id) {
          const label = name(h.p);
          tags.set('speaker', [seat.x, 1.83, seat.z], 'now', label, () => [label]);
          tags.place();
        }
      });
      if (over) {
        const winner = r.hands[r.winner!];
        const won = winner.p === p.id ? 'You win' : name(winner.p) + ' wins';
        body.push(el('b', 'outcome', `${won} ${money(ANTE)}`));
        const rows = el('div', 'rolls');
        for (const h of r.hands) {
          const row = el('div');
          row.append(el('span', '', name(h.p)));
          for (const pip of h.dice) row.append(el('i', pip === face(r.bid) ? 'match' : '', pips(pip)));
          rows.append(row);
        }
        body.push(rows);
        return;
      }
      if (calling || !mine) {
        body.push(el('b', 'outcome thinking', calling ? `${name(turn.p)} called Liar!` : `${name(turn.p)} is thinking…`));
        return;
      }
      const top = maximum(r);
      let bid = r.bid ? Math.min(top, r.bid + 1) : encode(Math.max(1, Math.floor(n / 6) - 1), 1);
      const controls = el('div', 'bid');
      const count = el('b'), pip = el('b', 'pip');
      const raise = big('', 'go', () => ui.act({ k: 'raise', amt: bid }));
      const call = big('Liar!', 'grab', () => ui.act({ k: 'call' }));
      call.disabled = !r.bid;
      raise.disabled = r.bid === top;
      ui.main = () => (raise.disabled ? call : raise).click();
      const change = (value: number) => {
        bid = Math.max(r.bid + 1, Math.min(top, value));
        if (r.bid === top) bid = top;
        count.textContent = String(quantity(bid));
        pip.textContent = pips(face(bid));
        raise.textContent = 'Bid ' + claim(bid);
        raise.setAttribute('aria-label', `Bid ${quantity(bid)} dice showing ${face(bid)}`);
      };
      adjust = (n) => change(bid + [6, -6, -1, 1][n - 12]);
      const step = (word: string, label: string, by: number) => {
        const b = button(word, 'step', () => change(bid + by));
        b.setAttribute('aria-label', label);
        return b;
      };
      controls.append(step('−', 'Fewer dice', -6), count, step('+', 'More dice', 6), el('span', '', '×'),
        step('‹', 'Previous face', -1), pip, step('›', 'Next face', 1));
      change(bid);
      const moves = el('div', 'challenge');
      moves.append(raise, call);
      body.push(controls, moves);
    },
  };
}
