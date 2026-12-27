/** Draws the guests of the house. They have no name plate, so nobody takes them for a friend. */
import * as THREE from 'three';
import type { Wardrobe } from '../../../render/bodies';
import { pokerPose } from './stances';
import type { World } from '../sim/world';
import { stroll } from '../people/stroll';
import { PLACES } from '../sim/room';
import { Human, GUESTS } from './people';

export class Regulars {
  readonly root = new THREE.Group();
  private people = new Map<number, Human>();
  constructor(private weak: boolean, private wardrobe: Wardrobe) {}

  dispose(): void {
    for (const human of this.people.values()) human.dispose();
    this.people.clear();
  }

  human(look: number): Human | undefined { return this.people.get(look); }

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
      human.live(dt, { now: clock, vx: down ? 0 : vx, vz: down ? 0 : vz, yaw, pitch: 0.1, at: seated ? PLACES[r.at].kind : undefined, seat: r.seat, down, ...(seated && pokerPose(w!, r.at, -1 - r.look)) });
      root.visible = Math.hypot(eye.x - x, eye.z - z) > 0.7 && !hides(seated ? r.at : -1, { x, z });
    }
  }
}
