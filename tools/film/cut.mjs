// Durations are in half-second beats. Upright gets its own edit.
const takes = [
  ['jump', 5, 4],
  ['gate', 8, 5],
  ['mask', 8, 4],
  ['late', 7, 6],
  ['boat', 6, 3],
  ['wait', 7, 3],
  ['together', 9, 5],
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
