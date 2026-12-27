import { expect, it } from 'vitest';
import { raise } from '../src/hud';

it('leaves the buttons for thumbs and the signs of who speaks where they are when the match comes after the plaza', () => {
  const thumbs = { id: 'thumbs' }, signs = { id: 'signs' };
  const hud = {
    childNodes: [thumbs, signs] as unknown[],
    set innerHTML(_: string) { this.childNodes = [{ id: 'chart' }, { id: 'status' }]; },
    append(...more: unknown[]) { this.childNodes.push(...more); },
  };
  raise(hud as unknown as HTMLElement);
  expect(hud.childNodes.map((n) => (n as { id: string }).id)).toEqual(['chart', 'status', 'thumbs', 'signs']);
});
