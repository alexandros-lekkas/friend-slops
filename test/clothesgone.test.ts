/** Clothes that were given back never go to the graphics card again: three.js holds the last ones it drew a shadow of. */
import { expect, it, vi } from 'vitest';
import type { Outfit } from '../src/render/outfits';

it('gives them back for good, painted before or after', async () => {
  let worker!: { onmessage(e: { data: unknown }): void };
  vi.stubGlobal('Worker', class { constructor() { worker = this as never; } postMessage() {} });
  const { clothesOf } = await import('../src/render/clothes');
  const outfit = { paint: () => undefined, eyes: {} } as unknown as Outfit;
  const picture = () => ({ width: 2, height: 1, data: new Uint8ClampedArray(8) });

  const [worn, painted] = clothesOf('worn', outfit);
  worker.onmessage({ data: { key: 'worn', picture: picture() } });
  await painted;
  expect(worn!.version).toBeGreaterThan(0);
  worn!.dispose();
  expect(worn!.version).toBe(0);

  const [early, late] = clothesOf('early', outfit);
  early!.dispose();
  worker.onmessage({ data: { key: 'early', picture: picture() } });
  await late;
  expect(early!.version).toBe(0);
  vi.unstubAllGlobals();
});
