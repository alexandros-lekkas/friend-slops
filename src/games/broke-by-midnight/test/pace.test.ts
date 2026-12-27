import { afterEach, expect, it, vi } from 'vitest';
import { pace } from '../render/pace';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('gives back the pending timer and picture when a visit ends', async () => {
  vi.useFakeTimers();
  const frames = new Map<number, FrameRequestCallback>();
  let next = 0;
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => (frames.set(++next, f), next));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  for (const afterFirst of [false, true]) {
    const visit = new AbortController();
    const measured = pace(visit.signal);
    if (afterFirst) {
      const [id, frame] = [...frames][0]; frames.delete(id); frame(10);
    }
    expect(frames.size).toBe(1);
    expect(vi.getTimerCount()).toBe(1);
    visit.abort();
    expect(await measured).toBe(0);
    expect(frames.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  }
});

it('gives back the picture if no second picture arrives', async () => {
  vi.useFakeTimers();
  const frames = new Map<number, FrameRequestCallback>();
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => (frames.set(1, f), 1));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  const measured = pace(new AbortController().signal);
  await vi.advanceTimersByTimeAsync(3000);
  expect(await measured).toBe(0);
  expect(frames.size).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
});
