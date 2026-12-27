import { beforeEach, expect, it, vi } from 'vitest';

const { screen, nodes, node } = vi.hoisted(() => {
  const screen = { activeElement: undefined as unknown };
  const node = (on = false) => {
    const n = { hidden: false, value: '50', min: '0', max: '100', valueAsNumber: 50, style: { setProperty() {} }, textContent: '', buttons: [] as unknown[],
      oninput: undefined as (() => void) | undefined, onchange: undefined as (() => void) | undefined, click: vi.fn(),
      classList: { contains: () => on, toggle() {} }, focus: () => void (screen.activeElement = n), querySelectorAll: () => n.buttons,
      dispatchEvent(e: Event) { n.valueAsNumber = +n.value; (e.type === 'input' ? n.oninput : n.onchange)?.(); } };
    return n;
  };
  return { screen, node, nodes: new Map<string, ReturnType<typeof node>>() };
});
vi.mock('../screen', () => ({ screen }));
vi.mock('../ui/dom', () => ({ $: (id: string) => nodes.get(id) ?? nodes.set(id, node()).get(id)!, el: node, button: node }));

import { Stake } from '../ui/stake';

const pad = (button = -1, x = 0) => ({ axes: [x, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === button })) }) as unknown as Gamepad;
beforeEach(() => { nodes.clear(); screen.activeElement = undefined; });

it('moves the last stake with the cross and the stick, and tells the host once it is let go', () => {
  const act = vi.fn(), stake = new Stake(act), much = nodes.get('much')!;
  const row = [node(), node(true), node()];
  stake.hide();
  nodes.set('prizes', Object.assign(node(), { buttons: row }));
  nodes.set('stake', node());
  (stake as unknown as { pick: number }).pick = 1;
  let now = 0;
  const hold = (p: Gamepad, ms: number) => { for (const end = now + ms; now < end; now += 16) stake.gamepad(p, now); };
  hold(pad(), 32);
  hold(pad(15), 50);
  expect(much.value).toBe('55');
  expect(act).not.toHaveBeenCalled();
  hold(pad(), 32);
  expect(act.mock.calls).toEqual([[{ k: 'final', pick: 1, amt: 55 }]]);
  hold(pad(-1, -1), 1000);
  expect(+much.value).toBeLessThan(30);
  hold(pad(), 32);
  // Down goes to the prize that is chosen, and A presses it. A on the slider bets nothing.
  hold(pad(0), 32);
  expect(row.every((b) => !b.click.mock.calls.length)).toBe(true);
  hold(pad(12), 32); hold(pad(13), 32);
  expect(screen.activeElement).toBe(row[1]);
  hold(pad(15), 32); hold(pad(), 32); hold(pad(0), 200);
  expect(row[2].click).toHaveBeenCalledOnce();
});
