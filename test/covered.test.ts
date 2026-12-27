import { expect, test, vi } from 'vitest';
import * as THREE from 'three';
import { Covered } from '../src/render/covered';

test('a replaced name plate releases its pending query exactly once', () => {
  const camera = new THREE.PerspectiveCamera();
  const cover = new Covered(camera);
  const query = {};
  const gl = { createQuery: () => query, beginQuery() {}, endQuery() {}, deleteQuery: vi.fn() };
  const renderer = { getContext: () => gl } as unknown as THREE.WebGLRenderer;
  const { plate } = cover;
  const args = [renderer, new THREE.Scene(), camera, plate.geometry, plate.material, null!] as const;
  plate.onBeforeRender(...args);
  plate.onAfterRender(...args);
  cover.dispose();
  cover.dispose();
  expect(gl.deleteQuery).toHaveBeenCalledExactlyOnceWith(query);
});
