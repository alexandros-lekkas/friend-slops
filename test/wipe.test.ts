/** The round wipe at a gate: still a wipe when motion is reduced, only without the wait. */
import { afterEach, expect, it, vi } from 'vitest';

function page(reduce: boolean) {
  const body = { append() {} };
  vi.stubGlobal('document', {
    body,
    createElement: () => ({
      id: '', hidden: true, className: '',
      style: { setProperty() {} },
      offsetWidth: 0,
    }),
  });
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduce && String(q).includes('prefers-reduced-motion'), media: q, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('window', { setTimeout: (...a: Parameters<typeof setTimeout>) => setTimeout(...a) });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetModules();
});

it('closes at once when motion is reduced, and still shuts the picture', async () => {
  page(true);
  vi.useFakeTimers();
  const { Wipe } = await import('../src/plaza/wipe');
  const wipe = new Wipe();
  let behind = false;
  wipe.close('#e0762a', () => { behind = true; });
  expect(wipe.busy).toBe(true);
  vi.advanceTimersByTime(0);
  expect(behind).toBe(true);
  expect(wipe.shut).toBe(true);
});

it('waits for the hole to close when motion is allowed', async () => {
  page(false);
  vi.useFakeTimers();
  const { Wipe } = await import('../src/plaza/wipe');
  const wipe = new Wipe();
  let behind = false;
  wipe.close('#e0762a', () => { behind = true; });
  vi.advanceTimersByTime(200);
  expect(behind).toBe(false);
  vi.advanceTimersByTime(200);
  expect(behind).toBe(true);
});
