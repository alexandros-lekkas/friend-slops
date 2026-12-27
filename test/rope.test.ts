import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { Rope } from '../src/render/rope';

it('releases the original hook once and leaves borrowed weapons to their owners', () => {
  const rope = new Rope();
  const hook = rope.root.children[1] as THREE.Mesh;
  const first = new THREE.Mesh(), next = new THREE.Mesh();
  const spare = vi.spyOn(hook.geometry, 'dispose');
  const borrowed = vi.spyOn(first.geometry, 'dispose');
  rope.wear(first);
  rope.wear(first);
  rope.reset();
  rope.wear(next);
  expect(hook.geometry).toBe(next.geometry);
  expect(spare).toHaveBeenCalledTimes(1);
  expect(borrowed).not.toHaveBeenCalled();
});
