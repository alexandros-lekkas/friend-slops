/** Folds of fabric and fan palms shared by the entrance and the hall. No table code on the plaza. */
import * as THREE from 'three';

type XYZ = [number, number, number];

export function fabric(nu: number, nv: number, at: (u: number, v: number) => XYZ, both = false): THREE.BufferGeometry {
  const pos: number[] = [], index: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + nu + 1;
    index.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(index);
  g.computeVertexNormals();
  if (!both) return g;
  const n = pos.length / 3, nor = [...g.attributes.normal.array];
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute([...pos, ...pos], 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute([...nor, ...nor.map((x) => -x)], 3))
    .setIndex([...index, ...index.map((_, i) => index[i - (i % 3) + [0, 2, 1][i % 3]] + n)]);
}

/** The outer edge of the curtain is at zero. At a third of the way up a cord draws it back. */
export function drape(side: number, width: number, height: number, low = false) {
  return fabric(low ? 22 : 30, 6, (a, v) => {
    const u = side > 0 ? 1 - a : a, pleat = Math.cos(10 * Math.PI * u + 0.6 * v);
    const gather = v < 1 / 3 ? 0.32 + 0.25 * (1 - 3 * v) : 0.32 + 0.68 * ((v * 3 - 1) / 2) ** 1.56;
    return [-side * width * (gather * (u + 0.13) - 0.06), v * height + 0.035 * (1 + pleat) * (1 - v), 0.1 * pleat * (gather + 0.42) + u * 0.09];
  }, true);
}

export function swag(width: number, drop: number, low = false) {
  return fabric(low ? 12 : 16, low ? 8 : 12, (u, v) => {
    const sag = Math.sin(Math.PI * u) ** 0.82;
    return [(u - 0.5) * width, -drop * (1 - v) * (0.25 + 0.75 * sag), 0.11 * Math.sin(17 * v + 1.3) * sag + 0.08 * (1 - v)];
  });
}

/** Long split leaves, arched outwards. A ridge catches the light along each spine. */
export function frond(seed: number) {
  return fabric(2, 14, (u, t) => {
    const v = t * (1.55 - 0.55 * t);
    const w = (u - 0.5) * (0.46 + 0.095 * Math.cos(seed)) * Math.sin(Math.PI * v) ** 0.68;
    const bend = 0.27 * Math.sin(seed) * v * v;
    return [w + bend, 1.92 * v * (1 - 1.04 * v) - Math.abs(w) * 0.49 - 0.18 * v ** 4, v * (1.15 + 0.16 * Math.sin(seed * 2))];
  }, true);
}
