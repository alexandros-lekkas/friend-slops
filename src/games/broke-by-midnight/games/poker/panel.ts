import type { Panel } from '../../ui/panels';
import { money } from '../../money';
import { bestFive, title } from '../../sim/hands';
import type { Hand, Poker, World } from '../../sim/world';
import { button, cards, el } from '../../ui/dom';
import { nameOf, who } from '../friends';
import { keys } from '../keys';
import { Tags } from '../tags';
import { cardBoxes, mine, signs, turned } from './cards';
import { REVEAL, bigBlind, canRaise, pot, smallBlind, toCall } from './rules';

const SAID = { check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise', 'all in': 'All in', fold: 'Fold' };
const signed = (n: number) => n ? `${n > 0 ? '+' : ''}${money(n)}` : 'Push';
const streets = ['Preflop', 'Flop', 'Turn', 'River'];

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
      body.push(deck);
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
        show.append(cards(k.board));
        moves.append(show);
      } else if (k?.round === 5 && k.showing) {
        const winner = k.hands.find((q) => q.won && q.best)!;
        const show = el('div', 'showdown');
        show.append(cards(winner.best!), el('span', '', title(winner.best!)));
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
        const bet = slot(k.price ? 'Raise' : 'Bet', '', 'gold', 'R', raise, () => ui.act({ k: 'raise', amt: extra }));
        const amount = el('small', '', room > 0 ? money(cost + extra) : '');
        bet.append(amount);
        if (raise) {
          const chips = el('div', 'stakes');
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
        line.textContent = !p.cash ? 'All in' : h.bet ? `Bet ${money(h.bet)}` : streets[k.round - 1];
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
            if (!place || q.out) continue;
            const compact = innerWidth < 650 || innerHeight < 521;
            const label = my ? (ready ? names.get(q.p) : prior)
              : turned.has(q.p) ? (compact && k.hands.length > 4 && !q.won ? '' : names.get(q.p))
              : now ? nameOf(world, q.p) : q.did ? SAID[q.did] : '';
            const amount = q.won || q.bet;
            tags.set(String(q.p), place, `${my ? 'me' : ''}${now ? ' now' : ''}${q.won ? ' winner' : ''}`, `${label}|${amount}|${q.seat}|${t.button}`, () => [
              ...(my ? [] : [who(world, q.p)]), ...(q.seat === t.button ? [el('b', 'dealer-button', 'D')] : []),
              label || '', ...(!my && amount ? [el('em', q.won ? 'win' : '', money(amount))] : []),
            ]);
          }
        }
        tags.place(cardBoxes());
      });
    },
  };
}
