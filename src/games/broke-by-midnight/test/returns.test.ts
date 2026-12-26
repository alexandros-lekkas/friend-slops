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
import { dice } from './helpers';

// Flat $100 bets away from the light. The short tests check individual rules and exact odds.
it.runIf(import.meta.env.MODE === 'long')('measures the unlit tables with the same draws every run', () => {
  const luck = dice(842), rounds = 1_000_000;
  const paid: Record<string, number> = {};
  const pay = (name: string, multiple: number) => {
    paid[name] = (paid[name] ?? 0) + Math.floor(100 * multiple + 1e-6);
  };
  const height = rocketAt(Math.ceil(Math.log(2) / 0.15 / TICK) * TICK);
  for (let i = 0; i < rounds; i++) {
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
    console.log(name, pct.toFixed(2) + '%');
    expect(pct, name).toBeGreaterThan(90);
    expect(pct, name).toBeLessThan(110);
  }
});
