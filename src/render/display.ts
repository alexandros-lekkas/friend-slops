/** One canvas and graphics context shared by the plaza and every game. */
import * as THREE from 'three';
import { measureHeight, pictureHeight } from '../glass';
import { Fit } from './fit';
import { Cutter } from './cut';
import { LIFT } from './lift';
import { Post } from './post';
import { PHONE, PLAIN, ULTRA, quality } from './quality';
import { SMOOTHED } from './smooth';
import { TILE_UNIFORMS, tilesReady } from './tiles';
import { warm } from './warm';
import type { Effects } from './effects';

export const EXPOSURE = 1.6;
export const NIGHT = new THREE.Color('#324660').multiplyScalar(0.68 / EXPOSURE);
export const MOON = new THREE.Color('#a4bbea');
export const FILL = new THREE.Color('#566fa0');

export class Display {
  readonly renderer: THREE.WebGLRenderer;
  readonly cutter: Cutter;
  effects?: Effects;
  built = false;
  drawn = false;
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.06, 150);
  moon = new THREE.DirectionalLight(MOON, 0.55);
  ambient = new THREE.HemisphereLight(FILL, '#262430', 0.55);
  fog = new THREE.FogExp2(NIGHT, 0.02);
  /** Seats of the people speaking right now. Voice chat fills it. */
  readonly talkers = new Set<number>();
  /** How loud each of them is, by seat. */
  readonly levels: number[] = [];
  post?: Post;
  /** The same, also while the picture goes straight to the screen. */
  passes?: Post;
  /** The settings board is open. */
  tuning = false;
  /** A real match, no chapter of How to play. Low has no drifting mist, and nobody clears the air by a click while hunted: that comes with the next match (begin). */
  hunted = false;
  /** Slow computers get less to draw instead of fewer frames. */
  readonly fit: Fit;
  /** For stage.ts, which draws the sets behind the menus on the same canvas. */
  get tools() {
    const { renderer, post, moon, ambient, fog, fit } = this;
    return { renderer, post, moon, ambient, fog, fit };
  }

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: SMOOTHED, powerPreference: 'high-performance' });
    // Asked now, while the card has nothing to do. three.js asks at the first picture, and then waits for every shader before it.
    this.renderer.capabilities.getMaxAnisotropy();
    // Before the first shader is made.
    this.cutter = new Cutter(this.renderer);
    // For public/playlog.js, which would ask while the card is busy.
    const gl = this.renderer.getContext();
    canvas.dataset.card = String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.CustomToneMapping;
    this.renderer.toneMappingExposure = EXPOSURE;
    this.renderer.info.autoReset = false;
    if (!PLAIN) this.post = this.passes = new (LIFT.post ?? Post)(this.renderer);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.setScalar(PLAIN ? 1024 : 2048);
    this.moon.shadow.bias = -0.0005;
    this.moon.shadow.normalBias = 0.05;
    Object.assign(this.moon.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 });
    this.fit = new Fit(this.renderer, this.moon, this.post, canvas);
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  paint(): void {
    // Upload the texture array as soon as its pixels arrive. Otherwise the
    // first lobby draw pays for 10 MB of copies and mipmaps all at once.
    void tilesReady().then(() => {
      const tiles = TILE_UNIFORMS.tiles.value;
      if (PHONE && tiles.image.data && !this.renderer.getContext().isContextLost()) this.renderer.initTexture(tiles);
    });
  }

  /** For a film: a picture of exactly this many pixels, whatever the window. Without, the window again. */
  frame(size?: [number, number]): void {
    this.fit.size = size;
    this.resize();
  }

  /** The sets behind the menus may draw fewer pixels than a match. */
  share(part: number): void {
    if (part === this.fit.share) return;
    this.fit.share = part;
    this.resize();
  }

  private resize(): void {
    this.fit.resize();
    const [w, h] = this.fit.size ?? [innerWidth, measureHeight()];
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /**
   * Low goes straight to the screen, everything else through post.ts. Somebody chose the other way: its shaders are made off to the
   * side, and the picture goes on as it was until they are there. `ahead`: make them already, somebody may choose it soon. A page with
   * Ultra never changes over, it is loaded again.
   * Call it right before drawing: a new size wipes the screen.
   */
  redress(scene: THREE.Scene, camera: THREE.PerspectiveCamera, ahead = false): void {
    if (this.hunted) return;
    const right = quality.bare === !this.post;
    if (right && (!ahead || PHONE || ULTRA)) return;
    const bare = right !== quality.bare;
    if (this.other?.bare !== bare || this.other.scene !== scene) this.make(bare, scene, camera);
    if (right || !this.other!.ready) return;
    this.dress(this.dressFor(bare));
    // What it was until now is there as well.
    this.other = { bare: !bare, scene, ready: true };
  }
  begin(): void {
    this.other = undefined;
    this.dress(this.dressFor(quality.bare));
    this.built = true;
  }
  /** The way of drawing that is not in use, and whether its shaders are there for this scene. */
  private other?: { bare: boolean; scene: THREE.Scene; ready: boolean };
  private make(bare: boolean, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    const mine = { bare, scene, ready: false };
    this.other = mine;
    const post = this.dressFor(bare);
    void Promise.all([warm(this.renderer, scene, camera, post?.scene, () => mine === this.other), post?.compile(), post && this.effects?.dots.warm(this.renderer, camera)])
      .catch(() => undefined).then(() => (mine.ready = true));
  }
  private dressFor(bare: boolean): Post | undefined {
    if (bare) return undefined;
    if (!this.passes) {
      this.passes = new (LIFT.post ?? Post)(this.renderer);
      if (this.built) this.passes.build();
    }
    return this.passes;
  }
  private dress(post?: Post): void {
    if (post === this.post) return;
    this.post = this.fit.post = post;
    this.drawn = false;
    this.effects?.dots.fades(null, null, this.camera);
    this.resize();
  }

  spot(x: number, y: number, z: number): { x: number; y: number; behind: boolean } {
    const v = new THREE.Vector3(x, y, z).applyMatrix4(this.camera.matrixWorldInverse);
    const behind = v.z > -0.1;
    v.applyMatrix4(this.camera.projectionMatrix);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * pictureHeight(), behind };
  }

  /** For tests. */
  get stats() {
    return { ...this.renderer.info.render, sharp: this.fit.sharp, quality: quality.about };
  }

  get element(): HTMLCanvasElement {
    return this.canvas;
  }
}
