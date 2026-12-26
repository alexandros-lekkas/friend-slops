/** Nobody who never chose a look stays somebody's twin. */
import { LOOK_IDS, LOOKS } from '../src/people';
import { expect, it } from 'vitest';
import { otherLook } from '../src/twins';

/** Everybody reads the same list at the same moment and changes at once, as in a room, until nobody wants to. */
function settle(looks: number[], chose: boolean[]): number[] {
  for (let round = 0; round < 30; round++) {
    const step = (waited: boolean) => looks.map((l, i) => (chose[i] ? l : otherLook(looks, i, LOOKS, waited) ?? l));
    const next = step(false);
    const last = `${next}` === `${looks}` ? step(true) : next;
    if (`${last}` === `${looks}`) return looks;
    looks = last;
  }
  throw new Error(`never settles: ${looks}`);
}

it('the later one changes, to a look nobody has', () => {
  expect(otherLook([3, 3], 0, LOOKS)).toBe(undefined);
  expect([3, undefined]).not.toContain(otherLook([3, 3], 1, LOOKS));
  expect(otherLook([3, 4], 1, LOOKS)).toBe(undefined);
});

it('whoever chose keeps theirs, also when they came later', () => {
  const [first, chosen] = settle([5, 5], [false, true]);
  expect(chosen).toBe(5);
  expect(first).not.toBe(5);
  expect(settle([2, 2], [true, true])).toEqual([2, 2]);
});

it('with up to eight people, all alike at first, no two are alike in the end', () => {
  for (let n = 2; n <= 8; n++) for (const look of LOOK_IDS) {
    expect(new Set(settle(Array(n).fill(look), Array(n).fill(false))).size, `${n} people with look ${look}`).toBe(n);
  }
});

it('every look taken: nobody changes for ever', () => {
  expect(otherLook([...LOOK_IDS, 0], LOOKS, LOOKS)).toBe(undefined);
});
