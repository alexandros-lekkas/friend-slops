import type { TableRules } from '../types';
import type { Game } from '../../sim/game';
import { payout } from '../../sim/settle';
import type { World, Bet, Table } from '../../sim/world';

export const TILES = 25;
export const BOMBS = 4;
/** Fair: what you win grows exactly as fast as it gets dangerous. */
export const minesPay = (opened: number) => { let m = 1; for (let i = 0; i < opened; i++) m *= (TILES - i) / (TILES - BOMBS - i); return Math.floor(m * 100) / 100; };

export function quoteMines(w: World, s: number, stake: number, opened: number, player?: number): number {
  return payout(w, s, stake, Math.floor(stake * minesPay(opened) + 1e-6), player);
}

export function takeMines(w: World, s: number, b: Bet): number {
  return b.pay ?? quoteMines(w, s, b.amt, b.cards!.length, b.p);
}

/** The tile that blew up, or -1. Insurance may still have paid the stake back. */
export const bombAt = (t: Table) => t.phase === 'done' && t.result.length ? t.result[0] : -1;

function open(g: Game, s: number, bet: Bet, tile: number): void {
  const t = g.world.tables[s];
  const got = bet.cards!;
  if (!Number.isInteger(tile) || tile < 0 || tile >= TILES || got.includes(tile)) return;
  // Decided when it is opened, so nobody's browser knows where the bombs are.
  if (g.luck() < BOMBS / (TILES - got.length)) {
    t.result = [tile];
    g.events.push({ k: 'bomb', p: bet.p });
    g.settle(s, bet, 0);
    g.go(t, 'done', 1.8);
    const p = g.world.players[bet.p];
    g.topple(p, Math.sin(p.yaw + Math.PI), Math.cos(p.yaw + Math.PI), 8);
    return;
  }
  got.push(tile);
  g.events.push({ k: 'safe', p: bet.p });
  if (got.length === TILES - BOMBS) cashMines(g, s, bet);
}

function cashMines(g: Game, s: number, bet: Bet): void {
  g.events.push({ k: 'grab', p: bet.p });
  g.settle(s, bet, minesPay(bet.cards!.length));
  g.go(g.world.tables[s], 'done', 1.5);
}

export const rules: TableRules = {
  maxPick: 0,
  first(g, t) {
    t.bets[0].cards = [];
    g.go(t, 'run', 60);
  },
  act(g, t, p, a, bet) {
    if (!bet || t.phase !== 'run') return;
    if (a.k === 'open' && g.world.phase !== 'last') open(g, p.at, bet, a.tile);
    if (a.k === 'grab' && bet.cards!.length) cashMines(g, p.at, bet);
  },
  leave(g, t, s) {
    if (t.phase === 'run') cashMines(g, s, t.bets[0]);
  },
  step(g, t, s) {
    const w = g.world;
    // An unattended board pays what is already open.
    if (w.clock >= t.until || w.phase === 'last') cashMines(g, s, t.bets[0]);
  },
};
