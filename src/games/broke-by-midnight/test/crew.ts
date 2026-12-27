import { least } from '../sim/final';
import { mayPlay } from '../sim/evening';
import { Game } from '../sim/game';
import { PLACES } from '../sim/room';
import { LEAST, NO_LIMIT, due, most, riding, standings, type Player, type World } from '../sim/world';
import { RED } from '../games/roulette/rules';
import { count } from '../games/blackjack/rules';
import { rocketAt } from '../games/rocket/rules';
import { at, dice } from './helpers';

/**
 * Careful risks a fraction of their cash. Only steady puts the debt aside. A zero stake sits the night out.
 * bold: always all they may put down. lit false: never goes to the lit table. dawdler: washes plates and never bets.
 */
export interface Plan { stake: number; lit?: boolean; keeps?: boolean; washes?: boolean; clumsy?: boolean; cheats?: boolean }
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
export function play(seed: number, plans: Plan[], from = 0): { g: Game; leaders: number[]; short: number[]; cash: number[][]; stuck: number[] } {
  const luck = dice(seed * 977 + 5), g = new Game(undefined, dice(seed));
  const w = g.world, leaders: number[] = [], short: number[] = [];
  plans.forEach((_, i) => g.join(`P${i}`, i));
  g.act(0, { k: 'start' });
  const games = ['hilo', 'plinko', 'roulette', 'blackjack', 'rocket', 'horses', 'wheel', 'craps'].map(at);
  const go = (id: number, s: number) => {
    g.act(id, { k: 'leave' });
    const seat = PLACES[s].seats[id % PLACES[s].seats.length];
    Object.assign(w.players[id], { x: seat.x, z: seat.z });
    g.act(id, { k: 'sit', s });
  };
  const cash: number[][] = [], stuck: number[] = [];
  const broke = plans.map(() => 0);
  const bank = plans.map(() => 0);
  let was = w.phase;
  for (let n = 0; n < 60 * 60 * 40; n++) {
    g.step();
    for (const e of g.events) if (e.k === 'dragged' || e.k === 'paid') bank[e.p] = e.amt;
    g.events = [];
    if (w.phase !== was) {
      was = w.phase;
      if (was === 'night' || was === 'over') {
        const [winner] = standings(w);
        leaders.push(winner.out ? -1 : winner.p);
        short.push(w.players.filter((p) => p.short).length);
        cash.push(w.players.map((p) => bank[p.id] + p.cash));
        bank.fill(0);
        // Thirty seconds with no cash, no bets in play and no plates left to wash.
        stuck.push(broke.filter((n) => n >= 60).length);
        broke.fill(0);
      }
      if (was === 'over') break;
    }
    if (w.phase === 'day' && n % 12 === 0) for (const p of w.players) if (p.out === 'alley' && plans[p.id].stake) {
      if (p.at < 0) go(p.id, at('sink'));
      else g.act(p.id, { k: 'scrub' });
    }
    if (n % 30) continue;
    if (was === 'final' && w.final?.result === undefined) for (const p of w.players) {
      if (!p.out && !w.final?.bets[p.id]) g.act(p.id, { k: 'final', pick: p.id % 3, amt: Math.max(least(p.cash), Math.floor(p.cash * plans[p.id].stake)) });
    }
    if (w.phase === 'night') for (const p of w.players) g.act(p.id, { k: 'ready' });
    if (w.phase !== 'day') continue;
    for (const p of w.players) {
      if (p.out) continue;
      const available = games.filter((s) => mayPlay(w, p, PLACES[s]));
      const plan = plans[p.id], own = available[(p.id + from + w.day) % available.length];
      if (p.cash >= due(w) && plan.stake <= CAREFUL.stake && !riding(w, p.id)) {
        if (p.at >= 0) g.act(p.id, { k: 'leave' });
        continue;
      }
      if (!plan.stake && !plan.washes) continue;
      if (!p.cash && !riding(w, p.id)) broke[p.id]++;
      else broke[p.id] = 0;
      if (plan.cheats) {
        g.act(p.id, { k: 'bet', amt: -100, pick: 0 });
        g.act(p.id, { k: 'back', amt: 1e6 });
        g.act(p.id, { k: 'bet', amt: p.cash + 1, pick: 0 });
      }
      if (plan.clumsy && luck() < 0.6) continue;
      // Most people go where the light is, sooner or later.
      const s = plan.lit !== false && games.includes(w.tonight.spot) ? w.tonight.spot : own;
      if (p.at < 0) { if (w.clock > p.down + 1) go(p.id, s); continue; }
      const t = w.tables[p.at], kind = PLACES[p.at].kind, act = (k: 'scrub' | 'roll' | 'grab' | 'hit' | 'stand') => g.act(p.id, { k });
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
  return { g, leaders, short, cash, stuck };
}
