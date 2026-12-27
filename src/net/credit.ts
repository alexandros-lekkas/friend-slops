/** Only elapsed host time pays for input, even when a whole queue arrives at once. */
export function accrue(remote: { credit: number; paid: number }, tickMs: number, limit: number): void {
  const now = performance.now();
  remote.credit = Math.min(remote.credit + (now - remote.paid) / tickMs, limit);
  remote.paid = now;
}
