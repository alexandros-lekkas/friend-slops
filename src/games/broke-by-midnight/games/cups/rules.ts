import { buyIn, mayPlay } from '../../sim/evening';
import type { Game } from '../../sim/game';
import type { Player, Table, World } from '../../sim/world';
import { pick, type TableRules } from '../types';

export const SHOW = 1.32, LIFT = 1.65;
export const eligible = (w: World, p: Player) => w.phase === 'day' && mayPlay(w, p, 'cups');
/** Nine clean picks, or about fifteen guesses. Never pay for a timeout or let the alley be farmed. */
export function prize(fee: number, cash: number, found: boolean) {
  return Math.max(0, Math.min(fee - cash, Math.ceil(fee / (found ? 9 : 21))));
}
export const swaps = (round: number) => 6 + Math.min(5, round);
export const speed = (round: number, step: number) => 4.7 / swaps(round) * (1.24 - 0.48 * step / (swaps(round) - 1));

/** Visible during the initial lift and after locking a guess. While covered, only
 * the two places changing hands are sent, never a cup identity or future move. */
const hidden = new WeakMap<Table, { ball: number; step: number }>();

/** For the next host, who alone may know them: the ball and the step of each game that is on, by table. */
export type Balls = [table: number, ball: number, step: number][];
export const balls = (w: World): Balls => w.tables.flatMap((t, s): Balls => {
  const h = hidden.get(t);
  return h ? [[s, h.ball, h.step]] : [];
});
export function placeBalls(w: World, list: Balls): void {
  for (const [s, ball, step] of list) if (w.tables[s]) hidden.set(w.tables[s], { ball, step });
}

function end(g: Game, t: Table, guess = -1) {
  const b = t.bets[0], p = g.world.players[b.p], ball = hidden.get(t)?.ball;
  hidden.delete(t);
  b.pick = guess;
  b.pay = 0;
  if (ball !== undefined && guess >= 0 && eligible(g.world, p)) {
    b.pay = prize(buyIn(g.world), p.cash, guess === ball);
    const before = p.cash;
    p.cash += b.pay;
    if (p.cash > before) p.earned = g.world.clock;
    t.point = (t.point ?? 0) + 1;
    g.events.push({ k: 'net', p: b.p, s: p.at, stake: 0, pay: b.pay });
  }
  t.result = ball === undefined ? [] : [ball];
  g.go(t, 'done', guess < 0 ? 0.25 : LIFT);
}

export const rules: TableRules = {
  act(g, t, p, a, bet) {
    if (!eligible(g.world, p)) return;
    if (t.phase === 'open' && a.k === 'roll' && p.cash < buyIn(g.world)) {
      const ball = pick(3, g.luck);
      hidden.set(t, { ball, step: 0 });
      t.result = [ball];
      t.bets = [{ p: p.id, amt: 0, pick: -1 }];
      g.go(t, 'run', SHOW);
    } else if (t.phase === 'deal' && bet && a.k === 'open' && Number.isInteger(a.tile) && a.tile >= 0 && a.tile < 3) end(g, t, a.tile);
  },
  leave(g, t) {
    if (t.phase === 'run' || t.phase === 'deal') end(g, t);
  },
  step(g, t) {
    const secret = hidden.get(t);
    // A replacement host has no secret. Cancel this free turn instead of inventing a ball.
    if (!secret || !eligible(g.world, g.world.players[t.bets[0].p])) return end(g, t);
    if (g.world.clock < t.until) return;
    if (t.phase === 'deal') return end(g, t);
    const round = t.point ?? 0;
    if (secret.step === swaps(round)) {
      t.result = [];
      return g.go(t, 'deal', 8);
    }
    const a = pick(3, g.luck), b = (a + 1 + pick(2, g.luck)) % 3;
    t.result = [a, b];
    if (secret.ball === a) secret.ball = b;
    else if (secret.ball === b) secret.ball = a;
    g.go(t, 'run', speed(round, secret.step++));
  },
};
