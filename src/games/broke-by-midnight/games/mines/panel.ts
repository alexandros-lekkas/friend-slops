import { screen } from '../../screen';
import type { Panel } from '../../ui/panels';
import { el } from '../../ui/dom';
import { money } from '../../money';
import { keys } from '../../screen';
import { BOMBS, takeMines } from './rules';
import { board, listen, step } from './touch';

const BOMB = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="14.5" r="7.5" fill="currentColor"/><path d="m15.5 9 2-2" stroke="currentColor" stroke-width="4"/><path d="M17.8 6.6c.6-2 2-2.8 3.4-2.4" fill="none" stroke="#ffd23c" stroke-width="2" stroke-linecap="round"/><path d="M6.4 13.4a4.4 4.4 0 0 1 3-3" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round"/></svg>';

/** The tiles are on the machine: see touch.ts. */
export function panel(): Panel {
  let live = false;
  listen(screen.getElementById('view')!);
  keys('mines', (code) => {
    if (!live) return false;
    if (code.startsWith('Arrow')) {
      (screen.activeElement as HTMLElement | null)?.blur();
      board.over = step(board.over, code);
      return (board.keyed = true);
    }
    if ((code !== 'Space' && code !== 'Enter') || !board.keyed || board.over < 0) return false;
    if (board.can(board.over)) board.go(board.over);
    return true;
  });
  return {
    clear() {
      live = board.keyed = board.held = false;
      board.s = board.over = -1;
    },
    build({ ui, p, t, bet, body, open, big, place1, line }) {
      const status = el('div', 'danger');
      const bombs = el('span');
      bombs.innerHTML = BOMB.repeat(BOMBS);
      bombs.setAttribute('role', 'img');
      bombs.setAttribute('aria-label', `${BOMBS} bombs`);
      status.append(bombs);
      board.s = p.at;
      live = open || Boolean(bet && t.phase === 'run');
      if (live) ui.live.push(() => { board.ready = performance.now(); });
      if (bet) {
        board.can = (tile) => !bet.cards!.includes(tile);
        board.go = (tile) => ui.act({ k: 'open', tile });
        if (t.phase === 'run') {
          const left = el('b');
          ui.live.push((n) => {
            const s = Math.max(0, Math.ceil(n.tables[p.at].until - n.clock));
            left.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
            left.classList.toggle('soon', s <= 10);
          });
          status.append(left);
        }
        const take = big('Pick a tile', 'gold only', () => ui.act({ k: 'grab' }));
        take.disabled = t.phase !== 'run' || !bet.cards!.length;
        if (bet.cards!.length) ui.live.push((n) => {
          const label = `${bet.pay === undefined ? 'Take' : 'Took'} ${money(takeMines(n, p.at, bet))}`;
          if (take.textContent !== label) take.textContent = label;
        });
        const stake = line();
        if (bet.pay !== undefined && stake.firstElementChild) stake.firstElementChild.textContent = `Bet ${money(bet.amt)}`;
        body.push(status, stake, take);
      } else {
        const dig = place1(ui.amount() ? `Dig ${money(ui.amount())}` : 'No cash');
        board.can = () => true;
        // The first tile places the stake too.
        board.go = (tile) => { dig.click(); ui.act({ k: 'open', tile }); };
        body.push(status, line(), dig);
      }
    },
  };
}
