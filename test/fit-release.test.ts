import { expect, it, vi } from 'vitest';
import type * as THREE from 'three';
import { Fit } from '../src/render/fit';
import type { LitScene } from '../src/render/light';

it('unloads a prepared scene even when it was never shown', () => {
  const scene = { unload: vi.fn(), leave: vi.fn() } as unknown as LitScene;
  const fit = new Fit({} as THREE.WebGLRenderer);
  fit.release(scene);
  expect(scene.unload).toHaveBeenCalledOnce();
  expect(scene.leave).not.toHaveBeenCalled();
});
