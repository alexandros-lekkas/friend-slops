import { pick, type TableRules } from '../types';

export const MONEY_PRIZES = [2, 4, 6, 12] as const;
export const MONEY_WHEEL = [0, 1, 0, 2, 0, 1, 0, 3, 0, 1, 0, 2];
export const MONEY_COLORS = [0x24674f, 0x87373d, 0x3d5575, 0xbc7b2b];
export const MONEY_SPIN = 4;
export const moneyWheelPay = (choice: number, segment: number) => MONEY_WHEEL[segment] === choice ? MONEY_PRIZES[choice] : 0;

export const rules: TableRules = {
  maxPick: MONEY_PRIZES.length - 1, multiple: true, count: [8, 4],
  start(g, t, s) {
    t.result = [pick(MONEY_WHEEL.length, g.luck)];
    g.go(t, 'run', MONEY_SPIN);
    g.events.push({ k: 'spin', s, p: t.bets[0].p });
  },
  step(g, t, s) {
    if (g.world.clock < t.until) return;
    t.last = t.result;
    for (const b of t.bets) g.settle(s, b, moneyWheelPay(b.pick, t.result[0]));
    g.go(t, 'done', 3);
  },
};
