import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';

it('writes the race into its frame: Firefox blocks every file of a srcdoc once our worker keeps the page', () => {
  const entrance = readFileSync('src/games/athens-racing/entrance.ts', 'utf8');
  expect(entrance).not.toMatch(/\.srcdoc\s*=/);
  expect(entrance).toContain('inside.write(page)');
});

it('has one cloud picture for every sky, so a game leaves none on the card', async () => {
  const brush = new Proxy({}, { get: () => () => new Proxy({}, { get: () => () => undefined }), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => brush }) });
  const { makeSky } = await import('../src/render/sky');
  const [plaza, game] = [makeSky(), makeSky()].map((sky) => sky.material.uniforms.tile.value);
  expect(game).toBe(plaza);
});

it("keeps the wave off the casino's microphone and menu on a phone", () => {
  const css = readFileSync('src/games/broke-by-midnight/settings.css', 'utf8');
  expect(css).toMatch(/#casino\.touch\.playing\) #gate-wave \{ top: calc/);
  expect(css).toMatch(/#casino\.touch\) #gate-wave \{ right: calc\(max\(16px, env\(safe-area-inset-right\)\) \+ 104px\)/);
});
