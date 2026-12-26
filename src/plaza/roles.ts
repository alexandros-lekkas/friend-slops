/** What everybody would like to be in the next match, chosen in the room behind the gate. It is a wish: only one can hunt. */
export type Wish = 'survivor' | 'killer';
export const cleanWish = (raw: unknown): Wish | undefined => (raw === 'survivor' || raw === 'killer' ? raw : undefined);

/** Who hunts, by place. `bot`: a computer player sits there. Nothing when nobody asked for anything: then the game decides, as always. */
export function hunterOf(seats: readonly { wish?: Wish; bot: boolean }[], chance: () => number): number | undefined {
  if (!seats.some((s) => s.wish)) return undefined;
  const places = (fits: (s: { wish?: Wish; bot: boolean }) => boolean) => seats.flatMap((s, i) => (fits(s) ? [i] : []));
  const wants = places((s) => s.wish === 'killer');
  const pool = wants.length ? wants : places((s) => !s.wish);
  return pool.length ? pool[Math.min(pool.length - 1, Math.floor(chance() * pool.length))] : undefined;
}
