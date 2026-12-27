import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { World } from '../sim/world';
import { at, started } from './helpers';

const { screen, nodes, node } = vi.hoisted(() => {
  const node = () => ({
    hidden: false, style: {}, offsetWidth: 40, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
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
vi.mock('../render/view', () => ({ View: class { frame() {} } }));
vi.mock('../ui/hud', () => ({ Hud: class { panels = {}; } }));
vi.mock('../ui/results', () => ({ Results: class { hide() {} } }));
vi.mock('../games/leave', () => ({}));
vi.mock('../party/input', () => ({ Controls: class { touch = true; unlock() {} } }));
vi.mock('../../../render/quality', () => ({ PLAIN: true }));

import enter from '../entrance';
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

const casino = () => enter({ tuning: () => false, room: () => ({ who: [], hosting: false }) } as never) as any;

it('does not press a focused chip underneath the pause menu', () => {
  const game = casino(), chip = node(), resume = node();
  screen.getElementById('pause').hidden = false;
  screen.activeElement = chip;
  screen.querySelectorAll.mockImplementation((selector: string) => selector.includes('#pause') ? [resume] : [chip, resume]);
  game.controls.onKey!('PadA');
  expect(chip.click).not.toHaveBeenCalled();
  expect(resume.click).toHaveBeenCalledOnce();
});

it('can cancel a pending first snapshot using the touch button', () => {
  const game = casino(), end = vi.fn();
  game.match = { end } as never;
  game.lobby(0.016, 0);
  const back = screen.getElementById('back');
  expect(back.hidden).toBe(false);
  back.onclick!();
  expect(end).toHaveBeenCalledOnce();
});
