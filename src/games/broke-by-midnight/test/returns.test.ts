import { expect, it } from 'vitest';
import { count, jackPay } from '../games/blackjack/rules';
import { crapsWin } from '../games/craps/rules';
import { hiLoTimes } from '../games/hilo/rules';
import { HORSES, winningHorse } from '../games/horses/rules';
import { BOMBS, TILES, minesPay } from '../games/mines/rules';
import { BINS, ROWS, binOf } from '../games/plinko/rules';
import { bursts, rocketAt } from '../games/rocket/rules';
import { RED, roulettePay } from '../games/roulette/rules';
import { slotsPay } from '../games/slots/rules';
import { card, pick } from '../games/types';
import { MONEY_WHEEL, moneyWheelPay } from '../games/wheel/rules';
import { TICK } from '../sim/move';
import { payRound } from '../sim/settle';
import { chips, type Perk } from '../sim/evening';
import { at, dice, started } from './helpers';

// Flat $100 bets away from the light. The short tests check individual rules and exact odds.
it.runIf(import.meta.env.MODE === 'long')('compares base returns to the light and morning choices on the same deals', () => {
  const luck = dice(842), rounds = 1_000_000;
  const paid: Record<string, number> = {};
  // Each repeat is one ten-bet visit on night three. Compare the same outcomes
  // with continuous light and the three single-use choices, including the cap.
  const visits = 100_000, s = at('wheel');
  const reports = new Map<string, { total: number; w: ReturnType<typeof started>['world']; perk?: Perk }[]>();
  let i = 0;
  const pay = (name: string, multiple: number) => {
    const value = Math.floor(100 * multiple + 1e-6);
    paid[name] = (paid[name] ?? 0) + value;
    if (i >= visits) return;
    if (!reports.has(name)) reports.set(name, ([undefined, 'chips', 'refund', 'double'] as const).map((perk) => {
      const w = started().world;
      w.day = 3;
      w.tonight.spot = s;
      return { w, total: 0, perk };
    }));
    for (const report of reports.get(name)!) {
      const p = report.w.players[0];
      if (i % 10 === 0) {
        p.lit = 0;
        p.perk = report.perk;
        if (p.perk === 'chips') report.total += chips(3);
      }
      const before = p.cash;
      payRound(report.w, s, [{ s, bet: { p: 0, amt: 100, pick: 0, pay: value } }]);
      report.total += p.cash - before;
    }
  };
  const height = rocketAt(Math.ceil(Math.log(2) / 0.15 / TICK) * TICK);
  for (i = 0; i < rounds; i++) {
    pay('slots', slotsPay([pick(6, luck), pick(6, luck), pick(6, luck)]));
    pay('plinko', BINS[binOf(pick(2 ** ROWS, luck))]);
    pay('roulette', roulettePay(RED, pick(37, luck)));
    pay('wheel', moneyWheelPay(0, pick(MONEY_WHEEL.length, luck)));
    const winner = winningHorse(luck);
    HORSES.forEach((h, j) => pay(h.name, j === winner ? h.pay : 0));
    const up = 2 + pick(11, luck);
    pay('hi-lo', hiLoTimes(100, Number(up > 7), up, 1 + pick(13, luck)));
    // Survival over successive ticks is the product of the height ratios.
    pay('rocket', bursts(1, height, luck) ? 0 : Math.floor(height * 100) / 100);
    let opened = 0;
    while (opened < 3 && luck() >= BOMBS / (TILES - opened)) opened++;
    pay('mines', opened === 3 ? minesPay(opened) : 0);
    const hand = [card(luck), card(luck)], dealer = [card(luck)];
    while (count(hand) < 17) hand.push(card(luck));
    while (count(dealer) < 17) dealer.push(card(luck));
    pay('blackjack', jackPay(hand, dealer));
    for (let point = 0; ; ) {
      const sum = 2 + pick(6, luck) + pick(6, luck), win = crapsWin(point, sum);
      if (win === undefined) { point ||= sum; continue; }
      pay('pass', win ? 2 : 0);
      pay('don’t pass', win ? 0 : !point && sum === 12 ? 1 : 2);
      break;
    }
  }
  for (const [name, total] of Object.entries(paid)) {
    const pct = total / rounds;
    console.log(name, 'base / lit / lit+chips / lit+refund / lit+double', pct.toFixed(2), ...reports.get(name)!.map((r) => (r.total / visits).toFixed(2)));
    expect(pct, name).toBeGreaterThan(90);
    expect(pct, name).toBeLessThan(110);
  }
});
