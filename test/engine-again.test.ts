/** On a page the physics engine is asked for late. A lost line then must not spoil every match until the page is loaded again. */
import { afterEach, expect, it, vi } from 'vitest';

let tries = 0;
vi.mock('@dimforge/rapier3d-compat', () => ({ default: { init: async () => { if (!tries++) throw new Error('no line'); } } }));
afterEach(() => void vi.unstubAllGlobals());

it('the engine can be asked for again', async () => {
  vi.stubGlobal('self', globalThis);
  vi.stubGlobal('location', { pathname: '/' });
  // test/ready.ts has one already.
  vi.resetModules();
  tries = 0;
  const { engine, physicsHere } = await import('../src/sim/physics');
  expect(tries).toBe(0);
  await expect(engine()).rejects.toThrow('no line');
  expect(physicsHere()).toBe(false);
  await engine();
  expect(physicsHere()).toBe(true);
  await engine();
  expect(tries).toBe(2);
});
