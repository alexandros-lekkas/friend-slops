import type { Panel } from '../../ui/panels';
import { money } from '../../money';
import { bestFive, grouped, title } from '../../sim/hands';
import type { Hand, Poker, World } from '../../sim/world';
import { button, cards, el } from '../../ui/dom';
import { nameOf } from '../friends';
import { keys } from '../../screen';
import { Tags } from '../tags';
import { cardBoxes, mine, signs, turned, wagers } from './cards';
import { REVEAL, TURN, bigBlind, canRaise, live, pot, smallBlind, toCall } from './rules';

const SAID = { check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise', 'all in': 'All in', fold: 'Fold' };
const signed = (n: number) => n ? `${n > 0 ? '+' : ''}${money(n)}` : 'Push';

function result(w: World, k: Poker, h?: Hand): string {
  if (h?.won) return signed(h.won - h.all);
  const winners = k.hands.filter((q) => q.won);
  if (winners.length !== 1) return 'Split pot';
  return `${nameOf(w, winners[0].p)} wins ${money(winners[0].won!)}`;
}

export function panel(): Panel {
  const tags = new Tags();
  let press: Record<string, HTMLButtonElement> = {};
  keys('poker', (code) => {
    const b = press[code];
    if (!b || b.disabled) return false;
    b.click();
    return true;
  });
  return {
    service: true,
    clear() { tags.clear(); mine.seen = -1e9; },
    key: (w, p, t) => [t.poker, w.day, p.cash],
    build({ ui, w, p, t, body }) {
      press = {};
      const k = t.poker, h = k?.hands.find((q) => q.p === p.id);
      const deck = el('div', 'table-deck'), left = el('div', 'left'), line = el('div', 'money'), moves = el('div', 'moves three');
      left.append(line);
      deck.append(left, moves);
      const handName = el('div', 'hand-name');
      body.push(deck, handName);
      const slot = (text: string, note: string, cls: string, key: string, on: boolean, does: () => void) => {
        const b = button('', `big ${cls}`, does);
        b.append(el('span', '', text));
        if (note) b.append(el('small', '', note));
        b.disabled = !on;
        if (key) { b.dataset.key = key; press[`Key${key}`] = b; }
        moves.append(b);
        return b;
      };
      if (k?.showing && k.round < 5) {
        line.textContent = 'Showdown';
        const show = el('div', 'showdown');
        // At an end seat or on portrait the other end of the rail may be out of shot.
        // Show each pair in the tray in lockstep with the dealer turning it up.
        const left = live(k);
        let last = -1;
        ui.live.push((world) => {
          const index = Math.min(left.length - 1, Math.floor((world.clock - k.since - 0.41) / TURN));
          if (index < 0 || last === index) return;
          last = index;
          const q = left[index];
          line.textContent = nameOf(world, q.p);
          show.replaceChildren(cards(q.cards), el('span', '', title(bestFive([...k.board, ...q.cards]))));
        });
        moves.append(show);
      } else if (k?.round === 5 && k.showing) {
        const winner = h?.won ? h : k.hands.reduce((a, b) => (a.won ?? 0) >= (b.won ?? 0) ? a : b);
        const show = el('div', 'showdown');
        show.append(cards(grouped(winner.best!)), el('span', '', title(winner.best!)));
        moves.append(show);
        line.textContent = result(w, k, h);
      } else if (k && h && !h.out && k.round < 5) {
        const cost = toCall(w, k, h), now = k.hands[k.turn] === h && t.phase === 'run';
        const raise = now && canRaise(w, k, h);
        slot('Fold', '', 'stop', 'F', now && cost > 0, () => ui.act({ k: 'fold' }));
        const call = slot(cost ? 'Call' : 'Check', cost ? money(cost) : '', 'go', 'C', now, () => ui.act({ k: 'call' }));
        if (now) ui.main = () => call.click();
        const room = p.cash - cost;
        let extra = Math.min(room, k.minimum);
        const chips = el('div', 'stakes');
        chips.hidden = true;
        const bet = slot(k.price ? 'Raise' : 'Bet', '', 'gold', 'R', raise, () => {
          if (!chips.hidden) return ui.act({ k: 'raise', amt: extra });
          chips.hidden = false;
          bet.setAttribute('aria-expanded', 'true');
          bet.firstElementChild!.textContent = 'Confirm';
          amount.textContent = money(cost + extra);
        });
        bet.setAttribute('aria-expanded', 'false');
        const amount = el('small');
        bet.append(amount);
        if (raise) {
          for (const n of new Set([k.minimum, k.minimum * 2, k.minimum * 4, room].filter((n) => n <= room))) {
            const b = button(n === room ? 'All in' : `+${money(n)}`, n === room ? 'chip all' : 'chip', () => {
              extra = n;
              amount.textContent = money(cost + extra);
              for (const q of chips.children) q.classList.toggle('on', q === b);
            });
            b.classList.toggle('on', n === extra);
            chips.append(b);
          }
          left.replaceChildren(chips);
        }
        const status = el('div', 'status');
        body.push(status);
        line.textContent = h.allIn ? 'All in' : '';
        ui.live.push((world) => {
          const q = world.tables[p.at], a = q.poker!, hand = a.hands[a.turn];
          const text = hand ? `${now ? 'Your turn' : nameOf(world, hand.p)} · ${Math.max(0, Math.ceil(q.until - world.clock - 1e-6))}` : '';
          if (status.textContent !== text) status.textContent = text;
        });
      } else {
        const inside = k?.in.includes(p.id), open = w.phase === 'day' || w.phase === 'lobby';
        line.textContent = k?.round === 5 ? result(w, k, h) : !p.cash ? 'No cash' : h?.out ? 'Folded' : 'Texas Hold’em';
        const b = slot(inside ? 'Next hand' : 'Play', `Blinds ${money(smallBlind(w))} / ${money(bigBlind(w))}`, 'go whole', '', open && !inside && p.cash > 0, () => ui.act({ k: 'again' }));
        if (!inside) ui.main = () => b.click();
      }

      // Recalculate hand names only on a new snapshot, not on every frame.
      const names = new Map<number, string>();
      for (const q of k?.hands ?? []) if (q.p === p.id || (k!.showing && !q.out)) names.set(q.p, title(bestFive([...k!.board, ...q.cards])));
      // Keep the old name until the new face can actually be read.
      const prior = h && k?.board.length ? title(bestFive([...k.board.slice(0, -1), ...h.cards])) : '';
      ui.live.push((world) => {
        mine.p = p.id;
        mine.seen = performance.now();
        if (k?.hands.length) {
          const at = signs.get('pot'), total = pot(k);
          if (at && k.round < 5) tags.set('pot', at, 'pot', String(total), () => ['Pot ', el('em', 'win', money(total))]);
          const age = world.clock - k.since;
          const ready = k.showing || k.round === 5 || age >= (k.round === 1 ? 1 : (k.round === 2 ? (k.board.length - 1) * REVEAL : 0) + 0.3);
          for (const q of k.hands) {
            const place = signs.get(q.p), my = q.p === p.id, now = k.hands[k.turn] === q;
            if (!place) continue;
            if (my) {
              const name = !q.out && !k.showing && k.round < 5 ? (ready ? names.get(q.p) : prior) || '' : '';
              if (handName.textContent !== name) handName.textContent = name;
              continue;
            }
            const label = turned.has(q.p) ? (q.won ? names.get(q.p) : '') : q.did ? SAID[q.did] : '';
            const amount = q.won || q.bet;
            tags.set(String(q.p), place, `friend${now ? ' now' : ''}${q.won ? ' winner' : ''}`, `${label}|${amount}|${q.seat}|${t.button}`, () => [
              ...(q.seat === t.button ? [el('b', 'dealer-button', 'D')] : []),
              nameOf(world, q.p), ...(label ? [el('em', q.won ? 'win' : '', label)] : []),
            ]);
            const spot = wagers.get(q.p);
            if (spot && amount && !q.out) tags.set('bet' + q.p, spot, 'wager', String(amount), () => [money(amount)]);
          }
        }
        tags.place(cardBoxes());
      });
    },
  };
}
