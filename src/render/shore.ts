/** Sand and the island's sea for a game of its own: the waves break wherever the ground goes under. */
import { Group, PlaneGeometry, type Vector3 } from 'three';
import { shape, solid, surface } from './kit';
import type { LitScene } from './light';
import { GROUND } from './patterns';
import { paintFoam, Sea } from './sea';

/** Metres from the middle to the end of the ground. Beyond it is only sea. */
const EDGE = 48;
/** The calm sea lies this far below the ground people walk on, so the waves stay off their feet. */
const LOW = 0.6;

export class Shore extends Group {
  private sea: Sea;

  /** `height` in metres, at 0 where people walk. A beach falls about 1 in 10. */
  constructor(height: (x: number, z: number) => number, private scene: LitScene, sand = '#e9c48c') {
    super();
    const grid = EDGE * 2 + 1;
    const heights = Float32Array.from({ length: grid * grid }, (_, i) => height(i % grid - EDGE, Math.floor(i / grid) - EDGE) + LOW);
    const plane = new PlaneGeometry(EDGE * 2, EDGE * 2, EDGE * 2, EDGE * 2).rotateX(-Math.PI / 2), at = plane.getAttribute('position');
    // The geometry runs through its points in the same order.
    for (let i = 0; i < at.count; i++) at.setY(i, heights[i]);
    plane.computeVertexNormals();
    const ground = solid([shape(plane, sand, GROUND)], surface);
    ground.castShadow = false;
    for (const _ of paintFoam());
    this.sea = new Sea({ edge: EDGE, heights }, { color: '#0d5a6b', way: scene.direction });
    for (const _ of this.sea.raise());
    this.position.y = -LOW;
    this.add(ground, this.sea.mesh);
  }

  update(seconds: number, { x, z }: Vector3): void {
    this.sea.update(seconds, x, z, this.scene.fog.color, this.scene.moon.color, this.scene.lights);
  }
}
