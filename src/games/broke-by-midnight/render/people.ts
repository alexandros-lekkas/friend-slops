/** Everybody in the casino: their colours, and a body on its bones. The bodies come from src/people. */
import * as THREE from 'three';
import { HEAD } from '../people/bones';
import { bodyOf, type Body } from '../people/cast';
import { Face, IVORY } from '../people/face';
import type { FeelingName } from '../people/feelings';
import type { Act } from '../people/acts';
import { Arrive } from '../people/arrive';
import { MANNERS } from '../people/manners';
import { Motion, STILL, type Stance } from '../people/motion';
import type { Key } from '../people/outfits';
import { Rig } from '../people/rig';
import { Prop } from './props';
import { Kit } from '../party/kit';

/** Colours for name plates, hands and the stand-in. The clothes themselves are in src/people/outfits.ts. */
export interface Style { key: Key; skin: number; top: number; trim: number; legs: number; hair: number; big?: number; brow?: number }
export const LOOKS: Style[] = [
  { key: '0', skin: 0xe8b08a, top: 0xe0563a, trim: 0xffe0a0, legs: 0x2a3550, hair: 0x4a2a1a },
  { key: '1', skin: 0x8a5a3c, top: 0x2f8ac0, trim: 0xffffff, legs: 0xe8e0cc, hair: 0x1a1216 },
  { key: '2', skin: 0xf0c8a4, top: 0x2fa06a, trim: 0xf4ead2, legs: 0x3a2a4a, hair: 0xd89a3a },
  { key: '3', skin: 0xc98a5e, top: 0xe8a82c, trim: 0x7a1526, legs: 0x25252d, hair: 0x2a1a14 },
  { key: '4', skin: 0xf2d0b8, top: 0x8a4ac0, trim: 0xffd23c, legs: 0x20303a, hair: 0xff5a8a },
  { key: '5', skin: 0xa86e48, top: 0xf0e8dc, trim: 0xd0304a, legs: 0x5a2a20, hair: 0x201818 },
];
export const DEALER: Style = { key: 'dealer', skin: 0xe0ac86, top: 0x1a1a22, trim: 0xffffff, legs: 0x17171d, hair: 0x2a1c18, brow: 0x3a2318 };
export const DEALER2: Style = { key: 'dealer2', skin: 0x7a4e36, top: 0x6a1420, trim: 0xffffff, legs: 0x17171d, hair: 0x140f10 };
/** Behind the bar. He borrows a dealer's body until he has his own. */
export const BARMAN: Style = { ...DEALER };
export const PAWN: Style = { key: 'pawn', skin: 0xf0c0a0, top: 0x8a6a3a, trim: 0xf4ead2, legs: 0x2a2a2a, hair: 0xb8b0a8 };
export const BOSS: Style = { key: 'boss', skin: 0xd8a07c, top: 0x30343f, trim: 0xf4f0e8, legs: 0x30343f, hair: 0x18161a, big: 1.2, brow: 0x261b21 };

/** Somebody who would fill this much of the picture's height is drawn in full. */
const LARGE = 1 / 6;
const TALL = 1.9;
const AT = new THREE.Vector3();

/** A figure like a pawn in a board game, until the body is there. */
function standIn(s: Style): THREE.Group {
  const k = new Kit().turned('matte', s.legs, [[0, 0], [0.2, 0], [0.19, 0.06], [0.13, 0.5], [0, 0.5]], {}, 16)
    .turned('matte', s.top, [[0, 0.46], [0.15, 0.46], [0.21, 0.8], [0.17, 1.15], [0.07, 1.27], [0, 1.27]], {}, 16)
    .ball('matte', s.skin, 0.22, { y: 1.5 }, 16);
  for (const x of [-0.08, 0.08]) k.ball('matte', 0xf1ece2, 0.03, { x, y: 1.53, z: 0.2, sy: 1.5, sz: 0.5 }, 8);
  const g = k.build(false);
  g.scale.setScalar(s.big ?? 1);
  return g;
}

export class Human {
  readonly root = new THREE.Group();
  private rig = new Rig(this.root);
  private motion: Motion;
  private arrive = new Arrive();
  private prop = new Prop();
  private stand?: THREE.Group;
  private mesh?: THREE.SkinnedMesh;
  private face?: Face;
  private gone = false;
  /** What the face goes back to, how loud they speak from 0 to 1, and the point in the room they look at. */
  mood: FeelingName = 'calm';
  loud = 0;
  readonly gaze = new THREE.Vector3();
  gazes = false;

  constructor(readonly s: Style, private weak = false) {
    this.root.rotation.order = 'YXZ';
    this.motion = new Motion(this.rig, (s.top % 23) / 23, MANNERS[s.key]);
    this.root.add((this.stand = standIn(s)));
    void bodyOf(s.key).then((body) => { if (!this.gone) this.dress(body); });
  }
  get head(): THREE.Object3D { return this.rig.bones[HEAD]; }

  private dress(body: Body): void {
    this.undress();
    this.rig.fit(body.person.frame);
    this.motion.fit();
    this.mesh = new THREE.SkinnedMesh(body.shape, body.material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    // Three.js would measure it once, in whatever pose it is first seen. This holds every pose.
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2);
    this.root.add(this.mesh);
    this.mesh.bind(this.rig.skeleton, new THREE.Matrix4());
    this.face = new Face(body.person, body.shape, this.s.top % 23, this.s.brow === undefined ? IVORY : new THREE.Color(this.s.brow), this.weak);
    this.head.add(this.face.mesh);
    // The shape is shared by everybody with this body, so each says which figure it wants just before it is drawn.
    this.mesh.onBeforeRender = (_r, _s, camera) => {
      const away = camera.position.distanceTo(AT.setFromMatrixPosition(this.root.matrixWorld));
      const large = (TALL * camera.projectionMatrix.elements[5]) / 2 / away > LARGE;
      body.shape.setDrawRange(...(large && !this.weak ? body.near : body.far));
    };
    // Nobody can tell from a shadow.
    this.mesh.onBeforeShadow = () => body.shape.setDrawRange(...body.far);
  }
  private undress(): void {
    this.stand?.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.stand?.removeFromParent();
    this.stand = undefined;
  }

  /** Moves to what `stance` says. `root` already stands where the rules have the body. On the way to a stool and off it, it is drawn beside that. */
  live(dt: number, stance: Partial<Stance>): void {
    const { position } = this.root, now = this.arrive.step(dt, position.x, position.z, { ...STILL, ...stance });
    // Nobody sits at the bar without a drink.
    if (now.at === 'bar' && !now.hold && (now.climb ?? 1) > 0.95) now.hold = 'drink';
    position.x = this.arrive.x; position.z = this.arrive.z;
    this.motion.update(dt, this.root, now);
    this.prop.frame(this.root, this.rig, now.down > 0 ? undefined : now.hold, now.now, (this.s.top % 23) / 23);
    this.root.rotation.y = this.motion.heading;
    this.look(dt);
    if (this.stand) this.stand.rotation.x = -this.motion.lying * 1.45;
  }
  /** The same for a body in a picture, that somebody else turns. */
  pose(dt: number, speed: number, ..._: unknown[]): void {
    const { y } = this.root.rotation;
    this.live(dt, { now: performance.now() / 1000, vx: Math.sin(y) * speed, vz: Math.cos(y) * speed, yaw: y, stiff: true });
  }
  /** Something done once, like a shove. */
  does(act: Act, delay = 0): void { this.motion.does(act, delay); }
  /** What they are doing once, while it lasts. */
  get doing(): Act | undefined { return this.motion.doing; }
  /** Shows a feeling for some seconds, whatever the mood is. */
  feel(name: FeelingName, seconds: number): void { this.face?.feeling.feel(name, seconds); }

  private look(dt: number): void {
    if (!this.face) return;
    let gaze: { x: number; y: number } | undefined;
    if (this.gazes) {
      this.head.worldToLocal(AT.copy(this.gaze));
      AT.y -= 0.2;
      const far = Math.hypot(AT.x, AT.z);
      const turn = Math.atan2(AT.x, AT.z);
      // Nobody looks behind.
      if (Math.abs(turn) < 1.7) gaze = { x: Math.max(-1, Math.min(1, turn / 0.7)), y: Math.max(-1, Math.min(1, Math.atan2(AT.y, far) / 0.5)) };
    }
    this.face.update(dt, performance.now() / 1000, { mood: this.mood, loud: this.loud, gaze });
  }

  /** The shapes are everybody's who looks the same: only what is this person's own goes. */
  dispose(): void {
    this.gone = true;
    this.undress();
    this.face?.dispose();
    this.prop.dispose();
    this.rig.skeleton.dispose();
  }
}
