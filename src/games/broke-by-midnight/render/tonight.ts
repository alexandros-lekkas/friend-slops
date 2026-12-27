/** The light over the lucky table, the envelope, and money on the floor. */
import * as THREE from 'three';
import { Kit } from '../party/kit';
import { ground, PLACES } from '../sim/room';
import type { Body } from '../../party/types';
import { loan, twist, type World } from '../sim/world';

const HIGH = 5.4;

/** Light in the air or on the floor. It only ever adds, and is gone before its shape ends. */
const glow = (strength: number, fade: string) => new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color(0xffd9a0) }, strength: { value: strength } },
  vertexShader: `varying vec2 at; varying vec3 n, eye;
    void main() { at = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; eye = -p.xyz; gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform vec3 color; uniform float strength; varying vec2 at; varying vec3 n, eye;
    void main() { float facing = abs(dot(normalize(n), normalize(eye))); gl_FragColor = vec4(color, strength * (${fade}));
      #include <colorspace_fragment>
    }`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
});
/** Thin at the sides, faint at the lamp, nothing at the floor, and gone before anybody looks through it from inside. */
const BEAM = 'pow(facing, 1.8) * smoothstep(0.05, 0.6, at.y) * (1.0 - smoothstep(0.86, 1.0, at.y)) * smoothstep(3.0, 7.0, length(eye))';
const POOL = 'pow(max(0.0, 1.0 - 2.0 * distance(at, vec2(0.5))), 1.6)';

/** The most chips that lie about at once. */
const LOOSE = 160;
const CHIP = [0xd8262e, 0x1f7a4a, 0x2b4fb0, 0xe9dcc0, 0xffb83a];

export class Tonight {
  readonly root = new THREE.Group();
  private beam = new THREE.Group();
  private envelope: THREE.Object3D;
  private halo: THREE.Mesh;
  private loose: THREE.InstancedMesh;
  private lying = '';

  constructor() {
    const shaft = glow(0.225, BEAM);
    shaft.uniforms.color.value.set(0xffaa52);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 2.1, HIGH, 40, 1, true), shaft);
    cone.position.y = HIGH / 2;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(3, 48), glow(0.6, POOL));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.03;
    this.beam.add(cone, pool);
    this.envelope = new Kit().box('matte', 0xf3e6c4, 0.46, 0.3, 0.05, {}, 0.01)
      .box('matte', 0xd8c493, 0.3, 0.02, 0.056, { x: -0.105, y: 0.06, rz: -0.6 }, 0).box('matte', 0xd8c493, 0.3, 0.02, 0.056, { x: 0.105, y: 0.06, rz: 0.6 }, 0)
      .ball('satin', 0xb01830, 0.05, { z: 0.026, sz: 0.4 }, 12).build();
    this.halo = new THREE.Mesh(new THREE.CircleGeometry(0.9, 36), glow(0.6, POOL));
    this.halo.rotation.x = -Math.PI / 2;
    // A thin column, to find it from across the room.
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.36, HIGH, 20, 1, true), glow(0.2, 'pow(facing, 2.0) * (1.0 - smoothstep(0.35, 1.0, at.y))'));
    column.rotation.x = Math.PI / 2;
    column.position.z = HIGH / 2;
    this.halo.add(column);
    this.loose = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.022, 14), new THREE.MeshStandardMaterial({ roughness: 0.4, emissive: 0x2a1606 }), LOOSE);
    this.loose.count = 0;
    this.loose.setColorAt(0, new THREE.Color());
    this.loose.frustumCulled = false;
    this.root.add(this.beam, this.envelope, this.halo, this.loose);
    this.frame();
  }

  /** Money somebody lost on the floor: more chips for more money. */
  private spilt(w?: World): void {
    const chips = w?.chips ?? [], key = chips.map((c) => c.id).join();
    if (key === this.lying) return;
    this.lying = key;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    let n = 0;
    for (const pile of chips) {
      const many = 3 + Math.min(7, Math.round((pile.amt / loan(w!.day)) * 60));
      for (let i = 0; i < many && n < LOOSE; i++) {
        // Two short stacks and the rest strewn round them.
        const r = (k: number) => Math.abs(Math.sin(pile.id * 12.9898 + i * 78.233 + k * 37.7) * 43758.5453) % 1;
        const stack = i < many / 2, turn = r(1) * 6.28, far = stack ? 0.02 : 0.12 + r(2) * 0.2;
        at.set(pile.x + Math.cos(turn) * far, 0.02 + (stack ? i * 0.024 : 0), pile.z + Math.sin(turn) * far);
        this.loose.setMatrixAt(n, m.compose(at, q.setFromEuler(e.set(stack ? 0 : r(3) * 0.3, turn, 0)), one));
        this.loose.setColorAt(n++, c.setHex(CHIP[Math.floor(r(4) * CHIP.length)]));
      }
    }
    this.loose.count = n;
    this.loose.instanceMatrix.needsUpdate = true;
    if (this.loose.instanceColor) this.loose.instanceColor.needsUpdate = true;
  }

  /** `me` holds it low in front, so it does not hide what I look at. */
  frame(w?: World, poses: Body[] = [], me = -1): void {
    this.spilt(w);
    // Nothing on the front page.
    const rule = w?.phase === 'day' ? twist(w) : undefined;
    const place = w?.phase === 'day' ? PLACES[w.tonight.spot] : undefined;
    // Whoever sits in the light would only look through it.
    this.beam.visible = Boolean(place) && w!.players[me]?.at !== w!.tonight.spot;
    if (place) {
      this.beam.position.y = ground(place.x, place.z);
      this.beam.position.x += (place.x - this.beam.position.x) * 0.08;
      this.beam.position.z += (place.z - this.beam.position.z) * 0.08;
    }
    const it = rule === 'parcel' ? w!.tonight.parcel : undefined;
    this.envelope.visible = Boolean(it);
    this.halo.visible = Boolean(it && it.by < 0);
    if (!w || !it) return;
    const by = poses[it.by];
    const x = by?.x ?? it.x, z = by?.z ?? it.z;
    const bob = Math.sin(w.clock * 3) * 0.06;
    if (it.by === me && by) {
      this.envelope.position.set(x + Math.sin(by.yaw) * 0.75, by.y + 1.12, z + Math.cos(by.yaw) * 0.75);
      this.envelope.rotation.set(-0.5, by.yaw + Math.PI, 0);
    } else {
      this.envelope.position.set(x, by ? by.y + 2.55 + bob : 0.7 + bob, z);
      this.envelope.rotation.set(0, w.clock * 1.8, 0);
    }
    this.envelope.position.y += ground(x, z);
    this.halo.position.set(x, ground(x, z) + 0.04, z);
    const pulse = 1 + Math.sin(w.clock * 4) * 0.12;
    this.halo.scale.set(pulse, pulse, 1);
  }
}
