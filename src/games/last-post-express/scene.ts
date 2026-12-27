import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Sprite, SpriteMaterial } from 'three';
import type { Anchors } from '../game';
import type { LitScene } from '../../render/light';
import { ball, box, shape, solid, tube } from '../../render/kit';
import { CANVAS, GLOW, IRON, PLASTER, WOOD_X, WOOD_Z, WORN } from '../../render/patterns';
import { obstacles, type Train } from './rules';

const cushion = (w: number, h: number, d: number) => new RoundedBoxGeometry(w, h, d, 2, .08);
const timber = '#72513a', brass = '#b49a60', velvet = '#743e3a', green = '#294c48';
function label(text: string) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#203c38'; c.fillRect(0, 0, 512, 128);
  c.strokeStyle = '#b49a60'; c.lineWidth = 6; c.strokeRect(10, 10, 492, 108);
  c.fillStyle = '#eed6a2'; c.font = '600 46px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 66);
  return new Mesh(new PlaneGeometry(2.2, .55), new MeshBasicMaterial({ map: new CanvasTexture(canvas) }));
}

export function carriage(scene: LitScene) {
  scene.background = new Color('#111e30');
  const train = new Group(); scene.add(train);
  train.add(solid([
    shape(box(8.3, .35, 30.4), '#262d31', IRON, { at: [0, -.23, 0] }),
    ...Array.from({ length: 60 }, (_, i) => shape(box(7.9, .08, .48), i % 3 ? timber : '#7d5c41', WOOD_X, { at: [0, -.045, i * .5 - 14.75] })),
    shape(box(2.65, .018, 29.7), '#394e4a', CANVAS, { at: [0, .005, 0] }),
    ...[-1, 1].map((s) => shape(box(.045, .022, 29.7), '#b29861', WORN, { at: [s * 1.25, .01, 0] })),
  ]));
  // A gently arched ivory ceiling closes the carriage above the windows.
  train.add(solid(Array.from({ length: 17 }, (_, i) => {
    const x = (i - 8) * .49;
    return shape(box(.51, .12, 30), '#b7a58b', PLASTER, { at: [x, 4.1 - .035 * x * x, 0], turn: [0, 0, -.07 * x] });
  })));
  for (const side of [-1, 1]) {
    train.add(solid([
      shape(box(.2, 1.1, 30), green, WOOD_Z, { at: [side * 4, .55, 0] }),
      shape(box(.28, .12, 30), brass, IRON, { at: [side * 3.94, 1.11, 0] }),
      shape(box(.22, .9, 30), green, WOOD_Z, { at: [side * 4, 3.35, 0] }),
      shape(box(.3, .08, 30), brass, IRON, { at: [side * 3.94, 2.9, 0] }),
      shape(box(.75, .09, 28.7), timber, WOOD_Z, { at: [side * 3.5, 2.7, 0] }),
      shape(tube(.035, .035, 28.7), brass, IRON, { at: [side * 3.12, 2.85, 0], turn: [Math.PI / 2, 0, 0] }),
      ...Array.from({ length: 11 }, (_, i) => shape(box(.22, 1.8, .22), timber, WOOD_Z, { at: [side * 4, 2, i * 2.9 - 14.5] })),
      ...Array.from({ length: 10 }, (_, i) => shape(box(.24, .64, 2.5), '#32534e', WOOD_Z, { at: [side * 3.98, .6, i * 2.9 - 13.05] })),
    ]));
    // Open windows let the blue country rush past, framed by gathered curtains.
    for (let i = 0; i < 10; i++) {
      const z = i * 2.9 - 13.05;
      train.add(solid([
        ...[-1, 1].flatMap((end) => Array.from({ length: 4 }, (_, fold) => shape(tube(.07, .12, 1.66, 7), '#775443', CANVAS, { at: [side * (3.8 - fold * .025), 2.02, z + end * (1.13 - fold * .08)] }))),
        ...[-1, 1].map((end) => shape(box(.16, .065, .38), brass, IRON, { at: [side * 3.69, 1.87, z + end * 1.02] })),
        shape(box(.16, .07, 2.6), brass, IRON, { at: [side * 3.82, 2.86, z] }),
        shape(box(.13, .055, 2.55), brass, IRON, { at: [side * 3.93, 1.2, z] }),
      ]));
    }
  }
  for (const o of obstacles) {
    if (o.kind === 'seat') {
      train.add(solid([
        shape(cushion(o.w, .28, o.d), velvet, CANVAS, { at: [o.x, .51, o.z] }),
        shape(cushion(o.w, .8, .22), velvet, CANVAS, { at: [o.x, .91, o.z + .43] }),
        shape(box(o.w + .05, .12, .21), timber, WOOD_X, { at: [o.x, 1.35, o.z + .43] }),
        ...[-1, 1].flatMap((s) => [
          shape(box(.11, .49, 1.08), timber, WOOD_Z, { at: [o.x + s * .85, .79, o.z] }),
          shape(box(.12, .36, .12), '#282f2c', IRON, { at: [o.x + s * .7, .18, o.z + .3] }),
          shape(box(.12, .36, .12), '#282f2c', IRON, { at: [o.x + s * .7, .18, o.z - .3] }),
        ]),
        ...[-.58, .58].map((x) => shape(box(.018, .63, .012), '#a36953', CANVAS, { at: [o.x + x, .92, o.z + .31] })),
        ...[-.55, 0, .55].map((x) => shape(ball(.04, 6), brass, IRON, { at: [o.x + x, 1.02, o.z + .325], size: [1, 1, .3] })),
      ]));
    } else if (o.kind === 'case') {
      train.add(solid([
        shape(box(o.w, .66, o.d), '#9a7046', WORN, { at: [o.x, .33, o.z] }),
        ...[-1, 1].map((s) => shape(box(.075, .69, o.d + .03), '#4b3f30', WORN, { at: [o.x + s * .32, .34, o.z] })),
        shape(box(.32, .08, .12), brass, IRON, { at: [o.x, .73, o.z] }),
        shape(box(.48, .31, .5), '#3e5b55', WORN, { at: [o.x + .15, .83, o.z + .04], turn: [0, .2, 0] }),
      ]));
    } else train.add(solid([
      shape(box(o.w, 2.95, o.d), green, WOOD_X, { at: [o.x, 1.475, o.z] }),
      shape(box(o.w - .4, 1.5, o.d + .025), '#674a38', PLASTER, { at: [o.x, 1.1, o.z] }),
      ...[-1, 1].map((s) => shape(box(o.w - .35, .045, o.d + .05), brass, IRON, { at: [o.x, 1.1 + s * .76, o.z] })),
      shape(tube(.03, .03, .35), brass, IRON, { at: [Math.sign(o.x) * 1.68, 1.35, o.z + .19] }),
      shape(box(.09, 3.1, .34), brass, IRON, { at: [Math.sign(o.x) * 1.42, 1.55, o.z] }),
    ]));
  }
  for (const z of [-15, -5, 5, 15]) {
    train.add(solid([
      shape(box(8.15, .6, .3), timber, WOOD_X, { at: [0, 3.3, z] }),
      shape(box(8.15, .09, .4), brass, IRON, { at: [0, 3.01, z] }),
      ...(Math.abs(z) === 15 ? [shape(box(8, 3.1, .25), green, WOOD_X, { at: [0, 1.55, z] })] : []),
    ]));
    if (Math.abs(z) === 15) train.add(solid([
      shape(box(2.7, 1.9, .2), '#43372c', WOOD_X, { at: [0, 1.3, z - Math.sign(z) * .25] }),
      ...Array.from({ length: 4 }, (_, row) => shape(box(2.7, .055, .42), brass, IRON, { at: [0, .4 + row * .6, z - Math.sign(z) * .35] })),
      ...[-.9, 0, .9].map((x) => shape(box(.045, 1.8, .4), timber, WOOD_Z, { at: [x, 1.3, z - Math.sign(z) * .35] })),
      ...Array.from({ length: 9 }, (_, n) => shape(box(.54, .15 + n % 3 * .07, .2), n % 2 ? '#c2af85' : '#d7c5a1', CANVAS, { at: [(n % 3 - 1) * .9, .51 + Math.floor(n / 3) * .6, z - Math.sign(z) * .48], turn: [0, 0, .04 * (n % 3 - 1)] })),
    ]));
    const sign = label(Math.abs(z) === 15 ? 'LAST POST' : z < 0 ? 'SLEEPER 01' : 'SLEEPER 03');
    sign.position.set(0, 3.32, z + .17); train.add(sign);
    const back = sign.clone(); back.rotation.y = Math.PI; back.position.z = z - .17; train.add(back);
  }
  // Ceiling beams, reading lamps and baggage above the player's eye line.
  for (let i = 0; i < 6; i++) {
    const z = i * 5 - 12.5;
    train.add(solid([
      shape(box(8.05, .13, .16), '#8e7455', WOOD_X, { at: [0, 3.7, z] }),
      shape(tube(.035, .035, .45), brass, IRON, { at: [0, 3.45, z] }),
      shape(tube(.22, .38, .18), brass, IRON, { at: [0, 3.2, z] }),
      shape(ball(.12, 12), '#fff0c9', GLOW, { at: [0, 3.18, z], size: [1, .65, 1] }),
      shape(box(.6, .42, .8), i % 2 ? '#89704e' : '#60483a', WORN, { at: [i % 2 ? -3.5 : 3.5, 2.94, z] }),
      shape(box(.63, .045, .83), '#c6aa73', WORN, { at: [i % 2 ? -3.5 : 3.5, 2.92, z] }),
    ]));
    scene.lights[i]?.position.set(0, 2.9, z);
    if (scene.lights[i]) scene.lights[i].intensity = 15;
  }
  // Near trees run faster than the ridges behind them.
  const country = new Group(); scene.add(country);
  for (let i = 0; i < 54; i++) {
    const side = i % 2 ? -1 : 1, x = side * (9 + (i * 7 % 23)), z = (i * 13 % 110) - 55, h = 4 + i % 6;
    const tree = solid([
      shape(tube(.12, .2, h * .6, 5), '#263a3c', WOOD_Z, { at: [0, h * .3, 0] }),
      shape(tube(0, h * .23, h * .7, 7), i % 3 ? '#243e48' : '#344b56', WORN, { at: [0, h * .6, 0] }),
      shape(tube(0, h * .18, h * .6, 7), '#304852', WORN, { at: [0, h * .85, 0] }),
    ]); tree.position.set(x, -1, z); country.add(tree);
  }
  scene.add(solid([
    shape(box(190, .2, 190), '#172933', WORN, { at: [0, -1.1, 0] }),
    ...Array.from({ length: 14 }, (_, i) => shape(tube(0, 16, 15 + i % 5 * 3, 5), '#26394e', WORN, { at: [(i % 2 ? -1 : 1) * (45 + i % 3 * 8), 3, i * 13 - 80] })),
  ]));
  const moon = new Mesh(ball(3, 20), new MeshBasicMaterial({ color: '#b6c7d4' })); moon.position.set(-48, 25, -65); scene.add(moon);
  const post = solid([
    shape(box(.53, .46, .43), '#d6b879', CANVAS),
    shape(box(.065, .48, .45), '#eee0ae', CANVAS),
    shape(box(.55, .065, .45), '#eee0ae', CANVAS),
    shape(tube(.12, .12, .06, 16), '#b82d26', IRON, { at: [0, .1, .25], turn: [Math.PI / 2, 0, 0] }),
    shape(box(.018, .09, .02), '#fbe5aa', 0, { at: [0, .13, .29] }),
  ]); post.position.set(.42, .27, .34); post.rotation.z = -.2;
  const beacon = new Mesh(tube(.23, .23, .035, 24), new MeshBasicMaterial({ color: '#ee9956' })); beacon.position.y = .27;
  const soot = Array.from({ length: 8 }, () => {
    const mark = solid(Array.from({ length: 7 }, (_, i) => shape(ball(.09 + i % 2 * .025, 7), '#29292b', WORN, { at: [(i % 3 - 1) * .13, -.22 + Math.floor(i / 3) * .12, .19], size: [1, 1, .4] })));
    mark.visible = false; return mark;
  });
  const smokeCanvas = document.createElement('canvas'); smokeCanvas.width = smokeCanvas.height = 64;
  const smokePaint = smokeCanvas.getContext('2d')!, fade = smokePaint.createRadialGradient(32, 32, 3, 32, 32, 31);
  fade.addColorStop(0, 'rgba(35,37,42,.85)'); fade.addColorStop(.5, 'rgba(45,47,52,.65)'); fade.addColorStop(1, 'rgba(45,47,52,0)');
  smokePaint.fillStyle = fade; smokePaint.fillRect(0, 0, 64, 64);
  const smokeMap = new CanvasTexture(smokeCanvas);
  // Smoke is visual only; the shared camera obstruction ray has no sprite camera.
  const cloud = Array.from({ length: 20 }, () => { const puff = new Sprite(new SpriteMaterial({ map: smokeMap, transparent: true, depthWrite: false })); puff.visible = false; puff.raycast = () => {}; scene.add(puff); return puff; });
  let lastHolder = -1;
  // Individual furnishings use the shared camera occlusion instead of hiding a whole wagon.
  const fittings = [...train.children].map((object) => ({ object, y: object.position.y }));
  scene.add(...train.children); scene.remove(train);
  return (w: Train, dt: number, seconds: number, _me: number, people: Anchors[]) => {
    const s = w.state;
    for (const t of country.children) { t.position.z += dt * (10 + Math.abs(t.position.x) * .09); if (t.position.z > 56) t.position.z -= 112; }
    for (const { object, y } of fittings) object.position.y = y + Math.sin(seconds * 23) * .003;
    for (let i = 0; i < scene.lights.length; i++) scene.lights[i].intensity = 15 + Math.sin(seconds * 15 + i) * .2;
    if (s.holder >= 0 && people[s.holder]) {
      if (s.holder !== lastHolder) { people[s.holder].chest.add(post); people[s.holder].head.add(beacon); lastHolder = s.holder; }
      post.visible = beacon.visible = true;
      const left = Math.max(0, s.deadline - w.clock), pulse = 1 + Math.sin(seconds * (left < 5 ? 24 : 8)) * .13;
      post.scale.setScalar(pulse); beacon.scale.setScalar(pulse);
      (beacon.material as MeshBasicMaterial).color.set(left < 5 ? '#ff5435' : '#e8b35b');
    } else { post.visible = beacon.visible = false; }
    for (let i = 0; i < people.length; i++) if (soot[i]) { people[i].head.add(soot[i]); soot[i].visible = s.out.includes(i); }
    const age = w.clock - s.burst.at;
    cloud.forEach((puff, i) => {
      puff.visible = age >= 0 && age < 1.6;
      if (!puff.visible) return;
      const angle = i * 2.4;
      puff.position.set(s.burst.x + Math.cos(angle) * age * .9, .8 + age * .7 + Math.sin(i * 3) * .45, s.burst.z + Math.sin(angle) * age * .9);
      puff.scale.setScalar((.35 + age * .7) * (1 + i % 3 * .3));
      puff.material.opacity = 1 - age / 1.6;
    });
  };
}
