import * as THREE from 'three';
import { expect, it } from 'vitest';
import { clearTo, fadeTo, freeCamera, hides, inWay, mayFade, otherLook } from './makeway';

it('keeps the shader of whoever fades, and gives back the shared material afterwards', () => {
  const skin = new THREE.MeshStandardMaterial(), hook = () => undefined;
  skin.onBeforeCompile = hook;
  skin.customProgramCacheKey = () => 'skin';
  skin.defines = { ...skin.defines, WORN: 1 };
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), skin), group = new THREE.Group().add(mesh);
  fadeTo(group, 1, 0.1);
  expect(mesh.material).toBe(skin);
  fadeTo(group, 0, 0.1);
  expect(mesh.material).not.toBe(skin);
  expect(mesh.material).toMatchObject({ onBeforeCompile: hook, transparent: true, defines: { WORN: 1 } });
  expect(mesh.material.customProgramCacheKey()).toBe('skin');
  expect(skin.opacity).toBe(1);
  for (let i = 0; i < 40; i++) fadeTo(group, 1, 0.1);
  expect(mesh.material).toBe(skin);
  expect(group.visible).toBe(true);
});

it('the glassy look is made before it is needed, keeps up with the solid one and is never made twice', () => {
  const solid = new THREE.MeshStandardMaterial(), mesh = new THREE.Mesh(new THREE.BufferGeometry(), solid), group = new THREE.Group().add(mesh);
  expect(otherLook(mesh)).toBeUndefined();
  mayFade(group);
  expect(mesh.material).toBe(solid);
  const glass = otherLook(mesh) as THREE.MeshStandardMaterial;
  solid.color.set('red');
  fadeTo(group, 0, 0.1);
  expect(mesh.material).toBe(glass);
  expect(glass).toMatchObject({ transparent: true, version: 0 });
  expect(glass.color.getHexString()).toBe('ff0000');
  // Low quality may come right now, and then the solid one has to be there as well.
  expect(otherLook(mesh)).toBe(solid);
  for (let i = 0; i < 40; i++) fadeTo(group, 1, 0.1);
  // Somebody paints it meanwhile: fading must not bring the old paint back.
  const paint = mesh.material = new THREE.MeshStandardMaterial();
  fadeTo(group, 0, 0.1);
  for (let i = 0; i < 40; i++) fadeTo(group, 1, 0.1);
  expect(mesh.material).toBe(paint);
});

it('a thing is in the way when it stands before the player, not when only its box does', () => {
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5, 0.3)), crown = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 5));
  crown.position.y = 4;
  const palm = new THREE.Group().add(trunk, crown), chest = new THREE.Vector3(0, 1.2, 0), cam = new THREE.Vector3(0, 1.8, 3);
  for (const [x, z, hidden] of [[0, 1.5, true], [1.2, 1.5, false], [0, -1, false]] as const) {
    palm.position.set(x, 0, z);
    palm.updateMatrixWorld(true);
    expect(hides(palm, cam, chest)).toBe(hidden);
  }
});

it('walls keep the camera nearer and never let it through', () => {
  const inside = (_x: number, z: number, pad: number) => z > 7 - pad, cam = { x: 0, y: 2, z: 9 };
  expect(clearTo(inside)(0, 5, Math.PI, 3)).toBeCloseTo(1.6, 1);
  expect(clearTo(inside)(0, 5, 0, 3)).toBe(3);
  freeCamera(cam, { x: 0, z: 5 }, inside);
  expect(cam.z).toBeLessThan(6.61);
});

it('somebody beside the camera fades by their head, not by their feet, and only as near as asked', () => {
  const cam = new THREE.Vector3(0, 2, 0), me = new THREE.Vector3(0, 1.2, 4), feet = new THREE.Vector3(1.3, 0, 0);
  expect(inWay(feet, cam, me, 0.35)).toBe(false);
  expect(inWay(feet, cam, me, 0.35, undefined, 1.2, 1.7)).toBe(true);
  expect(inWay(feet, cam, me, 0.35, undefined, 0.6, 1.7)).toBe(false);
  expect(inWay(feet.setX(1.7), cam, me, 0.35, undefined, 1.2, 1.7)).toBe(false);
});
