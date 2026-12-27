/** A place supplies colours in sRGB and strengths in linear light. Its lights belong to its own scene, including during warm-up. */
import * as THREE from 'three';
import { thriftyScene } from './still';
import { bakedLight, type Bake } from './baked';
import { MOON_WAY } from './mist';
import { PLAIN, quality } from './quality';
import { folk } from './shade';
import { makeSky, veil } from './sky';
import { FACED, HEARTH, NEST, PRONE, SEEN } from './surface';
import { TREADS } from './tread';
import { HOLE, SKIN_LIGHT, VEIL } from './skin';

type Color = THREE.ColorRepresentation;
export interface Mood {
  sun: [color: Color, strength: number];
  sky: [above: Color, below: Color, strength: number];
  fog: [color: Color, density: number];
  exposure: number;
  direction?: [number, number, number];
  lamps?: [reach: number, decay: number, count?: number];
  air?: number;
  /** Threshold for a highlight to glow, then multipliers relative to the night picture. */
  glow?: number;
  bloom?: number;
  saturation?: number;
  contrast?: number;
  skin?: [number, number, number];
  /** Moonlight by default, a colour for day, false indoors. */
  zenith?: Color | false;
  baked?: Bake;
  reflections?: [room: THREE.Scene, intensity: number];
}

export const NIGHT = new THREE.Color('#324660').multiplyScalar(0.68 / 1.6);
export const MOON = new THREE.Color('#a4bbea'), FILL = new THREE.Color('#566fa0'), WARM = new THREE.Color('#ffb670');
export const day: Mood = {
  direction: [-37, 46, 30], sun: ['#ffe6bd', 4.11], sky: ['#d3ebff', '#d1ab85', 1.33],
  fog: ['#91d5f5', 0.0045], zenith: '#257ed4', lamps: [26, 1.5, 1], exposure: 1.34, air: 0.012, glow: 1.1, saturation: 1.12, contrast: 1.04,
};
export const night: Mood = { sun: [MOON, 0.55], sky: [FILL, '#262430', 0.55], fog: [NIGHT, 0.02], exposure: 1.6, lamps: [7.5, 1.7] };

export const dawnMist: Mood = {
  ...day, direction: [46, 12, -24], sun: ['#ffd3aa', 2.35], sky: ['#c3d9fe', '#ab8584', 1.15],
  fog: ['#bfcbd4', 0.023], zenith: '#819ed0', saturation: 0.96, air: 0.006,
};
export const goldenHour: Mood = {
  ...day, direction: [-52, 19, 12], sun: ['#ffd29b', 4], sky: ['#bddaff', '#a99070', 1.05],
  fog: ['#bac9c6', 0.0035], zenith: '#487dc2', exposure: 1.15, air: 0.002,
};
export const blueHour: Mood = {
  ...day, direction: [37, 21, -32], sun: ['#c1cbff', 1.25], sky: ['#879fea', '#aa7a8e', 1.15],
  fog: ['#8b93c9', 0.015], zenith: '#263d86', lamps: [9, 1.65, 3], glow: 0.85,
};
export const lamplitNight: Mood = {
  ...night, sun: ['#a5bfff', 0.72], sky: ['#768fd2', '#514054', 0.72], lamps: [9, 1.65, 4], fog: ['#28395c', 0.018],
};
export const storm: Mood = {
  ...day, direction: [30, 42, 28], sun: ['#e2f2fd', 0.96], sky: ['#91aec8', '#736e7d', 1.5],
  fog: ['#788e9c', 0.025], zenith: '#313e52', saturation: 0.82, lamps: [8, 1.7, 2],
};

export class LitScene extends THREE.Scene {
  readonly moon: THREE.DirectionalLight;
  readonly ambient: THREE.HemisphereLight;
  override fog: THREE.FogExp2;
  readonly lights: THREE.PointLight[] = [];
  readonly direction: THREE.Vector3;
  readonly sunlight: number[];
  private mirror?: THREE.WebGLRenderTarget;
  readonly baked;
  readonly sky;

  constructor(readonly mood: Mood, signal?: AbortSignal) {
    super();
    thriftyScene(this);
    this.baked = mood.baked && bakedLight(mood.baked, signal);
    this.direction = mood.direction ? new THREE.Vector3(...mood.direction).normalize() : MOON_WAY;
    this.sunlight = [...this.direction.toArray().map((v) => +v.toFixed(4)), mood.air ?? 1];
    this.fog = new THREE.FogExp2(...mood.fog);
    if (mood.zenith !== false) {
      this.sky = makeSky(this.direction, mood.zenith);
      this.sky.material.uniforms.haze.value = this.fog.color;
      this.add(this.sky);
    }
    this.ambient = new THREE.HemisphereLight(...mood.sky);
    const moon = this.moon = new THREE.DirectionalLight(...mood.sun);
    moon.castShadow = true;
    moon.shadow.mapSize.setScalar(quality.now.shadow);
    moon.shadow.bias = -0.0005;
    moon.shadow.normalBias = 0.05;
    Object.assign(moon.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 });
    this.aim(0, 0, 0);
    // Keep the number of lamps fixed, even when some go out, so the shaders stay the same.
    if (mood.lamps) {
      const [reach, decay, count = PLAIN ? 3 : 6] = mood.lamps;
      for (let i = 0; i < count; i++) this.lights.push(new THREE.PointLight(WARM, 0, reach, decay));
    }
    this.add(this.ambient, moon, moon.target, ...this.lights);
  }

  enter(renderer: THREE.WebGLRenderer): void {
    if (this.mood.skin) SKIN_LIGHT.value.set(...this.mood.skin);
    this.reflect(renderer);
  }

  /** What shiny things mirror. It may be made before anybody comes in. */
  reflect(renderer: THREE.WebGLRenderer): void {
    if (!this.mood.reflections || this.mirror) return;
    const [room, intensity] = this.mood.reflections, pm = new THREE.PMREMGenerator(renderer);
    try {
      this.mirror = pm.fromScene(room, 0.03);
      this.environment = this.mirror.texture;
      this.environmentIntensity = intensity;
    } finally { pm.dispose(); }
  }

  /** Props and models can stay warm between visits. The large shadow targets are needed only on screen. */
  leave(): void {
    this.unload();
    // Shared material uniforms describe only the picture about to be drawn.
    SKIN_LIGHT.value.setScalar(1);
    folk.fill(0);
    veil.deep.value = null;
    veil.reach.value.z = PRONE.value = FACED.value.z = NEST.eye.value.w = HOLE.value.w = VEIL.value = 0;
    SEEN.value.set(0, 0);
    NEST.at.value.set(0, 0, 0);
    HEARTH.value.set(0, -999, 0, 0);
    for (const v of TREADS.value) v.w = 0;
  }

  /** What only this place holds on the card. Another one may be on the screen meanwhile. */
  unload(): void {
    this.baked?.leave();
    this.mirror?.dispose();
    this.mirror = undefined;
    this.environment = null;
    for (const { shadow } of [this.moon, ...this.lights]) {
      shadow.dispose();
      shadow.map = shadow.mapPass = null;
    }
  }

  aim(x: number, y: number, z: number): void {
    this.moon.target.position.set(x, y, z);
    this.moon.position.copy(this.moon.target.position).addScaledVector(this.direction, 60);
  }
}
