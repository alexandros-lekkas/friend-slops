import { reducedMotion } from '../../../../settings';
import { keys, screen } from '../../screen';
import type { Panel, Panels } from '../../ui/panels';
import { button, el } from '../../ui/dom';
import { money } from '../../money';
import { most, type Bet, type Player, type Table, type World } from '../../sim/world';
import { who } from '../friends';
import { Board, aim, colorName } from './board';
import { nameOf } from './layout';
import { MOST_PICKS, REDS } from './rules';

type Stake = [pick: number, amt: number];
const sum = (list: Stake[]) => list.reduce((n, [, amt]) => n + amt, 0);
const net = (bets: Bet[]) => bets.reduce((n, b) => n + (b.pay ?? 0) - b.amt, 0);
const signed = (n: number) => (n ? `${n > 0 ? '+' : ''}${money(n)}` : 'Push');
const tone = (n: number) => (n > 0 ? 'win' : n < 0 ? 'lose' : '');

export function panel(): Panel {
  let now: { ui: Panels; w: World; p: Player; t: Table; mine: Bet[] } | undefined;
  /** What I put down this round, one entry a go, and what I had on the last one. */
  let done: Stake[][] = [], last: Stake[] = [], again = false;
  function send(bets: Stake[]): void {
    if (!now || !bets.length) return;
    done.push(bets);
    now.ui.act({ k: 'bets', bets });
  }
  function put(pick: number): void {
    if (!now) return;
    const { ui, w, p, mine } = now, amt = Math.min(ui.amount(), most(w, p.at, p.id));
    if (amt < 1 || (mine.length >= MOST_PICKS && !mine.some((b) => b.pick === pick))) {
      // No more fits: say so where the stakes are.
      if (!reducedMotion()) screen.querySelector('#panel .stakes')?.animate([{ translate: '-5px' }, { translate: '5px' }, { translate: '0' }], 140);
      return;
    }
    send([[pick, amt]]);
  }
  function undo(): void {
    if (!now) return;
    for (let some = false; !some && done.length;) for (const [pick, amt] of done.pop()!) {
      const bet = now.mine.find((b) => b.pick === pick);
      if (!bet) continue;
      some = true;
      now.ui.act({ k: 'back', pick, amt: Math.min(amt, bet.amt) });
    }
  }
  const board = new Board(put, (pick) => { if (now?.mine.some((b) => b.pick === pick)) now.ui.act({ k: 'back', pick }); },
    (pick) => { const bet = now?.mine.find((b) => b.pick === pick); return bet ? money(bet.amt) : ''; });
  const roll = () => now?.ui.act({ k: 'roll' });
  const key = (code: string) => {
    if (!now || !board.open) return false;
    if (code.startsWith('Arrow')) { (screen.activeElement as HTMLElement | null)?.blur(); board.move(code); return true; }
    if (code === 'Space' && board.keyed && aim.pick >= 0) { put(aim.pick); return true; }
    if (code === 'Backspace' && now.mine.length) { undo(); return true; }
    if (code === 'Enter' && now.mine.length && !screen.activeElement?.matches('#panel button')) { roll(); return true; }
    return false;
  };
  keys('roulette', key);

  /** The numbers before this one. The newest comes first. */
  function recent(t: Table): HTMLElement {
    const row = el('div', 'recent');
    for (const n of t.last ?? []) {
      const item = el('i', colorName(n), `${n} ${n === 0 ? '−' : REDS.has(n) ? '◆' : '●'}`);
      item.ariaLabel = `${n} ${colorName(n)}`; row.append(item);
    }
    return row;
  }
  const landed = (n: number) => {
    const line = el('div', 'landed');
    line.append(el('b', colorName(n), String(n)), el('span', '', n === 0 ? 'Green' : REDS.has(n) ? 'Red' : 'Black'));
    return line;
  };
  /** Who won what. */
  function nets(w: World, bets: Bet[]): HTMLElement {
    const box = el('div', 'nets'), people = [...new Set(bets.map((b) => b.p))];
    for (const p of people) {
      const one = net(bets.filter((b) => b.p === p)), e = el('div', tone(one));
      e.append(who(w, p), signed(one));
      box.append(e);
    }
    return box;
  }

  return {
    clear() { again = false; board.close(); },
    pad(button) {
      if (!now || !board.open) return false;
      if (button >= 12 && button <= 15) return key(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'][button - 12]);
      if (button === 0) return key('Space');
      if (button === 3) { now.ui.main?.(); return true; }
      if (button !== 4 && button !== 5) return false;
      // The shoulders reach the chip row, Undo and Spin without moving the cursor on the cloth.
      board.keyed = false;
      board.show(-1);
      now.ui.tab(button === 4);
      return true;
    },
    key(w, p, t) {
      const mine = t.bets.filter((b) => b.p === p.id);
      if (t.phase === 'run' && mine.length) last = mine.map((b) => [b.pick, b.amt]);
      if (t.phase !== 'count' && t.phase !== 'open') done = [];
      return [t.last, again, t.bets.map((b) => [b.p, b.stood]), most(w, p.at, p.id) >= sum(mine.map((b) => [b.pick, b.amt])), most(w, p.at, p.id) >= sum(last), t.phase === 'run' && t.result];
    },
    build({ ui, w, p, t, mine, body, open }) {
      now = { ui, w, p, t, mine };
      const top = most(w, p.at, p.id);
      // Three places that never move: what I play with, what I can do, and the one big button.
      const deck = el('div', 'deck'), left = el('div', 'left'), mid = el('div', 'mid');
      deck.append(left, mid);
      body.push(recent(t), deck);
      const main = (text: string, on: boolean, does: () => void) => {
        const b = button(text, 'big go main', does);
        b.disabled = !on;
        if (on) ui.main = () => b.click();
        deck.append(b);
        return b;
      };
      if (t.phase !== 'open' && t.phase !== 'count') {
        // The wheel is the show now: my chips and, when the ball lies still, who won what.
        board.close();
        if (t.phase === 'done') {
          left.append(landed(t.result[0]));
          mid.append(nets(w, t.bets));
          if (last.length && mine.length) main('Repeat', !again && sum(last) <= top && w.phase !== 'last', () => { again = true; ui.act({ k: 'again' }); });
          return;
        }
        left.classList.add('mine-now');
        for (const b of mine) {
          const pick = el('div', `my-bet ${colorName(b.pick)}`, nameOf(b.pick));
          pick.append(el('em', '', money(b.amt)));
          left.append(pick);
        }
        return;
      }
      if (again) {
        again = false;
        if (open && !mine.length && sum(last) <= top) queueMicrotask(() => send(last));
      }
      if (!open && (!mine.length || w.phase === 'last')) {
        board.close();
        if (w.phase !== 'last') left.append(el('span', 'closed', 'No cash'));
        return;
      }
      ui.live.push((w) => {
        now = { ui, w, p: w.players[p.id], t: w.tables[p.at], mine: w.tables[p.at].bets.filter((b) => b.p === p.id) };
        board.ready = performance.now();
        board.frame();
      });
      const held = mine.map((b): Stake => [b.pick, b.amt]);
      if (top) left.append(ui.stakes(w));
      else left.append(el('div', 'money', `Bet ${money(sum(held))}`));
      const tool = (text: string, on: boolean, does: () => void, name = text) => {
        const b = button(text, 'tool', does);
        b.setAttribute('aria-label', name);
        b.disabled = !on;
        mid.append(b);
      };
      tool('Undo', mine.length > 0, () => (done.length ? undo() : ui.act({ k: 'back' })));
      if (mine.length || !last.length) tool('×2', mine.length > 0 && sum(held) <= top, () => send(held), 'Double all');
      else tool('Repeat', sum(last) <= top, () => send(last));
      tool('Clear', mine.length > 0, () => { done = []; ui.act({ k: 'back' }); });
      const spin = main('', mine.length > 0 && !mine.every((b) => b.stood), roll), time = el('b', 'countdown');
      const first = !mine.length;
      spin.append(el('span', '', first ? 'Pick a spot' : 'Spin'), time);
      if (first) spin.classList.add('prompt');
      ui.live.push((w) => {
        const q = w.tables[p.at];
        if (!first && !mine.every((b) => b.stood)) {
          spin.disabled = w.players.some((o) => o.here && o.at === p.at && o.cash && !q.bets.some((b) => b.p === o.id));
          spin.firstElementChild!.textContent = spin.disabled ? 'Waiting' : 'Spin';
        }
        time.textContent = q.phase === 'count' ? `${Math.max(0, Math.ceil(q.until - w.clock))}s` : '';
      });
    },
  };
}
