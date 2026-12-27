import { BufferGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry } from 'three';
import { ball, box, shape, solid, surface, tube, type Vec3 } from '../../render/kit';
import { PLASTER, WOOD_Z } from '../../render/patterns';
import type { LitScene } from '../../render/light';
import type { Anchors } from '../game';
import { bodySeen, floorAt, ground, inMirror, LAMPS, MIRRORS, type World } from './rules';

const wood = '#75604a', brass = '#b39b64';
const b = (x: number, y: number, z: number, color: string, at: Vec3, grain = PLASTER) => shape(box(x, y, z), color, grain, { at });
function lettering(text: string, width: number, height: number, color = '#e2d6ad', back = '#304c53') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d')!; ctx.fillStyle = back; ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#a48c5e'; ctx.lineWidth = 3; ctx.strokeRect(14, 14, 996, 228);
  ctx.fillStyle = color; ctx.font = '600 100px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 512, 130, 950);
  const texture = new CanvasTexture(c); texture.colorSpace = SRGBColorSpace;
  const mesh = new Mesh(new PlaneGeometry(width, height), new MeshStandardMaterial({ map: texture, roughness: .95 }));
  return mesh;
}
function lantern() {
  const root = new Group();
  root.add(solid([
    shape(tube(.12, .15, .07), brass, 0, { at: [0, .035, 0] }),
    shape(tube(.13, .09, .08), brass, 0, { at: [0, .34, 0] }),
    ...[-1, 1].flatMap((s) => [-1, 1].map((t) => b(.018, .27, .018, brass, [s * .095, .19, t * .095]))),
    shape(new TorusGeometry(.1, .014, 6, 12), brass, 0, { at: [0, .45, 0] }),
  ], surface));
  root.add(new Mesh(tube(.075, .085, .23), new MeshBasicMaterial({ color: '#ffd390' })));
  root.children[1].position.y = .19;
  return root;
}
function ghost() {
  const g = new Group();
  const cloth = tube(.26, .55, .92, 24);
  const pos = cloth.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(z, x);
    if (y < -.4) pos.setY(i, y + Math.sin(a * 7) * .07);
  }
  cloth.computeVertexNormals();
  g.add(solid([
    shape(cloth, '#dadbd1', 0, { at: [0, .65, 0] }),
    shape(ball(.32, 20), '#e1e0d6', 0, { at: [0, 1.16, 0], size: [1, 1.12, 1] }),
    ...[-1, 1].map((s) => shape(ball(.065), '#223c46', 0, { at: [s * .12, 1.18, .29], size: [.8, 1.4, .42] })),
    shape(tube(.035, .27, .47), '#5c798c', 0, { at: [.06, 1.65, -.02], turn: [0, 0, -.32] }),
    shape(ball(.075), '#e4ddc1', 0, { at: [.15, 1.91, -.02] }),
    ...[-1, 1].map((s) => shape(ball(.16), '#c1bbac', 0, { at: [s * .3, .12, .17], size: [1, .4, 1.4] })),
  ], surface));
  return g;
}
function suitcase(at: Vec3, color: string, turn = 0) {
  const g = new Group(); g.position.set(...at); g.rotation.y = turn;
  g.add(solid([
    b(.8, .52, .3, color, [0, .26, 0]),
    ...[-1, 1].map((s) => b(.055, .55, .32, '#b8a47c', [s * .25, .26, 0])),
    b(.24, .035, .08, '#bd9b5d', [0, .6, 0]), b(.035, .1, .07, '#bd9b5d', [-.12, .56, 0]), b(.035, .1, .07, '#bd9b5d', [.12, .56, 0]),
  ], surface)); return g;
}
/** The authority uses three long floor lanes; the picture folds them into a doll's house. */
export function roomAt(x: number, z: number) {
  const y = ground(z), f = floorAt(z), gap = Math.abs(z + f * 12) > 4;
  const t = (y % 3.6) / 3.6;
  return { x: x + (gap && Math.abs(x) >= 7.4 ? Math.sign(x) * 2.1 * (1 - Math.abs(t * 2 - 1)) : 0), y, z: (z + f * 12) * .09 };
}
export const fright = (w: World, id: number) => {
  const l = w.state.lanterns[id];
  return l && !l.held ? Math.max(0, 1 - (w.clock - l.until + 8) / .75) : 0;
};

/** Four recognizable rooms, each with a different silhouette. */
function furniture(kind: number, floor: number) {
  const parts: BufferGeometry[] = [];
  if (kind === 0) {
    // Claw-foot bath, bubbles, a brass shower and a very small duck.
    parts.push(shape(ball(1), '#dddac5', 0, { at: [0, .65, -.35], size: [1.22, .52, .55] }), shape(ball(1), '#6f9a9c', 0, { at: [0, .94, -.35], size: [1.03, .06, .42] }));
    for (const x of [-.8, .8]) parts.push(shape(ball(.18), brass, 0, { at: [x, .14, -.35], size: [1, 1, 1.5] }));
    parts.push(b(.06, 2.1, .06, brass, [-1.1, 1.2, -.9]), b(.5, .06, .06, brass, [-.88, 2.23, -.9]), shape(ball(.17), brass, 0, { at: [-.62, 2.18, -.9], size: [1, .3, 1] }));
    for (let i = 0; i < 7; i++) parts.push(shape(ball(.1 + i % 3 * .025), '#f3e6cd', 0, { at: [-.7 + i * .22, 1 + i % 2 * .07, -.28] }));
    parts.push(shape(ball(.13), '#d5aa44', 0, { at: [.55, 1.13, -.2], size: [1.3, 1, .8] }), shape(ball(.075), '#e2ba57', 0, { at: [.63, 1.25, -.2] }), b(.1, .04, .06, '#ba7545', [.72, 1.25, -.2]));
  } else if (kind === 1) {
    // A ridiculous trophy fish above a cupboard of shell collections.
    parts.push(b(2.5, .85, .6, '#46696b', [0, .5, -.62]), b(2.7, .12, .7, wood, [0, .98, -.6]));
    for (const x of [-.65, .65]) parts.push(b(1.1, .6, .06, '#6b8580', [x, .5, -.28]), shape(ball(.055), brass, 0, { at: [x, .6, -.2] }));
    parts.push(shape(ball(1), '#725c43', 0, { at: [0, 2, -1], size: [1.25, .53, .12] }), shape(ball(1), '#8caba2', 0, { at: [0, 2, -.77], size: [.83, .31, .2] }), shape(tube(0, .36, .55, 3), '#829c8a', 0, { at: [-.9, 2, -.76], turn: [0, 0, -Math.PI / 2] }), shape(ball(.07), '#20393d', 0, { at: [.52, 2.08, -.57] }));
    for (let i = 0; i < 5; i++) parts.push(shape(ball(.13), i % 2 ? '#b6a17c' : '#cfc4a4', 0, { at: [-.85 + i * .42, 1.12, -.55], size: [1, .8, .7] }));
  } else if (kind === 2) {
    // Upright piano: all twenty keys, music, stool and candlesticks.
    parts.push(b(2.4, 1.7, .62, '#51483f', [0, .9, -.65]), b(2.6, .12, .75, wood, [0, 1.8, -.65]), b(2.45, .12, .5, '#3c3e3c', [0, .86, -.18]));
    for (let i = 0; i < 20; i++) {
      parts.push(b(.108, .055, .36, '#e1d8bb', [-1.1 + i * .116, .94, -.07]));
      if (i % 7 !== 2 && i % 7 !== 6) parts.push(b(.06, .07, .2, '#2c3637', [-1.045 + i * .116, 1, -.15]));
    }
    parts.push(b(.7, .12, .42, '#8d7155', [0, .5, .4]), b(.1, .5, .1, wood, [-.25, .25, .4]), b(.1, .5, .1, wood, [.25, .25, .4]), b(.65, .43, .03, '#d7c8a2', [0, 1.36, -.3]));
    for (const x of [-.86, .86]) parts.push(shape(tube(.06, .12, .13), brass, 0, { at: [x, 1.92, -.6] }), b(.065, .34, .065, '#dcc9a2', [x, 2.13, -.6]));
  } else {
    // A guest who sleeps through absolutely everything.
    parts.push(b(2.6, .28, 1.1, '#79654c', [0, .42, -.45]), b(2.5, .23, 1, '#dfd5b7', [0, .65, -.45]), b(.15, 1.3, 1.2, '#607a76', [-1.3, .65, -.45]), b(.15, .8, 1.2, '#607a76', [1.3, .4, -.45]));
    parts.push(shape(ball(1), floor % 2 ? '#858f8b' : '#8f6f61', 0, { at: [.25, .82, -.42], size: [.85, .35, .46] }), shape(ball(.27), '#bca389', 0, { at: [-.83, .95, -.45] }), shape(ball(.13), '#b99b7b', 0, { at: [-.8, .96, -.18] }), shape(tube(.025, .24, .4), '#7f929b', 0, { at: [-1, 1.13, -.5], turn: [0, 0, .8] }));
    for (const x of [-.94, -.72]) parts.push(b(.09, .025, .025, '#3e423c', [x, 1.06, -.21]));
  }
  return solid(parts, surface);
}

export function hotel(scene: LitScene) {
  const architecture: BufferGeometry[] = [], trim: BufferGeometry[] = [];
  const rooms: MeshStandardMaterial[] = [], pictures: Group[] = [], sleepers: Mesh[] = [];
  const wallpapers = ['#837b61', '#727d71', '#79717c', '#7e7669'];
  for (let f = 0; f < 3; f++) {
    const y = f * 3.6;
    architecture.push(b(18.2, .25, 3.3, '#5a625e', [0, y - .14, -.15]));
    trim.push(b(18.4, .14, .2, '#a79a7b', [0, y - .06, 1.44]));
    for (let i = 0; i < 36; i++) architecture.push(b(.49, .045, 2.8, i % 4 ? wood : '#8e7a5d', [(i - 17.5) * .5, y, 0], WOOD_Z));
    for (let r = 0; r < 4; r++) {
      const x = -6 + r * 4, index = f * 4 + r;
      const mat = new MeshStandardMaterial({ color: '#293c49', roughness: 1, emissive: '#f1ae58', emissiveIntensity: 0 });
      const wall = new Mesh(box(3.88, 3.35, .17), mat); wall.position.set(x, y + 1.64, -1.52); scene.add(wall); rooms.push(mat);
      // Wallpaper stripes and panelling read as a room even when its lights are out.
      for (let stripe = -3; stripe <= 3; stripe++) trim.push(b(.025, 2.2, .015, wallpapers[(r + f) % 4], [x + stripe * .46, y + 2, -1.42]));
      trim.push(b(3.9, .13, .11, '#8f917d', [x, y + .87, -1.34]));
      for (let panel = -1; panel <= 1; panel++) trim.push(b(1.1, .65, .05, '#455f60', [x + panel * 1.22, y + .42, -1.39]));
      // Tiny moonlit sash windows, each one glows along with its room.
      const window = new Mesh(new PlaneGeometry(.65, .82), new MeshBasicMaterial({ color: '#6c929e' })); window.position.set(x + 1.3, y + 2.25, -1.4); scene.add(window);
      for (const dx of [-.35, 0, .35]) trim.push(b(.055, .93, .06, '#ab9e7d', [x + 1.3 + dx, y + 2.25, -1.35]));
      for (const dy of [-.45, 0, .45]) trim.push(b(.75, .055, .06, '#ab9e7d', [x + 1.3, y + 2.25 + dy, -1.35]));
      const props = furniture((r + f) % 4, f); props.position.set(x - .25, y, -.05); scene.add(props);
      if ((r + f) % 4 === 3) {
        const zzz = lettering('z z Z', .7, .26, '#b4c9cb', '#334b55'); zzz.position.set(x - .9, y + 1.8, -.5); scene.add(zzz); sleepers.push(zzz);
      }
      const picture = new Group(); picture.position.set(x - 1.22, y + 2.48, -1.25);
      picture.add(solid([b(.48, .65, .08, brass, [0, -.2, 0]), b(.36, .52, .05, '#335365', [0, -.2, .05]), shape(ball(.1), '#bdc5b3', 0, { at: [0, -.18, .09], size: [1, 1.5, .2] })], surface)); scene.add(picture); pictures[index] = picture;
      // A scalloped lampshade to the right of the furniture leaves the walking lane clear.
      const lx = x + 1.25;
      trim.push(shape(tube(.08, .2, .1), brass, 0, { at: [lx, y + .08, -.75] }), shape(tube(.027, .04, 1.52), brass, 0, { at: [lx, y + .85, -.75] }), shape(tube(.23, .4, .4, 18), '#d6bf8d', 0, { at: [lx, y + 1.78, -.75] }), shape(ball(.055), brass, 0, { at: [lx, y + 2.02, -.75] }));
    }
    for (const x of [-8, -4, 0, 4, 8]) trim.push(b(.12, 3.4, .25, '#7b887b', [x, y + 1.7, -1.1]));
    // A shallow decorative arch marks each room; never a wall between camera and player.
    trim.push(b(16.4, .2, .4, '#849084', [0, y + 3.45, -1]));
    for (const side of [-1, 1]) {
      const mirror = MIRRORS[f * 2 + (side > 0 ? 1 : 0)];
      trim.push(b(1, 2.3, .17, brass, [mirror.x, y + 1.4, -1]), b(.82, 2.1, .08, '#4b7580', [mirror.x, y + 1.4, -.88]));
      const arrow = lettering('↑', .42, .5, '#e1cf9b', '#405b62'); arrow.position.set(side * 8.65, y + 1.8, -.9); scene.add(arrow);
      scene.add(suitcase([side * 8.5, y, .65], f % 2 ? '#74614d' : '#5c7074', side * .15));
    }
  }
  // Two visible switchback staircases, folded from the authority's continuous ramps.
  for (let f = 0; f < 2; f++) for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const t = (i + .5) / 18, x = side * (8.7 + 2.1 * (1 - Math.abs(t * 2 - 1))), y = f * 3.6 + t * 3.6;
      architecture.push(b(.5, .16, 1.3, i % 2 ? '#9f9b85' : '#807e70', [x, y - .1, .08]));
      if (i % 3 === 0) trim.push(b(.055, .65, .055, '#a4ac9a', [x, y + .24, .7]));
    }
    for (const half of [0, 1]) trim.push(shape(box(2.83, .075, .075), '#a4ac9a', 0, { at: [side * 9.75, f * 3.6 + (half ? 2.7 : .9) + .57, .7], turn: [0, 0, side * (half ? -.71 : .71)] }));
    architecture.push(b(1, .15, 1.8, '#6a7873', [side * 10.9, f * 3.6 + 1.7, 0]));
  }
  // Slate roof, chimney, weather vane and the name over the cutaway.
  trim.push(shape(box(18.6, .22, 3.8), '#506571', WOOD_Z, { at: [0, 11.1, -1], turn: [.15, 0, 0] }), b(.8, 1.7, .8, '#7f8176', [-6.5, 11.7, -1.7]), b(1, .15, 1, '#a5a38e', [-6.5, 12.55, -1.7]));
  for (let i = -9; i <= 9; i++) trim.push(b(.035, .04, 3.8, '#6f838b', [i, 11.24, -1]));
  trim.push(b(.05, 1.1, .05, brass, [6.5, 11.9, -1.3]), b(1.2, .05, .05, brass, [6.5, 12.3, -1.3]), shape(tube(0, .2, .35, 3), brass, 0, { at: [7.15, 12.3, -1.3], turn: [0, 0, -Math.PI / 2] }));
  scene.add(solid(architecture, surface), solid(trim, surface));
  const sign = lettering('LAST LIGHT INN', 5.2, .72); sign.position.set(0, 11.45, 1.05); scene.add(sign);
  const sea = new Mesh(new PlaneGeometry(240, 240), new MeshStandardMaterial({ color: '#243e4c', roughness: .36, metalness: .25 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -1.2; scene.add(sea);
  const far: BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) far.push(shape(ball(1, 10), '#344653', 0, { at: [-66 + i * 9, -1.3, -64 - i % 4 * 7], size: [9, 3 + i % 5, 5] }));
  far.push(shape(tube(.8, 1.6, 13), '#9c9d94', 0, { at: [-30, 5.3, -29] }), shape(tube(1.6, 1.6, .4), '#52636b', 0, { at: [-30, 11.9, -29] }), shape(tube(.05, 1.5, 1.3), '#52636b', 0, { at: [-30, 14, -29] }));
  scene.add(solid(far, surface));
  const beacon = new Mesh(tube(.7, .7, 1.1), new MeshBasicMaterial({ color: '#ffda9b' })); beacon.position.set(-30, 12.7, -29); scene.add(beacon);
  const moon = new Mesh(ball(2.2, 24), new MeshBasicMaterial({ color: '#c6d4d5', fog: false })); moon.position.set(26, 29, -45); scene.add(moon);
  const waves = new Group(); for (let i = 0; i < 35; i++) { const m = new Mesh(new PlaneGeometry(1 + i % 4, .05), new MeshBasicMaterial({ color: '#6c8a90', transparent: true, opacity: .23 })); m.rotation.x = -Math.PI / 2; m.position.set(-35 + (i * 13) % 71, -1.17, 3 + (i * 7) % 32); waves.add(m); } scene.add(waves);
  const bulbs = LAMPS.map(l => { const m = new Mesh(ball(.14), new MeshBasicMaterial({ color: '#ffd294' })); m.position.set(l.x + 1.25, l.floor * 3.6 + 1.55, -.75); scene.add(m); return m; });
  const doors = Array.from({ length: 3 }, (_, f) => {
    const g = new Group(); g.position.set(0, f * 3.6, -.5);
    g.add(solid([b(.1, 2.5, 1.3, '#455f60', [0, 1.25, .65]), ...[.15, 1.15, 2.35].map(y => b(.16, .08, 1.35, brass, [0, y, .65])), shape(ball(.07), brass, 0, { at: [.12, 1.2, 1.05] })], surface)); scene.add(g); return g;
  });
  const reflections = MIRRORS.map(m => { const g = ghost(); g.scale.set(.55, .75, .15); g.position.set(m.x, m.floor * 3.6 + .55, -.75); scene.add(g); return g; });
  const sheet = ghost();
  const sheetMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 1, transparent: true, opacity: .8, emissive: '#96afbd', emissiveIntensity: .18 });
  (sheet.children[0] as Mesh).material = sheetMaterial;
  sheet.scale.setScalar(1.2); scene.add(sheet);
  const checkout = ghost(); checkout.add(suitcase([.72, .2, .2], '#97765b')); checkout.scale.setScalar(1.8); scene.add(checkout);
  const carried: Group[] = [], dropped: Group[] = [], hair: Group[] = [];
  const puffMaterial = new MeshBasicMaterial({ color: '#c0d5d6', transparent: true, opacity: .4, depthWrite: false });
  const puffs = LAMPS.map(() => { const group = new Group(); for (let i = 0; i < 5; i++) { const m = new Mesh(ball(.12), puffMaterial); m.position.set((i - 2) * .12, i % 2 * .12, 0); group.add(m); } scene.add(group); return group; });
  const puffTime = LAMPS.map(() => -10), previous = LAMPS.map(() => false);
  let initialized = false;
  return (w: World, dt: number, seconds: number, me: number, people: Anchors[]) => {
    const s = w.state, p = w.players[s.ghost];
    for (let i = 0; i < bulbs.length; i++) {
      bulbs[i].visible = s.lit[i];
      rooms[i].color.set(s.lit[i] ? wallpapers[(i % 4 + Math.floor(i / 4)) % 4] : '#293c49');
      rooms[i].emissiveIntensity += ((s.lit[i] ? .45 : 0) - rooms[i].emissiveIntensity) * Math.min(1, dt * 8);
      if (initialized && previous[i] && !s.lit[i]) puffTime[i] = seconds;
      previous[i] = s.lit[i];
      const age = seconds - puffTime[i];
      puffs[i].visible = age < 1.25;
      puffs[i].position.set(LAMPS[i].x + 1.25 + age * .2, LAMPS[i].floor * 3.6 + 1.55 + age * .5, -.4);
      puffs[i].scale.setScalar(.5 + age * 2);
      pictures[i].rotation.z = age < 2 ? Math.sin(age * 16) * .16 * (1 - age / 2) : 0;
    }
    initialized = true;
    for (let f = 0; f < 3; f++) doors[f].rotation.y += ((s.doors[f] > w.clock ? -.8 : 0) - doors[f].rotation.y) * Math.min(1, dt * 15);
    sheet.visible = s.started && s.winner !== 'draw' && bodySeen(w, me);
    if (p && sheet.visible) {
      const at = roomAt(p.x, p.z);
      sheet.position.set(at.x, at.y + .12 + Math.sin(seconds * 2.7) * .09, at.z + .1);
      sheet.rotation.y = Math.sin(seconds * 1.7) * .1 + Math.max(-.65, Math.min(.65, p.vx * .12));
      sheetMaterial.opacity = me === s.ghost ? .68 : .95;
    }
    checkout.visible = s.winner === 'draw';
    if (checkout.visible) { checkout.position.set(0, 7.3 + Math.sin(seconds * 2) * .18, 2); checkout.rotation.z = Math.sin(seconds * 3) * .08; }
    for (let i = 0; i < reflections.length; i++) reflections[i].visible = s.started && s.winner !== 'draw' && inMirror(w, me, i);
    for (const q of w.players) {
      if (!carried[q.id]) {
        carried[q.id] = lantern(); carried[q.id].scale.setScalar(.85); dropped[q.id] = lantern(); scene.add(dropped[q.id]);
        const tuft = new Group();
        tuft.add(solid(Array.from({ length: 7 }, (_, i) => shape(tube(0, .055, .34, 4), '#e0c9a0', 0, { at: [(i - 3) * .065, .13 + i % 2 * .1, 0], turn: [0, 0, (3 - i) * .12] })), surface)); hair[q.id] = tuft;
      }
      if (people[q.id]) { people[q.id].hand.add(carried[q.id]); people[q.id].head.add(hair[q.id]); }
      const l = s.lanterns[q.id], jump = fright(w, q.id);
      carried[q.id].visible = !!l?.held && q.id !== s.ghost && q.here;
      hair[q.id].visible = q.id !== s.ghost && jump > 0;
      dropped[q.id].visible = !!l && !l.held && q.id !== s.ghost;
      if (l && dropped[q.id].visible) {
        const at = roomAt(l.x, l.z), age = w.clock - l.until + 8;
        dropped[q.id].position.set(at.x, at.y + .08 + Math.max(0, .6 * (1 - age * 2)), at.z + .2);
        dropped[q.id].rotation.z = age < .7 ? age * 10 : 1.3;
      }
    }
    const lights = LAMPS.filter((_, i) => s.lit[i]).map(l => ({ x: l.x, y: l.floor * 3.6 + 1.8, z: .35, power: 11 }));
    for (const q of w.players) if (q.here && q.id !== s.ghost && s.lanterns[q.id]?.held) { const at = roomAt(q.x, q.z); lights.unshift({ x: at.x, y: at.y + .9, z: at.z + .5, power: 5 }); }
    scene.lights.forEach((l, i) => { const at = lights[i]; l.intensity = at ? at.power : 0; if (at) l.position.set(at.x, at.y, at.z); });
    sleepers.forEach((z, i) => { z.scale.setScalar(1 + Math.sin(seconds * 1.6 + i) * .08); });
    waves.position.x = Math.sin(seconds * .25) * .3;
  };
}
