/** Small, local-only flourishes. The rules and the network never depend on these. */
import { CircleGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { DUST, DROP, FOAM, LEAF, SPARK } from '../render/particle-looks';
import { look, Particles, Shape } from '../render/particles';
import { swaying } from '../settings';

export type Burst = 'dust' | 'splash' | 'sparks' | 'leaves' | 'confetti';
const CONFETTI = ['#ef6657', '#f4c95d', '#66b9a2', '#9a7bb0'].map(color =>
  look(Shape.chip, color, { life: [1, 1.8], size: [0.07, 0.12], gravity: 4, drag: 1, spin: 5 }));
const FOOTPRINTS = 64, LIFE = 4;
const UP = new Vector3(0, 1, 0), ROT = new Quaternion(), SCALE = new Vector3(), POSITION = new Vector3(), MATRIX = new Matrix4();
const FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** One pooled particle mesh and one pooled footprint mesh per game scene. */
export class Juice {
  private particles = new Particles();
  private prints = new InstancedMesh(new CircleGeometry(1, 8), new MeshBasicMaterial({ color: '#503d31', transparent: true, opacity: 0.24, depthWrite: false }), FOOTPRINTS);
  private feet: { x: number; y: number; z: number; yaw: number; born: number }[] = [];
  private next = 0;
  private shakeLeft = 0;
  private shakeSize = 0;
  private kickLeft = 0;
  private kickSize = 0;
  private time = 0;

  constructor(scene: Object3D) {
    this.particles.ambient.setRGB(0.8, 0.8, 0.8);
    this.prints.instanceMatrix.setUsage(DynamicDrawUsage);
    this.prints.count = 0;
    this.prints.frustumCulled = false;
    scene.add(this.particles.mesh, this.prints);
  }

  /** A bounded burst at a world position. Cosmetic randomness never enters the simulation. */
  burst(kind: Burst, x: number, y: number, z: number, strength = 1): void {
    strength = Math.max(0, Math.min(3, strength));
    const count = Math.round((kind === 'confetti' ? 24 : kind === 'splash' ? 15 : 10) * strength);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2, speed = (0.5 + Math.random() * 2) * strength;
      const appearance = kind === 'dust' ? DUST : kind === 'splash' ? (i % 3 ? DROP : FOAM) : kind === 'sparks' ? SPARK : kind === 'leaves' ? LEAF : CONFETTI[i % CONFETTI.length];
      this.particles.spawn(appearance, x, y + 0.05, z, Math.cos(angle) * speed, (0.6 + Math.random() * 2.5) * strength, Math.sin(angle) * speed, 1, y);
    }
  }

  /** Camera movement is suppressed by both the player's setting and reduced motion. */
  shake(strength = 0.12): void { if (swaying() && !reduced()) { this.shakeSize = Math.max(this.shakeSize, Math.min(0.5, Math.max(0, strength))); this.shakeLeft = 0.35; } }
  kick(strength = 0.18): void { if (swaying() && !reduced()) { this.kickSize = Math.max(this.kickSize, Math.min(0.6, Math.max(0, strength))); this.kickLeft = 0.3; } }

  /** Alternating feet sit on the ground and fade by shrinking, all in one draw. */
  foot(x: number, y: number, z: number, yaw: number, side: number): void {
    const offset = side * 0.12;
    this.feet[this.next] = { x: x + Math.cos(yaw) * offset, y: y + 0.015, z: z - Math.sin(yaw) * offset, yaw, born: this.time };
    this.next = (this.next + 1) % FOOTPRINTS;
  }

  begin(dt: number): void { this.time += dt; this.particles.begin(dt); }
  end(): void {
    this.particles.end();
    this.prints.count = this.feet.length;
    this.feet.forEach((p, i) => {
      const size = Math.max(0, Math.min(1, (LIFE - (this.time - p.born)) * 2));
      POSITION.set(p.x, p.y, p.z);
      ROT.setFromAxisAngle(UP, p.yaw).multiply(FLAT);
      SCALE.set(0.09 * size, 0.16 * size, 1);
      this.prints.setMatrixAt(i, MATRIX.compose(POSITION, ROT, SCALE));
    });
    if (this.feet.length) this.prints.instanceMatrix.needsUpdate = true;
  }

  camera(dt: number, camera: PerspectiveCamera): void {
    if (!swaying() || reduced()) this.shakeLeft = this.kickLeft = 0;
    if (this.shakeLeft > 0) {
      const k = this.shakeSize * this.shakeLeft / 0.35;
      camera.rotateZ(Math.sin(this.time * 66) * k);
      camera.rotateX(Math.cos(this.time * 53) * k * 0.5);
      this.shakeLeft = Math.max(0, this.shakeLeft - dt);
    } else this.shakeSize = 0;
    if (this.kickLeft > 0) {
      camera.translateZ(this.kickSize * this.kickLeft / 0.3);
      this.kickLeft = Math.max(0, this.kickLeft - dt);
    } else this.kickSize = 0;
    camera.updateMatrixWorld();
  }
}
