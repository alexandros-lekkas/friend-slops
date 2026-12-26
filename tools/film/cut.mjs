// Durations are in half-second beats. Upright gets its own edit.
const takes = [
  ['jump', 4, 4], ['rush', 6, 3], ['gate', 8, 4],
  ['boat', 6, 3], ['mask', 8, 4], ['late', 7, 5],
  ['wait', 7, 3], ['together', 6, 4],
];

export function cut(tall) {
  let at = 0;
  return takes.map(([id, wide, upright]) => {
    const seconds = (tall ? upright : wide) / 2;
    const shot = { id, seconds, at };
    at += seconds;
    return shot;
  });
}
