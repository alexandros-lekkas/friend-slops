import { beforeEach, expect, it, vi } from 'vitest';
import type { World } from '../sim/world';

const shown: string[] = [];
const box = { firstChild: undefined as unknown, replaceChildren(e?: unknown) { this.firstChild = e; if (e) shown.push(e as string); } };
vi.mock('./dom', () => ({ $: () => box, el: () => ({}), icon: () => ({}) }));
vi.mock('./panels', () => ({ Panels: class {} }));
vi.mock('./ranks', () => ({ Ranks: class {} }));
const { Line } = await import('./hud');
const news = (text: string) => text as unknown as HTMLElement, w = {} as World;

beforeEach(() => { shown.length = 0; box.firstChild = undefined; });

it('shows no news at a table, and afterwards only what still counts, once', () => {
  const line = new Line();
  line.hush(true, w);
  line.say(news('counts'), false, () => true);
  line.say(news('over'), false, () => false);
  line.say(news('gone'));
  expect(shown).toEqual([]);
  line.hush(false, w);
  expect(shown).toEqual(['counts']);
  line.hush(true, w);
  line.hush(false, w);
  expect(shown).toEqual(['counts']);
});

it('shows my own result where the table has no place for it', () => {
  const line = new Line();
  line.hush(true, w);
  line.say(news('+$5'), true, undefined, true);
  expect(shown).toEqual(['+$5']);
});

it('starts a night without the news of the last one', () => {
  const line = new Line();
  line.hush(true, w);
  line.say(news('old'), false, () => true);
  line.forget();
  line.hush(false, w);
  expect(shown).toEqual([]);
});
