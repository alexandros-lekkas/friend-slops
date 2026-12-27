import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { World } from '../sim/world';
import { at, started } from './helpers';

const { screen, nodes, node } = vi.hoisted(() => {
  const node = () => ({
    hidden: false, style: {}, offsetWidth: 40, classList: { add() {}, toggle() {}, contains: () => false },
    addEventListener() {}, setAttribute() {}, append() {}, replaceChildren() {}, focus: vi.fn(), click: vi.fn(),
    onclick: undefined as (() => void) | undefined,
  });
  const nodes = new Map<string, ReturnType<typeof node>>();
  const screen = {
    getElementById: (id: string) => nodes.get(id) ?? nodes.set(id, node()).get(id)!,
    querySelectorAll: vi.fn(), activeElement: undefined as ReturnType<typeof node> | undefined,
  };
  return { screen, nodes, node };
});

vi.mock('../screen', () => ({ hall: node(), screen, openHall: () => new AbortController().signal, keys() {} }));
vi.mock('../ui/dom', () => ({ $: screen.getElementById, el: node, button: node, icon: node }));

import { panel } from '../games/roulette/panel';
import { aim } from '../games/roulette/board';

afterEach(() => vi.unstubAllGlobals());

beforeEach(() => {
  nodes.clear();
  screen.activeElement = undefined;
  screen.getElementById('pause').hidden = true;
  vi.stubGlobal('addEventListener', vi.fn());
});

it('can place the very first roulette chip with the D-pad and A', () => {
  const w = started().world, p = w.players[0], view = panel(), act = vi.fn();
  p.at = at('roulette');
  const ui = { act, stakes: node, amount: () => 25, live: [] as ((w: World) => void)[] };
  view.build({ ui, w, p, t: w.tables[p.at], mine: [], body: [], open: true } as never);
  for (const tick of ui.live) tick(w);
  expect(view.pad?.(15)).toBe(true);
  expect(aim.pick).toBeGreaterThanOrEqual(0);
  expect(view.pad?.(0)).toBe(true);
  expect(act).toHaveBeenCalledWith({ k: 'bets', bets: [[aim.pick, 25]] });
  view.clear?.();
  expect(view.pad?.(0)).toBeFalsy();
});
