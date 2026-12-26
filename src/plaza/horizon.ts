/** The islands beyond the lagoon. At this distance even the widest frond is only a
 * pixel or two. Paint the tree line on a cylinder, once, in layers of warm mist. */
import * as THREE from 'three';
import { PLAIN } from '../render/surface';
import { rand as luck } from '../render/kit';
const TAU = Math.PI * 2;

export function horizon() {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
  canvas.width = PLAIN ? 2048 : 4096;
  canvas.height = canvas.width / 4;
  c.scale(canvas.width / 4096, canvas.width / 4096);
  const sky = c.createLinearGradient(0, 0, 0, 1024);
  for (const [at, color] of [[0, '#5181b4'], [0.36, '#62a5d7'], [0.57, '#c3e3ed'], [0.68, '#b9c9b9'], [1, '#b1c9d1']] as const) sky.addColorStop(at, color);
  c.fillStyle = sky;
  c.fillRect(0, 0, 4096, 1024);

  const palm = (x: number, y: number, h: number, seed: number) => {
    c.save();
    c.translate(x, y);
    c.scale(h / 100, h / 100);
    c.rotate(luck(seed) * 0.6 - 0.3);
    c.beginPath();
    c.moveTo(-2, 0);
    c.quadraticCurveTo(-3, -64, 10, -95);
    c.lineTo(13, -95);
    c.quadraticCurveTo(3, -59, 5, 0);
    c.fill();
    c.translate(11, -94);
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4, dx = Math.sin(a) * (37 + luck(seed + j) * 16), dy = Math.cos(a) * 18 + j * 1.8;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(dx * 0.6, dy - 39, dx, dy + 17);
      c.quadraticCurveTo(dx * 0.6, dy - 14, 0, 6);
      c.fill();
    }
    c.restore();
  };
  const arc = (x: number, y: number, r: number) => {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  };
  for (let i = 0; i < 13; i++) {
    const x = 132 + i * 300, y = 120 + 220 * luck(i);
    for (let k = 0; k < 17; k++) {
      const px = x + (luck(i * 30 + k) - 0.5) * 274, py = y + 38 * luck(128 + k), r = 28 + 58 * luck(i - k);
      const haze = c.createRadialGradient(px, py, 1, px, py, r);
      haze.addColorStop(0, '#fff5db52');
      haze.addColorStop(1, '#fff3de00');
      c.fillStyle = haze;
      arc(px, py, r);
    }
  }
  for (const [i, tone] of ['#99a9a0', '#728d87', '#496d63', '#334e48'].entries()) {
    const hill = (x: number) => {
      const a = x * TAU / 4096;
      return 336 + i * 61 + 40 * Math.cos(a * 3 + i * 0.4) + 32 * Math.sin(a * 9 + i * 7) + 16 * Math.sin(a * 18 - i)
        + 37 * Math.max(0, -Math.cos(a)) ** 7;
    };
    c.fillStyle = tone;
    c.beginPath();
    c.moveTo(0, 720);
    for (let x = 0; x <= 4096; x += 8) c.lineTo(x, hill(x));
    c.lineTo(4096, 720);
    c.fill();
    for (let x = 0; x < 4096; x += 4) {
      const y = hill(x), r = (7 + i * 3) * (0.45 + luck(x + 16));
      c.fillStyle = tone;
      if (luck(x + i) > 0.959) palm(x, y, 42 + (34 + i * 17) * luck(x + 31), x);
      arc(x, y + 3, r);
      c.fillStyle = '#d4c68620';
      arc(x - r * 0.33, y - r * 0.58, r * 0.41);
    }
    const mist = c.createLinearGradient(0, 310 + i * 36, 0, 670);
    mist.addColorStop(0, '#efdfbf00');
    mist.addColorStop(1, '#dce4d9');
    c.fillStyle = mist;
    c.fillRect(0, 0, 4096, 740);
  }
  const sun = c.createRadialGradient(2770, 245, 6, 2770, 245, 361);
  sun.addColorStop(0, '#fffada');
  sun.addColorStop(0.35, '#ffefcc52');
  sun.addColorStop(1, '#ffe3b100');
  c.fillStyle = sun;
  c.fillRect(0, 0, 4096, 1024);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(82, 82, 128, 96, 1, true), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false }));
  mesh.position.y = 11;
  return mesh;
}
