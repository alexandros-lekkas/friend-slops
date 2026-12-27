import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (file) => readFileSync(new URL('../src/games/broke-by-midnight/' + file, import.meta.url), 'utf8');
const css = read('settings.css'), bank = read('ui/bank.css'), style = read('ui/style.css');

it('the casino has nothing of the totem on its settings', () => {
  expect(css).not.toContain('url(');
  expect(css).toMatch(/\.board \{[^}]*border-image: none/);
  expect(css).toMatch(/\.key \{[^}]*border-image: none/);
});

it('the house games stand beside the way out of a table, and Walk beside the money', () => {
  expect(bank).toMatch(/:host\(\.seated\) #hud #golden \{ right: 126px/);
  expect(style).toMatch(/#cue-walk \{ left: calc\([^}]*132px\)/);
});
