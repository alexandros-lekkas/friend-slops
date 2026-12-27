import { describe, expect, it } from 'vitest';
import { honey, ROUND, winner } from '../src/games/honey-hush/rules';
import { idleInput } from '../src/games/party/types';
import { GuestSession, HostSession, type Snap } from '../src/games/party/session';

const setup = () => { const g = honey.create(); g.join('Friend', 0); g.join('Pal', 1); return g; };
const ticks = (g: ReturnType<typeof setup>, n: number) => { for (let i = 0; i < n; i++) { for (const p of g.world.players) if (!p.bot) g.drive(p.id, idleInput()); g.step(); } };

describe('Honey Hush', () => {
  it('fills a jar, banks it only at home, and picks the most honey', () => {
    const g = setup(), p = g.world.players[0], bag = g.world.state.pockets[0];
    p.x = -3.2; p.z = -4.4; ticks(g, 100);
    expect(bag.honey).toBe(3); expect(bag.bank).toBe(0);
    p.z = 4.3; ticks(g, 1); expect(bag.bank).toBe(3); expect(bag.honey).toBe(0); expect(winner(g.world)).toBe(0);
  });
  it('warns before watching, spares still friends, and flings movement into snow', () => {
    const g = setup(), p = g.world.players[0]; p.z = 0;
    ticks(g, 331); expect(g.world.state.phase).toBe('stir');
    ticks(g, 70); expect(g.world.state.phase).toBe('watch');
    expect(g.world.state.pockets[0].flight).toBe(-10);
    g.world.state.pockets[0].honey = 3;
    g.drive(0, { ...idleInput(), mx: 1 }); g.step();
    expect(g.world.state.pockets[0].honey).toBe(0);
    ticks(g, 35); expect(p.y).toBeGreaterThan(2);
    ticks(g, 40); expect(p.z).toBeGreaterThan(6); expect(p.y).toBe(0); expect(p.grounded).toBe(true);
  });
  it('pebbles mark a nearby friend, give warning and have a cooldown', () => {
    const g = setup(); g.world.players[1].z = 0;
    g.act(0, { k: 'pebble' });
    expect(g.world.state.noise?.seat).toBe(0); expect(g.world.state.phase).toBe('stir');
    expect(g.world.state.until).toBe(1.4);
    g.act(1, { k: 'pebble' }); expect(g.world.state.noise?.seat).toBe(0);
    ticks(g, 85); expect(g.world.state.phase).toBe('watch');
    g.world.players[0].z = -4; g.world.players[0].x = -5;
    g.drive(0, { ...idleInput(), mx: 1 }); g.step();
    expect(g.world.state.pockets[0].flight).toBe(-10);
    expect(honey.valid!(null as never)).toBe(false); expect(honey.valid!({ k: 'bad' } as never)).toBe(false);
  });
  it('does not let absent players throw or home players be caught', () => {
    const g = setup(); g.leave(0); g.world.players[1].z = 0; g.act(0, { k: 'pebble' }); expect(g.world.state.noise).toBeNull();
    g.world.state.phase = 'watch'; g.world.state.until = 10; g.world.players[1].z = 5;
    g.drive(1, { ...idleInput(), mx: 1 }); g.step(); expect(g.world.state.pockets[1].flight).toBe(-10);
  });
  it('continues exactly after host takeover, including a thrown pebble', () => {
    const g = setup(); g.world.players[1].z = 0; g.act(0, { k: 'pebble' }); ticks(g, 20);
    const next = honey.load!(JSON.parse(JSON.stringify(g.world)), undefined);
    ticks(g, 260); ticks(next, 260); expect(next.world).toEqual(g.world);
  });
  it('predicts a flung guest using its seat, even when the body has no identity', () => {
    const g = setup(), me = g.world.players[0];
    g.world.clock = 2;
    Object.assign(g.world.state.pockets[0], { flight: 1.5, fromX: -3, fromZ: -4 });
    const body = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0 };
    honey.predict(body, me, { ...idleInput(), mx: 1 }, 2, g.world);
    expect(body.y).toBeGreaterThan(2.9); expect(body.x).toBe(-3);
    expect(body.vx).toBe(0); expect(body.z).toBeGreaterThan(0);
  });
  it('plays a complete solo round with bots, returns scores and stops in 90 seconds', () => {
    const g = honey.create(); g.join('Friend', 0); honey.start!(g);
    ticks(g, ROUND * 60 + 1); expect(honey.over(g.world)).toBe(true);
    expect(g.world.players).toHaveLength(4); expect(g.world.state.pockets.some(p => p.bank > 0)).toBe(true);
    expect(g.world.state.pockets.every(p => Number.isFinite(p.bank))).toBe(true);
  });
  it('carries eight human seats, guest pebbles, flings and final scores through snapshots', () => {
    const messages = new Map<string, Snap>();
    const host = new HostSession(honey, 0, (peer, snap) => messages.set(peer, snap));
    for (let i = 0; i < 8; i++) { host.game.join(`Friend ${i}`, i); if (i) host.add(`peer${i}`, i); }
    honey.start!(host.game);
    const advance = () => { for (let i = 0; i < 3; i++) host.tick(idleInput()); };
    advance();
    const guest = new GuestSession(honey, 7, messages.get('peer7')!, m => {
      if (m.t === 'act') host.actFrom('peer7', m.a); else host.receive('peer7', m.keys);
    });
    expect(guest.world.players).toHaveLength(8);
    expect(guest.world.players.every(p => !p.bot)).toBe(true);
    host.world.players[6].z = 0;
    guest.act({ k: 'pebble' }); advance(); guest.receive(messages.get('peer7')!);
    expect(guest.world.state.noise?.seat).toBe(7);
    Object.assign(host.world.state, { phase: 'watch', until: 10 });
    Object.assign(host.world.players[6], { vx: 1 });
    advance(); guest.receive(messages.get('peer7')!);
    expect(guest.world.state.pockets[6].flight).toBeGreaterThan(0);
    expect(guest.take().some(e => e.k === 'fling')).toBe(true);
    host.world.state.pockets[7].bank = 5;
    host.world.clock = ROUND;
    advance(); guest.receive(messages.get('peer7')!);
    expect(guest.finished).toBe(true); expect(winner(guest.world)).toBe(7);
  });
});
