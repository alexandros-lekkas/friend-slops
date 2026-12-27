import { afterEach, expect, it, vi } from 'vitest';
import './measure';

vi.mock('../src/render/clothes', async () => {
  const { Texture } = await import('three');
  return { clothesOf: () => [new Texture(), undefined] };
});
const { Wardrobe, bodiesReady } = await import('../src/render/bodies');
const { wearing } = await import('../src/render/cast');

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('leaving cancels a download and a retry, releases the costume and lets the next visit start afresh', async () => {
  vi.useFakeTimers();
  const key = wearing('casino', 8);
  const fetch = vi.fn((_url: string, { signal }: RequestInit) => new Promise<Response>((_, reject) => {
    signal!.addEventListener('abort', () => reject(signal!.reason));
  })).mockRejectedValueOnce(new Error('offline'));
  vi.stubGlobal('fetch', fetch);

  const first = new Wardrobe(), actor = first.body(key);
  expect(first.body(key)).toBe(actor);
  const freed = vi.fn();
  for (const resource of [actor.geometry, actor.material, actor.material.map!]) resource.addEventListener('dispose', freed);
  await vi.advanceTimersByTimeAsync(100);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(bodiesReady()).toBe(false);
  first.dispose();
  await vi.advanceTimersByTimeAsync(32_000);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls.every(([, options]) => options.signal!.aborted)).toBe(true);
  expect(freed).toHaveBeenCalledTimes(3);
  expect(bodiesReady()).toBe(true);

  const next = new Wardrobe();
  expect(next.body(key)).not.toBe(actor);
  await vi.advanceTimersByTimeAsync(0);
  expect(fetch).toHaveBeenCalledTimes(4);
  next.dispose();
  await vi.advanceTimersByTimeAsync(0);
  expect(bodiesReady()).toBe(true);
});

it('table shortcuts and the contents of the hall last exactly one visit', async () => {
  const page = new EventTarget(), clear = vi.fn(), remove = vi.fn(), play = vi.fn(() => true);
  const shadow = { replaceChildren: clear, getElementById: () => ({ dataset: { kind: 'poker' } }), querySelector: () => null };
  vi.stubGlobal('document', { createElement: () => ({ attachShadow: () => shadow, remove }), body: { append() {} } });
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
  vi.stubGlobal('HTMLInputElement', class {});
  const { hall, openHall, keys, closeHall } = await import('../src/games/broke-by-midnight/screen');
  for (let i = 1; i <= 10; i++) {
    openHall();
    hall.hidden = false;
    keys('poker', play);
    page.dispatchEvent(new Event('keydown'));
    expect(play).toHaveBeenCalledTimes(i);
    closeHall();
    page.dispatchEvent(new Event('keydown'));
    expect(play).toHaveBeenCalledTimes(i);
  }
  expect(clear).toHaveBeenCalledTimes(10);
  expect(remove).toHaveBeenCalledTimes(10);
});
