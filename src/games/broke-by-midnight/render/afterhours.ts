/** The bookie's televisions and the service lane beyond the kitchen. */
import * as THREE from 'three';
import { Kit, paint, Screen } from '../party/kit';
import { CUPS, TRACK } from '../sim/room';
import { BRASS, DEEP, WALNUT } from './fittings';
import { moving, pipe } from './deco';
import { HORSES } from '../games/horses/rules';

/** Five adjacent little CRTs on a single strip. In a race the horses follow the actual runners. */
export function televisions() {
  const tv = new Screen(11.25, 1.28, 1280, 144, 0.96);
  tv.mesh.rotation.y = Math.PI / 2;
  tv.mesh.position.set(-17.43, 2.63, TRACK.z);
  const draw = (progress: number[], time: number) => {
    const key = progress.map(p => Math.floor(p * 80)).join(',') + '/' + Math.floor(time * 10);
    tv.show(key, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#407da4'); sky.addColorStop(0.52, '#afe5cc'); sky.addColorStop(0.54, '#486864'); sky.addColorStop(1, '#8eae63');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 80; i++) {
        g.fillStyle = '#436b64'; g.beginPath(); g.arc(i * 16, 86, 11 + 9 * Math.sin(i * 1.87), 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#e2dac1'; g.fillRect(0, 88, w, 4);
      for (let x = 0; x < w; x += 38) g.fillRect(x, 90, 3, 21);
      HORSES.forEach((horse, i) => {
        g.save(); g.translate(i * 256, 0);
        const t = time * 10 + i;
        g.fillStyle = '#143532'; g.fillRect(13, 9, 36, 31);
        g.fillStyle = '#fff2b1'; g.font = 'bold 24px sans-serif'; g.fillText(String(i + 1), 24, 33);
        g.translate(72 + progress[i] * 110, 75 + Math.sin(t) * 2);
        const body = '#' + horse.color.toString(16).padStart(6, '0');
        const line = (c: string, r: number, x: number, y: number, a: number, b: number) => {
          g.strokeStyle = c; g.lineWidth = r; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke();
        };
        line('#342426', 8, -23, -4, -48, -9 + Math.cos(t) * 7);
        for (const dir of [-1, 1]) for (const limb of [-1, 1]) {
          const foot = 23 * dir + 21 * limb * Math.cos(t), y = 42 + limb * 6 * Math.sin(t);
          line(limb < 0 ? '#3d3031' : body, 6, 20 * dir, 7, foot, y);
          line('#2d2421', 7, foot, y, foot + 3, y + 3);
        }
        line(body, 36, -18, 0, 17, 0);
        line(body, 24, 22, -1, 36, -31);
        line(body, 19, 37, -31, 51, -22);
        line('#36202a', 5, 37, -47, 34, -35);
        line('#36202a', 7, 30, -37, 17, -19);
        line('#191316', 4, 42, -31, 43, -31);
        line(['#e86335', '#216e9f', '#dc9434', '#994175', '#c74935'][i], 13, -9, -17, 8, -34);
        line('#141b29', 16, 14, -41, 15, -41);
        g.restore();
      });
      g.fillStyle = '#152c3a47';
      for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
    });
  };
  draw(HORSES.map(() => 0.44), 0);
  return { mesh: tv.mesh, draw };
}

/** The swing door opens for the shark as he throws people out. */
export function kitchenDoor() {
  const k = new Kit();
  k.from(1.04, 0, 0);
  k.box('wood', 0x194336, 2.08, 2.85, 0.15, { y: 1.425 }, 0);
  k.tube('metal', BRASS, 0.325, 0.325, 0.24, { y: 1.97, rx: Math.PI / 2 }, 18);
  k.tube('glow', 0x488da1, 0.26, 0.26, 0.25, { y: 1.97, rx: Math.PI / 2 }, 18);
  k.box('metal', BRASS, 1.66, 0.08, 0.34, { y: 1.15 }, 0);
  const door = moving(k);
  door.position.set(12.65, 0, -10.01);
  door.rotation.y = -Math.PI / 2;
  return door;
}

export function alley(k: Kit, root: THREE.Group): void {
  // A real opening between the sink and the alley, with a steel lintel and blue tile.
  k.from(14, 0, -10);
  k.box('wood', 0x153b39, 2.6, 2.68, 0.35, { y: 4.26 }, 0);
  for (const x of [-1.12, 1.12]) k.box('metal', 0x666d63, 0.09, 2.96, 0.37, { x, y: 1.48 }, 0);
  k.box('glow', 0xffdaa4, 1.2, 0.075, 0.38, { y: 2.88, bright: 1.72 }, 0);
  for (const [x, z, w, d] of [[12.65, -12.5, 0.24, 5.25], [16.62, -10, 2.76, 0.25], [12.73, -10, 0.26, 0.25], [12.65, -6.94, 0.24, 1.9], [15.35, -6.35, 5.3, 0.2]]) {
    k.from(x, 0, z).box('matte', 0x606b66, w, 5.6, d, { y: 2.8 }, 0);
  }
  k.from(12.65, 0, -8.97, -Math.PI / 2);
  k.box('wood', DEEP, 2.2, 2.75, 0.25, { y: 4.22 }, 0);
  for (const x of [-1.03, 1.03]) k.box('metal', BRASS, 0.058, 2.85, 0.26, { x, y: 1.43 }, 0);
  // A tiled splashback, shelves of plates and a copper pipe.
  k.from(15.95, 0, -6.52, Math.PI);
  for (let row = 0; row < 6; row++) k.box('matte', 0xb9c3aa, 3.78, 0.324, 0.04, { y: 1.29 + row * 0.333 }, 0);
  for (let i = -5; i <= 5; i++) k.box('matte', 0x6a807c, 0.013, 2.01, 0.048, { x: 0.333 * i, y: 2.1 }, 0);
  for (const y of [2.26, 2.89]) {
    k.box('wood', WALNUT, 3.6, 0.062, 0.39, { y, z: 0.19 }, 0);
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.46, h = 0.085 + 0.039 * (i * i % 5);
      k.tube('gloss', 0xf3dec0, 0.179, 0.14, h, { x, y: y + 0.035 + h / 2, z: 0.2 }, 10);
      k.tube('gloss', 0x7d9696, 0.18, 0.175, 0.018, { x, y: y + 0.02 + h, z: 0.2 }, 10);
    }
  }
  k.box('glow', 0xffdda2, 2.65, 0.032, 0.14, { y: 2.202, z: 0.21, bright: 2 }, 0);
  const night = paint(256, 256, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#344f86'); sky.addColorStop(1, '#131b3d');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b6dafe';
    for (let i = 0; i < 80; i++) g.fillRect((i * 43.8) % w, (i * i * 0.557) % h, 1, 1);
    g.beginPath(); g.arc(136, 176, 21, 0, Math.PI * 2); g.arc(144, 182, 19, 0, Math.PI * 2, true); g.fill();
  });
  const skylight = new THREE.Mesh(new THREE.PlaneGeometry(5.35, 5), new THREE.MeshBasicMaterial({ map: night }));
  skylight.rotation.x = Math.PI / 2;
  skylight.position.set(15.325, 6.32, -12.5);
  root.add(skylight);
  const bricks = paint(512, 512, (g, w, h) => {
    g.fillStyle = '#272337'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) for (let j = -1; j < 9; j++) {
      g.fillStyle = ['#483641', '#443540', '#4b3b40', '#393142'][(i + j * 7 + i * j * 13 + 80) % 4];
      g.fillRect(j * 64 + (i % 2) * 32, i * h / 24, 62, h / 24 - 1.4);
    }
    for (let i = 0; i < 16384; i++) {
      g.fillStyle = i % 3 ? '#ccbba511' : '#10091533'; g.fillRect(Math.random() * w, Math.random() * h, 3, 2);
    }
  });
  const shell = new THREE.MeshStandardMaterial({ map: bricks, side: THREE.DoubleSide, roughness: 0.6 });
  const court = new THREE.Mesh(new THREE.BoxGeometry(4.79, 6.4, 4.42).translate(15.18, 3.23, -12.39), shell);
  // Keep the doorway and the top open.
  court.geometry.setIndex([...court.geometry.index!.array].filter((_, i) => i < 12 || i >= 18 && i < 24 || i >= 30));
  court.geometry.clearGroups();
  court.receiveShadow = true;
  root.add(court);
  k.from(CUPS.x, 0, -14.48);
  const neon = (points: [number, number, number][]) => k.add('glow', 0xff2856, pipe(points, 0.041, 24, 6), { y: 2.76, bright: 3.16 });
  neon([[-0.8, 0, 0], [-0.36, 0.27, 0], [-0.29, 0.55, 0], [0.05, 0.29, 0], [0.76, 0.03, 0], [0.3, -0.07, 0], [-0.2, -0.26, 0], [-0.8, 0, 0]]);
  neon([[-0.8, 0, 0], [-1.15, 0.25, 0], [-1.06, 0, 0], [-1.13, -0.27, 0], [-0.8, 0, 0]]);
  k.ball('glow', 0xffc97e, 0.051, { x: 0.41, y: 2.835, bright: 3 }, 8);
  for (const [x, z] of [[13.38, -13.91], [13.32, -13.07], [17.12, -13.86]]) {
    k.from(x, 0, z);
    k.turned('metal', 0x64726c, [[0.32, 0.03], [0.32, 0.075], [0.355, 0.095], [0.39, 1.07], [0.39, 1.13], [0.32, 1.16], [0, 1.17]], {}, 12);
    for (const y of [0.12, 0.92, 1.08]) k.tube('metal', 0x364043, 0.39, 0.39, 0.033, { y }, 12);
    k.tube('satin', 0x1b2c33, 0.39, 0.41, 0.105, { y: 1.18, rz: 0.095 }, 12);
    k.box('metal', 0x8e928a, 0.21, 0.08, 0.052, { y: 1.256 }, 0);
  }
  k.from(12.91, 0, -12.36);
  k.tube('metal', 0x5c4d48, 0.11, 0.11, 5.6, { y: 2.8 }, 10);
  for (const y of [0.36, 1.72, 3.1, 4.58]) k.tube('metal', 0x96826b, 0.134, 0.134, 0.073, { y }, 10);
  for (let i = 0; i < 4; i++) k.box('matte', 0x1a2539, 0.74, 0.022, 0.46, { x: 0.54 + i * 0.85, y: 0.041, z: 0.16 * i, ry: i * 0.72 }, 0);
  k.from();
}
