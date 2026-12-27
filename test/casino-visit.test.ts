import { afterEach, expect, it, vi } from 'vitest';
import './measure';

vi.mock('../src/render/clothes', async () => {
  const { Texture } = await import('three');
  return { clothesOf: () => [new Texture(), undefined] };
});
const { Wardrobe, bodiesReady } = await import('../src/render/bodies');
const { wearing, PEOPLE } = await import('../src/render/cast');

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
  vi.stubGlobal('document', { createElement: () => ({ dataset: {}, toggleAttribute() {}, attachShadow: () => shadow, remove }), body: { append() {} } });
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

it('drops baked shader programs even on a finish the plaza will use again', async () => {
  const { bakedLight } = await import('../src/render/baked');
  const { GRID, MOST } = await import('../src/games/broke-by-midnight/render/lamps');
  const { Mesh, MeshStandardMaterial, Scene } = await import('three');
  const fetch = vi.fn().mockRejectedValue(new Error('offline'));
  vi.stubGlobal('fetch', fetch);
  const scene = new Scene(), finish = new MeshStandardMaterial();
  scene.add(new Mesh(undefined, finish), new Mesh(undefined, finish));
  const freed = vi.fn(), original = finish.onBeforeCompile, key = finish.customProgramCacheKey();
  finish.addEventListener('dispose', freed);
  for (let i = 1; i <= 10; i++) {
    const room = bakedLight({ air: 'air', floor: 'floor', grid: GRID, most: MOST, levels: [1, 1, 1, 1] });
    room.apply(scene);
    room.apply(scene);
    expect(finish.customProgramCacheKey()).not.toBe(key);
    room.leave();
    expect(freed).toHaveBeenCalledTimes(i);
    expect(finish.customProgramCacheKey()).toBe(key);
    expect(finish.onBeforeCompile).toBe(original);
  }
});

it('releases all head moulds once each wardrobe has dressed its own cast', () => {
  const page = new Wardrobe(['plaza', 'island']), hall = new Wardrobe(['casino', 'guest', 'staff']);
  vi.stubGlobal('fetch', vi.fn((_url: string, { signal }: RequestInit) => new Promise<Response>((_, reject) => {
    signal!.addEventListener('abort', () => reject(signal!.reason));
  })));
  try {
    for (let i = 0; i < PEOPLE.length; i++) {
      const plaza = page.body(wearing('plaza', i));
      // Both names use the same cut. A second head will never be requested.
      expect(page['pieces'].has('person' + i)).toBe(false);
      expect(page.body(wearing('island', i)).geometry).toBe(plaza.geometry);
      hall.body(wearing('casino', i));
    }
    expect([...page['pieces'].keys()]).toEqual([]);
    expect([...hall['pieces'].keys()].filter(key => key.startsWith('person'))).toEqual([]);
  } finally { page.dispose(); hall.dispose(); }
});
