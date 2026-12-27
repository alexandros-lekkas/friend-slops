import type { Table } from '../../sim/world';
import { MONEY_SPIN, MONEY_WHEEL } from './rules';

/** Measure the wheel in wedges. Each peg crosses the pointer halfway between two centres. */
export function travel(t: Pick<Table, 'last' | 'result'>, since: number) {
  const size = MONEY_WHEEL.length, from = t.last?.[0] ?? 0, to = t.result[0] ?? from;
  const total = 5 * size + (to - from + size) % size;
  const left = total * (1 - Math.min(1, Math.max(0, since / MONEY_SPIN))) ** 3;
  return { left, passed: Math.floor(total - left + 0.5) };
}
