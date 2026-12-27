import { expect, it } from 'vitest';
import { caught, limit, pack, studio } from '../src/games/paint/rules';
import { HostSession } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';
import { sameLuck } from './play';

function start(n = 1) {
  sameLuck();
  const { rules, read } = studio(), game = rules.create();
  for (let i = 0; i < n; i++) game.join('P' + i, i);
  rules.start!(game);
  game.step();
  return { game, rules, read, s: game.world.state };
}

it('keeps the word out of every blind snapshot and the host handoff', () => {
  const { rules, game, read, s } = start(4);
  const word = read(s)!;
  expect(word).toBeTruthy();
  const packets: string[] = [];
  const host = new HostSession(rules, 0, (_, m) => packets.push(JSON.stringify(m)), game);
  host.add('blind', s.fake);
  for (let i = 0; i < 6000 && !host.finished; i++) host.tick(idleInput());
  expect(host.finished).toBe(true);
  expect(packets.length).toBeGreaterThan(100);
  expect(packets.join('')).not.toContain(word);
  expect(JSON.stringify(game.world)).not.toContain(word);
  expect(rules.visible!(game.world, 'state', 0)).toMatchObject({ word });
  const next = studio();
  expect(next.read(next.rules.load!(structuredClone(game.world), null).world.state)).toBeUndefined();
});

it('caps strokes and rejects intruders, bad coordinates and second strokes', () => {
  const { game, s } = start();
  const a = { turn: 0, points: [pack(500,400)], lift: true };
  game.act(1, a);
  for (const n of [NaN, -1, 1001, 1.2, pack(0,751)]) game.act(0, { ...a, points: [n] });
  expect(s.lines[0]).toEqual([]);
  game.act(0, a);
  game.act(0, a);
  expect(s.lines[0]).toEqual(a.points);
  const other = start();
  for (let i = 0; i < 300; i++) other.game.act(0, { ...a, lift: false });
  expect(other.s.lines[0]).toHaveLength(limit);
});

it('finishes with bots, hides votes, and gives a tied vote to the bluff', () => {
  const { game, rules, s } = start();
  for (let i = 0; i < 3000 && s.phase === 'paint'; i++) game.step();
  expect(s.lines.slice(1).every(line => line.length > 10)).toBe(true);
  game.act(0, { vote: 0 });
  game.act(0, { vote: 1 });
  game.act(0, { vote: 2 });
  expect(s.votes[0]).toBe(1);
  expect(rules.visible!(game.world, 'state', 1)).toMatchObject({ votes: [-1,-1,-1,-1] });
  for (let i = 0; i < 2000 && !rules.over(game.world); i++) game.step();
  expect(rules.over(game.world)).toBe(true);
  s.votes = [s.fake,0,-1,-1];
  expect(caught(s)).toBe(false);
  s.votes[2] = s.fake;
  expect(caught(s)).toBe(true);
});
