/** The islands beyond the lagoon. At this distance even a whole bough is only a
 * pixel or two. Paint the tree line on a cylinder, once, in layers of warm mist. */
import * as THREE from 'three';
import { breathe } from '../render/warm';
import { PLAIN } from '../render/surface';
import { rand as luck } from '../render/kit';
const TAU = Math.PI * 2;

export async function horizon() {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
  canvas.width = PLAIN ? 2048 : 4096;
  canvas.height = canvas.width / 4;
  c.scale(canvas.width / 4096, canvas.width / 4096);
  const sky = c.createLinearGradient(0, 0, 0, 1024);
  for (const [at, color] of [[0, '#3e9cf4'], [0.43, '#78c4ff'], [0.58, '#c5e1f8'], [0.68, '#b9c9b9'], [1, '#b1c9d1']] as const) sky.addColorStop(at, color);
  c.fillStyle = sky;
  c.fillRect(0, 0, 4096, 1024);

  const arc = (x: number, y: number, r: number) => {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  };
  for (let i = 0; i < 13; i++) {
    const x = 132 + i * 300, y = 212 + 148 * luck(i);
    for (let k = 0; k < 17; k++) {
      const px = x + (luck(i * 30 + k) - 0.5) * 151, py = y + 11 * luck(128 + k), r = 13 + 19 * luck(i - k);
      const haze = c.createRadialGradient(px, py, 1, px, py, r);
      haze.addColorStop(0, '#fff9e8a1');
      haze.addColorStop(0.57, '#fff7ed63');
      haze.addColorStop(1, '#fff3de00');
      c.fillStyle = haze;
      arc(px, py, r);
    }
  }
  for (const [i, tone] of ['#97c9ee', '#709fc5', '#648eaa', '#53776a'].entries()) {
    await breathe();
    const hill = (x: number) => {
      const a = x * TAU / 4096;
      return 392 + i * 36 + 21 * Math.cos(a * 3 + i * 0.4) + 23 * Math.sin(a * 9 + i * 7) + 11 * Math.sin(a * 18 - i)
        + 37 * Math.max(0, -Math.cos(a)) ** 7;
    };
    c.fillStyle = tone;
    c.beginPath();
    c.moveTo(0, 720);
    for (let x = 0; x <= 4096; x += 8) c.lineTo(x, hill(x));
    c.lineTo(4096, 720);
    c.fill();
    for (let x = 0; x < 4096; x += 8) {
      const y = hill(x) + 4 * Math.sin(x * 0.061 + i), r = (6 + i * 2.7) * (0.31 + luck(x + 16));
      c.fillStyle = tone;
      if (luck(x + i) > 0.87) {
        const h = 1.23 * r;
        for (let k = -1; k < 2; k++) arc(x + k * r, y - h + Math.abs(k) * r * 0.58, r * 1.08);
        arc(x, y - h * 0.3, r * 1.24);
      }
      arc(x, y + 3, r);
      c.fillStyle = '#b7c38524';
      for (let j = 0; j < 2; j++) arc(x + j - 3, y - 0.78 * r + 5 * luck(j + x), 1.2 + 2.6 * luck(j * 7 + x));
      c.fillStyle = '#d4c68620';
      arc(x - r * 0.33, y - r * 0.58, r * 0.41);
    }
    const mist = c.createLinearGradient(0, 310 + i * 36, 0, 670);
    mist.addColorStop(0, '#c3d6e400');
    mist.addColorStop(1, '#9fc4d2');
    c.fillStyle = mist;
    c.fillRect(0, 0, 4096, 740);
  }
  // Paint overlapping headlands, then let them fade to the lagoon colour.
  const bank = c.createLinearGradient(0, 463, 0, 567);
  bank.addColorStop(0, '#648486');
  bank.addColorStop(1, '#547c85');
  for (let x = 0; x < 4096; x += 8) {
    const a = x * TAU / 4096;
    const h = 512 - 48 * Math.max(0, Math.cos(a * 7.0 + 1.9)) ** 4 + 16 * Math.sin(a * 6) + 10 * Math.cos(a * 14) + 6 * Math.sin(a * 27) + 4 * Math.cos(a * 53);
    c.fillStyle = bank;
    c.fillRect(x, h, 9, 170);
    for (let j = 0; j < 3; j++) {
      const r = 4 + 8 * luck(x + j) + 7 * Math.sin(a * 19) ** 4;
      c.fillStyle = ['#6c8c84', '#577976', '#628282'][j];
      arc(x + j * 2, h + j * 6 - r * 0.48, r);
    }
  }
  const reflection = c.createLinearGradient(0, 502, 0, 562);
  reflection.addColorStop(0, '#547c8500');
  reflection.addColorStop(1, '#547c85');
  c.fillStyle = reflection;
  c.fillRect(0, 502, 4096, 188);
  const sun = c.createRadialGradient(2770, 245, 6, 2770, 245, 361);
  sun.addColorStop(0, '#fffada');
  sun.addColorStop(0.35, '#ffefcc52');
  sun.addColorStop(1, '#ffe3b100');
  c.fillStyle = sun;
  c.fillRect(0, 0, 4096, 1024);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(82, 82, 128, 96, 1, true), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false }));
  mesh.position.y = 7;
  return mesh;
}
