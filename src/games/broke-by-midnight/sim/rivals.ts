/** The guests' own money. They are the rivals of somebody who plays alone, so they win and lose at the games they sit at. */
import type { Game } from './game';
import { buyIn, inAlley, lightCap, stake as bankroll } from './evening';
import { IDLE, whereabouts } from './regulars';
import { PLACES } from './room';
import { BOOST, LEAST, boosted, due, limit } from './world';

const PACE = 14;
/** A shade luckier than we are, because they never look where the light is. */
const CHANCE = 0.5;

export function rivals(g: Game): void {
  const w = g.world;
  if (w.phase !== 'day') return;
  for (const r of w.regulars ?? []) {
    if (r.out) {
      // A regular tries the cups every eight seconds while their ticket lasts.
      if (inAlley(r) && w.clock < w.until && w.clock >= (r.bets ?? 0)) {
        r.bets = w.clock + 8;
        if (g.luck() < 0.5) r.cash += Math.ceil(buyIn(w) / 8);
        if (r.cash >= buyIn(w)) {
          r.cash -= buyIn(w);
          delete r.out;
          r.returned = true;
          bankroll(r, w.day, true);
          r.until = w.clock;
        }
      }
      continue;
    }
    const kind = PLACES[r.at]?.kind;
    // At the poker table they sit with real money, see its rules.
    if (!kind || IDLE.includes(kind) || kind === 'poker' || w.clock < (r.bets ?? 0) || r.cash < LEAST || !whereabouts(r, w.clock).there) continue;
    const first = r.bets === undefined;
    r.bets = w.clock + PACE * (0.7 + g.luck() * 0.6);
    if (first) continue;
    // Short of the debt in the last minute, they go for what is missing.
    const missing = due(w) - r.cash, late = w.until - w.clock < 60;
    const stake = Math.min(r.cash, limit(w), late && missing > 0 ? missing : Math.ceil(r.cash * 0.2));
    const win = g.luck() < CHANCE;
    const bonus = win && boosted(w, r.at) ? Math.min(stake * BOOST, lightCap(w.day) - (r.lit ?? 0)) : 0;
    r.lit = (r.lit ?? 0) + bonus;
    const amt = win ? stake + bonus : -stake;
    r.cash += amt;
    g.events.push({ k: 'guest', look: r.look, amt });
  }
}
