import { CanvasTexture, Group, Mesh, MeshStandardMaterial, PlaneGeometry, TorusGeometry } from 'three';
import { ball, box, shape, solid, surface, tube } from '../../render/kit';
import { BRICKS, GROUND, IRON, WOOD_X } from '../../render/patterns';
import type { LitScene } from '../../render/light';
import { plantOf, tree } from '../../render/plants';
import { holes, LENGTH, pinX, RADIUS, WIDTH, type Course } from './rules';

const rust = '#8d4c36', brass = '#d1a268', dark = '#273f3c', cream = '#e5d0a0';
const paint = ['#f4dfa2', '#be7560', '#83adbb', '#b4b06b', '#a48bad', '#d3b17d', '#77a58d', '#cc8e9d'];
const ring = (r: number, thickness: number) => new TorusGeometry(r, thickness, 7, 36);
function wheel(radius: number) {
  const g = new Group(), parts = [shape(ring(radius, .09), rust)];
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5;
    parts.push(shape(box(.05, radius * 2, .05), brass, IRON, { turn: [0, 0, a] }));
    const cup = solid([shape(box(.48, .38, .38), i % 2 ? dark : rust, IRON), shape(box(.58, .08, .5), cream, WOOD_X, { at: [0, .22, 0] })]);
    cup.position.set(Math.sin(a) * radius, Math.cos(a) * radius, .15);
    g.add(cup);
  }
  g.add(solid(parts, surface));
  return g;
}
function cup(radius: number) {
  return solid([
    shape(tube(radius, radius * .62, .85, 24), '#9c7772', IRON, { at: [0, .58, 0] }),
    shape(tube(radius * .82, radius * .82, .04, 24), dark, IRON, { at: [0, 1.02, 0] }),
    shape(ring(radius * .99, .08), cream, IRON, { at: [0, 1.03, 0], turn: [Math.PI / 2, 0, 0] }),
    shape(ring(radius * .46, .09), cream, IRON, { at: [radius, .6, 0] }),
    shape(tube(radius * 1.1, radius * 1.12, .12, 24), brass, IRON, { at: [0, .08, 0] }),
  ], surface);
}
function dragon(radius: number) {
  const parts = [shape(ball(1, 20), '#627f76', GROUND, { at: [0, .65, 0], size: [radius, .76, radius] }),
    shape(ball(.65, 18), '#8aa18c', GROUND, { at: [0, 1.04, -radius * .5] }),
    shape(ball(.55, 16), '#b0b795', GROUND, { at: [0, .81, -radius * .85], size: [1, .48, 1] })];
  for (const side of [-1, 1]) {
    parts.push(shape(box(.29, .055, .075), dark, IRON, { at: [side * .3, 1.28, -radius * .8], turn: [0, 0, side * -.13] }),
      shape(tube(0, .14, .48), brass, IRON, { at: [side * .36, 1.65, -radius * .4], turn: [0, 0, side * -.35] }),
      shape(ball(.34), '#8d9c7f', GROUND, { at: [side * radius * .72, .26, -radius * .6], size: [1, .5, 1.4] }));
  }
  for (const side of [-1, 1]) parts.push(shape(tube(0, .78, 1.4, 3), '#304f49', GROUND, { at: [side * radius * 1.02, 1.06, .3], size: [.45, .9, 1.35], turn: [0, side * .7, side * 1.08] }));
  parts.push(shape(ring(radius * .72, .18), '#627f76', GROUND, { at: [radius * .65, .2, radius * .75], size: [1, 1, .7], turn: [Math.PI / 2, 0, 0] }));
  parts.push(shape(ball(.42), '#637364', GROUND, { at: [radius * .65, .35, radius * .72], size: [1.9, .65, .6], turn: [0, -.7, 0] }));
  for (let i = 0; i < 5; i++) parts.push(shape(tube(0, .16, .36), rust, IRON, { at: [0, 1.36 - i * .09, -.1 + i * .25] }));
  const model = solid(parts, surface); model.rotation.y = Math.PI; return model;
}
function sign(text: string, width: number) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = dark; x.fillRect(0, 0, 1024, 256);
  x.strokeStyle = brass; x.lineWidth = 12; x.strokeRect(13, 13, 998, 230);
  x.fillStyle = cream; x.font = 'bold 100px Lexend, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 512, 133, 950);
  const m = new Mesh(new PlaneGeometry(width, width / 4), new MeshStandardMaterial({ map: new CanvasTexture(c), roughness: .95 }));
  return m;
}
export function fairground(scene: LitScene) {
  const scenery = [];
  scenery.push(shape(box(110, .65, 100), '#4d624c', GROUND, { at: [0, -.72, 0] }),
    shape(box(13, .3, 18), '#827665', BRICKS, { at: [0, -.29, 0] }),
    shape(box(WIDTH * 2, .12, LENGTH * 2), '#4b765d', GROUND, { at: [0, -.07, 0] }));
  for (let i = 0; i < 10; i++) scenery.push(shape(box(1, .008, 15), i % 2 ? '#528268' : '#5a8b70', GROUND, { at: [i - 4.5, -.003, 0] }));
  for (const side of [-1, 1]) {
    scenery.push(shape(box(.18, .36, 15.4), rust, IRON, { at: [side * 5.08, .12, 0] }),
      shape(box(10.3, .36, .18), rust, IRON, { at: [0, .12, side * 7.58] }));
    for (let z = -7; z <= 7; z += 1.4) scenery.push(shape(box(.14, .48, .12), brass, IRON, { at: [side * 5.08, .18, z] }));
    for (let z = -12; z <= 12; z += 2) {
      scenery.push(shape(box(.14, 1.2, .16), '#665440', WOOD_X, { at: [side * 8, .2, z], turn: [0, 0, side * .05] }));
      scenery.push(shape(box(.09, .12, 2.1), '#938266', WOOD_X, { at: [side * 8, .65, z + 1] }));
    }
  }
  // Beds follow the paths rather than scattering the same stone everywhere.
  scenery.push(shape(box(4.5, .08, 35), '#a39578', GROUND, { at: [-11, -.31, -7] }),
    shape(box(35, .08, 3.4), '#a39578', GROUND, { at: [1, -.31, -11] }));
  for (const side of [-1, 1]) for (let bed = 0; bed < 5; bed++) {
    const x = side * (6.35 + (bed % 2) * .22), z = -7.6 + bed * 3.8;
    scenery.push(shape(ball(1, 12), '#394c3a', GROUND, { at: [x, -.27, z], size: [.95, .15, 1.48] }));
    for (let k = 0; k < 5; k++) {
      const px = x + Math.sin(k * 2.4 + bed) * .65, pz = z + Math.cos(k * 2.4 + bed) * 1.1;
      scenery.push(plantOf(k % 3 ? 'fern' : 'bush', true, true).scale(.7, .7, .7).rotateY(k + bed).translate(px, -.18, pz));
      if (k % 2 === 0) scenery.push(plantOf('flower', true, true).scale(.8, .8, .8).translate(px + .25, -.14, pz + .2));
      if (k === 0) scenery.push(plantOf('rock', false, true).scale(.4, .4, .4).translate(px - .4, -.19, pz));
    }
  }
  for (let i = 0; i < 17; i++) {
    const x = Math.sin(i * 3.7) * 16, z = -16 - Math.cos(i * 2.2) * 5;
    scenery.push(plantOf('bush', true, true).scale(1.5, 1.5, 1.5).translate(x, -.3, z));
  }
  for (let i = 0; i < 23; i++) scenery.push(shape(box(.02, .006, .08 + i % 4 * .07), '#b7a878', GROUND, { at: [Math.sin(i * 17) * 4.6, .008, Math.cos(i * 13) * 7], turn: [0, i, 0] }));
  scene.add(solid(scenery, surface));
  for (let i = 0; i < 19; i++) {
    const g = solid([tree(.65)], surface);
    const a = i * 2.399; g.position.set(Math.cos(a) * (20 + i % 4 * 3), -.5, Math.sin(a) * (20 + i % 4 * 3)); scene.add(g);
  }
  const bigWheel = wheel(2.9); bigWheel.position.set(-9.2, 3.8, -3.8); scene.add(bigWheel);
  scene.add(solid([shape(box(.3, 4.4, .3), rust, IRON, { at: [-9.2, 1.4, -3.8], turn: [0, 0, -.28] }), shape(box(.3, 4.4, .3), rust, IRON, { at: [-9.2, 1.4, -3.8], turn: [0, 0, .28] })], surface));
  for (let i = 0; i < 5; i++) {
    const x = 8 + i * 3.8, z = -13 - i * 1.5;
    scene.add(solid([shape(box(3.2, 2.2, 2.6), i % 2 ? rust : dark, WOOD_X, { at: [x, .7, z] }), shape(box(3.7, .35, 3), '#b49b72', IRON, { at: [x, 2, z], turn: [0, 0, .035] }), shape(box(2.2, .9, .06), '#233b37', IRON, { at: [x, 1.15, z + 1.32] })], surface));
    const trims = [];
    for (let stripe = 0; stripe < 8; stripe++) trims.push(shape(box(.43, .18, .9), stripe % 2 ? cream : rust, IRON, { at: [x - 1.5 + stripe * .43, 1.8, z + 1.62], turn: [.2, 0, 0] }));
    trims.push(shape(box(2.7, .14, .5), brass, WOOD_X, { at: [x, .72, z + 1.54] }), shape(box(.15, 1.4, .15), cream, WOOD_X, { at: [x - 1.38, 1, z + 1.38] }), shape(box(.15, 1.4, .15), cream, WOOD_X, { at: [x + 1.38, 1, z + 1.38] }));
    scene.add(solid(trims, surface));
  }
  const title = sign('BUMPER PUTT', 6); title.position.set(0, 3.2, -9); scene.add(title);
  scene.add(solid([-1, 1].map(s => shape(box(.18, 3.8, .18), rust, IRON, { at: [s * 3, 1, -9] })), surface));
  const courses = holes.map((h, index) => {
    const root = new Group(), pins = h.pins.map(p => {
      const g = new Group();
      g.add(index === 3 ? dragon(p[2]) : index === 1 || index === 2 ? cup(p[2]) : solid([
        shape(tube(p[2], p[2], .34, 24), dark, IRON, { at: [0, .12, 0] }),
        shape(ring(p[2] * .96, .055), brass, IRON, { at: [0, .3, 0], turn: [Math.PI / 2, 0, 0] }),
        shape(tube(.14, .25, 1.7), rust, IRON, { at: [0, 1, 0] }),
      ], surface));
      if (index === 0 || index === 4) { const w = wheel(p[2] * .82); w.position.y = 1.65; g.add(w); }
      root.add(g); return g;
    });
    root.add(solid([shape(tube(.46, .46, .012, 32), '#1c302d', IRON, { at: [h.x, .01, h.z] }), shape(ring(.49, .045), brass, IRON, { at: [h.x, .03, h.z], turn: [Math.PI / 2, 0, 0] }), shape(tube(.025, .025, 1.6), cream, IRON, { at: [h.x, .8, h.z] }), shape(box(.62, .34, .035), rust, IRON, { at: [h.x + .3, 1.45, h.z] })], surface));
    const n = sign(String(index + 1), .37); n.position.set(h.x + .3, 1.45, h.z + .025); root.add(n);
    scene.add(root); return { root, pins };
  });
  const balls = paint.map(color => { const g = new Group(); g.add(solid([shape(ball(RADIUS, 18), color), shape(ball(.075, 12), '#fff4ce', IRON, { at: [0, .155, 0] }), shape(ring(RADIUS * 1.22, .035), color, IRON, { turn: [Math.PI / 2, 0, 0] })])); scene.add(g); return g; });
  const aim = solid([shape(box(.055, .025, 1), cream, IRON, { at: [0, 0, -.5] }), shape(tube(0, .16, .35, 3), cream, IRON, { at: [0, 0, -1], turn: [Math.PI / 2, 0, 0] })]); scene.add(aim);
  const halo = solid([shape(ring(.42, .055), '#fff3c0', IRON, { turn: [Math.PI / 2, 0, 0] })]); scene.add(halo);
  return (w: Course, me: number, ax: number, az: number) => {
    bigWheel.rotation.z = -w.clock * .065;
    courses.forEach((c, index) => {
      c.root.visible = index === w.state.hole;
      c.pins.forEach((g, i) => { const p = holes[index].pins[i]; g.position.set(pinX(p, w.clock), 0, p[1]); if (index === 2) g.rotation.y = w.clock * .6; });
    });
    balls.forEach((g, i) => { const b = w.state.balls[i]; g.visible = !!b && !b.sunk && w.players[i]?.here; if (b) g.position.set(b.x, RADIUS, b.z); });
    const b = w.state.balls[me], power = Math.hypot(ax, az);
    aim.visible = !!b && !b.sunk && power > .025;
    halo.visible = !!b && !b.sunk;
    if (b) {
      halo.position.set(b.x, .035, b.z); halo.scale.setScalar(1 + Math.sin(w.clock * 3) * .08);
      aim.position.set(b.x, .04, b.z); aim.rotation.y = Math.atan2(-ax, -az); aim.scale.z = .4 + power * 3;
    }
  };
}
