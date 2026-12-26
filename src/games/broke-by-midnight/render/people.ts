/** The plaza cast at night. Keep the table poses, deals and reactions local to this game. */
import * as THREE from 'three';
import { LOOK_IDS } from '../../../people';
import { makeBody, type Body } from '../../../render/bodies';
import { wearing } from '../../../render/cast';
import { Face } from '../../../render/faces';
import { EYE } from '../../../render/person';
import { skinned } from '../../../render/skin';
import { roomFor, thrifty } from '../../../render/thrift';
import { finished } from '../../../render/weights';
import { HEAD } from '../people/bones';
import { Feeling, type FeelingName } from '../people/feelings';
import type { Act } from '../people/acts';
import { Arrive } from '../people/arrive';
import { manner } from '../people/manners';
import { Motion, STILL, type Stance } from '../people/motion';
import { Rig } from '../people/rig';
import { Prop } from './props';

export interface Style { key: string; own: number }
const style = (wear: 'casino' | 'guest' | 'staff', look: number): Style => ({ key: wearing(wear, look), own: (look * 0.618 + 0.17) % 1 });
export const LOOKS = LOOK_IDS.map(i => style('casino', i));
export const GUESTS = LOOK_IDS.map(i => style('guest', i));
export const DEALER = style('staff', 3), DEALER2 = style('staff', 6);
export const BARMAN = style('staff', 1), PAWN = style('staff', 4), BOSS = style('staff', 5);

// The room adds its own lighting to materials. Keep those changes out of the plaza and island.
const NIGHT = EYE.clone();
NIGHT.onBeforeCompile = EYE.onBeforeCompile;
NIGHT.emissiveIntensity = 0.47;

// The red carpet throws warm light up under the chin. Cool fill from the long mirrors keeps
// skin tones distinct even under a hat. The same light must reach the moving eyelids.
const lit = new WeakSet<THREE.MeshStandardMaterial>();
function mirrors(material: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  if (lit.has(material)) return material;
  lit.add(material);
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-mirrors';
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float windowLight = smoothstep(-0.65, 0.9, dot(normal, vec3(-0.74, 0.4, 0.54))) * open;
      if (flesh) {
        outgoingLight *= vec3(0.75, 0.97, 1.06);
        outgoingLight += base * vec3(0.09, 0.29, 0.46) * (0.32 + windowLight);
      }
      if (cloth || hair || hide) {
        outgoingLight += base * vec3(0.09, 0.15, 0.21) * windowLight;
        outgoingLight += vec3(0.065, 0.094, 0.135) * edge * edge * windowLight;
      }
      #include <opaque_fragment>`);
  };
  return material;
}
const LIDS = mirrors(skinned(new THREE.MeshStandardMaterial({ vertexColors: true })));
const AT = new THREE.Vector3();

export class Human {
  readonly root = new THREE.Group();
  private body: Body;
  private rig: Rig;
  private motion: Motion;
  private arrive = new Arrive();
  private prop = new Prop();
  private feeling: Feeling;
  private face?: Face;
  mood: FeelingName = 'calm';
  loud = 0;
  readonly gaze = new THREE.Vector3();
  gazes = false;

  constructor(readonly s: Style, private weak = false) {
    this.root.rotation.order = 'YXZ';
    // The proprietor alone towers over the players, even behind the loan desk.
    if (s === BOSS) this.root.scale.set(1.63, 1.3, 1.34);
    this.body = makeBody(s.key);
    this.rig = new Rig(this.root, finished(this.body.outfit));
    this.motion = new Motion(this.rig, s.own, manner(s.key));
    this.feeling = new Feeling(s.own * 23);
  }

  get head(): THREE.Object3D { return this.rig.bones[HEAD]; }

  private dress(): void {
    const { geometry, material, outfit } = this.body;
    this.rig.fitHands(geometry);
    const mesh = new THREE.SkinnedMesh(geometry, mirrors(material));
    mesh.castShadow = mesh.receiveShadow = !this.weak;
    roomFor(mesh, 0.88, 1.48);
    thrifty(mesh, 0.18);
    this.root.add(mesh);
    mesh.bind(this.rig.skeleton, new THREE.Matrix4());
    const neck = this.rig.frame.neck;
    this.face = new Face(this.body, NIGHT, (outfit.eyes.y - outfit.frame.neck) * outfit.build!.head, neck, false);
    this.head.add(this.face.eyes);
    this.face.ahead(LIDS);
  }

  live(dt: number, stance: Partial<Stance>): void {
    if (!this.face && this.body.ready) this.dress();
    const { position } = this.root, now = this.arrive.step(dt, position.x, position.z, { ...STILL, ...stance });
    if (now.at === 'bar' && !now.hold && (now.climb ?? 1) > 0.95) now.hold = 'drink';
    position.x = this.arrive.x; position.z = this.arrive.z;
    this.motion.update(dt, this.root, now);
    this.root.rotation.y = this.motion.heading;
    if (!this.face) return;
    this.prop.frame(this.root, this.rig, now.down > 0 ? undefined : now.hold, now.now, this.s.own, this.motion.chip);
    this.look(dt, now.now);
  }

  does(act: Act, delay = 0): void { this.motion.does(act, delay); }
  feel(name: FeelingName, seconds: number): void { this.feeling.feel(name, seconds); }

  private look(dt: number, time: number): void {
    let gaze: { x: number; y: number } | undefined;
    if (this.gazes) {
      this.head.worldToLocal(AT.copy(this.gaze));
      AT.y -= 0.235;
      const far = Math.hypot(AT.x, AT.z), turn = Math.atan2(AT.x, AT.z);
      if (Math.abs(turn) < 1.7) gaze = { x: Math.max(-1, Math.min(1, turn / 0.7)), y: Math.max(-1, Math.min(1, Math.atan2(AT.y, far) / 0.5)) };
    }
    const l = this.feeling.update(dt, time, { mood: this.mood, loud: this.loud, gaze });
    this.face!.express(l, time);
  }

  dispose(): void {
    this.face?.dispose();
    this.prop.dispose();
    this.rig.skeleton.dispose();
  }
}
