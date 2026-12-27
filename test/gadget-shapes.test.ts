import * as THREE from 'three';
import { expect, it } from 'vitest';
import './measure';

const { onBelt } = await import('../src/render/belt');

it.each(['coin', 'drink', 'crackers', 'hive'])('only releases a %s shape if it belongs to one match', (kind) => {
  const toy = onBelt(kind)!;
  const first = toy.make() as THREE.Mesh;
  const next = toy.make() as THREE.Mesh;
  expect(!!first.geometry.userData.keep).toBe(first.geometry === next.geometry);
});
