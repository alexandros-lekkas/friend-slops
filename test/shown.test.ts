import * as THREE from 'three';
import { beforeEach, expect, it, vi } from 'vitest';
import './measure';

const ready = vi.hoisted(() => {
  Object.assign(globalThis, { addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) });
  return { go: [] as (() => void)[], alive: [] as (() => boolean)[], to: [] as unknown[] };
});
vi.mock('../src/render/warm', async (real) => ({
  ...(await real<object>()),
  warm: (_r: unknown, _s: unknown, _c: unknown, to: unknown, alive: () => boolean) => new Promise<void>((done) => { ready.to.push(to); ready.alive.push(alive); ready.go.push(done); }),
}));
const { Fit } = await import('../src/render/fit');
const { LitScene, night } = await import('../src/render/light');
const { Drawing } = await import('../src/render/drawing');
const { SKIN_LIGHT } = await import('../src/render/skin');
const { Stage } = await import('../src/render/stage');
const { View } = await import('../src/render/view');
const { quality } = await import('../src/render/quality');
const { choose } = await import('../src/settings');

type Loose = Record<string, unknown>;
const stageOf = (more: Loose): Loose => Object.assign(Object.create(Stage.prototype) as Loose, more);
const settled = () => new Promise((done) => setTimeout(done));

beforeEach(() => {
  choose('light', 0);
  choose('fov', 72);
  for (const list of Object.values(ready)) list.length = 0;
});

it('brightness shows behind the menu as it does in a match', () => {
  let seen = 0;
  const renderer = { toneMappingExposure: 1, info: { reset() {} }, shadowMap: {}, getRenderTarget: () => null, setRenderTarget() {}, render: () => (seen = renderer.toneMappingExposure), domElement: {} };
  const view = Object.assign(Object.create(Drawing.prototype), { fit: { size: [800, 600] }, renderer, post: { scene: {}, draw() {} } });
  const stage = stageOf({ view, scene: new LitScene({ ...night, exposure: 2 }), camera: new THREE.PerspectiveCamera(), water: { root: {} }, bright: 1 });
  const draw = () => { (stage.draw as (t: number) => void)(0); return seen; };
  expect(draw()).toBeCloseTo(2);
  choose('light', 1);
  expect(draw()).toBeCloseTo(2.6);
  choose('light', -1);
  expect(draw()).toBeCloseTo(2 / 1.3);
  expect(renderer.toneMappingExposure).toBe(1);
});

it('a chosen quality gets its pixels and its grass at once, and only then', () => {
  let sized = 0;
  const tufts = { count: 0, userData: { all: 800 } };
  const scene = new LitScene(night);
  const fit = new Fit({ domElement: {}, setDrawingBufferSize() { sized++; } } as never);
  fit.size = [1280, 720];
  fit.update(scene, 0);
  sized = 0;
  const stage = stageOf({ view: {}, tufts, wide: 0, chosen: quality.version });
  const heed = () => { fit.update(scene, 0.1); (stage.heed as (dt: number) => void)(0.1); };
  heed();
  expect(sized).toBe(0);
  quality.choose('high');
  heed();
  const most = tufts.count;
  quality.choose('low');
  heed();
  heed();
  expect(sized).toBe(2);
  expect(tufts.count).toBeLessThan(most);
});

it('drops the previous shadow on a switch and restores the canvas even if a draw fails', () => {
  const a = new LitScene({ ...night, skin: [1, 1.5, 1.7], zenith: false }), b = new LitScene(night);
  const target = new THREE.WebGLRenderTarget(), dispose = vi.spyOn(target, 'dispose');
  let bound = target;
  const r = { info: { reset() {} }, setDrawingBufferSize() {}, domElement: {}, toneMappingExposure: 2,
    shadowMap: { autoUpdate: false }, getRenderTarget: () => bound, setRenderTarget(to: typeof target) { bound = to; },
    render() { throw new Error('lost'); } };
  const fit = new Fit(r as never);
  fit.size = [800, 600];
  fit.update(a, 0);
  expect(a.sky).toBeUndefined();
  expect(SKIN_LIGHT.value.toArray()).toEqual([1, 1.5, 1.7]);
  a.moon.shadow.map = target;
  fit.update(b, 0);
  expect(SKIN_LIGHT.value.toArray()).toEqual([1, 1, 1]);
  expect(dispose).toHaveBeenCalledOnce();
  expect(a.moon.shadow.map).toBeNull();
  const drawing = Object.assign(Object.create(Drawing.prototype), { fit, renderer: r, post: { scene: {} } });
  expect(() => drawing.draw(b, new THREE.PerspectiveCamera(), 0)).toThrow('lost');
  expect([bound, r.shadowMap.autoUpdate, r.toneMappingExposure]).toEqual([target, false, 2]);
});

it('uses the room light only on the visit, including materials that first appear later', () => {
  const grid = { x: 0, y: 0, z: 0, w: 1, h: 1, d: 1, nx: 1, ny: 1, nz: 1 };
  const scene = new LitScene({ ...night, baked: { air: '', floor: '', most: 1, grid, levels: [1, 1, 1, 1] } });
  const a = new THREE.MeshStandardMaterial(), b = new THREE.MeshLambertMaterial();
  const first = a.onBeforeCompile, key = a.customProgramCacheKey();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), [a, b]);
  scene.add(mesh);
  mesh.visible = false;
  scene.baked!.apply(scene);
  expect(a.onBeforeCompile).toBe(first);
  mesh.visible = true;
  for (let visit = 0; visit < 2; visit++) {
    scene.baked!.apply(scene);
    expect(a.customProgramCacheKey()).not.toBe(key);
    const shader = { uniforms: {}, fragmentShader: '#include <lights_pars_begin>' };
    a.onBeforeCompile(shader as never, {} as never);
    expect(shader.fragmentShader).toContain('vec3 roomLight(');
    const drop = vi.spyOn((shader.uniforms as { airLight: { value: THREE.Texture } }).airLight.value, 'dispose').mockClear();
    b.dispose();
    expect(b.onBeforeCompile).toBe(first);
    scene.leave();
    expect(drop).toHaveBeenCalledOnce();
    expect(a.onBeforeCompile).toBe(first);
    expect(a.customProgramCacheKey()).toBe(key);
  }
});

it('the field of view shows only while the board is open', () => {
  const stage = stageOf({ view: { tuning: true }, wide: 0, chosen: quality.version });
  const wait = () => { for (let i = 0; i < 60; i++) (stage.heed as (dt: number) => void)(0.05); };
  choose('fov', 85);
  wait();
  expect(stage.wide).toBeCloseTo(13, 1);
  (stage.view as Loose).tuning = false;
  wait();
  expect(stage.wide).toBeCloseTo(0, 1);
});

const post = { scene: {}, compile: () => Promise.resolve(), build() {} };
const viewOf = () => {
  const resize = vi.fn();
  const view = Object.assign(Object.create(Drawing.prototype) as Loose, { renderer: {}, post, passes: post, fit: { post }, effects: { dots: { warm: () => Promise.resolve(), fades() {} } }, resize });
  const scene = {};
  return { view, resize, picture: (ahead = false) => (view.redress as (...o: unknown[]) => void)(scene, {}, ahead) };
};

it('low and the rest change places only when the shaders are there, and in the picture itself', async () => {
  quality.choose('high');
  const { view, resize, picture } = viewOf();
  picture();
  expect(ready.to).toHaveLength(0);
  quality.choose('low');
  picture();
  picture();
  expect(ready.to).toEqual([undefined]);
  expect(view.post).toBe(post);
  ready.go[0]();
  await settled();
  // Between two pictures a new size would leave the screen black.
  expect(view.post).toBe(post);
  expect(resize).not.toHaveBeenCalled();
  picture();
  expect(view.post).toBeUndefined();
  expect(resize).toHaveBeenCalledTimes(1);
  // Back again needs nothing new.
  quality.choose('medium');
  picture();
  expect(view.post).toBe(post);
  expect(ready.to).toHaveLength(1);
});

it('a choice taken back while its shaders are made changes nothing', async () => {
  quality.choose('high');
  const { view, resize, picture } = viewOf();
  quality.choose('low');
  picture();
  quality.choose('high');
  picture();
  ready.go[0]();
  await settled();
  picture();
  expect(view.post).toBe(post);
  expect(resize).not.toHaveBeenCalled();
});

it('behind the open board the other way is made ready before anybody asks, and then shows with the next picture', async () => {
  quality.choose('high');
  const { view, picture } = viewOf();
  picture(true);
  picture(true);
  expect(ready.to).toEqual([undefined]);
  ready.go[0]();
  await settled();
  picture(true);
  expect(view.post).toBe(post);
  quality.choose('low');
  picture(true);
  expect(view.post).toBeUndefined();
});

it('in a real match nobody clears the mist by a click: it comes with the next match', async () => {
  quality.choose('high');
  const { view, resize, picture } = viewOf();
  // Stop as soon as the renderer is asked to prepare the next picture.
  Object.assign(view.renderer as object, { shadowMap: {}, getRenderTarget() { throw new Error('drawn'); } });
  Object.assign(view, { scene: new LitScene(night), hunted: true });
  const match = () => expect(() => (view.draw as (...o: unknown[]) => void)(view.scene, {}, 0)).toThrow('drawn');
  // Made ready in the menu before, which must not help either.
  view.other = { bare: true, scene: view.scene, ready: true };
  quality.choose('low');
  match();
  match();
  // Nor by way of the scene behind the menu.
  picture();
  expect(ready.to).toHaveLength(0);
  expect(view.post).toBe(post);
  expect(resize).not.toHaveBeenCalled();
  // The next one begins with what was chosen.
  const game = Object.assign(Object.create(View.prototype) as Loose, { drawing: view, scene: view.scene });
  game.buildLand = () => Promise.resolve(false);
  await (game.begin as (...o: unknown[]) => Promise<void>)({}, 0);
  expect(view.post).toBeUndefined();
  // How to play is a lesson, played alone: there it shows with the next picture.
  view.hunted = false;
  view.other = { bare: false, scene: view.scene, ready: true };
  quality.choose('high');
  match();
  expect(view.post).toBe(post);
});

it('main.ts tells a real match from How to play', async () => {
  const { default: main } = await import('../src/main.ts?raw');
  expect(main).toContain('display.hunted = !!session && !session.world.lesson;');
});

it('keeps the live title picture behind the room until the first walking picture', () => {
  const stage = stageOf({
    now: 'menu', drawn: 'menu', onPlaza: true, camp: {}, pace: { step: 0 },
    plaza: { hands: {}, title: true }, view: { share() {} },
  });
  const { dataset } = document.body;
  const previous = { ...dataset };
  try {
    Object.assign(dataset, { stage: 'menu', plaza: 'home' });
    (stage.show as (name: string) => void)('lobby');
    expect(dataset.stage).toBe('menu');
    expect(stage.covers).toBe(false);
    Object.assign(stage, { wake() {}, plaza: {
      title: true, enter() {}, wipe: { open() {} },
      render() { expect(dataset.stage).toBe('menu'); },
    } });
    (stage.render as (dt: number, time: number) => void)(1 / 60, 1);
    expect(dataset.stage).toBe('lobby');
    expect(stage.covers).toBe(true);
  } finally {
    for (const key of Object.keys(dataset)) delete dataset[key];
    Object.assign(dataset, previous);
  }
});

it('spends no matrix writes on stationary scenery, even across multiple passes', () => {
  const scene = new LitScene({ ...night, zenith: false });
  const a = new THREE.Group(), b = new THREE.Group();
  scene.add(a, b);
  const props = Array.from({ length: 100 }, () => new THREE.Object3D());
  a.add(...props);
  scene.updateMatrixWorld();
  const local = vi.fn(), world = vi.fn();
  for (const prop of props) {
    vi.spyOn(prop, 'updateMatrix').mockImplementation(function (this: THREE.Object3D) {
      local();
      THREE.Object3D.prototype.updateMatrix.call(this);
    });
    const multiply = prop.matrixWorld.multiplyMatrices.bind(prop.matrixWorld);
    prop.matrixWorld.multiplyMatrices = (x, y) => { world(); return multiply(x, y); };
  }
  scene.updateMatrixWorld(true);
  expect([local.mock.calls.length, world.mock.calls.length]).toEqual([0, 0]);
  const prop = props[0];
  prop.position.x = 3;
  scene.updateMatrixWorld();
  expect([local.mock.calls.length, world.mock.calls.length]).toEqual([1, 1]);
  prop.visible = false;
  a.position.x = 4;
  scene.updateMatrixWorld();
  expect(world).toHaveBeenCalledTimes(100);
  prop.visible = true;
  scene.updateMatrixWorld();
  expect(prop.matrixWorld.elements[12]).toBe(7);
  b.add(prop);
  scene.updateMatrixWorld();
  expect(prop.matrixWorld.elements[12]).toBe(3);
  scene.position.x = 8;
  scene.updateMatrixWorld();
  expect(prop.matrixWorld.elements[12]).toBe(11);
});
