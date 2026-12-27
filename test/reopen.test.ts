import { expect, it, vi } from 'vitest';
import page from '../index.html?raw';

const code = page.match(/<script>\s*(\/\/ Until the game is up[\s\S]*?)<\/script>/)![1];
/** The page before the game is up, with only what that script touches. */
function start(kept: Record<string, string> = {}) {
  const heard: Record<string, (e: unknown) => void> = {}, note = { textContent: '', appendChild: () => {} }, reload = vi.fn();
  const waits: (() => void)[] = [];
  new Function('document', 'location', 'addEventListener', 'sessionStorage', 'setTimeout', 'window', code)(
    { getElementById: () => ({ ...note, addEventListener: () => {} }), body: { getAttribute: () => null }, createElement: () => ({ noModule: true, addEventListener: () => {} }) },
    { hash: '', reload }, (name: string, f: (e: unknown) => void) => { heard[name] = f; },
    { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v; } },
    (f: () => void, ms: number) => { if (ms < 20000) waits.push(f); }, {});
  return { heard, note, reload, kept, run: () => waits.splice(0).forEach((f) => f()) };
}

it('opens itself again when a file did not come, three times at most', () => {
  const kept = {};
  for (let n = 1; n <= 4; n++) {
    const p = start(kept);
    p.heard.error({ target: { tagName: 'SCRIPT' } });
    p.run();
    expect(p.reload).toHaveBeenCalledTimes(n < 4 ? 1 : 0);
  }
  const p = start();
  p.heard.unhandledrejection({ reason: new TypeError('Failed to fetch dynamically imported module: /assets/x.js') });
  p.run();
  expect(p.reload).toHaveBeenCalledOnce();
});

it('does not open itself again for a fault in the code', () => {
  const p = start();
  p.heard.error({ message: 'x is not a function', target: undefined });
  p.run();
  expect(p.reload).not.toHaveBeenCalled();
});
