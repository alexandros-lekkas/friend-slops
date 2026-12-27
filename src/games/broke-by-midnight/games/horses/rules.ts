import { type Luck, type TableRules } from '../types';

/** Fair odds rounded down to hundredths, so backing every horse cannot guarantee a profit. */
export const HORSES = [
  { name: 'Tax Return', color: 0xd9d2c4, chance: 0.34, pay: 2.94 },
  { name: 'Second Mortgage', color: 0x9a5a2c, chance: 0.26, pay: 3.84 },
  { name: 'My Ex', color: 0x2c2a30, chance: 0.2, pay: 5 },
  { name: 'Rent Money', color: 0x7d7f86, chance: 0.12, pay: 8.33 },
  { name: 'Gary', color: 0xc9a36a, chance: 0.08, pay: 12.5 },
];
export const RACE = 8;
export function winningHorse(luck: Luck): number {
  let at = luck();
  return Math.max(0, HORSES.findIndex((c) => (at -= c.chance) < 0));
}
/** Jockey silks, one per lane. */
export const SILKS = [0xe0203c, 0x2f8ae0, 0xf0c020, 0x2fb060, 0xc050d0];
/** How far a horse is, 0 to 1, after t seconds. `form` is one number per horse, `winner` the one that gets there first. */
export function horseAt(horse: number, winner: number, form: number, t: number): number {
  const s = Math.max(0, Math.min(1, t / RACE));
  const end = horse === winner ? 1 : 0.8 + form * 0.15;
  const wobble = Math.sin(s * Math.PI) * (0.13 * Math.sin(s * 7 + form * 20) + (horse === winner ? -0.1 : 0.05));
  return Math.max(0, Math.min(1, s * end + wobble));
}

export const rules: TableRules = {
  maxPick: HORSES.length - 1, multiple: true, count: [9, 4],
  act(g, t, p, a) {
    // Until they are off, a bet can go to another horse as a whole.
    if (a.k !== 'move' || t.phase !== 'count' || g.world.phase === 'last' || !Number.isInteger(a.pick) || !HORSES[a.pick]) return;
    const [bet, ...more] = t.bets.filter((b) => b.p === p.id);
    if (!bet) return;
    bet.pick = a.pick;
    bet.amt += more.reduce((n, b) => n + b.amt, 0);
    t.bets = t.bets.filter((b) => !more.includes(b));
  },
  start(g, t) {
    t.result = [winningHorse(g.luck), ...HORSES.map(() => Math.round(g.luck() * 1000) / 1000)];
    g.go(t, 'run', RACE + 0.3);
  },
  step(g, t, s) {
    if (g.world.clock < t.until) return;
    for (const b of t.bets) g.settle(s, b, b.pick === t.result[0] ? HORSES[b.pick].pay : 0);
    g.go(t, 'done', 3);
  },
};
