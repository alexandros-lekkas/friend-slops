import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type ColorRepresentation, type Object3D } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Mats last as long as their scene. Reusing them keeps the shadow pass small. */
export function workshop() {
  const colors = new Map<ColorRepresentation, MeshStandardMaterial>();
  const cube = new BoxGeometry();
  return (parent: Object3D, color: ColorRepresentation, x: number, y: number, z: number,
    w: number, h: number, d: number, radius = 0) => {
    let material = colors.get(color);
    if (!material) {
      material = new MeshStandardMaterial({ color, roughness: 0.88 });
      colors.set(color, material);
    }
    const mesh = new Mesh(radius ? new RoundedBoxGeometry(w, h, d, 2, radius) : cube, material);
    if (!radius) mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
}
export type Cut = ReturnType<typeof workshop>;

export function furniture(n: number, cut: Cut): Group {
  const g = new Group(), oak = '#573329', brass = '#be9860';
  if (n === 0) {
    cut(g, '#71352b', 0, 0.28, 0, 2.42, 0.31, 0.97, 0.14);
    cut(g, '#a74d3b', 0, 0.73, -0.36, 2.42, 0.73, 0.29, 0.13);
    for (const x of [-0.68, 0, 0.68]) {
      cut(g, '#c77351', x, 0.48, 0.06, 0.65, 0.21, 0.73, 0.10);
      cut(g, '#ba5d47', x, 0.78, -0.27, 0.65, 0.51, 0.21, 0.10);
    }
    for (const x of [-1.10, 1.10]) {
      cut(g, '#a74d3b', x, 0.58, 0.03, 0.26, 0.53, 0.92, 0.13);
      cut(g, '#da8a64', x, 0.83, 0.04, 0.23, 0.09, 0.83, 0.04);
      for (const z of [-0.32, 0.33]) cut(g, oak, x, 0.12, z, 0.11, 0.22, 0.12, 0.02);
    }
    const pillow = cut(g, '#e8bf84', -0.73, 0.69, -0.09, 0.40, 0.39, 0.2, 0.08);
    pillow.rotation.z = -0.29;
    pillow.rotation.x = -0.38;
  } else if (n === 1) {
    cut(g, '#603d33', 0, 0.68, -0.12, 2.12, 1.26, 0.55, 0.035);
    cut(g, '#8d5940', 0, 1.32, -0.13, 2.16, 0.09, 0.58, 0.02);
    cut(g, oak, 0, 0.68, 0.19, 2.14, 0.18, 0.43, 0.025);
    cut(g, '#714b37', 0, 1.01, 0.169, 1.85, 0.41, 0.04, 0.012);
    for (let i = 0; i < 24; i++) {
      const x = (i - 11.5) * 0.077;
      cut(g, '#eee2cb', x, 0.78, 0.29, 0.069, 0.04, 0.24);
      if ([0, 1, 3, 4, 5].includes(i % 7)) cut(g, '#272629', x + 0.04, 0.82, 0.24, 0.043, 0.042, 0.14);
    }
    for (const x of [-0.92, 0.92]) cut(g, oak, x, 0.35, 0.32, 0.11, 0.68, 0.11, 0.02);
    for (const x of [-0.13, 0, 0.13]) cut(g, brass, x, 0.15, 0.2, 0.061, 0.04, 0.21, 0.015);
  } else {
    cut(g, '#50918a', 0, 0.47, 0, 2.24, 0.57, 1.10, 0.27);
    cut(g, '#8bafa0', 0, 0.595, 0, 2.25, 0.30, 1.12, 0.14);
    cut(g, '#a4bcb0', 0, 0.70, 0, 1.97, 0.09, 0.84, 0.04);
    for (const side of [-1, 1]) {
      cut(g, '#e5dfca', 0, 0.755, side * 0.5, 2.06, 0.13, 0.16, 0.061);
      cut(g, '#e5dfca', side * 1.06, 0.755, 0, 0.16, 0.13, 1.07, 0.061);
      for (const z of [-0.35, 0.35]) cut(g, brass, side * 0.80, 0.14, z, 0.17, 0.25, 0.17, 0.075);
    }
    cut(g, brass, 0.96, 0.90, 0, 0.09, 0.21, 0.075, 0.025);
    cut(g, brass, 0.87, 0.98, 0, 0.23, 0.075, 0.075, 0.025);
  }
  return g;
}
