/** Money on the floor: a knock shakes it out of somebody, and whoever walks over it has it. */
import type { Game } from './game';
import { inside } from './regulars';
import { HALF_X, HALF_Z } from './room';
import { PILES, SPILL, SPILT, noteEarn, type Pile } from './world';

const NEAR = 0.75;

/** Somebody at x, z was knocked over. What is on a table is safe. of is a player, or -1 for a guest of the house. */
export function spill(g: Game, who: { cash: number; spilt: number; look: number }, of: number, x: number, z: number): void {
  const w = g.world, all = Math.floor(who.cash * SPILL);
  if (w.phase !== 'day' || all < 1 || w.clock < who.spilt) return;
  // A guest only once a night, or knocking them about would beat every table.
  who.spilt = of < 0 ? w.until : w.clock + SPILT;
  who.cash -= all;
  g.events.push({ k: 'spill', p: of, amt: all, x, z });
  const piles = Math.min(PILES, all), turn = g.luck() * Math.PI * 2;
  let id = Math.max(0, ...w.chips.map((c) => c.id));
  for (let i = 0; i < piles; i++) {
    const amt = Math.floor(all / piles) + Number(i < all % piles);
    const at: Pile = { id: ++id, x, z, amt, of, ...(of < 0 && { look: who.look }) };
    // Far enough that somebody has to go and get it, and never under the furniture.
    for (let n = 0; n < 12; n++) {
      const a = turn + ((i + n / 12) * Math.PI * 2) / piles, far = 1.3 + (n % 3) * 0.35;
      const [px, pz] = [x + Math.sin(a) * far, z + Math.cos(a) * far];
      if (inside(px, pz, 0.35) || Math.abs(px) > HALF_X - 0.5 || Math.abs(pz) > HALF_Z - 0.5) continue;
      Object.assign(at, { x: Math.round(px * 100) / 100, z: Math.round(pz * 100) / 100 });
      break;
    }
    w.chips.push(at);
  }
}

export function pickUp(g: Game): void {
  const w = g.world;
  if (!w.chips.length) return;
  w.chips = w.chips.filter((c) => {
    const p = w.players.find((q) => !q.out && q.here && q.at < 0 && w.clock >= q.down && q.y < 1 && Math.hypot(q.x - c.x, q.z - c.z) < NEAR);
    if (!p) return true;
    const before = p.cash;
    p.cash += c.amt;
    noteEarn(p, before, w.clock);
    g.events.push({ k: 'pick', p: p.id, amt: c.amt, of: c.of });
    return false;
  });
}

/** At midnight whatever still lies there goes back to whoever dropped it. */
export function sweep(g: Game): void {
  for (const c of g.world.chips) {
    const owner = c.of < 0 ? g.world.regulars?.find((r) => r.look === c.look) : g.world.players[c.of];
    if (owner) owner.cash += c.amt;
  }
  g.world.chips = [];
}
