import { expect, it } from 'vitest';
import { HELM, LEG, PIPES, REEFS, SCOPE, ahead, docked, makeRules, nearby, stations, strain, wanted, type Action, type Turn } from '../src/games/last-gasket/rules';
import { HostSession } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';

const toward = (turn: Turn): Action => ({ control: turn < 0 ? 'port' : turn > 0 ? 'starboard' : 'use' });
function crew(size: number, start = true) {
  let seed = 43;
  const rules = makeRules(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  });
  const game = rules.create();
  for (let i = 0; i < size; i++) game.join('Crew ' + (i + 1), i);
  if (start) rules.start!(game);
  return { rules, game, w: game.world, s: game.world.state };
}
type Crew = ReturnType<typeof crew>;
const stand = ({ w }: Crew, seat: number, at: number) => Object.assign(w.players[seat], { ...stations[at], y: 0, vx: 0, vz: 0 });
/** Until the boat is before its next reef. */
function reach(c: Crew) {
  const { passed } = c.s;
  while (c.s.passed === passed && !c.s.fate) c.game.step();
}

it('brings one friend home who steers as the bot at the scope rings', () => {
  const { rules, game, w, s } = crew(1), seen = new Set<string>();
  while (!rules.over(w)) {
    if (s.call !== undefined && s.call !== s.wheel) game.act(0, toward(s.call));
    game.step();
    for (const { k } of game.events.splice(0)) seen.add(k);
  }
  expect(docked(w)).toBe(true);
  expect(w.clock).toBeGreaterThan(80);
  expect(w.clock).toBeLessThan(180);
  for (const k of ['burst', 'sealed', 'ring', 'wheel', 'stroke', 'pass', 'home']) expect(seen).toContain(k);
});

it('sinks with somebody at the helm who does nothing', () => {
  const { rules, game, w, s } = crew(1);
  while (!rules.over(w)) game.step();
  expect(s.fate).toBe('sunk');
  expect(s.bumps).toBeGreaterThan(1);
});

it('shows the reefs only at the scope and the straining pipe only at the helm', () => {
  const c = crew(2), { rules, game, w } = c;
  while (!strain(w, 0)) game.step();
  const helm = rules.visible!(w, 'state', 0) as typeof w.state, scope = rules.visible!(w, 'state', 1) as typeof w.state;
  expect(helm.plan ?? scope.plan).toBeUndefined();
  expect(helm.ahead).toBeUndefined();
  expect(helm.strain!.pipe).toBeLessThan(4);
  expect(scope.strain).toBeUndefined();
  expect(scope.ahead![0]).toEqual({ turn: w.state.plan!.reefs[0], at: LEG });
  stand(c, 0, SCOPE);
  expect(ahead(w, 0)).toEqual(scope.ahead);
  expect(strain(w, 0)).toBeUndefined();
});

it('lets a pipe hold if somebody tightens it in time', () => {
  const c = crew(8), { game, w, s } = c;
  while (!strain(w, 0)) game.step();
  const { pipe } = strain(w, 0)!;
  game.act(pipe + PIPES, { control: 'use' });
  expect(game.events.at(-1)).toEqual({ k: 'tight', i: pipe });
  for (let i = 0; i < 330; i++) game.step();
  expect(s.leaks & (1 << pipe)).toBe(0);
});

it('hits a reef with the wheel wrong, throws everybody about and gets past it with the wheel right', () => {
  const c = crew(8), { game, w, s } = c, open = s.plan!.reefs[0];
  game.act(HELM, toward(open));
  reach(c);
  expect(s.bumps).toBe(0);
  s.wheel = ((s.plan!.reefs[1] + 2) % 3 - 1) as Turn;
  const before = s.water;
  reach(c);
  expect(s.bumps).toBe(1);
  expect(s.water).toBeGreaterThan(before + 0.1);
  expect(s.leaks).not.toBe(0);
  expect(w.players[3].grounded).toBe(false);
});

it('needs whoever plugs a pipe to stay, and blows the others away', () => {
  const c = crew(8), { game, w, s, rules } = c, red = PIPES;
  s.leaks = 1;
  game.act(red, { control: 'use' });
  game.step();
  expect(s.fixing[0]).toBeGreaterThan(0);
  Object.assign(w.players[red], { x: 0, z: 0 });
  game.step();
  expect(s.fixing[0]).toBe(0);
  stand(c, red, red);
  const { x } = w.players[red];
  for (let i = 0; i < 40; i++) rules.predict(w.players[red], w.players[red], idleInput(), 0, w);
  expect(w.players[red].x).toBeGreaterThan(x + 1);
});

it('pumps more with two who take turns', () => {
  const gone = (turns: boolean) => {
    const c = crew(8), { game, w, s } = c;
    s.plan!.troubles.length = 0;
    s.water = 0.8;
    stand(c, 3, 2);
    for (let i = 0; i < 300; i++) {
      if (i % 20 === 0 && wanted(w, 2)) game.act(turns && i % 40 ? 3 : 2, { control: 'use' });
      game.step();
    }
    return 0.8 - s.water;
  };
  expect(gone(true)).toBeGreaterThan(gone(false) + 0.05);
});

it('walks more slowly in deep water', () => {
  const { rules, w, s } = crew(8), dry = structuredClone(w.players[0]), wet = structuredClone(dry), input = { ...idleInput(), mz: 1 };
  for (let i = 0; i < 20; i++) rules.predict(dry, dry, input, 0, w);
  s.water = 0.82;
  for (let i = 0; i < 20; i++) rules.predict(wet, wet, input, 0, w);
  expect(wet.z).toBeLessThan(dry.z - 0.2);
});

it('takes a guest at the scope over the line, and goes on from what they saw', () => {
  const c = crew(2), { rules, game, w, s } = c, host = new HostSession(rules, 0, () => {}, game);
  host.add('scope', 1);
  s.squid = 2;
  host.actFrom('scope', { control: 'use' });
  expect(s.squid).toBe(1);
  s.squid = 0;
  for (let i = 0; i < 240; i++) game.step();
  const scope = structuredClone({ ...w, state: rules.visible!(w, 'state', 1) as typeof s });
  const next = rules.load!(scope, undefined);
  expect(next.world.state.plan!.reefs).toHaveLength(REEFS);
  expect(next.world.state.plan!.reefs[0]).toBe(s.plan!.reefs[0]);
  expect(nearby(next.world.players[1])).toBe(SCOPE);
  next.step();
  expect(next.world.state.along).toBeGreaterThan(s.along);
});
