import { screen } from '../../screen';
import type { Panel } from '../../ui/panels';
import { money } from '../../money';
import { suggest, title } from '../../sim/hands';
import type { Hand, World } from '../../sim/world';
import { button, cards, el } from '../../ui/dom';
import { nameOf, who } from '../friends';
import { keys } from '../keys';
import { Tags } from '../tags';
import { cardAt, cardBoxes, mine, signs, turned } from './cards';
import { ante, canRaise, pot, size, toCall } from './rules';

const SAID = { check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise', 'all in': 'All in', fold: 'Fold' };
const signed = (n: number) => (n ? `${n > 0 ? '+' : ''}${money(n)}` : '$0');

/** The cards and the pot are on the table. Here are only whose turn it is and three buttons that never move. */
export function panel(): Panel {
  let press: Partial<Record<string, () => void>> = {};
  const tags = new Tags(), canvas = screen.getElementById('view')!;
  const marks = Array.from({ length: 5 }, () => el('span', 'discard', '↻'));
  const open = () => mine.picks && performance.now() - mine.seen < 300;
  const flip = (i: number) => { mine.swap ^= 1 << i; };
  canvas.addEventListener('pointerdown', (e) => {
    const i = open() && !e.button ? cardAt(e.clientX, e.clientY) : -1;
    if (i < 0) return;
    e.stopImmediatePropagation();
    flip(i);
  });
  canvas.addEventListener('pointermove', (e) => { if (open() && e.pointerType === 'mouse') canvas.style.cursor = cardAt(e.clientX, e.clientY) < 0 ? '' : 'pointer'; });
  keys('poker', (code) => {
    const card = /^(?:Digit|Numpad)([1-5])$/.exec(code);
    if (card && open()) { flip(Number(card[1]) - 1); return true; }
    press[code]?.();
    return Boolean(press[code]);
  });

  /** Everybody's last word on the table, or what they hold once it lies there, and the pot. */
  function say(w: World, s: number, me: number): void {
    const t = w.tables[s], k = t.poker;
    if (k?.hands.length) {
      const all = pot(k), at = signs.get('pot');
      for (const h of [...k.hands].sort((a, b) => Number(b.p === me) - Number(a.p === me))) {
        const place = signs.get(h.p), my = h.p === me, now = k.hands[k.turn] === h;
        if (!place) continue;
        const won = k.round === 5 && !my ? h.won! : 0;
        const words = h.out ? SAID.fold : my || turned.has(h.p) ? title(h.cards) : k.round === 2 ? (h.drew === undefined ? '…' : h.drew ? `Swaps ${h.drew}` : 'Keeps all') : k.round < 4 && h.did ? SAID[h.did] : now ? '…' : '';
        tags.set(String(h.p), place, `${my ? 'me' : ''}${now ? ' now' : ''}${h.out ? ' later' : ''}`, `${words}${won}`, () => [
          ...(my ? [] : [who(w, h.p)]), words || nameOf(w, h.p), ...(won > 0 ? [el('em', 'win', signed(won))] : [])]);
      }
      if (at && k.round < 5) tags.set('pot', at, 'pot', String(all), () => ['Pot ', el('em', 'win', money(all))]);
    }
    const boxes = cardBoxes();
    tags.place(boxes);
    marks.forEach((mark, i) => {
      if (!(mine.swap & (1 << i)) || !boxes[i]) return mark.remove();
      const [x, y, width] = boxes[i];
      if (!mark.isConnected) screen.getElementById('hud')!.append(mark);
      mark.style.translate = `calc(${x + width / 2}px - 50%) calc(${y}px - 76%)`;
    });
  }
  /** Whose turn it is and for how long, or how it ended. */
  function news(w: World, s: number, me: number): [words: string, tone: string] {
    const t = w.tables[s], k = t.poker, h = k?.hands.find((q) => q.p === me), time = Math.max(0, Math.ceil(t.until - w.clock));
    if (w.phase !== 'day' && w.phase !== 'lobby' && !k?.hands.length) return ['Closed', ''];
    if (!k?.hands.length && w.players[me].cash < ante(w)) return ['Not enough for the ante', ''];
    if (!k?.hands.length) return [k?.in.includes(me) ? 'Waiting for the others' : 'Five-card draw', ''];
    if (k.round === 5) {
      const net = h ? h.won! - h.all : 0, best = k.hands.reduce((a, b) => (b.won! > a.won! ? b : a));
      return h?.won ? [signed(net), net > 0 ? 'win' : ''] : [`${nameOf(w, best.p)} wins ${money(best.won!)}`, ''];
    }
    if (k.round === 4) return ['Showdown', ''];
    if (k.round === 2) return h && !h.out && h.drew === undefined ? [`Tap to swap · ${time}s`, ''] : ['New cards', ''];
    const now = k.hands[k.turn];
    return now ? (now.p === me ? [`Your turn · ${time}s`, 'win'] : [`${nameOf(w, now.p)}’s turn`, '']) : ['', ''];
  }

  return {
    service: true,
    clear() { marks.forEach((mark) => mark.remove()); tags.clear(); mine.seen = -1e9; mine.picks = false; canvas.style.cursor = ''; },
    key: (w, p, t) => [t.poker, p.cash, w.day],
    build({ ui: page, w, p, t, body }) {
      press = {};
      const k = t.poker, h: Hand | undefined = k?.hands.find((q) => q.p === p.id && !q.out), now = Boolean(h && k!.hands[k!.turn] === h && t.phase === 'run');
      const deck = el('div', 'table-deck'), left = el('div', 'left'), line = el('div', 'money'), moves = el('div', 'moves three');
      left.append(line);
      deck.append(left, moves);
      body.push(deck);
      const picks = Boolean(h && k!.round === 2 && h.drew === undefined);
      if (picks && !mine.picks) mine.swap = 31 & ~suggest(h!.cards);
      if (!picks) mine.swap = 0;
      mine.picks = picks;
      const slot = (text: string, note: string, cls: string, key: string, on: boolean, does: () => void) => {
        const b = button('', `big ${cls}`, does), word = el('span', '', text);
        b.append(word, ...(note ? [el('small', '', note)] : []));
        b.disabled = !on;
        if (key) b.dataset.key = key;
        if (on && key) press[`Key${key}`] = () => b.click();
        moves.append(b);
        return { b, word };
      };
      // At showdown the whole table must fit on a phone. Show the high hand at reading size.
      const winner = k?.round === 5 && k.in.includes(p.id) && k.hands.filter((q) => !q.out).length > 1
        ? k.hands.reduce((a, b) => b.won! > a.won! ? b : a) : undefined;
      if (winner) {
        const show = el('div', 'showdown');
        show.append(cards(winner.cards), el('span', '', title(winner.cards)));
        moves.append(show);
      } else if (picks) {
        const { b, word } = slot('', '', 'go whole', '', true, () => { page.act({ k: 'keep', bits: 31 & ~mine.swap }); });
        page.main = () => b.click();
        page.live.push(() => { const n = [0, 1, 2, 3, 4].filter((i) => (mine.swap >> i) & 1).length; word.textContent = n ? `Swap ${n}` : 'Keep all'; });
      } else if (h && k!.round < 4) {
        const cost = toCall(w, k!, h), more = k!.price - h.bet + size(w, k!);
        slot('Fold', '', 'stop', 'F', now && cost > 0, () => page.act({ k: 'fold' }));
        const { b } = slot(cost ? 'Call' : 'Check', cost ? money(cost) : '', 'go', 'C', now, () => page.act({ k: 'call' }));
        slot(k!.price ? 'Raise' : 'Bet', money(Math.min(more, p.cash)), 'gold', 'R', now && canRaise(w, k!, h), () => page.act({ k: 'raise' }));
        if (now) page.main = () => b.click();
      } else {
        const inside = k?.in.includes(p.id), open = w.phase === 'day' || w.phase === 'lobby';
        const { b } = slot(inside ? 'Next hand' : 'Play', `Ante ${money(ante(w))}`, 'go whole', '', open && !inside && p.cash >= ante(w), () => page.act({ k: 'again' }));
        if (!inside) page.main = () => b.click();
      }
      page.live.push((w) => {
        mine.p = p.id;
        mine.seen = performance.now();
        const [words, tone] = news(w, p.at, p.id);
        if (line.textContent !== words) line.textContent = words;
        line.className = `money ${tone}`;
        say(w, p.at, p.id);
      });
    },
  };
}
