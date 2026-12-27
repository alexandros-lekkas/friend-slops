/** The crown of whoever is richest. It sits on the hat and goes where the head goes. */
import * as THREE from 'three';
import { HEAD } from '../people/bones';
import { Kit } from '../party/kit';
import type { Human } from './people';

const GOLD = 0xf0b43c, WIDE = 0.13, POINTS = 5;

function build(): THREE.Group {
  const k = new Kit().turned('metal', GOLD, [[WIDE - 0.012, 0], [WIDE + 0.008, 0], [WIDE + 0.012, 0.012], [WIDE + 0.004, 0.024], [WIDE + 0.012, 0.075], [WIDE, 0.075], [WIDE - 0.012, 0.02]], {}, 30);
  for (let i = 0; i < POINTS; i++) {
    const a = (i / POINTS) * Math.PI * 2, [x, z] = [Math.sin(a) * (WIDE + 0.008), Math.cos(a) * (WIDE + 0.008)];
    k.tube('metal', GOLD, 0.004, 0.052, 0.085, { x, z, y: 0.108, ry: a, sz: 0.24 }, 12);
    k.ball('metal', 0xffd98a, 0.02, { x, z, y: 0.158 }, 10);
    k.ball('gloss', 0xb01830, 0.015, { x: Math.sin(a) * (WIDE + 0.014), z: Math.cos(a) * (WIDE + 0.014), y: 0.048, sy: 1.3 }, 8);
  }
  return k.build(false);
}

/** How far the top of the hat is above the joint of the head. Nothing until the body is there. */
function crest(human: Human): number | undefined {
  let high: number | undefined;
  human.root.traverse((o) => {
    if (!(o instanceof THREE.SkinnedMesh) || !o.skeleton.bones.includes(human.head as THREE.Bone)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    high = o.geometry.boundingBox!.max.y + o.skeleton.boneInverses[HEAD].elements[13];
  });
  return high;
}

export class Crown {
  readonly mesh = build();
  private on?: Human;

  /** On this head from now on, or nobody's. */
  wear(human?: Human): void {
    if (human === this.on && (!human || this.mesh.parent)) return;
    const high = human && crest(human);
    if (!human || high === undefined) { this.mesh.removeFromParent(); this.on = undefined; return; }
    this.on = human;
    // Sunk in a little and pushed back, as if it had been put there in a hurry.
    this.mesh.position.set(0, high - 0.035, -0.02);
    this.mesh.rotation.set(-0.1, 0, 0.09);
    human.head.add(this.mesh);
  }
}
