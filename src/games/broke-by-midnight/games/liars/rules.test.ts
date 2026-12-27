import { expect, it } from 'vitest';
import { HostSession } from '../../../party/session';
import { idleInput } from '../../../party/types';
import { RULES } from '../../sim/game';
import { at, dice, goTo, run, started } from '../../test/helpers';
import { ANTE, decide, DICE, maximum, roll, SEATS, verdict, type Round } from './rules';

const s = at('liars');
const play = (people: number) => {
  const g = started(4, people);
  for (let i = 0; i < people; i++) {
    goTo(g, i, s);
    g.act(i, { k: 'bet', amt: ANTE, pick: 0 });
  }
  run(g, 1.4);
  return g;
};

it('rejects invalid bids, reveals on the lift, and transfers one stake between the two disputants', () => {
  const g = play(6), w = g.world, t = w.tables[s], r = t.liars!;
  const bidder = r.hands[r.turn].p;
  for (const amt of [0, -3, 5.2, maximum(r) + 1, NaN]) g.act(bidder, { k: 'raise', amt });
  expect(r.bid).toBe(0);
  g.act(bidder, { k: 'raise', amt: maximum(r) });
  const caller = r.hands[r.turn].p;
  g.act(caller, { k: 'raise', amt: 1 });
  g.act(bidder, { k: 'call' });
  expect(t.phase).toBe('run');
  g.act(caller, { k: 'call' });
  run(g, 0.6);
  expect(r.total).toBeUndefined();
  run(g, 3.6);
  expect(r.winner).toBe(r.turn);
  expect(w.players[caller].cash).toBe(250 + ANTE);
  expect(w.players[bidder].cash).toBe(250 - ANTE);
  expect(w.players.reduce((sum, p) => sum + p.cash, 0)).toBe(1500);
});

it('masks other rolls on full, delta and reconnect snapshots, including the challenge delay', () => {
  const g = play(2), t = g.world.tables[s], r = t.liars!;
  expect(r.hands).toHaveLength(6);
  const snapshots: Round[] = [];
  const host = new HostSession({ ...RULES, create: () => g }, 0, (_peer, snap) => {
    const row = JSON.parse(snap.w ?? snap.d ?? '{}').tables?.[s].liars;
    if (row) snapshots.push(row);
    expect(JSON.stringify(snap.e ?? [])).not.toContain('dice');
  });
  const tick = () => { for (let i = 0; i < 3; i++) host.tick(idleInput()); };
  host.add('B', 1);
  tick();
  g.act(0, { k: 'raise', amt: 1 });
  tick();
  host.refresh('B');
  tick();
  g.act(r.hands[r.turn].p, { k: 'call' });
  tick();
  expect(t.phase).toBe('deal');
  expect(snapshots.length).toBeGreaterThanOrEqual(4);
  for (const row of snapshots) for (const hand of row.hands) {
    expect(hand.dice).toEqual(hand.p === 1 ? r.hands.find((h) => h.p === 1)!.dice : []);
  }
  for (let i = 0; i < 82; i++) tick();
  for (const row of snapshots) {
    for (let j = 0; j < row.hands.length; j++) {
      const h = row.hands[(row.turn + j) % row.hands.length];
      expect(h.dice.length).toBe(h.p === 1 || j < row.shown ? 5 : 0);
    }
  }
  expect(snapshots.at(-1)!.hands).toEqual(r.hands);
});

it('fills spare places with house guests and ends an abandoned hand at the bell', () => {
  const g = play(1), t = g.world.tables[s];
  expect(t.liars!.hands.filter((h) => h.p < 0)).toHaveLength(5);
  g.act(0, { k: 'leave' });
  g.world.until = g.world.clock + 0.1;
  run(g, 4.5);
  expect(t.bets[0].pay).toBeDefined();
  expect(t.phase).not.toBe('run');
});

it.runIf(import.meta.env.MODE === 'long')('measures six identical policies in rotating seats', () => {
  const luck = dice(143), rounds = 50000, profit = Array(SEATS).fill(0);
  for (let i = 0; i < rounds; i++) {
    const hands = Array.from({ length: SEATS }, (_, p) => ({ p, seat: p, dice: roll(luck) }));
    const r: Round = { hands, shown: 0, turn: i % SEATS, bidder: -1, bid: 0, since: 0 };
    for (;;) {
      const bid = decide(hands[r.turn].dice, SEATS, r.bid, luck);
      if (!bid) break;
      if (bid <= r.bid || bid > SEATS * DICE * 6) throw Error('Illegal bid');
      r.bid = bid; r.bidder = r.turn; r.turn = (r.turn + 1) % SEATS;
    }
    const { winner } = verdict(r);
    profit[winner]++;
    profit[winner === r.turn ? r.bidder : r.turn]--;
  }
  console.log('Dice returns by seat', profit.map((x) => (100 + 100 * x / rounds).toFixed(2)));
  expect(profit.reduce((a, b) => a + b)).toBe(0);
});
