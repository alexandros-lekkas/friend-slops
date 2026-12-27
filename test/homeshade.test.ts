import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import './measure';
import type { Post as Passes } from '../src/render/post';
import { buildIsland, EDGE, GRID, HEIGHTS, sizeFor } from '../src/sim/island';

Object.assign(globalThis, { addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { Post } = await import('../src/render/post');
const { LitScene, night } = await import('../src/render/light');
const { Drawing } = await import('../src/render/drawing');
const { Stage } = await import('../src/render/stage');

/** One picture of the sets behind the menus, without a card: which ground the mist pass was given. */
function groundOf(post: Passes, renderer: { render: unknown }, sea: boolean): THREE.DataTexture | null {
  let bed: THREE.DataTexture | null | undefined;
  renderer.render = () => { if (post['quad'].material === post['airPass']) bed = post['airPass'].uniforms.bed.value; };
  const scene = new LitScene(night);
  scene.moon.shadow.map = { depthTexture: new THREE.DepthTexture(1, 1) } as never;
  const view = Object.assign(Object.create(Drawing.prototype), { fit: { size: [800, 600] }, renderer, post });
  const stage = { view, scene, camera: new THREE.PerspectiveCamera(), water: { root: { visible: sea } }, bright: 1 };
  Stage.prototype['draw'].call(stage as never, 0);
  if (bed === undefined) throw new Error('the mist was never drawn');
  return bed;
}

it('takes the camp behind the menu for land, whatever island comes next, and the water at the end for sea', () => {
  const renderer = { render: vi.fn(), getRenderTarget: () => null, setRenderTarget() {}, info: { reset() {} }, shadowMap: {} };
  const post = new Post(renderer as never);
  expect(groundOf(post, renderer, false)).toBeNull();
  for (const map of [7, 8]) {
    buildIsland(map, sizeFor(5));
    if (map === 7) post.build();
    else {
      const previous = groundOf(post, renderer, true);
      const steps = post.buildSteps();
      expect(steps.next().done).toBe(false);
      expect(groundOf(post, renderer, true)).toBe(previous);
      for (const _ of steps);
      expect(groundOf(post, renderer, true)).not.toBe(previous);
    }
    // Both sets lie far off the island, where its map goes on as its edge does: as sea.
    for (let k = 0; k < GRID; k++) expect(HEIGHTS[k * GRID + GRID - 1]).toBeLessThan(-0.1);
    expect(EDGE).toBeLessThan(1000);
    expect(groundOf(post, renderer, false)).toBeNull();
    expect(groundOf(post, renderer, true)?.image.width).toBe(GRID);
  }
});

it('budgets one scene traversal for mist, nine bloom passes and the final picture together', () => {
  const renderer = {
    autoClear: true, clear: vi.fn(), setRenderTarget: vi.fn(), renderBufferDirect: vi.fn(),
    render: vi.fn((stage: THREE.Scene) => {
      const quad = stage.children[0];
      Reflect.apply(quad.onAfterRender, quad, []);
    }),
  };
  const post = new Post(renderer as never);
  const scene = new LitScene(night);
  scene.moon.shadow.map = { depthTexture: new THREE.DepthTexture(1, 1) } as never;
  post.draw(new THREE.PerspectiveCamera(), scene.moon, [], {
    time: 0, fine: true, red: 0, dread: 0, mist: scene.fog.color,
    hunter: new THREE.Vector4(), direction: new THREE.Vector3(),
  });
  expect(renderer.render).toHaveBeenCalledTimes(1);
  expect(renderer.renderBufferDirect).toHaveBeenCalledTimes(10);
  expect(renderer.clear).toHaveBeenCalledTimes(1);
  expect(renderer.autoClear).toBe(true);
});
