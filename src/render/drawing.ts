/** The single canvas and its passes live for the page. A place owns only its scene, camera and the values for this picture. */
import * as THREE from 'three';
import { settings } from '../settings';
import { Fit } from './fit';
import { Cutter } from './cut';
import { smooth, surface } from './kit';
import { otherLook } from './makeway';
import { LIFT } from './lift';
import type { LitScene } from './light';
import { gradeShift, sunlight } from './mist';
import type { Particles } from './particles';
import { Post, type Air, type Glow } from './post';
import { PHONE, PLAIN, ULTRA, quality } from './quality';
import { SMOOTHED, onScreen } from './smooth';
import { warm } from './warm';

type Picture = Partial<Omit<Air, 'mist' | 'time' | 'fine' | 'direction' | 'glow'>> & {
  bright?: number; glows?: Glow[]; fixed?: boolean; fresh?: boolean; every?: number;
  /** A reflection, soft particles or walls that the camera can look through. */
  water?: THREE.Object3D; dots?: Particles; paint?: () => void;
};
const nobody = new THREE.Vector4();

export class Drawing {
  readonly renderer: THREE.WebGLRenderer;
  readonly cutter: Cutter;
  readonly fit: Fit;
  post?: Post;
  private passes?: Post;
  private bed = false;
  dots?: Particles;
  readonly talkers = new Set<number>();
  readonly levels: number[] = [];
  tuning = false;
  /** Changes to visibility wait until everyone has finished the round. */
  hunted = false;
  private previous?: LitScene;
  private beat = 0;

  constructor(readonly element: HTMLCanvasElement) {
    const canvas = element;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: SMOOTHED, powerPreference: 'high-performance' });
    // Asked now, while the card has nothing to do. three.js asks at the first picture, and then waits for every shader before it.
    this.renderer.capabilities.getMaxAnisotropy();
    // For public/playlog.js, which would ask while the card is busy.
    const gl = this.renderer.getContext();
    canvas.dataset.card = String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.CustomToneMapping;
    this.renderer.info.autoReset = false;
    // The clipping hook must be in place before the first plaza shader.
    this.cutter = new Cutter(this.renderer);
    this.post = this.dressFor(PLAIN);
    this.fit = new Fit(this.renderer, this.post);
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  get stats() {
    return { ...this.renderer.info.render, sharp: this.fit.sharp, quality: quality.about };
  }

  *buildSteps() {
    this.bed = true;
    if (this.passes) yield* this.passes.buildSteps();
  }

  begin(): void {
    this.other = undefined;
    this.dress(this.dressFor(quality.bare));
  }

  private resize(): void { this.fit.resize(); }

  /**
   * Low goes straight to the screen, everything else through post.ts. Somebody chose the other way: its shaders are made off to the
   * side, and the picture goes on as it was until they are there. `ahead`: make them already, somebody may choose it soon. A page with
   * Ultra never changes over, it is loaded again.
   * Call it right before drawing: a new size wipes the screen.
   */
  redress(scene: THREE.Scene, camera: THREE.PerspectiveCamera, ahead = false): void {
    if (this.hunted) return;
    if (this.other && this.other.scene !== scene) this.other = undefined;
    const right = quality.bare === !this.post;
    if (right && (!ahead || PHONE || ULTRA)) return;
    const bare = right !== quality.bare;
    if (this.other?.bare !== bare) this.make(bare, scene, camera);
    if (right || !this.other!.ready) return;
    this.dress(this.dressFor(bare));
    // What it was until now is there as well.
    this.other = { bare: !bare, scene, ready: true };
  }
  /** The way of drawing that is not in use, and whether its shaders are there for this scene. */
  private other?: { bare: boolean; scene: THREE.Scene; ready: boolean };
  private make(bare: boolean, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    const mine = { bare, scene, ready: false };
    this.other = mine;
    const post = this.dressFor(bare);
    void Promise.all([warm(this.renderer, scene, camera, post?.scene, () => mine === this.other), post?.compile(), post && this.dots?.warm(this.renderer, camera)])
      .catch(() => undefined).then(() => (mine.ready = true));
  }
  /** What came into a place while it is on the screen, before it has to be there at once: a few milliseconds at a time. */
  getReady(scene: THREE.Scene, camera: THREE.PerspectiveCamera, alive: () => boolean): Promise<void> {
    return warm(this.renderer, scene, camera, this.post?.scene, alive);
  }
  private dressFor(bare: boolean): Post | undefined {
    if (bare) return undefined;
    if (!this.passes) {
      this.passes = new (LIFT.post ?? Post)(this.renderer);
      if (this.bed) this.passes.build();
    }
    return this.passes;
  }
  private dress(post?: Post): void {
    if (post === this.post) return;
    this.post = this.fit.post = post;
    this.previous = undefined;
    this.resize();
  }

  /** A short-lived room owns its meshes and maps. The canvas, passes and common finishes survive. */
  release(scene: LitScene, ...loose: (THREE.Object3D | undefined)[]): void {
    if (this.previous === scene) this.previous = undefined;
    if (this.other?.scene === scene) this.other = undefined;
    const resources = new Set<{ dispose(): void }>();
    const gather = (o: THREE.Object3D) => {
      if (o instanceof THREE.InstancedMesh) resources.add(o);
      if (o instanceof THREE.SkinnedMesh) resources.add(o.skeleton);
      if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line) {
        if (o.geometry.userData.keep) return; // the wardrobe owns these
        resources.add(o.geometry);
      } else if (!(o instanceof THREE.Sprite)) return;
      for (const m of [o.material, otherLook(o) ?? []].flat()) {
        if (m === surface || m === smooth || resources.has(m)) continue;
        resources.add(m);
        for (const value of Object.values(m)) if (value instanceof THREE.Texture) resources.add(value);
      }
    };
    scene.traverse(gather);
    for (const prop of loose) prop?.traverse(gather);
    scene.mood.reflections?.[0].traverse(gather);
    for (const item of resources) item.dispose();
    this.fit.release(scene);
    scene.clear();
  }

  /** Set all frame state here. A warm-up, portrait or a second place can use the canvas again in the very same turn. */
  draw(scene: LitScene, camera: THREE.PerspectiveCamera, time: number, o: Picture = {}): void {
    scene.baked?.apply(scene);
    if (!o.fixed && !this.fit.size) this.redress(scene, camera, this.tuning);
    const { renderer: r, post } = this, { moon, fog, mood } = scene;
    const { toneMappingExposure, shadowMap, autoClear } = r, { autoUpdate } = shadowMap;
    const target = r.getRenderTarget();
    const read = o.dots && this.previous === scene && post && post.scene.samples > 0 && !r.extensions.has('WEBGL_multisampled_render_to_texture');
    if (this.previous !== scene || !moon.shadow.map) this.beat = 0;
    this.previous = undefined;
    if (scene.sky) scene.sky.material.uniforms.time.value = time;
    sunlight.value.set(scene.sunlight);
    gradeShift.value[0] = (mood.saturation ?? 1) - 1;
    gradeShift.value[1] = (mood.contrast ?? 1) - 1;
    gradeShift.value[2] = (mood.bloom ?? 1) - 1;
    r.info.reset();
    r.toneMappingExposure = mood.exposure * (o.bright ?? 1) * 1.3 ** settings.light;
    shadowMap.autoUpdate = !!o.fresh || this.beat++ % Math.max(o.every ?? 1, quality.now.every) === 0;
    const paint = o.paint ?? (() => r.render(scene, camera));
    try {
      o.dots?.fades(read ? post!.scene.depthTexture : null, read ? post!.air.texture : null, camera);
      if (!post) {
        onScreen(r, paint);
        this.previous = scene;
        return;
      }
      if (o.water) LIFT.mirror?.(r, scene, camera, o.water, post.scene);
      r.setRenderTarget(post.scene);
      paint();
      const { dread = 0, ghost = 0, red = 0, hunter = nobody, walls, part, camp = true } = o;
      post.draw(camera, moon, o.glows ?? [], { mist: fog.color, time, fine: quality.now.fine, dread, ghost, red, hunter, walls, part, camp, direction: scene.direction, glow: mood.glow });
      if (read) o.dots?.smoke(r, camera, dread, ghost);
      this.previous = scene;
    } finally {
      if (r.getRenderTarget() !== target) r.setRenderTarget(target);
      shadowMap.autoUpdate = autoUpdate;
      r.toneMappingExposure = toneMappingExposure;
      r.autoClear = autoClear;
      gradeShift.value.fill(0);
    }
  }
}
