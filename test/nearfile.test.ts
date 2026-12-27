/** Somebody stands at a gate whose game does not come: one try and one line at a time, not one for every picture. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Near } from '../src/games/near';

beforeEach(() => void vi.useFakeTimers({ toFake: ['performance', 'setTimeout'] }));
afterEach(() => void vi.useRealTimers());

const stand = async (near: Near<string>, sorry: () => void, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) {
    near.ahead(sorry);
    await vi.advanceTimersByTimeAsync(1000 / 60);
  }
};

it('rests after a file that did not come, and has it once it does', async () => {
  let there = false;
  const load = vi.fn(async () => { if (!there) throw new Error('offline'); return 'casino'; }), sorry = vi.fn();
  const near = new Near(load);
  await stand(near, sorry, 9);
  expect(load).toHaveBeenCalledTimes(3);
  expect(sorry).toHaveBeenCalledTimes(3);
  there = true;
  await stand(near, sorry, 9);
  expect(load).toHaveBeenCalledTimes(4);
  expect(sorry).toHaveBeenCalledTimes(3);
  expect(near.got).toBe('casino');
});

it('going through the gate asks at once, also during the rest', async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue('casino');
  const near = new Near<string>(load);
  await stand(near, () => undefined, 0.1);
  await expect(near.get()).resolves.toBe('casino');
  expect(load).toHaveBeenCalledTimes(2);
});
