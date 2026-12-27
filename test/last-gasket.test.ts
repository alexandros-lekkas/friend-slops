import { expect, it } from 'vitest';
import { docked, makeRules, stations } from '../src/games/last-gasket/rules';
import { HostSession } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';

function crew(size: number) {
  let seed = 43;
  const rules = makeRules(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  });
  const game = rules.create();
  for (let i = 0; i < size; i++) game.join('Crew ' + (i + 1), i);
  rules.start!(game);
  return { rules, game, w: game.world };
}

it.each([1, 2, 8])('docks a boat with %i human crew', (size) => {
  const { rules, game, w } = crew(size);
  const events = new Set<string>();
  while (!rules.over(w)) {
    const turn = size === 1 ? w.state.call : w.state.plan?.turns[Math.floor(w.clock / 14)];
    if (turn !== undefined) game.act!(0, { control: turn === -1 ? 'port' : turn === 1 ? 'starboard' : 'use' });
    for (let i = 1; i < size; i++) game.act!(i, { control: 'use' });
    game.step();
    for (const event of game.events.splice(0)) events.add(event);
  }
  expect(docked(w)).toBe(true);
  expect(w.clock).toBeGreaterThan(85);
  expect(events).toContain('burst');
  expect(events).toContain('squid');
  expect(events).toContain('pump');
});

it('lets a guest clear the glass through the host session', () => {
  const { rules, game, w } = crew(2);
  const host = new HostSession(rules, 0, () => {}, game);
  host.add('scope', 1);
  w.state.squid = 3;
  host.actFrom('scope', { control: 'use' });
  expect(w.state.squid).toBe(2);
});

it('floods an unattended boat and slows walking through water', () => {
  const { rules, game, w } = crew(8);
  const dry = structuredClone(w.players[0]), wet = structuredClone(dry);
  const input = { ...idleInput(dry.yaw), mz: 1 };
  for (let i = 0; i < 20; i++) rules.predict!(dry, dry, input, 0, w);
  w.state.water = 0.82;
  for (let i = 0; i < 20; i++) rules.predict!(wet, wet, input, 0, w);
  expect(wet.z).toBeLessThan(dry.z);
  w.state.water = 0.07;
  while (!rules.over(w)) game.step();
  expect(w.state.water).toBe(1);
  expect(docked(w)).toBe(false);
});

it('keeps the route off guest snapshots and restores play after migration', () => {
  const { rules, game, w } = crew(2);
  for (let i = 0; i < 200; i++) game.step();
  const helm = rules.visible!(w, 'state', 0) as typeof w.state;
  const scope = rules.visible!(w, 'state', 1) as typeof w.state;
  expect(helm.plan).toBeUndefined();
  expect(scope.plan).toBeUndefined();
  expect(helm.report).toMatch(/^Helm/);
  expect(scope.report).toMatch(/^Scope/);
  const recovered = rules.load!(structuredClone({ ...w, state: scope }), undefined);
  expect(recovered.world.players[1].x).toBe(stations[1].x);
  expect(recovered.world.state.plan).toBeDefined();
  recovered.step();
  expect(recovered.world.state.distance).toBeGreaterThan(w.state.distance);
});
