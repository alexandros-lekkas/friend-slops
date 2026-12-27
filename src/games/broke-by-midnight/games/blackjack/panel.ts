import type { Panel } from '../../ui/panels';
import { money } from '../../money';
import { limit, type Bet, type World } from '../../sim/world';
import { button, el } from '../../ui/dom';
import { choosingLine } from '../choosing';
import { who } from '../friends';
import { keys } from '../../screen';
import { Tags } from '../tags';
import { places } from './places';
import { BUST, bustPay, canDouble, canSplit, count, natural, turn } from './rules';

const net = (bets: Bet[]) => bets.reduce((n, b) => n + (b.pay ?? 0) - b.amt, 0);
const signed = (n: number) => (n ? `${n > 0 ? '+' : ''}${money(n)}` : 'Push');
const tone = (n: number) => (n > 0 ? 'win' : n < 0 ? 'lose' : '');
const total = (list: number[], split = false) => (natural(list, split) ? 'Blackjack' : count(list) > 21 ? 'Bust' : String(count(list)));

/** The cards are on the table. Here are only the money, the buttons and, on the table, a sign with the total at every hand. */
export function panel(): Panel {
  let again = false;
  let press: Partial<Record<string, () => void>> = {};
  const tags = new Tags();
  keys('blackjack', (code) => {
    const does = press[code];
    does?.();
    return Boolean(does);
  });
  /** Whose hand it is, its total, and at the end what it won. */
  function signs(w: World, s: number, me: number): void {
    const t = w.tables[s], done = t.phase === 'done', active = turn(t, me);
    const sign = (key: string, cls: string, face: boolean, words: string, b?: Bet) => {
      const pay = b && done ? net([b]) : 0;
      tags.set(key, places.get(key)!.at, cls, `${words}${b && done ? pay : ''}`, () => [
        ...(face ? [who(w, b!.p)] : []), ...(words ? [words] : []), ...(b && done ? [el('em', tone(pay), signed(pay))] : [])]);
    };
    for (const b of [...t.bets].sort((a, c) => Number(c.p === me) - Number(a.p === me))) {
      const key = `${b.p}:${b.pick}`, cards = b.cards?.slice(0, places.get(key)?.seen ?? 0), mine = b.p === me;
      if (!cards?.length) continue;
      const over = count(cards) > 21 ? ' over' : '', now = mine ? b === active : turn(t, b.p) === b;
      sign(key, `${mine ? 'me' : ''}${over}${now ? ' now' : ''}${mine && active && !now ? ' later' : ''}`, !mine, done && mine && b.pick ? '' : total(cards, b.pick > 0), b);
    }
    const his = t.result.slice(0, places.get('dealer')?.seen ?? 0);
    if (his.length) sign('dealer', count(his) > 21 ? 'over' : '', false, `Dealer ${total(his)}`);
    for (const b of t.bets) if (b.pick === BUST && places.has(`${b.p}:${BUST}`)) sign(`${b.p}:${BUST}`, '', true, `Bust ${bustPay(t.result[0])}×`, b);
    tags.place();
  }

  return {
    clear() { again = false; tags.clear(); },
    key: (w, p, t) => [again, t.bets, p.cash >= Math.min(...t.bets.map((b) => b.amt)), t.phase === 'run' ? w.players.map((q) => q.here && q.at) : 0],
    build({ ui, w, p, t, mine, body, open }) {
      press = {};
      ui.live.push((w) => signs(w, p.at, p.id));
      // Two places that never move: my money, and what I can do.
      const deck = el('div', 'table-deck'), left = el('div', 'left'), moves = el('div', 'moves');
      deck.append(left, moves);
      body.push(deck);
      const active = turn(t, p.id);
      const stakes = () => p.cash ? ui.stakes(w) : el('span', 'closed', 'No cash');
      const slot = (text: string, note: string, cls: string, does: () => void, on = true) => {
        const b = button('', `big ${cls}`, does);
        b.append(el('span', '', text), ...(note ? [el('small', '', note)] : []));
        b.disabled = !on;
        moves.append(b);
        return b;
      };
      const deal = (on: boolean, does: () => void) => {
        const b = slot('Deal', '', 'go whole', does, on), time = el('b', 'countdown');
        b.append(time, ...[...new Set(t.phase === 'count' ? t.bets.map((q) => q.p) : [])].map((id) => who(w, id)));
        if (on) ui.main = () => b.click();
        ui.live.push((w) => { const q = w.tables[p.at]; time.textContent = q.phase === 'count' ? `${Math.max(0, Math.ceil(q.until - w.clock))}s` : ''; });
      };
      const bet = () => ui.act({ k: 'bet', amt: ui.amount(), pick: 0 });
      if (t.phase === 'open' || t.phase === 'count') {
        if (again) {
          again = false;
          if (open && !mine.length) queueMicrotask(bet);
        }
        left.append(mine.length ? held(mine) : stakes());
        return deal(open && !mine.length, bet);
      }
      if (t.phase === 'run') {
        const line = choosingLine(ui, p.at, p.id);
        line.className = 'status';
        body.push(line);
      }
      if (t.phase === 'done') {
        left.append(mine.length ? el('div', `money ${tone(net(mine))}`, signed(net(mine))) : stakes());
        return deal(mine.length > 0 && p.cash > 0 && w.phase !== 'last' && !again, () => { again = true; ui.act({ k: 'again' }); });
      }
      if (active) {
        left.append(held(mine));
        const move = (key: string, text: string, note: string, cls: string, k: 'hit' | 'stand' | 'double' | 'split', on: boolean, advice?: boolean) => {
          const b = slot(text, note, cls, () => ui.act({ k }), on);
          b.dataset.key = key;
          if (on) press[`Key${key}`] = () => b.click();
          const says = (active.hints ?? []).filter(([, hit]) => hit === advice);
          if (says.length) { const all = el('span', 'says'); all.append(...says.map(([q]) => who(w, q))); b.append(all); }
          return b;
        };
        const hit = move('H', 'Hit', '', 'go', 'hit', true, true);
        move('S', 'Stand', '', 'stop', 'stand', true, false);
        move('D', 'Double', `+${money(active.amt)}`, 'gold', 'double', canDouble(w, active));
        move('P', 'Split', `+${money(active.amt)}`, 'gold', 'split', canSplit(w, active));
        ui.main = () => hit.click();
        return;
      }
      const asked = t.phase === 'run' ? t.bets.find((b) => b.p !== p.id && turn(t, b.p) === b && w.players[b.p].at === p.at) : undefined;
      const canBet = (w.phase === 'day' || w.phase === 'lobby') && p.cash > 0;
      const side = asked && canBet && ui.amount() > 0 && !mine.some((b) => b.pick === BUST);
      left.append(side || !mine.length ? stakes() : held(mine));
      if (!asked) {
        if (t.phase === 'deal') moves.append(el('div', 'dealer-turn', 'Dealer’s turn'));
        return;
      }
      // My hand is done: tell a friend what to do, and bet on the dealer breaking.
      const said = asked.hints?.find(([q]) => q === p.id)?.[1];
      for (const [text, hit] of [['Hit!', true], ['Stand!', false]] as const) {
        const b = slot(text, '', 'tell', () => ui.act({ k: 'hint', p: asked.p, hit }));
        b.prepend(who(w, asked.p));
        b.setAttribute('aria-pressed', String(said === hit));
      }
      if (side) {
        const amt = Math.min(ui.amount(), limit(w));
        slot(`Dealer busts ${bustPay(t.result[0])}×`, money(amt), 'gold half', () => ui.act({ k: 'bets', bets: [[BUST, amt]] }));
      }
    },
  };
}
/** What I have on the table. */
function held(mine: Bet[]): HTMLElement { return el('div', 'money', `Bet ${money(mine.reduce((n, b) => n + b.amt, 0))}`); }
