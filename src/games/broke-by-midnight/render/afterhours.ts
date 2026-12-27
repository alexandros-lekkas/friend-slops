/** The bookie's televisions and the service lane beyond the kitchen. */
import * as THREE from 'three';
import { Kit, paint, Screen } from '../party/kit';
import { CUPS, TRACK } from '../sim/room';
import { BRASS, DEEP, WALNUT } from './fittings';
import { moving, pipe } from './deco';
import { PLAIN } from '../../../render/quality';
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

/** The steel door to the alley. It is only seen on the night somebody goes through it. */
export function backDoor() {
  const k = new Kit();
  k.from(-1.08, 0, 0);
  k.box('satin', 0x2c4a48, 2.16, 2.88, 0.09, { y: 1.45 }, 0.01);
  for (const z of [-0.055, 0.055]) {
    for (const y of [0.42, 1.45, 2.5]) k.box('metal', 0x5f6f68, 2.06, 0.1, 0.03, { y, z }, 0.008);
    for (const x of [-0.98, 0.98]) k.box('metal', 0x5f6f68, 0.09, 2.7, 0.03, { x, y: 1.45, z }, 0.008);
    for (const y of [0.42, 1.45, 2.5]) for (let i = -3; i <= 3; i++) k.ball('metal', 0x9aa79e, 0.022, { x: i * 0.3, y, z: z * 1.4 }, 6);
    k.box('metal', BRASS, 0.09, 0.42, 0.09, { x: -0.86, y: 1.12, z: z * 1.6 }, 0.02);
  }
  const door = moving(k);
  door.position.set(15.09, 0, -10.05);
  door.visible = false;
  return door;
}

/** The neon shark: body and tail. */
const FISH: [number, number, number][][] = [
  [[-0.8, 0, 0], [-0.36, 0.27, 0], [-0.29, 0.55, 0], [0.05, 0.29, 0], [0.76, 0.03, 0], [0.3, -0.07, 0], [-0.2, -0.26, 0], [-0.8, 0, 0]],
  [[-0.8, 0, 0], [-1.15, 0.25, 0], [-1.06, 0, 0], [-1.13, -0.27, 0], [-0.8, 0, 0]],
];
type Wash = (x: number, y: number, z: number, w: number, h: number, color: number, power: number, ry?: number) => void;
export function alley(k: Kit, root: THREE.Group, wash: Wash): void {
  // A real opening between the sink and the alley, with a steel lintel and blue tile.
  k.from(14, 0, -10);
  k.box('wood', 0x153b39, 2.6, 2.68, 0.35, { y: 4.26 }, 0);
  for (const x of [-1.12, 1.12]) k.box('metal', 0x2a4038, 0.09, 2.96, 0.37, { x, y: 1.48 }, 0);
  k.box('glow', 0xe8a35c, 0.6, 0.04, 0.05, { y: 2.9, z: -0.17, bright: PLAIN ? 0.6 : 1.1 }, 0);
  for (const [x, z, w, d] of [[12.65, -12.5, 0.24, 5.25], [16.62, -10, 2.76, 0.25], [12.73, -10, 0.26, 0.25], [12.65, -6.94, 0.24, 1.9], [15.35, -6.35, 5.3, 0.2]]) {
    // Cream tiles up to the shoulder, a brass line and green paint above.
    k.from(x, 0, z);
    k.box('gloss', 0xa3a08c, w, 1.72, d, { y: 0.86 }, 0);
    k.box('gloss', 0x1d5344, w + 0.02, 0.16, d + 0.02, { y: 1.8 }, 0);
    k.box('metal', BRASS, w + 0.03, 0.03, d + 0.03, { y: 1.9 }, 0);
    k.box('satin', 0x2b4f43, w, 3.7, d, { y: 3.75 }, 0);
    const long = Math.max(w, d);
    for (let i = 1; i < long / 0.215; i++) k.box('matte', 0x6d6348, w > d ? 0.012 : w + 0.008, 1.72, w > d ? d + 0.008 : 0.012, w > d ? { x: i * 0.215 - w / 2, y: 0.86 } : { z: i * 0.215 - d / 2, y: 0.86 }, 0);
    for (const y of [0.215, 0.43, 0.645, 0.86, 1.075, 1.29, 1.505]) k.box('matte', 0x6d6348, w + 0.008, 0.012, d + 0.008, { y }, 0);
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
  // The other wall of the kitchen: copper pans on a rail, a shelf of jars, and crates of plates waiting below.
  k.from(16.6, 0, -9.87);
  k.tube('metal', BRASS, 0.018, 0.018, 2.4, { y: 2.42, z: 0.13, rz: Math.PI / 2 }, 6);
  for (const [i, r] of [0.2, 0.15, 0.24, 0.17, 0.13].entries()) {
    const x = -0.96 + i * 0.47;
    k.tube('metal', 0xb5643a, r, r * 0.92, 0.07, { x, y: 2.03 - r * 0.6, z: 0.1, rx: Math.PI / 2 }, 16);
    k.tube('metal', 0x4c2a1c, r * 0.87, r * 0.87, 0.074, { x, y: 2.03 - r * 0.6, z: 0.102, rx: Math.PI / 2 }, 16);
    k.box('metal', 0xb5643a, 0.034, 0.4, 0.02, { x, y: 2.22, z: 0.12 }, 0);
  }
  k.box('wood', WALNUT, 2.5, 0.06, 0.3, { y: 2.72, z: 0.15 }, 0);
  for (let i = 0; i < 9; i++) {
    const h = 0.17 + (i * 7 % 5) * 0.035, x = -1.08 + i * 0.27;
    k.tube('gloss', [0xb98b45, 0x8d3a2b, 0xd6c79c, 0x4c6b41][i % 4], 0.08, 0.085, h, { x, y: 2.75 + h / 2, z: 0.15 }, 9);
    k.tube('metal', 0x8b8468, 0.083, 0.083, 0.03, { x, y: 2.765 + h, z: 0.15 }, 9);
  }
  for (const [x, y, w, turn] of [[-0.8, 0, 0.62, 0.05], [-0.1, 0, 0.62, -0.04], [-0.72, 0.42, 0.56, -0.08], [0.72, 0, 0.66, 0.06]]) {
    for (const up of [0.08, 0.21, 0.34]) k.box('wood', 0x54402c, w, 0.095, 0.34, { x, y: y + up, z: 0.2, ry: turn }, 0);
    k.box('matte', 0x23170f, w - 0.05, 0.36, 0.31, { x, y: y + 0.2, z: 0.2, ry: turn }, 0);
    for (let i = -1; i <= 1; i++) k.tube('gloss', 0xe6d8ba, 0.09, 0.09, 0.05, { x: x + i * 0.17, y: y + 0.42, z: 0.2 }, 10);
  }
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
  // Worn setts, with water standing in the dips. The puddles mirror what little light there is.
  const wet = (rough: boolean) => paint(512, 512, (g, w, h) => {
    g.fillStyle = rough ? '#8a8a8a' : '#0d1020'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) for (let j = -1; j < 9; j++) {
      const n = (i * 31 + j * 17 + 99) % 11;
      g.fillStyle = rough ? `rgb(${130 + n * 6},${130 + n * 6},0)` : `hsl(${228 + n * 5},${17 + n}%,${17 + n * 1.1}%)`;
      g.beginPath(); g.roundRect(j * 60 + (i % 2) * 30 + 3, i * 42.67 + 3, 54, 36, 12); g.fill();
      if (!rough) { g.fillStyle = '#93a0cf26'; g.beginPath(); g.roundRect(j * 60 + (i % 2) * 30 + 9, i * 42.67 + 6, 38, 8, 5); g.fill(); }
    }
    for (const [x, y, a, b, turn] of [[150, 330, 118, 52, 0.3], [345, 215, 88, 44, -0.5], [330, 425, 120, 40, 0.1], [105, 130, 60, 32, 0.8]]) {
      g.fillStyle = rough ? '#001a00' : '#0a0f22e0';
      g.beginPath(); g.ellipse(x, y, a, b, turn, 0, 7); g.fill();
      g.beginPath(); g.ellipse(x + a * 0.55, y - b * 0.4, a * 0.5, b * 0.7, turn + 0.6, 0, 7); g.fill();
    }
  });
  const damp = wet(true);
  damp.colorSpace = THREE.NoColorSpace;
  const stones = new THREE.Mesh(new THREE.PlaneGeometry(4.78, 4.62).rotateX(-Math.PI / 2).translate(15.18, 0.05, -12.3), new THREE.MeshStandardMaterial({ map: wet(false), roughnessMap: damp, roughness: 0.9, envMapIntensity: 0.55 }));
  stones.receiveShadow = true;
  root.add(stones);
  // The neon and the lamp lie on the water.
  wash(CUPS.x - 0.55, 0.064, -12.1, 2.6, 3.8, 0xff1c50, 0.13);
  wash(CUPS.x - 0.2, 0.066, -11.7, 2.6, 2.7, 0xffa04a, 0.07);
  wash(CUPS.x, 2.75, -14.56, 4.6, 2.9, 0xff1846, 0.16, 0);
  // One tin lamp on a bent pipe.
  k.from(CUPS.x + 0.15, 0.62, CUPS.z + 0.47);
  k.add('metal', 0x59635f, pipe([[0, 3.02, 0], [0, 3.3, 0], [0, 3.48, -0.28], [0, 3.5, -1.35]], 0.028, 18, 6));
  k.turned('satin', 0x1c4b40, [[0.4, 2.74], [0.3, 2.86], [0.12, 2.96], [0.06, 3.06], [0, 3.07]], {}, 20);
  k.turned('satin', 0xe3d3ab, [[0, 2.95], [0.11, 2.94], [0.29, 2.84], [0.385, 2.74]], {}, 20);
  k.ball('glow', 0xffbd70, 0.085, { y: 2.79, bright: 1.7 }, 10);
  // Somebody lives upstairs: a lit window, a flower in a tin and the washing.
  k.from(17.5, 0, -12.5, -Math.PI / 2);
  k.box('wood', 0x4a3a30, 1.16, 1.42, 0.1, { y: 3.42, z: 0.02 }, 0.01);
  k.box('glow', 0xffa148, 0.96, 1.22, 0.1, { y: 3.42, z: 0.03, bright: 0.62 }, 0);
  for (const x of [-0.34, 0.34]) k.box('felt', 0x8f2433, 0.27, 1.2, 0.03, { x, y: 3.42, z: 0.09 }, 0);
  k.box('wood', 0x4a3a30, 0.05, 1.24, 0.05, { y: 3.42, z: 0.1 }, 0).box('wood', 0x4a3a30, 0.98, 0.05, 0.05, { y: 3.5, z: 0.1 }, 0);
  k.box('wood', 0x5d4636, 1.36, 0.07, 0.3, { y: 2.68, z: 0.13 }, 0);
  k.tube('metal', 0xa8563a, 0.09, 0.075, 0.17, { x: 0.36, y: 2.8, z: 0.15 }, 10);
  for (let i = 0; i < 5; i++) k.ball('satin', i < 2 ? 0xe0953a : 0x3d7a41, 0.06, { x: 0.36 + 0.07 * Math.sin(i * 2.5), y: 2.95 + (i < 2 ? 0.08 : 0), z: 0.15 + 0.06 * Math.cos(i * 2.5) }, 7);
  k.from();
  k.add('matte', 0xb9a98c, pipe([[12.85, 4.35, -13.2], [15.1, 4.12, -13.2], [17.5, 4.35, -13.2]], 0.012, 20, 4));
  for (const [x, y, w, h, color] of [[13.7, 4.24, 0.62, 0.7, 0xd9ccb0], [14.5, 4.15, 0.17, 0.42, 0xb5333f], [14.76, 4.14, 0.17, 0.42, 0xb5333f], [16.05, 4.17, 0.74, 0.5, 0x54789a]]) {
    k.box('felt', color, w, h, 0.03, { x, y: y - h / 2, z: -13.2, rz: 0.03 }, 0);
    for (const s of [-1, 1]) k.box('wood', 0xc49a5e, 0.026, 0.09, 0.045, { x: x + s * w * 0.36, y, z: -13.2 }, 0);
  }
  // An upturned crate for whoever waits.
  k.from(17.05, 0, -11.2, 0.35);
  for (const y of [0.09, 0.27, 0.45]) for (const s of [-1, 1]) k.box('wood', 0x8a6238, 0.6, 0.13, 0.03, { y, z: s * 0.27 }, 0).box('wood', 0x7a5631, 0.03, 0.13, 0.54, { y, x: s * 0.285 }, 0);
  for (let i = -1; i <= 1; i++) k.box('wood', 0x94693c, 0.62, 0.03, 0.17, { y: 0.53, z: i * 0.19 }, 0);
  k.from(CUPS.x, 0, -14.48);
  const neon = (points: [number, number, number][]) => k.add('glow', 0xff2856, pipe(points, 0.041, 24, 6), { y: 2.76, bright: 1.35 });
  FISH.forEach(neon);
  // Weak machines have no glow pass: there the tubes get a pale core and a halo of their own.
  if (PLAIN) {
    wash(CUPS.x - 0.15, 2.8, -14.52, 3.4, 1.9, 0xff1846, 0.75, 0);
    for (const line of FISH) k.add('glow', 0xffd3da, pipe(line, 0.017, 24, 5), { y: 2.76, z: 0.034, bright: 1.25 });
  }
  k.ball('glow', 0xffc97e, 0.051, { x: 0.41, y: 2.835, bright: 1.6 }, 8);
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
  k.from();
}
