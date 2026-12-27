import { expect, test, vi } from 'vitest';
import * as THREE from 'three';

vi.stubGlobal('location', { search: '' });
vi.stubGlobal('document', { hidden: true });
vi.stubGlobal('addEventListener', () => {});
const { warm } = await import('../src/render/warm');
const { mayFade, otherLook } = await import('../src/render/makeway');

test('warming spreads large uploads, reuses finished shapes and notices a replacement material', async () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const material = new THREE.MeshBasicMaterial();
  const meshes = Array.from({ length: 10 }, () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 100000), 3));
    return new THREE.Mesh(geometry, material);
  });
  scene.add(...meshes);
  const batches: number[] = [];
  const gl = { fenceSync: () => null, flush() {} };
  const renderer = {
    getContext: () => gl, domElement: new EventTarget(), info: { programs: [] }, shadowMap: {},
    setRenderTarget() {}, compile: vi.fn(),
    render: (_scene: THREE.Scene, eye: THREE.Camera) => batches.push(meshes.filter((m) => eye.layers.test(m.layers)).length),
  };
  const prepare = () => warm(renderer as unknown as THREE.WebGLRenderer, scene, camera);
  await prepare();
  expect(batches).toEqual(Array(10).fill(1));
  batches.length = 0;
  await prepare();
  expect(batches).toEqual([]);
  meshes[0].material = material.clone();
  meshes[1].geometry.dispose();
  await prepare();
  expect(batches).toEqual([1, 1]);
  expect(renderer.compile).toHaveBeenCalledTimes(2);
});

test('what may fade gets both of its looks ready, once for each way of drawing', async () => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()), scene = new THREE.Scene().add(mesh) as THREE.Scene;
  mayFade(scene);
  const solid = mesh.material, glass = otherLook(mesh), compiled: unknown[] = [], drawn: unknown[] = [];
  const renderer = {
    getContext: () => ({ fenceSync: () => null, flush() {} }), domElement: new EventTarget(), info: { programs: [] }, shadowMap: {}, setRenderTarget() {},
    compile: (o: THREE.Object3D) => o.traverse((m) => compiled.push((m as THREE.Mesh).material)), render: () => drawn.push(mesh.material),
  } as unknown as THREE.WebGLRenderer;
  const target = new THREE.WebGLRenderTarget(4, 4, { depthTexture: new THREE.DepthTexture(4, 4) });
  for (const to of [target, undefined]) {
    for (let i = 0; i < 2; i++) await warm(renderer, scene, new THREE.PerspectiveCamera(), to);
    expect(compiled.splice(0)).toEqual([solid, glass]);
    expect(drawn.splice(0)).toEqual([solid, glass]);
    expect(mesh.material).toBe(solid);
  }
});
