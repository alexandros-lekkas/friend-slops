export const LADDER = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000];

/**
 * Four stakes that suit what I can put down. None is ever above it, so what I press is what I bet.
 * The one I chose stays as long as it fits, and never grows by itself. `most` is my cash, or the table's limit if that is less.
 */
export function chips(most: number, stake: number): { row: number[]; stake: number } {
  if (most < 5) return { row: most > 0 ? [most] : [], stake: Math.max(0, most) };
  const top = Math.max(3, LADDER.findLastIndex((n) => n <= most * 0.4));
  const row = LADDER.slice(top - 3, top + 1).filter((n) => n <= most);
  if (stake < 5 || stake > most) stake = row.findLast((n) => n <= Math.min(stake, Math.max(5, stake > most ? most : most * 0.1))) ?? row[0];
  if (!row.includes(stake)) row[stake < row[0] ? 0 : row.length - 1] = stake;
  return { row, stake };
}
