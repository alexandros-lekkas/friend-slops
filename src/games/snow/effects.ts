import { look, Particles, Shape } from '../../render/particles';
import type { LitScene } from '../../render/light';
import { FIRE, type News } from './rules';

const TAU = Math.PI * 2;
const PUFF = look(Shape.puff, '#eef6ff', { alpha: 0.75, life: [0.4, 0.8], size: [0.13, 0.24], grow: 3, drag: 3.6, gravity: 0.6 });
const CLOUD = look(Shape.puff, '#e6f1ff', { alpha: 0.7, life: [0.7, 1.3], size: [0.3, 0.55], grow: 3.2, drag: 2.8, gravity: -0.1 });
const LUMP = look(Shape.chip, '#f2f8ff', { life: [0.5, 0.95], size: [0.022, 0.06], gravity: 13, drag: 0.6, spin: 9 });
const STAR = look(Shape.burst, '#ffffff', { bright: 1.05, life: [0.17, 0.22], size: [0.45, 0.55], grow: 1.5, glow: 0.4, lit: 0 });
const STEAM = look(Shape.puff, '#e2e8ea', { alpha: 0.5, life: [0.8, 1.7], size: [0.22, 0.42], grow: 3.6, drag: 1.7, gravity: -1.6 });
const SPARK = look(Shape.glow, '#ff9a3c', { bright: 1.6, life: [0.9, 2.1], size: [0.03, 0.06], grow: 0.3, glow: 1, lit: 0, drag: 0.6, gravity: -0.9 });
const WARM = look(Shape.glow, '#ffd17a', { bright: 1.4, life: [0.5, 0.9], size: [0.06, 0.12], grow: 0.4, glow: 1, lit: 0, drag: 1.5, gravity: -0.6 });
const RING = look(Shape.ring, '#dff0ff', { alpha: 0.35, life: [0.45, 0.5], size: [0.5, 0.5], grow: 5, lit: 0, glow: 0.3 });
const SMOKE = look(Shape.puff, '#9aa6c4', { alpha: 0.28, life: [3.5, 5.5], size: [0.2, 0.32], grow: 5.5, drag: 0.4, gravity: -0.16 });
const SPRAY = look(Shape.puff, '#eef6ff', { alpha: 0.4, life: [0.25, 0.5], size: [0.07, 0.13], grow: 2.4, drag: 2.5, gravity: 2.5 });
const PAPER = ['#e86b49', '#36baaa', '#ffd35c', '#f6ead3'].map(c => look(Shape.chip, c, { life: [1.3, 2.5], size: [0.05, 0.1], gravity: 3, drag: 1.9, spin: 8 }));

/** Everything that flies about: snow, steam, sparks, and paper when somebody scores. */
export class Snowfx {
  private dots = new Particles();
  private due = 0;
  private puff = 0;
  constructor(scene: LitScene, private chimneys: readonly (readonly [number, number, number])[]) {
    this.dots.ambient.setRGB(0.95, 1.02, 1.2);
    this.dots.lamps = scene.lights;
    scene.add(this.dots.mesh);
  }

  private crown(l: ReturnType<typeof look>, n: number, x: number, y: number, z: number, out: number, up: number, scale = 1) {
    const turn = Math.random() * TAU;
    for (let i = 0; i < n; i++) {
      const a = turn + i / n * TAU, k = 0.5 + Math.random() * 0.7;
      this.dots.spawn(l, x + Math.sin(a) * 0.12, y, z + Math.cos(a) * 0.12, Math.sin(a) * out * k, up * (0.5 + Math.random() * 0.8), Math.cos(a) * out * k, scale, 0.02);
    }
  }

  tell({ k, x, z, y = 1 }: News) {
    if (k === 'puff') { this.crown(PUFF, 4, x, y, z, 1.6, 1); this.crown(LUMP, 6, x, y, z, 2.4, 2.2, 0.7); }
    if (k === 'hit') { this.dots.spawn(STAR, x, y + 0.1, z); this.crown(PUFF, 8, x, y, z, 2.6, 1.6); this.crown(LUMP, 14, x, y, z, 3.4, 3.4); }
    if (k === 'freeze') { this.crown(CLOUD, 9, x, 0.6, z, 2.2, 1.2); this.crown(LUMP, 14, x, 1, z, 2.6, 4); this.dots.spawn(RING, x, 0.3, z); }
    if (k === 'free') { this.crown(PUFF, 10, x, 0.8, z, 3, 2); this.crown(LUMP, 24, x, 0.9, z, 4.4, 4.6, 1.3); this.crown(WARM, 7, x, 1, z, 1.4, 1.6); }
    if (k === 'scoop') { this.crown(PUFF, 9, x, 0.5, z, 2.8, 2.2); this.crown(LUMP, 10, x, 0.7, z, 3, 4); }
    if (k === 'burst') { this.dots.spawn(RING, x, 0.4, z, 0, 0, 0, 1.5); this.crown(CLOUD, 14, x, 0.7, z, 4.2, 1.8, 1.2); this.crown(LUMP, 40, x, 0.8, z, 6, 6, 1.6); }
    if (k === 'melt') { this.crown(STEAM, 9, x, 0.6, z, 1.1, 1.4); }
    if (k === 'pack') { this.crown(PUFF, 5, x, 0.5, z, 1.9, 1); this.crown(LUMP, 9, x, 0.7, z, 2.6, 3); }
    if (k === 'drop' || k === 'back' || k === 'steal') this.crown(WARM, 10, x, k === 'drop' ? 0.5 : 1.9, z, 1.9, 2.4);
    if (k === 'score') { this.crown(WARM, 16, x, 2.3, z, 2.6, 3); for (const p of PAPER) this.crown(p, 14, x, 2.2, z, 3.4, 5.6); }
  }

  /** Behind a ball and under quick feet. */
  spray(x: number, y: number, z: number, vx: number, vz: number, scale = 1) {
    this.dots.spawn(SPRAY, x, y, z, vx + Math.random() - 0.5, 0.7 + Math.random(), vz + Math.random() - 0.5, scale, 0.02);
  }

  begin(dt: number) { this.dots.begin(dt); }
  end(dt: number) {
    if ((this.due -= dt) < 0) {
      this.due = 0.1;
      this.dots.spawn(SPARK, FIRE.x + Math.random() * 0.8 - 0.4, 0.9, FIRE.z + Math.random() * 0.8 - 0.4, Math.random() - 0.5, 1.3 + Math.random() * 1.4, Math.random() - 0.5);
    }
    if ((this.puff -= dt) < 0) {
      this.puff = 0.4;
      const [x, y, z] = this.chimneys[Math.floor(Math.random() * this.chimneys.length)];
      this.dots.spawn(SMOKE, x, y, z, 0.25, 0.7, 0.1);
    }
    this.dots.end();
  }
}
