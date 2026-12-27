import { screen } from '../../screen';
import type { Panel } from '../../ui/panels';
import { el } from '../../ui/dom';
import { money } from '../../money';
import { keys } from '../keys';
import { BOMBS, takeMines } from './rules';
import { board, listen, step } from './touch';

const BOMB = `<svg viewBox="0 0 56 60" aria-hidden="true">
  <path d="M30 22Q29 9 44 10" fill="none" stroke="#f6b549" stroke-width="4"/>
  <rect x="22" y="13" width="17" height="10" rx="3" transform="rotate(16 30 18)" fill="#ffc766"/>
  <circle cx="25" cy="37" r="21" fill="url(#bomb)" stroke="#d99045" stroke-width="1.5"/>
  <path d="M12 32q2-6 9-7" stroke="#fff4dd" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8"/>
  <path fill="#fff3a7" d="M45 0l1 7 7-5-4 7 7 2-8 1 4 7-7-5-3 7v-8l-8 2 7-5-5-6 7 3z"/>
</svg>`;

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
    build({ ui, w, p, t, bet, body, head, open, big, place1, line }) {
      const status = el('div', 'danger');
      const bombs = el('span');
      bombs.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
        <radialGradient id="bomb" cx=".34" cy=".27" r=".7">
          <stop stop-color="#857573"/><stop offset=".45" stop-color="#382d32"/><stop offset="1" stop-color="#100a14"/>
        </radialGradient></defs></svg>` + BOMB.repeat(BOMBS);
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
          const left = el('b', 'timer');
          ui.live.push((n) => {
            const s = Math.max(0, Math.ceil(n.tables[p.at].until - n.clock));
            left.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
            left.classList.toggle('soon', s <= 10);
          });
          head.push(left);
        }
        const take = big('Pick a tile', 'gold only', () => ui.act({ k: 'grab' }));
        take.disabled = t.phase !== 'run' || !bet.cards!.length;
        // The sign counts up to the new quote. Don't show two different amounts during the turn.
        const revealed = w.clock;
        if (bet.cards!.length || bet.pay !== undefined) ui.live.push((n) => {
          const label = bet.pay === 0 ? 'Boom!' : bet.pay === undefined && n.clock - revealed < 0.38 ? 'Take'
            : `${bet.pay === undefined ? 'Take' : 'Took'} ${money(takeMines(n, p.at, bet))}`;
          if (take.textContent !== label) take.textContent = label;
        });
        const stake = line();
        if (stake.firstElementChild) stake.firstElementChild.textContent = `Bet ${money(bet.amt)}`;
        body.push(status, stake, take);
      } else {
        const dig = place1(ui.amount() ? `Dig ${money(ui.amount())}` : 'No cash');
        board.can = () => !dig.disabled;
        // The first tile places the stake too.
        board.go = (tile) => { dig.click(); ui.act({ k: 'open', tile }); };
        body.push(status, line(), dig);
      }
    },
  };
}
