/** The guests' own money. They are the rivals of somebody who plays alone, so they win and lose at the games they sit at. */
import type { Game } from './game';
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
    const kind = PLACES[r.at]?.kind;
    // At the poker table they sit with real money, see its rules.
    if (!kind || IDLE.includes(kind) || kind === 'poker' || w.clock < (r.bets ?? 0) || r.cash < LEAST || !whereabouts(r, w.clock).there) continue;
    const first = r.bets === undefined;
    r.bets = w.clock + PACE * (0.7 + g.luck() * 0.6);
    if (first) continue;
    // Short of the debt in the last minute, they go for what is missing.
    const missing = due(w) - r.cash, late = w.until - w.clock < 60;
    const stake = Math.min(r.cash, limit(w), late && missing > 0 ? missing : Math.ceil(r.cash * 0.2));
    const amt = g.luck() < CHANCE ? stake * (boosted(w, r.at) ? 1 + BOOST : 1) : -stake;
    r.cash += amt;
    g.events.push({ k: 'guest', look: r.look, amt });
  }
}
