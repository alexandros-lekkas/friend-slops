import { expect, it } from 'vitest';
import { travel } from './travel';
import { LIFT, SHOW, prize, speed, swaps } from '../games/cups/rules';
import { ANTE, decide, roll, verdict, SEATS, type Round } from '../games/liars/rules';
import { COIN, push } from '../games/pusher/rules';
import { count, jackPay } from '../games/blackjack/rules';
import { crapsWin } from '../games/craps/rules';
import { hiLoTimes } from '../games/hilo/rules';
import { HORSES, winningHorse } from '../games/horses/rules';
import { BOMBS, TILES, minesPay } from '../games/mines/rules';
import { BINS, ROWS, binOf } from '../games/plinko/rules';
import { RED, roulettePay } from '../games/roulette/rules';
import { slotsPay } from '../games/slots/rules';
import { card, pick, type Luck } from '../games/types';
import { MONEY_WHEEL, moneyWheelPay } from '../games/wheel/rules';
import { DAY, DAYS, GOLDEN, SCRUBS, due, limit, standings } from '../sim/world';
import { buyIn, mayPlay, platePay, type Perk } from '../sim/evening';
import { least } from '../sim/final';
import { Game } from '../sim/game';
import { PLACES, arrival } from '../sim/room';
import { rivals } from '../sim/rivals';
import { payRound } from '../sim/settle';
import { SPOTS } from '../sim/tonight';
import { at, dice } from './helpers';

// VITE_EVENINGS=3000 npx vitest run src/games/broke-by-midnight/test/survey.test.ts
// Compress animation. Spend walking time before changing tables, then take one decision
// per eight seconds. Actual payouts, collection, morning, regulars' bets and shared spin.
// The solo pusher and cups each have one user at a time. Other hands sample independent opponents.
const runs = Number(import.meta.env.VITE_EVENINGS);
const games = ['wheel', 'slots', 'hilo', 'plinko', 'blackjack', 'roulette', 'craps', 'horses', 'rocket', 'mines', 'pusher', 'liars'].map(at);
const perks: Perk[] = ['chips', 'refund', 'double'];
function round(s: number, luck: Luck, bold: boolean, amt: number, lanes: number[]) {
  switch (PLACES[s].kind) {
    case 'pusher': {
      const lane = lanes.indexOf(Math.max(...lanes));
      const coins = push(lanes[lane], luck);
      lanes[lane] += 1 - coins;
      return coins;
    }
    case 'liars': {
      const hands = Array.from({ length: SEATS }, (_, p) => ({ p, seat: p, dice: roll(luck) }));
      const r: Round = { hands, shown: 0, turn: pick(SEATS, luck), bidder: -1, bid: 0, since: 0 };
      for (;;) {
        const bid = decide(hands[r.turn].dice, SEATS, r.bid, luck);
        if (!bid) break;
        r.bid = bid; r.bidder = r.turn; r.turn = (r.turn + 1) % SEATS;
      }
      return r.bidder !== 0 && r.turn !== 0 ? 1 : verdict(r).winner === 0 ? 2 : 0;
    }
    case 'slots': return slotsPay([pick(6, luck), pick(6, luck), pick(6, luck)]);
    case 'plinko': return BINS[binOf(pick(2 ** ROWS, luck))];
    case 'roulette': return roulettePay(RED, pick(37, luck));
    case 'wheel': return moneyWheelPay(bold ? 1 : 0, pick(MONEY_WHEEL.length, luck));
    case 'horses': return winningHorse(luck) === Number(bold) ? HORSES[Number(bold)].pay : 0;
    case 'hilo': {
      const up = 2 + pick(11, luck);
      return hiLoTimes(amt, Number(up > 7), up, 1 + pick(13, luck));
    }
    case 'rocket': return luck() < 0.5 ? 2 : 0;
    case 'mines': {
      const tiles = bold ? 6 : 3;
      for (let i = 0; i < tiles; i++) if (luck() < BOMBS / (TILES - i)) return 0;
      return minesPay(tiles);
    }
    case 'blackjack': {
      const hand = [card(luck), card(luck)], dealer = [card(luck)];
      while (count(hand) < 17) hand.push(card(luck));
      while (count(dealer) < 17) dealer.push(card(luck));
      return jackPay(hand, dealer);
    }
    case 'craps': {
      for (let point = 0; ; ) {
        const sum = 2 + pick(6, luck) + pick(6, luck), win = crapsWin(point, sum);
        if (win !== undefined) return win ? 2 : 0;
        point ||= sum;
      }
    }
    default: throw Error(PLACES[s].kind);
  }
}

function survey(size: number, n: number) {
  const out = Array<number>(DAYS).fill(0), counts = out.slice(), humans = out.slice();
  const used = Object.fromEntries([...games.map((s) => PLACES[s].kind), 'cups'].map((kind) => [kind, 0]));
  const totals = games.map((s) => ({ kind: PLACES[s].kind, rounds: 0, wins: 0, staked: 0, paid: 0 }));
  const bySeat = new Map(games.map((s, i) => [s, totals[i]]));
  let walking = 0, longest = 0;
  const walk = (...args: Parameters<typeof travel>) => {
    const time = travel(...args);
    walking += time;
    longest = Math.max(longest, time);
    return time;
  };
  let early = 0, any = 0, careful = 0, safe = 0, tickets = 0, returns = 0, evictions = 0, held = 0, last = 0, leaders = 0, empty = 0, seconds = 0;
  const choices = perks.map(() => [0, 0]);
  for (let sample = 0; sample < n; sample++) {
    const seed = 8191 * size + sample, luck = dice(seed), g = new Game(undefined, dice(seed * 71)), w = g.world;
    for (let id = 0; id < size; id++) g.join('P' + id, id);
    g.act(0, { k: 'start' });
    const style = (id: number) => (sample + id) % 3; // careful, bold, weak
    if (size === 1) w.regulars = Array.from({ length: 5 }, (_, i) => ({
      look: i + 1, way: [0, 0], since: 0, at: -1, seat: 0, until: 0, down: 0, turns: 0, spilt: 0,
      cash: w.players[0].cash, owes: due(w),
    }));
    const played = new Set<string>();
    let later = false;
    // Jump to a phase boundary between regulars' pathfinding ticks.
    const advance = () => { w.clock = Math.ceil(w.until * 5) / 5 + 0.03; g.step(); };
    for (let day = 1; day <= DAYS; day++) {
      const start = w.clock;
      const available = games.filter((s) => mayPlay(w, {}, PLACES[s]));
      const spots = available.filter((s) => SPOTS.includes(s));
      const spot = Array.from({ length: 5 }, () => spots[pick(spots.length, luck)]);
      const gold = DAY * (0.25 + 0.5 * luck());
      const choice = w.players.map((p) => p.out || day === 1 ? -1 : perks.indexOf(p.perk ?? 'chips'));
      const lanes = [2, 4, 3];
      const visit = w.players.map(() => ({ table: -1, free: 0, pending: false }));
      let cupsTaken = false;
      const work = w.players.map((p) => {
        if (p.out !== 'alley') return;
        let cash = 0;
        const weak = style(p.id) === 2;
        let elapsed = 3 + luck() * 12;
        // Hold to scrub or follow the cups. Include time to reach the games, drop a plate or miss a shuffle.
        if (cupsTaken || luck() < 0.5) {
          elapsed += walk(day, p, at('sink'));
          elapsed += Math.ceil(buyIn(w) / platePay(day)) * SCRUBS * (0.18 + luck() * (weak ? 0.24 : 0.12));
          if (elapsed < DAY) cash = Math.ceil(buyIn(w) / platePay(day)) * platePay(day);
        } else {
          elapsed += walk(day, p, at('cups'));
          cupsTaken = true;
          played.add('cups');
          for (let i = 0; cash < buyIn(w) && elapsed < DAY; i++) {
            elapsed += SHOW + LIFT + luck() * (weak ? 4 : 1);
            for (let j = 0; j < swaps(i); j++) elapsed += speed(i, j);
            if (elapsed < DAY) cash += prize(buyIn(w), cash, luck() < (weak ? 1 / 3 : 0.82));
          }
        }
        visit[p.id].free = elapsed;
        return { elapsed, cash, p };
      }).filter((a) => a !== undefined).sort((a, b) => a.elapsed - b.elapsed);
      for (let time = 8; time <= DAY; time += 8) {
        while (work.length && work[0].elapsed <= time && work[0].elapsed < DAY) {
          const { p, cash, elapsed } = work.shift()!;
          w.clock = start + elapsed;
          p.cash = cash;
          g.act(p.id, { k: 'leave' });
          if (!p.out) returns++;
        }
        if (time === DAY) break;
        w.clock = start + time;
        w.golden = time >= gold && time < gold + GOLDEN ? start + gold + GOLDEN : 0;
        w.tonight.spot = spot[Math.floor(time / 30)];
        for (const r of w.regulars ?? []) r.at = available[pick(available.length, luck)];
        rivals(g);
        let pushed = false;
        for (const p of w.players) {
          if (p.out || !p.cash) continue;
          const bold = style(p.id) === 1, weak = style(p.id) === 2;
          const missing = due(w) - p.cash;
          if (missing <= 0 && (!bold || p.cash > due(w) * 1.5 || time > DAY * 0.75)) continue;
          if (weak && luck() < 0.48) continue;
          const v = visit[p.id];
          if (v.free > time) continue;
          let s = v.pending || (v.table >= 0 && luck() < 0.55) ? v.table :
            luck() < (weak ? 0.1 : 0.42) ? w.tonight.spot : available[pick(available.length, luck)];
          if ((PLACES[s].kind === 'pusher' && (pushed || p.cash < COIN)) || (PLACES[s].kind === 'liars' && p.cash < ANTE)) s = at('wheel');
          if (s !== v.table) {
            const from = v.table < 0 ? p : PLACES[v.table].seats[0];
            v.free = Math.max(time - 8, v.free) + walk(day, from, s);
            v.table = s;
            v.pending = true;
          }
          if (v.free + 4 > time) continue;
          const kind = PLACES[s].kind;
          v.free = time;
          v.pending = false;
          played.add(kind);
          pushed ||= kind === 'pusher';
          const goal = missing > 0 && DAY - time <= 60 ? missing : Math.floor(p.cash * (bold ? 0.34 : weak ? 0.23 : 0.11));
          const amt = kind === 'liars' ? ANTE : kind === 'pusher' ? COIN : Math.min(p.cash, limit(w), Math.max(5, goal));
          const pay = Math.floor(amt * round(s, luck, bold, amt, lanes) + 1e-6);
          const total = bySeat.get(s)!;
          total.rounds++;
          total.wins += Number(pay > amt);
          total.staked += amt;
          total.paid += pay;
          p.cash -= amt;
          payRound(w, s, [{ s, bet: { p: p.id, amt, pay, pick: 0 } }]);
        }
      }
      const competing = standings(w).filter((q) => !q.out);
      const short = competing.filter((q) => q.cash < due(w));
      out[day - 1] += Number(short.length > 0);
      counts[day - 1] += short.length;
      humans[day - 1] += short.filter((p) => p.p >= 0).length;
      later ||= day > 1 && short.length > 0;
      for (const p of w.players) {
        if (day === 1 && style(p.id) === 0) { careful++; safe += Number(p.cash >= due(w)); }
        if (choice[p.id] >= 0) {
          choices[choice[p.id]][0]++;
          choices[choice[p.id]][1] += Number(p.cash >= due(w));
        }
        if (!p.out && p.cash < due(w)) {
          evictions++;
          if (day < DAYS && !p.returned) tickets++;
        }
        if (!Number.isSafeInteger(p.cash) || p.cash < 0) throw Error('Bad purse');
      }
      advance(); g.step();
      if (w.dragging) advance();
      const alive = standings(w).filter((s) => !s.out);
      if (w.phase === 'over') {
        empty++;
        if (day < DAYS) early++;
        break;
      }
      if (day === DAYS) {
        const leader = alive[0]?.worth !== alive[1]?.worth ? alive[0]?.p : undefined;
        if (leader !== undefined) leaders++;
        // In any order. Of the last two, the second to choose may have to take another colour.
        const order = w.players.filter((p) => !p.out).map((p) => ({ p, at: luck() })).sort((a, b) => a.at - b.at);
        for (const { p } of order) {
          const amt = Math.max(least(p.cash), Math.floor(p.cash * [0.2, 0.8, 0.5][style(p.id)])), first = pick(3, luck);
          for (let i = 0; i < 3 && !w.final!.bets[p.id]; i++) g.act(p.id, { k: 'final', amt, pick: (first + i) % 3 });
        }
        advance(); advance();
        const winners = standings(w).filter((s) => !s.out);
        if (!winners.length) empty++;
        if (leader !== undefined && winners[0]?.p === leader && winners[0].worth !== winners[1]?.worth) held++;
        if (leader !== undefined && alive.length > 1 && winners[0]?.p === alive[alive.length - 1].p) last++;
      } else {
        for (const p of w.players) if (!p.out) g.act(p.id, { k: 'perk', perk: perks[pick(3, luck)] });
        advance();
      }
    }
    if (w.phase !== 'over') throw Error('Evening did not finish');
    for (const k of Object.keys(used)) used[k] += Number(played.has(k));
    seconds += w.clock;
    any += Number(later);
  }
  const pct = (a: number, b = n) => +(100 * a / b).toFixed(1);
  return { size, later: pct(any), safe: pct(safe, careful), eviction: out.map((a) => pct(a)), returned: pct(returns, tickets),
    allOuts: pct(returns, evictions), held: pct(held, leaders), last: pct(last, leaders), empty: pct(empty), early: pct(early), seconds: Math.round(seconds / n),
    meanOut: counts.map((c) => +(c / n).toFixed(2)), peopleOut: humans.map((c) => +(c / n).toFixed(2)),
    walking: +(walking / n / size).toFixed(1), longest: +longest.toFixed(1), tables: totals.map(({ kind, rounds, wins, staked, paid }) => ({ kind, use: pct(used[kind]), rounds,
      wins: pct(wins, rounds), returned: pct(paid, staked) })), cups: pct(used.cups),
    perks: choices.map(([a, b]) => pct(b, a)) };
}

it.runIf(runs > 0)('surveys careful, bold and weak play through the last spin', () => {
  for (const size of [1, 2, 4, 6, 8]) {
    const report = survey(size, runs);
    console.log(JSON.stringify(report));
    expect(report.seconds).toBeLessThan(900);
    expect(report.longest).toBeLessThan(30);
  }
}, 240000);
it('leaves the evening open until the last spin', () => {
  for (const size of [2, 4, 6, 8]) {
    const { held, last } = survey(size, 400);
    // The best purse stays the best place to be. Even the smallest can still win.
    expect(held, `leader of ${size}`).toBeGreaterThan(42);
    expect(held, `leader of ${size}`).toBeLessThan(63);
    expect(last, `last of ${size}`).toBeGreaterThan(8);
  }
});
it('replays the same evening and final spin', () => {
  expect(survey(4, 8)).toEqual(survey(4, 8));
});

it('reaches every new game from each spawn with the opening ropes in place', () => {
  for (const [kind, day] of [['pusher', 1], ['cups', 2], ['liars', 4]] as const) {
    for (let id = 0; id < 8; id++) expect(travel(day, arrival(id, kind === 'cups'), at(kind))).toBeLessThan(30);
  }
});
