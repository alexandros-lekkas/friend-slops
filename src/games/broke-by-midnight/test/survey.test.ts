import { expect, it } from 'vitest';
import { DAYS, debt } from '../sim/world';
import { BOLD, CAREFUL, play, type Plan } from './crew';

// Opt in with VITE_EVENINGS=50. Run this file alone to compare the same crews after a change.
const runs = Number(import.meta.env.VITE_EVENINGS);
const styles: Plan[] = [CAREFUL, BOLD, { stake: 0.25, clumsy: true }, { stake: 0 }, { ...CAREFUL, cheats: true }];
it.runIf(runs > 0)('measures how often new crews can pay the shark', () => {
  console.log('Crew, size, all paid all nights %, pooled all nights %, then each night as all/pooled/individual/shortfall/within 10%/stuck (%)');
  for (const mode of ['new', 'stress']) {
    for (let size = 1; size <= 8; size++) {
      const nights = Array.from({ length: DAYS }, () => ({ all: 0, pooled: 0, paid: 0, gap: 0, close: 0, stuck: 0 }));
      let clear = 0, enough = 0;
      for (let i = 0; i < runs; i++) {
        const plans = Array.from({ length: size }, (_, p) => styles[(p + i) % (mode === 'new' ? 3 : styles.length)]);
        const { short, cash, stuck } = play(1000 * size + i + 1, plans, i);
        expect(short).toHaveLength(DAYS);
        expect(cash.flat().every((n) => Number.isSafeInteger(n) && n >= 0)).toBe(true);
        expect(cash.map((bank, d) => bank.filter((n) => n < debt(d + 1)).length)).toEqual(short);
        clear += Number(short.every((n) => !n));
        enough += Number(cash.every((bank, d) => bank.reduce((a, b) => a + b) >= debt(d + 1) * size));
        nights.forEach((night, d) => {
          const owes = debt(d + 1), total = cash[d].reduce((a, b) => a + b);
          night.all += Number(!short[d]);
          night.pooled += Number(total >= owes * size);
          night.paid += 1 - short[d] / size;
          night.close += Number(Math.abs(total / size / owes - 1) <= 0.1);
          night.gap += cash[d].reduce((a, b) => a + Math.max(0, 1 - b / owes), 0) / size;
          night.stuck += stuck[d] / size;
        });
      }
      const pct = (n: number) => +(100 * n / runs).toFixed(1);
      console.log(mode, size, pct(clear), pct(enough), ...nights.map((n) => Object.values(n).map(pct).join('/')));
    }
  }
});
