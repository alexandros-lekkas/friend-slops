import { expect, it } from 'vitest';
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
import { Game } from '../sim/game';
import { PLACES } from '../sim/room';
import { rivals } from '../sim/rivals';
import { payRound } from '../sim/settle';
import { SPOTS } from '../sim/tonight';
import { at, dice } from './helpers';

// VITE_EVENINGS=3000 npx vitest run src/games/broke-by-midnight/test/survey.test.ts
// Skip walking and animation. Play a decision every eight seconds with the real payouts,
// settlement, morning, collection, regulars' bets and shared spin. Seats are uncontested.
const runs = Number(import.meta.env.VITE_EVENINGS);
const games = ['wheel', 'slots', 'hilo', 'plinko', 'blackjack', 'roulette', 'craps', 'horses', 'rocket', 'mines'].map(at);
const perks: Perk[] = ['chips', 'refund', 'double'];
function round(s: number, luck: Luck, bold: boolean, amt: number) {
  switch (PLACES[s].kind) {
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
  const out = Array<number>(DAYS).fill(0);
  let early = 0, any = 0, careful = 0, safe = 0, tickets = 0, returns = 0, evictions = 0, held = 0, leaders = 0, empty = 0, seconds = 0;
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
    let third: number | undefined, later = false;
    // Jump to a phase boundary between regulars' pathfinding ticks.
    const advance = () => { w.clock = Math.ceil(w.until * 5) / 5 + 0.03; g.step(); };
    for (let day = 1; day <= DAYS; day++) {
      const start = w.clock;
      const available = games.filter((s) => mayPlay(w, {}, PLACES[s]));
      const spots = available.filter((s) => SPOTS.includes(s));
      const spot = Array.from({ length: 5 }, () => spots[pick(spots.length, luck)]);
      const gold = DAY * (0.25 + 0.5 * luck());
      const choice = w.players.map((p) => p.out || day === 1 ? -1 : perks.indexOf(p.perk ?? 'chips'));
      const work = w.players.map((p) => {
        if (p.out !== 'alley') return;
        let cash = 0;
        const weak = style(p.id) === 2;
        let elapsed = 4 + luck() * 12;
        // Hold to scrub or follow the cups. Include time to reach the games, drop a plate or miss a shuffle.
        if (luck() < 0.5) {
          elapsed += Math.ceil(buyIn(w) / platePay(day)) * SCRUBS * (0.18 + luck() * (weak ? 0.24 : 0.12));
          if (elapsed < DAY) cash = Math.ceil(buyIn(w) / platePay(day)) * platePay(day);
        } else {
          // Cups pays a ninth for a hit or a twenty-first for a miss (casino-games).
          while (cash < buyIn(w) && elapsed + 8 < DAY) {
            elapsed += 7.67 + luck() * (weak ? 4 : 1);
            const share = luck() < (weak ? 1 / 3 : 0.82) ? 9 : 21;
            cash += Math.min(buyIn(w) - cash, Math.ceil(buyIn(w) / share));
          }
        }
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
        for (const p of w.players) {
          if (p.out || !p.cash) continue;
          const bold = style(p.id) === 1, weak = style(p.id) === 2;
          const missing = due(w) - p.cash;
          if (missing <= 0 && (!bold || p.cash > due(w) * 1.5 || time > DAY * 0.75)) continue;
          if (weak && luck() < 0.48) continue;
          const s = luck() < (weak ? 0.1 : 0.42) ? w.tonight.spot : available[pick(available.length, luck)];
          const goal = missing > 0 && DAY - time <= 60 ? missing : Math.floor(p.cash * (bold ? 0.34 : weak ? 0.23 : 0.11));
          const amt = Math.min(p.cash, limit(w), Math.max(5, goal));
          const pay = Math.floor(amt * round(s, luck, bold, amt) + 1e-6);
          p.cash -= amt;
          payRound(w, s, [{ s, bet: { p: p.id, amt, pay, pick: 0 } }]);
        }
      }
      const competing = standings(w).filter((q) => !q.out);
      const short = competing.filter((q) => q.cash < due(w));
      out[day - 1] += Number(short.length > 0);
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
      if (day === 3 && alive[0] && alive[0].cash !== alive[1]?.cash) { third = alive[0].p; leaders++; }
      if (w.phase === 'over') {
        empty++;
        if (day < DAYS) early++;
        break;
      }
      if (day === DAYS) {
        for (const p of w.players) if (!p.out) g.act(p.id, { k: 'final', amt: Math.floor(p.cash * [0.2, 0.8, 0.5][style(p.id)]), pick: pick(3, luck) });
        advance(); advance();
        const winners = standings(w).filter((s) => !s.out);
        if (!winners.length) empty++;
        if (third !== undefined && winners[0]?.p === third && winners[0].cash !== winners[1]?.cash) held++;
      } else {
        for (const p of w.players) if (!p.out) g.act(p.id, { k: 'perk', perk: perks[pick(3, luck)] });
        advance();
      }
    }
    if (w.phase !== 'over') throw Error('Evening did not finish');
    seconds += w.clock;
    any += Number(later);
  }
  const pct = (a: number, b = n) => +(100 * a / b).toFixed(1);
  return { size, later: pct(any), safe: pct(safe, careful), eviction: out.map((a) => pct(a)), returned: pct(returns, tickets),
    allOuts: pct(returns, evictions), held: pct(held, leaders), empty: pct(empty), early: pct(early), seconds: Math.round(seconds / n),
    perks: choices.map(([a, b]) => pct(b, a)) };
}

it.runIf(runs > 0)('surveys careful, bold and weak play through the last spin', () => {
  for (const size of [1, 2, 4, 8]) {
    const report = survey(size, runs);
    console.log(JSON.stringify(report));
    expect(report.seconds).toBeLessThan(900);
  }
}, 240000);
it('replays the same evening and final spin', () => {
  expect(survey(4, 8)).toEqual(survey(4, 8));
});
