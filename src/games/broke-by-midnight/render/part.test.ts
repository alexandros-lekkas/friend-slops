import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { fadeTo } from './part';

// The kit paints its finishes on a canvas, which Node has not.
vi.mock('../party/kit', () => ({ Kit: class {} }));

it('keeps the shader of whoever fades, and gives back the shared material afterwards', () => {
  const skin = new THREE.MeshStandardMaterial(), hook = () => undefined;
  skin.defines = { ...skin.defines, WORN: '0.0' };
  skin.onBeforeCompile = hook;
  skin.customProgramCacheKey = () => 'skin';
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), skin), group = new THREE.Group().add(mesh);
  fadeTo(group, 1, 0.1);
  expect(mesh.material).toBe(skin);
  fadeTo(group, 0, 0.1);
  expect(mesh.material).not.toBe(skin);
  expect(mesh.material).toMatchObject({ onBeforeCompile: hook, transparent: true, defines: { WORN: '0.0' } });
  expect(mesh.material.customProgramCacheKey()).toBe('skin');
  expect(skin.opacity).toBe(1);
  for (let i = 0; i < 40; i++) fadeTo(group, 1, 0.1);
  expect(mesh.material).toBe(skin);
  expect(group.visible).toBe(true);
});
