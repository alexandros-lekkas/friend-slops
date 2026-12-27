/** Draws the guests of the house. They have no name plate, so nobody takes them for a friend. */
import * as THREE from 'three';
import type { Wardrobe } from '../../../render/bodies';
import { holding } from '../games/poker/rules';
import type { World } from '../sim/world';
import { stroll } from '../people/stroll';
import { PLACES } from '../sim/room';
import { Human, GUESTS } from './people';

export class Regulars {
  readonly root = new THREE.Group();
  private people = new Map<number, Human>();
  /** What each did last at the poker table, so that they move for it once. */
  private did = new Map<number, string>();
  constructor(private weak: boolean, private wardrobe: Wardrobe) {}

  dispose(): void {
    for (const human of this.people.values()) human.dispose();
    this.people.clear();
  }

  human(look: number): Human | undefined { return this.people.get(look); }

  /** A hand to the chips, and what they make of the end. */
  private plays(w: World, look: number, human: Human): boolean {
    const t = w.tables.find((q) => q.poker?.hands.some((h) => h.p === -1 - look)), h = t?.poker!.hands.find((q) => q.p === -1 - look);
    const now = !h ? '' : t!.poker!.round === 5 ? (h.won! > h.all ? 'won' : h.out ? 'fold' : 'lost') : h.did ? `${h.did} ${h.at}` : '';
    if (now && now !== this.did.get(look)) {
      if (now === 'won') human.does('win', 0.8);
      else if (now === 'lost') human.does('sulk', 0.9);
      else if (!now.startsWith('fold') && !now.startsWith('check')) human.does('bet');
    }
    this.did.set(look, now);
    return holding(t, -1 - look);
  }

  /** `hides` says who would stand between me and the table I sit at. */
  frame(dt: number, w: World | undefined, eye: THREE.Vector3, hides: (at: number, pose: { x: number; z: number }) => boolean): void {
    const now = new Set(w?.regulars?.map((r) => r.look));
    for (const [look, human] of this.people) if (!now.has(look)) {
      this.root.remove(human.root);
      human.dispose();
      this.people.delete(look);
    }
    for (const r of w?.regulars ?? []) {
      let human = this.people.get(r.look);
      if (!human) {
        this.people.set(r.look, (human = new Human(GUESTS[r.look], this.weak, this.wardrobe)));
        this.root.add(human.root);
      }
      const { x, z, vx, vz, yaw, there } = stroll(r, w!.clock);
      const { clock } = w!, down = Math.max(0, r.down - clock), seated = r.at >= 0 && there, { root } = human;
      root.position.set(x, 0, z);
      human.live(dt, { now: clock, vx: down ? 0 : vx, vz: down ? 0 : vz, yaw, pitch: 0.1, at: seated ? PLACES[r.at].kind : undefined, seat: r.seat, down, ...(this.plays(w!, r.look, human) && { hold: 'cards' as const }) });
      root.visible = Math.hypot(eye.x - x, eye.z - z) > 0.7 && !hides(seated ? r.at : -1, { x, z });
    }
  }
}
