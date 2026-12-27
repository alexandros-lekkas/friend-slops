import { describe, expect, it } from 'vitest';
import { chore, down, galley, goal, held, LENGTH, next, STATIONS, WAVES, type World } from '../src/games/galley-roll/rules';
import { HostSession } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';
const create = () => { const sim = galley.create(); sim.join('Cook', 0); sim.join('Friend', 1); return sim; };
const wait = (sim: ReturnType<typeof create>, seconds: number) => { for (let i = 0; i < Math.ceil(seconds * 60); i++) sim.step(); };
function work(sim: ReturnType<typeof create>, station: keyof typeof STATIONS) {
  Object.assign(sim.world.players[0], STATIONS[station]); sim.act(0, { type: 'work' }); wait(sim, 0.25);
}
describe('Galley Roll', () => {
  it('takes a real ingredient through chopping, cooking and the picture order', () => {
    const sim = create();
    work(sim, 'tomato'); expect(held(sim.world, 0)?.stage).toBe(0);
    for (let i = 0; i < 3; i++) work(sim, 'chop');
    expect(held(sim.world, 0)?.stage).toBe(3);
    work(sim, 'cook'); expect(held(sim.world, 0)).toBeUndefined();
    work(sim, 'cook'); expect(held(sim.world, 0)).toBeUndefined();
    wait(sim, 4); work(sim, 'cook'); expect(held(sim.world, 0)?.stage).toBe(4);
    work(sim, 'serve'); expect(sim.world.state.delivered).toBe(1);
    expect(sim.world.state.food).toHaveLength(0); expect(sim.world.state.orders).toHaveLength(3);
  });
  it('sticks a thrown fish to a friend, who can peel it off and use it', () => {
    const sim = create(); work(sim, 'fish');
    Object.assign(sim.world.players[0], { x: 0, z: 2, yaw: Math.PI });
    Object.assign(sim.world.players[1], { x: 0, z: 0 });
    sim.act(0, { type: 'throw' }); wait(sim, 0.3);
    const fish = sim.world.state.food[0];
    expect(fish.holder).toBe(1); expect(fish.stuck).toBe(true); expect(sim.events.map((e) => e.k)).toContain('splat');
    sim.act(1, { type: 'work' }); expect(held(sim.world, 1)?.kind).toBe('fish'); expect(fish.stuck).toBe(false);
  });
  it('rejects remote, absent, rapid and finished actions', () => {
    const sim = create(); sim.act(0, { type: 'work' }); expect(sim.world.state.food).toHaveLength(0);
    wait(sim, 0.3); work(sim, 'tomato');
    Object.assign(sim.world.players[0], STATIONS.chop);
    sim.act(0, { type: 'work' }); sim.act(0, { type: 'work' }); expect(held(sim.world, 0)?.stage).toBe(1);
    sim.leave(0); wait(sim, 0.3); sim.act(0, { type: 'work' }); expect(held(sim.world, 0)).toBeUndefined();
    sim.world.clock = LENGTH; sim.back(0); sim.act(0, { type: 'work' }); expect(held(sim.world, 0)).toBeUndefined();
    expect(galley.valid?.('invalid' as never)).toBe(false); sim.act(99, { type: 'work' });
  });
  it('accepts guest actions through the real host session and rejects malformed input', () => {
    const sim = create(), host = new HostSession(galley, 0, () => {}, sim);
    host.add('friend', 1); Object.assign(sim.world.players[1], STATIONS.fish);
    for (const action of [null, 'work', {}, { type: 'invalid' }, ['work']]) host.actFrom('friend', action as never);
    host.actFrom('stranger', { type: 'work' }); expect(sim.world.state.food).toHaveLength(0);
    host.actFrom('friend', { type: 'work' }); expect(held(sim.world, 1)?.kind).toBe('fish');
    wait(sim, 0.3); host.actFrom('friend', { type: 'throw' });
    expect(held(sim.world, 1)).toBeUndefined(); expect(sim.world.state.food[0].flight).toBeGreaterThan(0);
  });
  it('caps the mess and leaves no food hostage when somebody leaves', () => {
    const sim = create();
    for (let i = 0; i < 40; i++) {
      work(sim, 'tomato'); sim.act(0, { type: 'throw' }); wait(sim, 0.3);
    }
    expect(sim.world.state.food.length).toBeLessThanOrEqual(32);
    work(sim, 'tomato'); sim.leave(0); sim.step();
    expect(sim.world.state.food.every((f) => f.holder !== 0)).toBe(true);
  });
  it('runs identically after a host migration, including pans, cooking and bots', () => {
    const first = create(); galley.start?.(first); wait(first, 23);
    const next = galley.load!(JSON.parse(JSON.stringify(first.world)) as World, undefined);
    wait(first, 20); wait(next, 20);
    expect(next.world).toEqual(first.world);
  });
  it('predicts the same storm drift as the host', () => {
    const sim = create(); sim.world.clock = 95;
    const predicted = structuredClone(sim.world.players[0]); const input = { ...idleInput(0.7), mx: 0.5, mz: -0.5 };
    galley.predict(predicted, sim.world.players[0], input, sim.world.clock, sim.world);
    sim.drive(0, input); expect(predicted).toEqual(sim.world.players[0]);
  });
  it('changes a chopped ingredient for a finished one when both pots are taken', () => {
    const sim = create(), { food } = sim.world.state;
    for (let i = 0; i < 3; i++) {
      work(sim, 'tomato'); for (let n = 0; n < 3; n++) work(sim, 'chop');
      if (i < 2) { work(sim, 'cook'); Object.assign(sim.world.players[0], { x: 0, z: 2 }); }
    }
    wait(sim, 4); work(sim, 'cook');
    expect(held(sim.world, 0)?.stage).toBe(4); expect(food.filter((f) => f.cook > 0)).toHaveLength(2);
  });
  it('needs the one player who has only bots for help', () => {
    const sim = galley.create(); sim.join('Cook', 0); galley.start?.(sim); wait(sim, LENGTH + 0.1);
    expect(sim.world.state.delivered).toBeLessThan(goal(sim.world));
  });
  it('plays all three waves with helpful bots and ends at three minutes', () => {
    const sim = create(); galley.start?.(sim);
    sim.world.players.forEach((p) => { p.bot = true; });
    wait(sim, LENGTH + 0.1);
    expect(galley.over(sim.world)).toBe(true);
    expect(sim.world.state.delivered).toBeGreaterThanOrEqual(goal(sim.world));
    const before = structuredClone(sim.world.state); sim.act(0, { type: 'throw' }); sim.step();
    expect(sim.world.state).toEqual(before);
  });
  it('sweeps whoever stands in the open off their feet, dinner and all, and nobody who holds on or jumps', () => {
    const sim = galley.create(); for (let i = 0; i < 4; i++) sim.join('Cook', i);
    work(sim, 'tomato'); sim.world.clock = WAVES[0] - 0.1;
    const [open, counter, sill, high] = sim.world.players;
    Object.assign(open, { x: -1.5, z: 0 }); Object.assign(counter, { x: -3.4, z: 0 }); Object.assign(sill, { x: 0, z: -3.6 }); Object.assign(high, { x: -1.5, z: 2 });
    for (let i = 0; i < 75; i++) {
      sim.drive(3, { ...idleInput(), jump: sim.world.clock > WAVES[0] + 0.08 });
      sim.step();
    }
    expect([0, 1, 2, 3].map((id) => down(sim.world, id))).toEqual([true, false, false, false]);
    expect(held(sim.world, 0)).toBeUndefined();
    sim.drive(0, idleInput()); expect(high.x).toBeLessThan(0.5); expect(counter.x).toBeLessThan(-3);
  });
  it('lets a dinner be thrown into the beak that asked for it', () => {
    const sim = create(); work(sim, 'tomato'); held(sim.world, 0)!.stage = 4;
    Object.assign(sim.world.players[0], { x: 0, z: -1.5, yaw: Math.PI }); Object.assign(sim.world.players[1], { x: 3, z: 3 });
    sim.act(0, { type: 'throw' }); wait(sim, 0.6);
    expect(sim.world.state.delivered).toBe(1); expect(sim.world.state.food).toHaveLength(0);
  });
  it('says on the button what the hands will do, and where to go next', () => {
    const sim = create(); Object.assign(sim.world.players[0], { x: 0, z: 1 });
    expect(chore(sim.world, 0)).toBe(''); expect(next(sim.world, 0)).toBe(STATIONS.tomato);
    Object.assign(sim.world.players[0], STATIONS.tomato); expect(chore(sim.world, 0)).toBe('Grab');
    work(sim, 'tomato'); expect(next(sim.world, 0)).toBe(STATIONS.chop);
    Object.assign(sim.world.players[0], STATIONS.chop); expect(chore(sim.world, 0)).toBe('Chop');
    for (let i = 0; i < 3; i++) work(sim, 'chop');
    Object.assign(sim.world.players[0], STATIONS.cook); expect(chore(sim.world, 0)).toBe('Cook');
  });
});
