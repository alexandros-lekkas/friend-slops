import { money } from '../../money';
import { PLACES } from '../../sim/room';
import type { Panel } from '../../ui/panels';
import { $, button, el } from '../../ui/dom';
import { nameOf } from '../friends';
import { onPage } from '../pins';
import { ANTE, DICE, encode, face, maximum, order, quantity, SEATS } from './rules';
import { rattle } from './sound';

const pips = (pip: number) => String.fromCodePoint(0x267f + pip);
const claim = (bid: number) => `${quantity(bid)} × ${pips(face(bid))}`;

export function panel(): Panel {
  let stamp = '';
  let adjust: ((n: number) => void) | undefined;
  return {
    service: true,
    clear() { adjust = undefined; },
    pad(n) {
      if (!adjust || n !== 3 && (n < 12 || n > 15)) return false;
      adjust(n);
      return true;
    },
    key: (_w, p, t) => [t.liars, p.cash, t.bets.length],
    build({ ui, w, p, t, bet, head, body, open, big, wait }) {
      adjust = undefined;
      const r = t.liars;
      const deck = el('div', 'table-deck'), left = el('div', 'left'), moves = el('div', 'moves');
      deck.append(left, moves);
      body.push(deck);
      if (!r) {
        const join = big(bet ? 'Rolling…' : `Roll for ${money(ANTE)}`, 'go whole', () => ui.act({ k: 'bet', amt: ANTE, pick: 0 }));
        join.disabled = !open || !!bet || p.cash < ANTE || t.bets.length >= SEATS;
        if (t.phase === 'count') wait();
        if (p.cash < ANTE && !bet) join.textContent = 'Need ' + money(ANTE);
        left.append(el('b', '', 'Bid on all dice. Catch a bluff.'));
        moves.append(join);
        return;
      }
      const event = `${t.since}/${r.bid}/${t.phase}/${r.shown}`;
      const sound = ui.sound();
      if (event !== stamp && sound) rattle(sound, t);
      stamp = event;
      const turn = r.hands[r.turn], mine = p.id === turn.p;
      const name = (id: number) => id === p.id ? 'You' : nameOf(w, id);
      const n = r.hands.length * DICE;
      const bidder = r.hands[r.bidder];
      const over = r.total !== undefined, calling = t.phase === 'deal';
      const due = el('b', 'clock');
      head.push(el('b', 'dice-count', `${n} dice`), due);
      const tally = r.hands.reduce((sum, h, i) => sum + (order(r, i) < r.shown ? h.dice.filter((d) => d === face(r.bid)).length : 0), 0);
      if (bidder) {
        const sign = el('div', 'last-bid');
        const by = el('b', '', name(bidder.p) + ' bid');
        sign.append(by, el('strong', '', claim(r.bid)));
        if (calling || over) sign.append(el('b', 'tally', `${tally} found`));
        if (calling) {
          const shout = el('div', 'accusation');
          shout.append(el('span', '', name(turn.p)), el('strong', '', '“Liar!”'));
          sign.append(shout);
          ui.live.push((world) => {
            const age = world.clock - t.since;
            shout.hidden = age >= 1;
            shout.style.scale = String(1 + 0.29 * Math.sin(Math.min(1, age / 0.23) * Math.PI));
            shout.style.opacity = String(Math.min(1, (1 - age) * 5));
          });
        }
        body.push(sign);
        ui.live.push(() => {
          const { x, z } = PLACES[p.at], at = onPage(x, 0.97, z);
          if (!at) return;
          const panel = $('panel').getBoundingClientRect();
          const max = (innerWidth - sign.offsetWidth) / 2 - 4;
          const shift = innerHeight <= 520 && innerWidth > innerHeight ? Math.min(115, max) : 0;
          sign.style.translate = `calc(${at[0] - panel.left - 4 - shift}px - 50%) calc(${at[1] - panel.top + (innerHeight <= 520 ? 9 : 23)}px - 50%)`;
        });
      }
      if (!over && !calling && mine) ui.live.push((world) => {
        due.textContent = String(Math.max(0, Math.ceil(t.until - world.clock))) + 's';
      });
      if (over) {
        const winner = r.hands[r.winner!];
        left.append(el('b', 'outcome', r.total! < quantity(r.bid) ? 'Bluff!' : 'True!'));
        moves.append(el('b', 'outcome', (winner.p === p.id ? 'You win ' : name(winner.p) + ' wins ') + money(ANTE)));
        return;
      }
      if (calling || !mine) {
        left.append(el('b', 'outcome', calling ? `${name(turn.p)} called Liar!` : `${name(turn.p)} is thinking…`));
        if (calling && r.shown) {
          const h = r.hands[(r.turn + r.shown - 1) % r.hands.length];
          const row = el('div', 'opened');
          row.append(el('b', '', name(h.p)));
          for (const pip of h.dice) row.append(el('i', pip === face(r.bid) ? 'match' : '', pips(pip)));
          moves.append(row);
        }
        return;
      }
      const top = maximum(r);
      let bid = r.bid ? Math.min(top, r.bid + 1) : encode(Math.max(1, Math.floor(n / 6) - 1), 1);
      const controls = el('div', 'bid');
      const count = el('b'), pip = el('b', 'pip');
      const raise = big('Bid', 'go', () => ui.act({ k: 'raise', amt: bid }));
      const call = big('Liar!', 'bluff', () => ui.act({ k: 'call' }));
      call.disabled = !r.bid;
      raise.disabled = r.bid === top;
      ui.main = () => (raise.disabled ? call : raise).click();
      const change = (value: number) => {
        bid = Math.min(top, Math.max(r.bid + 1, value));
        count.textContent = String(quantity(bid));
        pip.textContent = pips(face(bid));
        raise.setAttribute('aria-label', `Bid ${quantity(bid)} dice showing ${face(bid)}`);
      };
      adjust = (n) => n === 3 ? call.click() : change(bid + [6, -6, -1, 1][n - 12]);
      const step = (word: string, label: string, by: number) => {
        const b = button(word, 'tool', () => change(bid + by));
        b.setAttribute('aria-label', label);
        return b;
      };
      controls.append(step('−', 'Fewer dice', -6), count, step('+', 'More dice', 6), el('span', '', '×'),
        step('‹', 'Previous face', -1), pip, step('›', 'Next face', 1));
      change(bid);
      left.append(controls);
      moves.append(raise, call);
    },
  };
}
