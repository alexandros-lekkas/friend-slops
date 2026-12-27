import { measureHeight } from '../glass';
/** Puts what quality.ts decides into effect: how many pixels, how smooth, and how often the moon's shadow is drawn. */
import * as THREE from 'three';
import type { Post } from './post';
import type { LitScene } from './light';
import { PHONE, quality } from './quality';

export class Fit {
  /** Set while a film is made: this many pixels, and no judging how fast the machine is. */
  size?: [number, number];
  private active?: LitScene;
  private done = -1;
  private frame = 0;
  private mark: WebGLSync | null = null;
  /** Pixels of the 3D picture for each of the page. */
  sharp = 1;

  constructor(private renderer: THREE.WebGLRenderer, public post?: Post) {}

  /** The page has a new size, or the picture gets more or fewer pixels. */
  resize(): void {
    const [w, h] = this.size ?? [innerWidth, measureHeight()];
    const { samples } = quality.now;
    this.done = quality.version;
    this.sharp = this.size ? 1 : quality.ratio(w, h);
    // setPixelRatio also resizes the canvas, with the old width and height.
    this.renderer.setDrawingBufferSize(w, h, this.sharp);
    const { post, renderer: { domElement } } = this;
    if (post && post.scene.samples !== samples) {
      post.scene.samples = samples;
      post.scene.dispose();
    }
    post?.resize(domElement.width, domElement.height);
  }

  /** The card's own stopwatch. Only some browsers have it, and on phones, which draw in tiles, it says little. */
  private watch?: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private timing = false;
  private stopwatch(gl: WebGL2RenderingContext, ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }, tell: (seconds: number, exact: boolean) => void): void {
    if (this.timing || gl.isContextLost() || gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) return;
    const query = gl.createQuery();
    if (!query) return;
    this.timing = true;
    gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
    queueMicrotask(() => {
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      const from = performance.now();
      const look = () => {
        const lost = gl.isContextLost();
        if (!lost && !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE) && performance.now() - from < 1000) return void setTimeout(look, 8);
        // Another program or a change of its clock can spoil it.
        const fair = !lost && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE) && !gl.getParameter(ext.GPU_DISJOINT_EXT);
        if (fair && !document.hidden) tell(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e9, true);
        gl.deleteQuery(query);
        this.timing = false;
      };
      setTimeout(look, 8);
    });
  }

  /** How long the card takes: puts a mark after everything this frame draws, and looks when it gets there. */
  clock(tell: (seconds: number, exact: boolean) => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (this.watch === undefined) this.watch = PHONE ? null : gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (this.watch) return this.stopwatch(gl, this.watch, tell);
    const from = performance.now();
    queueMicrotask(() => {
      if (this.mark || gl.isContextLost()) return;
      const sent = performance.now();
      const mark = (this.mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0));
      if (!mark) return;
      gl.flush();
      const look = () => {
        const now = performance.now();
        const done = gl.isContextLost() || gl.getSyncParameter(mark, gl.SYNC_STATUS) === gl.SIGNALED;
        if (!done && now - from < 400) return void setTimeout(look, 1);
        gl.deleteSync(mark);
        this.mark = null;
        // The card starts while the page is still sending, so half of that counts.
        if (!document.hidden) tell((now - sent + (sent - from) / 2) / 1000, false);
      };
      setTimeout(look, 1);
    });
  }

  release(scene: LitScene): void {
    if (scene !== this.active) return scene.unload();
    scene.leave();
    this.active = undefined;
  }

  /** The next place gets its light while this one is still on the screen. What both are made of keeps the light it is seen in. */
  prepare(scene: LitScene): void {
    const seen = new Set<THREE.Material>();
    this.active?.traverse((o) => { if (o instanceof THREE.Mesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) seen.add(m); });
    scene.reflect(this.renderer);
    scene.baked?.apply(scene, seen);
  }

  /** Start a picture with the active place's shadow map at the current resolution. */
  update(scene: LitScene, dt: number, busy = 0, menu = false): void {
    if (scene !== this.active) {
      this.active?.leave();
      scene.enter(this.renderer);
      this.active = scene;
      this.frame = 0;
      quality.between();
    }
    const { shadow } = scene.moon;
    const probe = menu && quality.asks && this.frame < 120;
    if (!this.size && !probe) quality.frame(dt, busy);
    const version = quality.version;
    if (quality.free && !this.size && this.frame++ % (probe ? 2 : quality.curious ? 3 : 12) === 0) this.clock((s, exact) => {
      if (scene !== this.active || version !== quality.version) return;
      if (probe) quality.menu(exact ? s : Math.min(s, Math.max(dt, 0.004)), this.renderer.domElement.width * this.renderer.domElement.height / 1e6);
      else quality.card(s, exact);
    });
    if (this.done !== quality.version) this.resize();
    if (shadow.mapSize.x === quality.now.shadow) return;
    shadow.mapSize.setScalar(quality.now.shadow);
    shadow.map?.dispose();
    shadow.map = null;
  }
}
