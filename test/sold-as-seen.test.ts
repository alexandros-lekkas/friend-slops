import { beforeEach, expect, it } from 'vitest';
import { HostSession, type Snap } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';
import { market } from '../src/games/sold-as-seen/rules';

import { sameLuck } from './play';

beforeEach(() => sameLuck());

function round(count: number) {
  const sim = market.create();
  for (let i=0; i<count; i++) sim.join(String(i),i);
  market.start!(sim);
  return sim;
}

it('sends only your own disguise, even through movement and rattle deltas', () => {
  const sim = round(8), w = sim.world, s=w.state;
  const hider = s.owners.findIndex(i => i>=0);
  const item = s.lots[s.owners[hider]];
  const x=item.x;
  const packets: Record<string,Snap[]> = { guest:[], guard:[] };
  const host = new HostSession(market,hider,(peer,snap) => packets[peer].push(snap),sim);
  host.add('guest',hider);
  host.add('guard',s.guard);
  // The raw body deliberately carries a private position and heading.
  Object.assign(w.players[hider], {x:91.25, y:8, z:-16, vx:3, yaw:1.7});
  w.clock=4;
  for(let i=0;i<6;i++) {
    if(i===3) host.act({ do:'use' });
    host.tick({...idleInput(),mx:1});
  }
  expect(item.x).toBeGreaterThan(x);
  for(const [peer, snaps] of Object.entries(packets)) {
    expect(snaps).toHaveLength(2);
    for(const snap of snaps) {
      const payload=JSON.parse((snap.w ?? snap.d)!);
      if (payload.players) expect(payload.players[hider]).toMatchObject({speed:0,grounded:true});
      const state=payload.state;
      expect(state.owners).toEqual(s.owners.map((lot,id) => peer==='guest' && id===hider ? lot : -1));
      expect(snap.f.filter(([id])=>id!==s.guard).every(([,x,y,z,...motion])=>x===0 && y===-40 && z===0 && motion.every(n=>n===0))).toBe(true);
    }
    expect(snaps[1].e).toEqual(['rattle']);
  }
});
it('charges for ordinary stock, catches a disguise and rate-limits rattles',()=>{
  const sim=round(8), w=sim.world, s=w.state;
  w.clock=4;
  const who=s.owners.findIndex(n=>n>=0), lot=s.owners[who];
  sim.act(who,{do:'use'}); sim.act(who,{do:'use'});
  expect(s.points[who]).toBe(1);
  const p=w.players[s.guard], decoy=s.lots.findIndex((_,i)=>!s.owners.includes(i));
  Object.assign(p,{x:s.lots[decoy].x,z:s.lots[decoy].z});
  sim.act(p.id,{do:'use'}); expect(s.end).toBe(90);
  expect(s.lots[decoy]).toMatchObject({sold:true,found:false,checkedAt:4});
  w.clock+=2;
  Object.assign(p,{x:s.lots[lot].x,z:s.lots[lot].z});
  sim.act(p.id,{do:'use'});
  expect(s.lots[lot]).toMatchObject({sold:true,found:true,checkedAt:6});
  expect([s.left,s.owners[who],s.points[p.id]]).toEqual([6,-1,4]);
});
it('can finish solo and resume both kinds of host handoff',()=>{
  const sim=round(1), w=sim.world;
  expect(w.players).toHaveLength(4);
  const saved=structuredClone(w);
  expect(market.load!(saved,null).world.state.owners).toEqual(w.state.owners);
  const visible=market.visible!(w,'state',0) as typeof w.state;
  const next=market.load!({...structuredClone(w),state:structuredClone(visible)},undefined);
  expect(new Set(next.world.state.owners.filter(n=>n>=0)).size).toBe(3);
  while(!market.over(next.world)) next.step();
  expect(next.world.clock).toBeLessThan(96);
});

it('pays each remaining hider once when a bad check ends the clock', () => {
  const sim = round(8), w = sim.world, s = w.state;
  w.clock = s.end - 2;
  const guard = w.players[s.guard];
  const decoy = s.lots.find((_, id) => !s.owners.includes(id))!;
  Object.assign(guard, { x: decoy.x, z: decoy.z });
  sim.act(s.guard, { do: 'use' });
  expect(market.over(w)).toBe(true);
  expect(s.points).toEqual(w.players.map(p => p.id === s.guard ? 0 : 4));
  sim.step();
  expect(s.points).toEqual(w.players.map(p => p.id === s.guard ? 0 : 4));
});

it('keeps a disconnected disguise anonymous when its seat is reclaimed', () => {
  const sim = round(8), w = sim.world, s = w.state;
  const id = s.owners.findIndex(lot => lot >= 0);
  const item = s.owners[id];
  sim.leave(id);
  sim.step();
  expect(sim.join('Returning guest', 2, id)).toBe(id);
  expect(w.players[id]).toMatchObject({ x: 0, y: -40, z: 0 });
  expect(s.owners[id]).toBe(item);
});
