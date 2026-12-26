import { expect, it } from 'vitest';
import { chips } from '../ui/stakes';

it('keeps the chosen stake while there is more to bet', () => {
  for (const most of [260, 1000, 5000, 80_000]) {
    const { row, stake } = chips(most, 100);
    expect(stake).toBe(100);
    expect(row).toContain(100);
    expect(row).toHaveLength(4);
  }
});
it('never offers or lights a stake above what can be put down, and never raises it', () => {
  for (let most = 1; most < 3000; most += 7) for (const before of [5, 25, 100, 250, 2500]) {
    const { row, stake } = chips(most, before);
    expect(Math.max(...row)).toBeLessThanOrEqual(most);
    expect(row).toContain(stake);
    if (before <= most && most >= 5) expect(stake).toBe(before);
    else expect(stake).toBeLessThanOrEqual(before);
    expect(new Set(row).size).toBe(row.length);
    expect([...row].sort((a, b) => a - b)).toEqual(row);
  }
});
it('has nothing to offer once the limit is reached', () => expect(chips(0, 25)).toEqual({ row: [], stake: 0 }));
