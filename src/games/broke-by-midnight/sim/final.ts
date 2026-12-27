import { MONEY_PRIZES, MONEY_WHEEL, moneyWheelPay } from '../games/wheel/rules';
import { FINAL, LAST_SPIN, REVEAL } from './evening';
import type { Game } from './game';
import { standings, type Player, type World } from './world';

export function offer(w: World, p: Player, amt: number, pick: number) {
  const f = w.final;
  if (!f || w.phase !== 'final' || f.result !== undefined || w.clock >= w.until || p.out) return;
  if (!Number.isSafeInteger(amt) || amt < 0 || amt > p.cash || !Number.isInteger(pick) || pick < 0 || pick >= MONEY_PRIZES.length) return;
  // Only the last choice counts. Cash stays in the purse until the single shared spin.
  f.bets[p.id] = { amt, pick };
}

/** Seconds since the last wheel was let go. Below zero it stands and waits for the stakes. */
export const turning = (w: World) => w.phase === 'over' ? REVEAL : w.final?.result === undefined ? w.clock - w.until : w.clock - (w.until - REVEAL);
/** It has stopped, so everybody may see who won. */
export const stands = (w: World) => w.final?.result !== undefined && turning(w) >= LAST_SPIN;

/** A thrown-out friend still sits the two-player duel, with this much to stake. */
export const DUEL = 800;

export function startSpin(g: Game) {
  const w = g.world;
  w.phase = 'final';
  w.until = w.clock + FINAL;
  if (w.players.length === 2) for (const p of w.players) if (p.out) {
    delete p.out;
    if (p.cash <= 0) p.cash = DUEL;
  }
  w.final = { solo: w.players.filter((p) => p.here).length < 2, bets: {} };
  for (const q of standings(w)) if (!q.out && q.p < 0) {
    w.final.bets[q.p] = { amt: Math.ceil(q.cash / 2), pick: Math.floor(g.luck() * MONEY_PRIZES.length) };
  }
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
  f.result = Math.floor(g.luck() * MONEY_WHEEL.length);
  const top = Math.max(0, ...Object.values(f.bets).map((b) => b.amt));
  for (const [id, b] of Object.entries(f.bets)) {
    const p = +id < 0 ? w.regulars?.find((r) => -1 - r.look === +id) : w.players[+id];
    if (!p || p.out) continue;
    const pay = moneyWheelPay(b.pick, f.result);
    p.cash += b.amt * (pay - 1);
    if (w.players.length === 2 && pay > 0 && b.amt > 0 && top > b.amt) {
      p.cash += Math.floor(b.amt * pay * (top / b.amt - 1));
    }
  }
  w.until = w.clock + REVEAL;
}

/** In a tie all leaders and the friends who backed them share the podium. */
export function shares(w: World, all: ReturnType<typeof standings>, id: number) {
  const who = all.find((s) => s.p === id);
  const target = w.phase === 'over' && who?.out === 'house' ? w.players[id]?.backing : id;
  return all.some((s) => !s.out && s.p === target && s.worth === all[0].worth);
}
