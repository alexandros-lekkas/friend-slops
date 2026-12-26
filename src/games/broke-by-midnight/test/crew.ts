import { Game } from '../sim/game';
import { PLACES } from '../sim/room';
import { LEAST, NO_LIMIT, due, most, riding, standings, type Player, type World } from '../sim/world';
import { RED } from '../games/roulette/rules';
import { count } from '../games/blackjack/rules';
import { rocketAt } from '../games/rocket/rules';
import { at, dice } from './helpers';

/**
 * How somebody plays. careful: a share of their money on each round, and enough put aside once they can pay.
 * bold: always all they may put down. lit false: never goes to the lit table. dawdler: washes plates and never bets.
 */
export interface Plan { stake: number; lit?: boolean; keeps?: boolean; washes?: boolean }
export const CAREFUL: Plan = { stake: 0.15 }, STEADY: Plan = { stake: 0.15, keeps: true }, BOLD: Plan = { stake: 1 }, MEDIUM: Plan = { stake: 0.4 };

function stake(w: World, p: Player, plan: Plan): number {
  const top = Math.floor(most(w, p.at, p.id));
  // Whoever is short in the last minute goes for what is missing.
  const missing = due(w) - p.cash;
  if (!p.paid && missing > 0 && w.until - w.clock < NO_LIMIT) return Math.min(top, missing);
  if (plan.keeps && missing <= 0 && !p.paid) return Math.min(top, Math.floor((p.cash - due(w)) * 0.5));
  return Math.min(top, Math.max(LEAST, Math.floor((p.cash * plan.stake) / 5) * 5));
}

/** A whole run. Gives back who was best after each night, and at the end. */
export function play(seed: number, plans: Plan[], from = 0): { g: Game; leaders: number[]; short: number[] } {
  const luck = dice(seed * 977 + 5), g = new Game(undefined, dice(seed));
  const w = g.world, leaders: number[] = [], short: number[] = [];
  plans.forEach((_, i) => g.join(`P${i}`, i));
  g.act(0, { k: 'start' });
  const games = ['roulette', 'blackjack', 'rocket', 'horses', 'wheel', 'craps'].map(at);
  const go = (id: number, s: number) => {
    g.act(id, { k: 'leave' });
    const seat = PLACES[s].seats[id % PLACES[s].seats.length];
    Object.assign(w.players[id], { x: seat.x, z: seat.z });
    g.act(id, { k: 'sit', s });
  };
  let was = w.phase;
  for (let n = 0; n < 60 * 60 * 40; n++) {
    g.step();
    g.events = [];
    if (w.phase !== was) {
      was = w.phase;
      if (was === 'night' || was === 'over') { leaders.push(standings(w)[0].p); short.push(w.players.filter((p) => p.short).length); }
      if (was === 'over') break;
    }
    if (n % 30) continue;
    if (w.phase === 'night') for (const p of w.players) g.act(p.id, { k: 'ready' });
    if (w.phase !== 'day') continue;
    for (const p of w.players) {
      const plan = plans[p.id], own = games[(p.id + from + w.day) % games.length];
      // Most people go where the light is, sooner or later.
      const s = plan.lit !== false && games.includes(w.tonight.spot) ? w.tonight.spot : own;
      if (p.at < 0) { if (w.clock > p.down + 1) go(p.id, plan.washes || p.cash < LEAST ? at('sink') : s); continue; }
      const t = w.tables[p.at], kind = PLACES[p.at].kind, act = (k: 'scrub' | 'roll' | 'grab' | 'hit' | 'stand') => g.act(p.id, { k });
      if (kind === 'sink') { act('scrub'); if (!plan.washes && p.cash >= LEAST * 6) go(p.id, s); continue; }
      if (p.cash < 1 && !riding(w, p.id) && w.pile) { go(p.id, at('sink')); continue; }
      if (luck() < 0.6) continue;
      const mine = t.bets.find((b) => b.p === p.id);
      if (!mine) {
        if (p.at !== s && t.phase !== 'count' && luck() < 0.3) { go(p.id, s); continue; }
        const amt = stake(w, p, plan);
        if (amt >= Math.min(LEAST, p.cash) && amt > 0) g.act(p.id, { k: 'bet', amt, pick: kind === 'roulette' ? RED : 0 });
      } else if (kind === 'craps' && t.phase === 'count') act('roll');
      else if (kind === 'rocket' && t.phase === 'run' && rocketAt(w.clock - t.since) > 1.9) act('grab');
      else if (kind === 'blackjack' && t.phase === 'run') act(count(mine.cards!) < 15 ? 'hit' : 'stand');
    }
  }
  return { g, leaders, short };
}
