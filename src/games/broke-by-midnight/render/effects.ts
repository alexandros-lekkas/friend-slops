/** What flies through the room for a moment: sums over heads and thrown shoes. */
import * as THREE from 'three';
import { Kit, paint } from '../party/kit';
import { DISPLAY } from './art';

interface Shoe { mesh: THREE.Object3D; from: THREE.Vector3; to: THREE.Vector3; t: number; long: number; away?: THREE.Vector3 }
const REST = 0.55;

export class Effects {
  private floats: { sprite: THREE.Sprite; life: number }[] = [];
  private shoes: Shoe[] = [];
  /** Every throw is a copy of this one, so nothing new is built or left behind. */
  private shoe?: THREE.Object3D;

  constructor(private scene: THREE.Scene) {}

  float(text: string, color: string, x: number, y: number, z: number, big: boolean): void {
    const map = paint(512, 128, (g, w, h) => {
      g.font = `${big ? 88 : 62}px ${DISPLAY}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 16;
      g.lineJoin = 'round';
      g.strokeStyle = '#180a0e';
      g.strokeText(text, w / 2, h / 2);
      g.fillStyle = color;
      g.fillText(text, w / 2, h / 2);
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false }));
    sprite.scale.set(1.2, 0.3, 1);
    // Friends at one table finish together: a sum that would cover another one goes above it.
    while (this.floats.some((f) => f.life > 0.6 && Math.hypot(f.sprite.position.x - x, f.sprite.position.z - z) < 0.5 && Math.abs(f.sprite.position.y - y) < 0.28)) y += 0.3;
    sprite.position.set(x, y, z);
    this.scene.add(sprite);
    this.floats.push({ sprite, life: 1.8 });
  }

  /** `long` is how many seconds it flies. After a hit it bounces off to the side. */
  throwShoe(from: THREE.Vector3, to: THREE.Vector3, long: number, hit: boolean): void {
    this.shoe ??= new Kit().box('satin', 0x4a2214, 0.13, 0.09, 0.3, {}, 0.04).box('satin', 0x4a2214, 0.12, 0.14, 0.14, { y: 0.07, z: -0.08 }, 0.05).build();
    const mesh = this.shoe.clone();
    const back = from.clone().sub(to).setY(0).normalize();
    this.scene.add(mesh);
    this.shoes.push({ mesh, from, to, t: 0, long, ...(hit && { away: new THREE.Vector3(back.x * 1.6 - back.z * 1.4, 2.2, back.z * 1.6 + back.x * 1.4) }) });
  }

  frame(dt: number): void {
    this.floats = this.floats.filter((f) => {
      f.life -= dt;
      f.sprite.position.y += dt * 0.45;
      f.sprite.material.opacity = Math.min(1, f.life * 2);
      if (f.life > 0) return true;
      this.scene.remove(f.sprite);
      f.sprite.material.map?.dispose();
      f.sprite.material.dispose();
      return false;
    });
    this.shoes = this.shoes.filter((f) => {
      f.t += dt;
      const { position, rotation } = f.mesh;
      const late = f.t - f.long;
      if (late < 0) {
        const u = f.t / f.long;
        position.lerpVectors(f.from, f.to, u);
        position.y += Math.sin(u * Math.PI) * 0.4;
      } else {
        position.copy(f.to);
        if (f.away) position.addScaledVector(f.away, late);
        position.y = Math.max(0.05, position.y - 4.9 * late * late);
      }
      rotation.set(f.t * 14, f.t * 3, 0);
      if (late < REST) return true;
      this.scene.remove(f.mesh);
      return false;
    });
  }
}
