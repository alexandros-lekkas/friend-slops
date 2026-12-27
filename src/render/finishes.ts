/** Finishes for models with UVs, including prints, polished wood and reflective metal. */
import * as THREE from 'three';
import { smooth, surface } from './kit';

export type Finish = keyof typeof FINISHES;

/** Smooth noise that repeats after `fx` by `fy` steps, so a picture made of it tiles. */
function noise(fx: number, fy: number, seed: number): (u: number, v: number) => number {
  const dots = Float32Array.from({ length: fx * fy }, (_, i) => { const n = Math.sin(i * 127.1 + seed * 74.7) * 43758.5453; return n - Math.floor(n); });
  const at = (x: number, y: number) => dots[(y % fy) * fx + (x % fx)];
  const ease = (t: number) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = u * fx, y = v * fy, i = Math.floor(x), j = Math.floor(y), a = ease(x - i), b = ease(y - j);
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
}
/** A grey picture that repeats, from a brightness (0 to 1) at every point. */
function grain(size: number, shade: (u: number, v: number) => number, color = false): THREE.CanvasTexture {
  const t = paint(size, size, (g) => {
    const d = g.createImageData(size, size);
    for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
      d.data[i] = d.data[i + 1] = d.data[i + 2] = shade(x / size, y / size) * 255;
      d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (!color) t.colorSpace = THREE.NoColorSpace;
  return t;
}
const bend = noise(3, 4, 1), rings = noise(2, 14, 2), pores = noise(10, 150, 3), hide = noise(46, 46, 4), crease = noise(17, 17, 5), nap = noise(120, 120, 6), wear = noise(5, 5, 7);
/** Shared pictures, for tops and prints with a material of their own. One repeat is `GRAIN_SIZE` metres. */
export const GRAIN = {
  wood: grain(512, (u, v) => {
    const line = 0.5 + 0.5 * Math.sin((v * 9 + bend(u, v) * 1.5 + rings(u, v) * 0.8) * Math.PI * 2);
    return 0.8 + 0.11 * line + 0.09 * pores(u, v);
  }, true),
  leather: grain(256, (u, v) => 0.55 * Math.abs(hide(u, v) * 2 - 1) + 0.45 * Math.abs(crease(u, v) * 2 - 1)),
  felt: grain(256, (u, v) => 0.8 + 0.13 * nap(u, v) + 0.07 * wear(u, v), true),
};
export const GRAIN_SIZE = { wood: 1.1, leather: 0.3, felt: 0.6 };

/** Only brass, glass and enamel mirror the room. Everything else is soft, so lamps leave no white patches. */
export const FINISHES = {
  /** Cloth, plaster, paper, leaves. */
  matte: surface,
  /** Painted and lacquered things. */
  satin: smooth,
  /** The grain runs along the longest side of each part. */
  wood: new THREE.MeshStandardMaterial({ vertexColors: true, map: GRAIN.wood, color: new THREE.Color(1.9, 1.55, 1.5), roughness: 0.6, envMapIntensity: 0.55 }),
  leather: new THREE.MeshStandardMaterial({ vertexColors: true, bumpMap: GRAIN.leather, bumpScale: 0.22, roughness: 0.6, envMapIntensity: 0.6 }),
  felt: new THREE.MeshStandardMaterial({ vertexColors: true, map: GRAIN.felt, color: new THREE.Color().setScalar(1.2), roughness: 1, envMapIntensity: 0.3 }),
  /** Porcelain, enamel, dice, polished stone. */
  gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, envMapIntensity: 0.8 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.9, envMapIntensity: 1.5 }),
  /** Tinted and see-through. Drawn last, casts no shadow. */
  glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, envMapIntensity: 1.3, transparent: true, opacity: 0.66, depthWrite: false }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
};

/** A picture drawn in code. */
export function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  // Kept in plain memory: when a graphics card drops out for a moment, its own canvases come back empty.
  draw(canvas.getContext('2d', { willReadFrequently: true })!, w, h);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
