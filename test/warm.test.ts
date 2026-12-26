import { expect, test, vi } from 'vitest';
import * as THREE from 'three';

vi.stubGlobal('location', { search: '' });
vi.stubGlobal('document', { hidden: true });
vi.stubGlobal('addEventListener', () => {});
const { warm } = await import('../src/render/warm');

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
