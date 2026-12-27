import { afterEach, expect, it, vi } from 'vitest';
import { Shell } from '../src/games/shell';
import { GATES } from '../src/games/load';
import { Round, type Library, type Visit } from '../src/games/gate';
import type { Lobby } from '../src/net/lobby';
import type { Plaza } from '../src/plaza/plaza';
import { Match, invited } from '../src/games/party/match';
import { idleInput } from '../src/games/party/types';
import type { Session } from '../src/games/party/session';
import type { Field } from '../src/games/party/walking';
import { hop } from './hop/rules';

afterEach(() => vi.unstubAllGlobals());

it('approaching downloads once, crossing opens once, walking out releases the visit', async () => {
  const view = { visible: true, dispose: vi.fn(), frame: vi.fn() } as unknown as Visit;
  const open = vi.fn((_app: Library) => view);
  const gate = { game: 'hop', color: '#ffc', turn: 1.55, load: vi.fn(async () => ({ default: open })) };
  const plaza = { ready: () => true, idle: vi.fn(), wipe: { open: vi.fn() } } as unknown as Plaza;
  const menu = { hidden: true };
  vi.stubGlobal('document', { getElementById: () => menu });
  const shell = new Shell({
    stage: { plaza, showing: 'lobby' }, room: () => ({}), island: () => false, sound: { levels: vi.fn(), need: vi.fn() },
  } as unknown as ConstructorParameters<typeof Shell>[0]);
  shell.connect(plaza);
  expect(plaza.ready(GATES[0])).toBe(true);
  expect(gate.load).not.toHaveBeenCalled();
  plaza.nearGate!(gate);
  expect(plaza.ready(gate)).toBe(false);
  await gate.load.mock.results[0].value;
  await Promise.resolve();
  plaza.ready(gate);
  await Promise.resolve();
  expect(plaza.ready(gate)).toBe(true);
  expect(gate.load).toHaveBeenCalledOnce();
  expect(view.frame).not.toHaveBeenCalled();
  Object.assign(plaza, { inside: gate });
  for (let i = 0; i < 2; i++) expect(shell.frame(0.01, 2)).toBe(true);
  expect(open).toHaveBeenCalledOnce();
  expect(open.mock.calls[0][0].id).toBe('hop');
  expect(view.frame).toHaveBeenLastCalledWith(0.01, 2);
  Object.assign(plaza, { inside: undefined });
  expect(shell.frame(0.01, 3)).toBe(false);
  expect(menu.hidden).toBe(false);
  expect(shell.active).toBeUndefined();
  expect(view.dispose).toHaveBeenCalledOnce();
});

it('keeps a late arrival hidden until its current snapshot has been prepared', async () => {
  let ready!: () => void;
  const warm = new Promise<void>((done) => { ready = done; });
  const visit = {
    visible: false,
    match: {},
    current: undefined as Visit['current'],
    prepareRound: vi.fn(() => warm),
    frame: vi.fn(() => { visit.visible = true; }),
    dispose: vi.fn(),
  };
  const gate = { game: 'hop', color: '#ffc', turn: 1.55, load: async () => ({ default: () => visit as unknown as Visit }) };
  const plaza = { ready: () => true, inside: gate, hands: { on: true }, wipe: { open: vi.fn() } } as unknown as Plaza;
  const menu = { hidden: false };
  vi.stubGlobal('document', { body: { dataset: {} }, getElementById: () => menu });
  const shell = new Shell({
    stage: { plaza, showing: 'lobby' }, room: () => ({}), island: () => false, sound: { levels: vi.fn(), need: vi.fn() },
  } as unknown as ConstructorParameters<typeof Shell>[0]);
  shell.connect(plaza);
  plaza.nearGate!(gate);
  await new Promise((done) => setTimeout(done));

  expect(shell.frame(0.01, 1)).toBe(false);
  expect(shell.called).toBe(true);
  expect(visit.prepareRound).not.toHaveBeenCalled();
  expect(menu.hidden).toBe(false);

  visit.current = { finished: false };
  for (let i = 0; i < 3; i++) expect(shell.frame(0.01, 2)).toBe(false);
  expect(visit.prepareRound).toHaveBeenCalledOnce();
  expect(visit.frame).not.toHaveBeenCalled();
  ready();
  await new Promise((done) => setTimeout(done));

  expect(shell.frame(0.01, 3)).toBe(true);
  expect(shell.called).toBe(false);
  expect(menu.hidden).toBe(true);
  expect(visit.frame).toHaveBeenCalledOnce();
});

it('the gate opens when the first picture is ready, and whoever leaves the room before that leaves nothing behind', async () => {
  const visits: (Visit & { done(): void })[] = [];
  const open = vi.fn((_app: Library) => {
    let done!: () => void;
    const prepared = new Promise<void>((yes) => (done = yes));
    const visit = { visible: true, dispose: vi.fn(), frame: vi.fn(), prepare: () => prepared, done } as unknown as Visit & { done(): void };
    visits.push(visit);
    return visit;
  });
  const gate = { game: 'hop', color: '#ffc', turn: 1.55, load: vi.fn(async () => ({ default: open })) };
  const plaza = { ready: () => true, idle: vi.fn(), wipe: { open: vi.fn() } } as unknown as Plaza;
  vi.stubGlobal('document', { getElementById: () => ({}) });
  let room: object | undefined = {};
  const shell = new Shell({
    stage: { plaza, showing: 'lobby' }, room: () => room, island: () => false, sound: { levels: vi.fn(), need: vi.fn() },
  } as unknown as ConstructorParameters<typeof Shell>[0]);
  shell.connect(plaza);
  plaza.nearGate!(gate);
  await new Promise((done) => setTimeout(done));
  for (let i = 0; i < 3; i++) expect(plaza.ready(gate)).toBe(false);
  expect(open).toHaveBeenCalledOnce();
  room = undefined;
  expect(shell.frame(0.01, 1)).toBe(false);
  expect(visits[0].dispose).toHaveBeenCalledOnce();

  room = {};
  plaza.nearGate!(gate);
  expect(open).toHaveBeenCalledTimes(2);
  // Even somebody who is inside already sees the plaza until then.
  Object.assign(plaza, { inside: gate });
  expect(shell.frame(0.01, 2)).toBe(false);
  expect(visits[1].frame).not.toHaveBeenCalled();
  expect(shell.called).toBe(true);
  visits[1].done();
  await new Promise((done) => setTimeout(done));
  expect(shell.frame(0.01, 3)).toBe(true);
  expect(visits[1].frame).toHaveBeenCalledOnce();
  expect(shell.called).toBe(false);
  expect(open).toHaveBeenCalledTimes(2);
  shell.newRoom();
  expect(visits[1].dispose).toHaveBeenCalledOnce();

  // On a slow machine it opens all the same after a few seconds.
  Object.assign(plaza, { inside: undefined });
  plaza.nearGate!(gate);
  const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
  expect(plaza.ready(gate)).toBe(false);
  clock.mockReturnValue(4900);
  expect(plaza.ready(gate)).toBe(false);
  clock.mockReturnValue(5100);
  expect(plaza.ready(gate)).toBe(true);
  clock.mockRestore();
});

it('two gates or rounds never accept each other’s packets, even with the same room and seats', () => {
  const who = [{ peer: '', name: 'A', look: 0 }, { peer: 'b', name: 'B', look: 1 }];
  const tell = vi.fn(), reply = vi.fn(), back = vi.fn();
  const room = { hosting: true, who, gate: tell, playerKey: (id: string) => id } as unknown as Lobby;
  const other = { hosting: false, who, me: 1, gate: reply } as unknown as Lobby;
  let a!: Session<Field<{ winner: number }>, never, never>, b!: typeof a;
  const host = new Match(room, hop, s => a = s, back, 'hop', [1, 2]);
  const guest = new Match(other, hop, s => b = s, back, 'hop', [1, 2]);
  host.start();
  const [to, invite] = tell.mock.calls[0];
  expect(to).toBe('b');
  expect(invited(invite)).toBe(true);
  guest.join(invite);
  const [peer, ack] = reply.mock.calls[0];
  expect(peer).toBe('');
  host.receive('b', { ...ack, game: 'other' });
  host.receive('b', { ...ack, round: invite.round + 1 });
  expect(host.ready()).toBe(false);
  host.receive('b', ack);
  expect(host.ready()).toBe(true);
  for (let i = 0; i < 3; i++) a.tick(idleInput());
  const first = tell.mock.calls.at(-1)![1];
  const { w, ...delta } = first;
  guest.receive('', { ...delta, d: w });
  expect(b).toBeUndefined();
  const world = JSON.parse(w);
  const tooMany = Array.from({ length: 9 }, (_, id) => ({ ...world.players[1], id }));
  guest.receive('', { ...first, w: JSON.stringify({ ...world, players: tooMany }), f: tooMany.map(({ id }) => [id, ...first.f[1].slice(1)]) });
  expect(b).toBeUndefined();
  guest.receive('', { ...first, seats: [['', 0], ['b', 2]] });
  expect(b).toBeUndefined();
  guest.receive('', { ...first, seats: [['', 0], ['b', 0]] });
  expect(b).toBeUndefined();
  guest.receive('', first);
  expect(b.me).toBe(1);
  expect(b.world.players).toHaveLength(4);
  expect(guest.seatOf(1)).toBe(1);
  guest.receive('', { ...first, w: 'null', seats: [['', 1], ['b', 0]] });
  expect(guest.seatOf(1)).toBe(1);
  expect(b.me).toBe(1);
  a.world.state.winner = 1;
  expect(host.ready()).toBe(false);
  guest.receive('', tell.mock.calls.at(-1)![1]);
  expect(b.finished).toBe(true);
  expect(b.world.state.winner).toBe(1);
  host.end(true);
  guest.receive('', tell.mock.calls.at(-1)![1]);
  expect(back.mock.calls).toEqual([[true], [true]]);
});

it('counts down together without moving or advancing the clock, including after a host change', () => {
  const who = [{ peer: '', name: 'A', look: 0 }, { peer: 'b', name: 'B', look: 1 }];
  const tell = vi.fn(), reply = vi.fn();
  const room = { hosting: true, who, gate: tell, playerKey: (id: string) => id || 'a' } as unknown as Lobby;
  const other = { hosting: false, who, gate: reply, playerKey: (id: string) => id || 'b' } as unknown as Lobby;
  let a!: Session<Field<{ winner: number }>, never, never>, b!: typeof a;
  const host = new Match(room, hop, s => a = s, vi.fn(), 'hop', [1, 8], true);
  const guest = new Match(other, hop, s => b = s, vi.fn(), 'hop', [1, 8], true);
  host.start();
  guest.join(tell.mock.calls[0][1]);
  host.receive('b', reply.mock.calls[0][1]);
  expect(host.ready()).toBe(true);
  const move = { ...idleInput(), mz: -1 };
  const start = structuredClone(a.world.players);
  for (let i = 0; i < 3; i++) a.tick(move);
  guest.receive('', tell.mock.calls.at(-1)![1]);
  for (let i = 3; i < 60; i++) a.tick(move);
  guest.receive('', tell.mock.calls.at(-1)![1]);
  expect(a.countdown).toBe(120);
  expect(b.countdown).toBe(120);
  expect(a.world.clock).toBe(0);
  expect(a.world.players).toEqual(start);
  b.tick(move);
  b.frame(1);
  expect(b.world.clock).toBe(0);
  expect(reply.mock.calls).toHaveLength(1);

  const kept = host.save(true)!;
  Object.assign(other, { hosting: true });
  guest.takeOver(kept, true);
  expect(b.countdown).toBe(120);
  for (let i = 0; i < 120; i++) b.tick(move);
  expect(b.countdown).toBe(0);
  expect(b.world.clock).toBe(0);
  b.tick(move);
  expect(b.world.clock).toBeGreaterThan(0);
});

it('starts without a slow friend, who may still walk in, but never with too few', () => {
  const who = [{ peer: '', name: 'A', look: 0 }, { peer: 'b', name: 'B', look: 1 }];
  const play = (players: [number, number]) => {
    const tell = vi.fn(), back = vi.fn();
    const room = { hosting: true, who, gate: tell, playerKey: (id: string) => id } as unknown as Lobby;
    let s!: Session<Field<{ winner: number }>, never, never>;
    const host = new Match(room, hop, (next) => s = next, back, 'hop', players);
    host.start();
    for (let i = 1; i < 1200; i++) expect(host.ready()).toBe(false);
    return { host, tell, back, s, here: { t: 'here', game: 'hop', round: tell.mock.calls[0][1].round } };
  };
  const slow = play([1, 8]);
  expect(slow.host.ready()).toBe(true);
  slow.s.tick(idleInput());
  slow.host.receive('b', slow.here);
  // The bot that had the seat makes room.
  expect(slow.s.world.players.map(p => p.name)).toEqual(['A', 'B', 'Linda', 'Kevin']);
  slow.host.end();
  // The round can be over before the download is.
  const late = play([1, 8]);
  late.s.world.state.winner = 0;
  late.host.receive('b', late.here);
  expect(late.tell.mock.lastCall![1]).toMatchObject({ t: 'end', round: late.here.round });
  const pair = play([2, 2]);
  for (let i = 0; i < 2000 && !pair.back.mock.calls.length; i++) expect(pair.host.ready()).toBe(false);
  expect(pair.back).toHaveBeenCalledOnce();
});

it('rechecks the player limit even when a friend leaves or joins just before Start', () => {
  const who = [{ peer: '', name: 'A', look: 0 }, { peer: 'b', name: 'B', look: 1 }];
  const tell = vi.fn();
  const room = { hosting: true, who, gate: tell, playerKey: (id: string) => id } as unknown as Lobby;
  class Pair extends Round<Field<{ winner: number }>, never, never> {
    session = vi.fn();
    stopped = vi.fn();
    startButton() { return this.lobbyChoices(room).find(b => b.main)?.press; }
  }
  const game = new Pair({ id: 'hop' } as Library, hop, [2, 2]);
  const start = game.startButton()!;
  const friend = who.pop()!;
  start();
  expect(game.match).toBeUndefined();
  who.push(friend, { peer: 'c', name: 'C', look: 2 });
  start();
  expect(game.match).toBeUndefined();
  who.pop();
  start();
  start();
  expect(game.session).toHaveBeenCalledOnce();
  who.push({ peer: 'c', name: 'C', look: 2 });
  game.match!.members();
  const { round } = tell.mock.calls[0][1];
  for (const peer of ['c', 'b']) game.receive(room, peer, { t: 'here', game: 'hop', round });
  expect(game.current!.world.players).toHaveLength(2);
});

it('returns the winning friend’s current room row, and no winner for an unfinished round', () => {
  const who = [{ peer: '', name: 'A', look: 0 }, { peer: 'b', name: 'B', look: 1 }, { peer: 'c', name: 'C', look: 2 }];
  const tell = vi.fn();
  const room = { hosting: true, who, gate: tell, playerKey: (id: string) => id } as unknown as Lobby;
  const finish = vi.fn();
  class Game extends Round<Field<{ winner: number }>, never, never> {
    session() {}
    stopped() {}
    protected winnerSeat() { return this.current!.world.state.winner; }
  }
  const game = new Game({ id: 'hop', finish } as unknown as Library, hop);
  game.start(room);
  const { round } = tell.mock.calls[0][1];
  for (const peer of ['b', 'c']) game.receive(room, peer, { t: 'here', game: 'hop', round });
  const seat = game.match!.seatOf(2)!;
  who.splice(1, 1);
  game.current!.world.state.winner = seat;
  game.current!.tick(idleInput());
  game.end();
  expect(finish).toHaveBeenLastCalledWith(1);

  game.start(room);
  game.end();
  expect(finish).toHaveBeenLastCalledWith(undefined);
});
