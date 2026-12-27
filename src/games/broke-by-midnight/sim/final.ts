import { MONEY_PRIZES, MONEY_WHEEL, moneyWheelPay } from '../games/wheel/rules';
import { FINAL, LAST_SPIN, REVEAL } from './evening';
import type { Game } from './game';
import { standings, type Player, type World } from './world';

/** Nobody sits on a lead: at least half of what somebody has is on the wheel. */
export const least = (cash: number) => Math.ceil(cash / 2);
/** Between the last two, a colour belongs to whoever took it first. On the same colour the lead could never change. */
export function taken(w: World, id: number): number[] {
  if (standings(w).filter((s) => !s.out).length !== 2) return [];
  return Object.entries(w.final?.bets ?? {}).filter(([p, b]) => +p !== id && b.amt > 0).map(([, b]) => b.pick);
}
/** Half on any free colour, for the house and for whoever did not choose. */
function chance(g: Game, id: number, cash: number) {
  const not = taken(g.world, id), free = MONEY_PRIZES.map((_, i) => i).filter((i) => !not.includes(i));
  g.world.final!.bets[id] = { amt: least(cash), pick: free[Math.floor(g.luck() * free.length)] };
}

export function offer(w: World, p: Player, amt: number, pick: number) {
  const f = w.final;
  if (!f || w.phase !== 'final' || f.result !== undefined || w.clock >= w.until || p.out) return;
  if (!Number.isSafeInteger(amt) || amt < least(p.cash) || amt > p.cash || !Number.isInteger(pick) || pick < 0 || pick >= MONEY_PRIZES.length) return;
  if (taken(w, p.id).includes(pick)) return;
  // Only the last choice counts. Cash stays in the purse until the single shared spin.
  f.bets[p.id] = { amt, pick };
}

/** Seconds since the last wheel was let go. Below zero it stands and waits for the stakes. */
export const turning = (w: World) => w.phase === 'over' ? REVEAL : w.final?.result === undefined ? w.clock - w.until : w.clock - (w.until - REVEAL);
/** It has stopped, so everybody may see who won. */
export const stands = (w: World) => w.final?.result !== undefined && turning(w) >= LAST_SPIN;

/** Nobody spins the last wheel alone. With fewer than two still in, whoever was thrown out comes back with this much, or half of what the last one has if that is less. */
export const DUEL = 800;

export function startSpin(g: Game) {
  const w = g.world, here = w.players.filter((p) => p.here), still = here.filter((p) => !p.out);
  w.phase = 'final';
  w.until = w.clock + FINAL;
  if (here.length > 1 && still.length < 2) for (const p of here) if (p.out) {
    delete p.out;
    if (p.cash <= 0) p.cash = Math.min(DUEL, still.length ? Math.max(1, least(still[0].cash)) : DUEL);
  }
  w.final = { solo: w.players.filter((p) => p.here).length < 2, bets: {} };
  for (const q of standings(w)) if (!q.out && q.p < 0) chance(g, q.p, q.cash);
}

export function spin(g: Game) {
  const w = g.world, f = w.final!;
  if (w.clock < w.until) return;
  if (f.result !== undefined) {
    w.phase = 'over';
    w.receipt = standings(w);
    g.events.push({ k: 'over' });
    return;
  }
  for (const q of standings(w)) if (!q.out && !f.bets[q.p]) chance(g, q.p, q.cash);
  // The last wheel always pays somebody: it stops on a colour with money on it, each wedge as likely as the next.
  const on = Object.values(f.bets).filter((b) => b.amt > 0), top = Math.max(0, ...on.map((b) => b.amt));
  const wedges = MONEY_WHEEL.map((_, i) => i).filter((i) => !on.length || on.some((b) => b.pick === MONEY_WHEEL[i]));
  f.result = wedges[Math.floor(g.luck() * wedges.length)];
  for (const [id, b] of Object.entries(f.bets)) {
    const p = +id < 0 ? w.regulars?.find((r) => -1 - r.look === +id) : w.players[+id];
    if (!p || p.out || !b.amt) continue;
    // Whoever wins is paid as if theirs were the largest stake, so the smallest purse can still take the evening.
    p.cash += top * moneyWheelPay(b.pick, f.result) - b.amt;
  }
  w.until = w.clock + REVEAL;
}

/** In a tie all leaders and the friends who backed them share the podium. */
export function shares(w: World, all: ReturnType<typeof standings>, id: number) {
  const who = all.find((s) => s.p === id);
  const target = w.phase === 'over' && who?.out === 'house' ? w.players[id]?.backing : id;
  return all.some((s) => !s.out && s.p === target && s.worth === all[0].worth);
}
