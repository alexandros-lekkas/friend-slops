import { BufferGeometry, CanvasTexture, CircleGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RingGeometry, SRGBColorSpace, TorusGeometry } from 'three';
import { ball, box, shape, solid, surface, tube, type Vec3 } from '../../render/kit';
import { PLASTER, WORN, WOOD_Z } from '../../render/patterns';
import type { LitScene } from '../../render/light';
import type { Anchors } from '../game';
import { bodySeen, ground, inMirror, LAMPS, MIRRORS, type World } from './rules';

const wood = '#75604a', cream = '#c6c0a3', teal = '#3e6267', brass = '#b39b64';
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
export function hotel(scene: LitScene) {
  const architecture: BufferGeometry[] = [], trim: BufferGeometry[] = [];
  for (let f = 0; f < 3; f++) {
    const y = f * 3.6, z = -f * 12;
    architecture.push(b(22, .35, 8.3, '#514b43', [0, y - .2, z]));
    for (let i = 0; i < 36; i++) architecture.push(b(.6, .07, 8, i % 5 === 0 ? '#7f725a' : i % 3 === 0 ? '#655b4e' : wood, [(i - 17.5) * .61, y - .025, z], 0));
    architecture.push(b(14.5, 3.3, .3, cream, [0, y + 1.65, z - 4.1]));
    architecture.push(b(14.6, .94, .36, teal, [0, y + .47, z - 3.96]));
    trim.push(b(14.6, .08, .45, '#958565', [0, y + .96, z - 3.91]), b(14.7, .18, .6, '#53605b', [0, y + 3.35, z - 4]));
    // Panelled room doors, fanlights and key tags along the old hotel corridor.
    for (const x of [-5, -2, 2, 5]) {
      trim.push(b(1.32, 2.5, .12, '#405052', [x, y + 1.25, z - 3.86]));
      for (const dx of [-.69, .69]) trim.push(b(.12, 2.65, .2, '#a99c7e', [x + dx, y + 1.32, z - 3.75]));
      for (const h of [.55, 1.5]) trim.push(b(.96, .69, .07, '#657374', [x, y + h, z - 3.77]));
      trim.push(shape(ball(.065), brass, 0, { at: [x + .43, y + 1.05, z - 3.67] }), b(1.5, .13, .2, '#a99c7e', [x, y + 2.65, z - 3.75]));
      const tag = lettering(`${f + 1}0${x + 6}`, .34, .16); tag.position.set(x, y + 2.13, z - 3.71); scene.add(tag);
    }
    // Frayed runner, with woven borders and a quiet diamond repeat.
    architecture.push(b(14.5, .012, 2.6, '#5c4947', [0, y + .02, z], WORN));
    for (const d of [-1.18, 1.18]) architecture.push(b(14.5, .014, .09, '#b59e72', [0, y + .025, z + d]));
    for (let n = -6; n <= 6; n += 1.5) architecture.push(shape(box(.52, .014, .52), '#8a7760', 0, { at: [n, y + .03, z], turn: [0, Math.PI / 4, 0] }));
    // Balcony rails leave the play surface open to the camera and the sea.
    for (const side of [-1, 1]) {
      trim.push(b(.18, .14, 8, '#8c9b91', [side * 10.65, y + 1.05, z]));
      for (let n = -4; n <= 4; n++) trim.push(b(.08, 1.05, .08, '#7d8b85', [side * 10.65, y + .525, z + n]));
      const sofa = new Group(); sofa.position.set(side * 8.6, y, z + 2.6); sofa.rotation.y = side > 0 ? -.25 : .25;
      sofa.add(solid([b(1.75, .36, .75, '#706e61', [0, .42, 0]), b(1.8, .65, .2, '#72776b', [0, .8, -.3]), ...[-1, 1].map((s) => b(.22, .5, .85, '#948b75', [s * .9, .58, 0])), ...[-.6, .6].map((s) => b(.14, .3, .14, wood, [s, .15, 0]))], surface)); scene.add(sofa);
      scene.add(suitcase([side * 7.4, y, z + 3], f % 2 ? '#74614d' : '#5c7074', side * .3));
    }
    const sign = lettering(['LAST LIGHT INN', 'THE TIDELINE', 'THE MOON SUITE'][f], 4.1, .65); sign.position.set(0, y + 2.91, z - 3.81); scene.add(sign);
    // Shallow slate eaves and little chimneys put layers against the night sky.
    trim.push(shape(box(15.2, .18, 2.4), '#4c5b64', WOOD_Z, { at: [0, y + 3.6, z - 4.35], turn: [-.14, 0, 0] }));
    for (let n = -7; n <= 7; n += .55) trim.push(b(.05, .08, 2.4, '#798183', [n, y + 3.73, z - 4.35]));
  }
  // Twin stairs thread the floors. Their colliders use the same continuous slope.
  for (let f = 0; f < 2; f++) for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i++) architecture.push(b(3.2, .24, .25, i % 2 ? '#9e9781' : '#8c8775', [side * 8.7, f * 3.6 + (i + .5) * .2 - .12, -f * 12 - 4 - (i + .5) * 4 / 18]));
    for (const edge of [-1, 1]) {
      trim.push(shape(box(.09, .1, 5.39), '#9d9d88', WOOD_Z, { at: [side * 8.7 + edge * 1.45, f * 3.6 + 2.8, -f * 12 - 6], turn: [Math.atan(.9), 0, 0] }));
      for (let i = 0; i <= 4; i++) trim.push(b(.08, 1, .08, '#7f8b82', [side * 8.7 + edge * 1.45, f * 3.6 + i * .9 + .5, -f * 12 - 4 - i]));
    }
  }
  scene.add(solid(architecture, surface), solid(trim, surface));
  // Moonlit seawall, distant islands and one lighthouse; all deliberately beyond play.
  const sea = new Mesh(new PlaneGeometry(240, 240), new MeshStandardMaterial({ color: '#263f4b', roughness: .36, metalness: .35 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -1.2; scene.add(sea);
  const far: BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) far.push(shape(ball(1, 10), i % 2 ? '#3d4b58' : '#344653', 0, { at: [-66 + i * 9, -1.3, -64 - (i % 4) * 7], size: [9, 3 + i % 5, 5] }));
  far.push(shape(tube(.8, 1.6, 13), '#9c9d94', 0, { at: [-34, 5.3, -49] }), shape(tube(1.6, 1.6, .4), '#52636b', 0, { at: [-34, 11.9, -49] }), shape(tube(.05, 1.5, 1.3), '#52636b', 0, { at: [-34, 14, -49] }));
  scene.add(solid(far, surface));
  const beacon = new Mesh(tube(.7, .7, 1.1), new MeshBasicMaterial({ color: '#ffda9b' })); beacon.position.set(-34, 12.7, -49); scene.add(beacon);
  const moon = new Mesh(ball(2.2, 24), new MeshBasicMaterial({ color: '#c6d4d5', fog: false })); moon.position.set(32, 38, -75); scene.add(moon);
  const waves = new Group(); for (let i = 0; i < 35; i++) { const m = new Mesh(new PlaneGeometry(1 + i % 4, .06), new MeshBasicMaterial({ color: '#6c8a90', transparent: true, opacity: .23 })); m.rotation.x = -Math.PI / 2; m.position.set(-35 + (i * 13) % 71, -1.17, 7 + (i * 7) % 32); waves.add(m); } scene.add(waves);
  const glowCanvas = document.createElement('canvas'); glowCanvas.width = glowCanvas.height = 128;
  const glowContext = glowCanvas.getContext('2d')!, glow = glowContext.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, '#fff'); glow.addColorStop(.3, '#ffffff99'); glow.addColorStop(1, '#ffffff00');
  glowContext.fillStyle = glow; glowContext.fillRect(0, 0, 128, 128);
  const glowTexture = new CanvasTexture(glowCanvas);
  const target = new Mesh(new RingGeometry(.42, .49, 32), new MeshBasicMaterial({ color: '#f5d190', transparent: true, opacity: .9, depthWrite: false }));
  target.rotation.x = -Math.PI / 2; scene.add(target);
  const bulbs: Mesh[] = [], pools: Mesh[] = [];
  for (const l of LAMPS) {
    const y = l.floor * 3.6;
    scene.add(solid([
      shape(tube(.12, .29, .13), brass, 0, { at: [l.x, y + .065, l.z] }),
      shape(tube(.045, .07, 1.7), brass, 0, { at: [l.x, y + .94, l.z] }),
      shape(tube(.3, .58, .5, 20), '#c5b389', 0, { at: [l.x, y + 1.95, l.z] }),
      shape(ball(.065), brass, 0, { at: [l.x, y + 2.24, l.z] }),
    ], surface));
    const bulb = new Mesh(ball(.19), new MeshBasicMaterial({ color: '#ffd294' })); bulb.position.set(l.x, y + 1.68, l.z); scene.add(bulb); bulbs.push(bulb);
    const pool = new Mesh(new CircleGeometry(3.5, 48), new MeshBasicMaterial({ map: glowTexture, color: '#f4b86b', transparent: true, opacity: .22, depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.position.set(l.x, y + .055, l.z); scene.add(pool); pools.push(pool);
  }
  const doors = Array.from({ length: 3 }, (_, f) => {
    const g = new Group(); g.position.set(0, f * 3.6, -f * 12 - 2.2);
    g.add(solid([
      b(.13, 2.4, 4.4, '#394f52', [0, 1.2, 2.2], WOOD_Z),
      ...[.08, 1.1, 2.2, 3.3, 4.32].map((z) => b(.19, 2.4, .075, '#9d9478', [0, 1.2, z], WOOD_Z)),
      ...[.15, 1.05, 2.35].map((y) => b(.2, .1, 4.45, '#9d9478', [0, y, 2.2], WOOD_Z)),
      ...[.55, 1.65, 2.75, 3.85].map((z) => b(.17, .98, .78, '#647875', [0, 1.68, z], WOOD_Z)),
      shape(ball(.09), brass, 0, { at: [.18, 1.12, 4] }),
    ], surface)); scene.add(g); return g;
  });
  const reflections = MIRRORS.map((m) => {
    const g = new Group(); g.position.set(m.x, m.floor * 3.6 + .25, m.z); g.rotation.y = m.x < 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(solid([b(1.9, 2.6, .14, brass, [0, 1.3, 0]), b(1.68, 2.38, .05, '#213e4d', [0, 1.3, .09]), b(.035, 2.2, .01, '#7b9297', [-.65, 1.3, .13]), b(.7, .035, .01, '#7b9297', [.33, 2.3, .13])], surface));
    const reflection = ghost(); reflection.scale.setScalar(.8); reflection.position.set(0, .45, .17); g.add(reflection); scene.add(g); return reflection;
  });
  const sheet = ghost(); scene.add(sheet);
  const carried: Group[] = [], dropped: Group[] = [];
  let oldBoo = 0;
  return (w: World, _dt: number, seconds: number, me: number, people: Anchors[]) => {
    const s = w.state, p = w.players[s.ghost], self = w.players[me] ?? w.players[0];
    for (let i = 0; i < bulbs.length; i++) { bulbs[i].visible = pools[i].visible = s.lit[i]; }
    for (let f = 0; f < 3; f++) doors[f].scale.z += ((s.doors[f] > w.clock ? 1 : .12) - doors[f].scale.z) * Math.min(1, _dt * 18);
    const lamp = self && LAMPS.find((l, i) => s.lit[i] === (me === s.ghost) && Math.abs(ground(self.z) - l.floor * 3.6) < 1 && Math.hypot(l.x - self.x, l.z - self.z) < 2);
    target.visible = !!lamp && s.started;
    if (lamp) { target.position.set(lamp.x, lamp.floor * 3.6 + .065, lamp.z); target.scale.setScalar(1 + Math.sin(seconds * 4) * .06); }
    sheet.visible = s.started && bodySeen(w, me);
    if (p && sheet.visible) { sheet.position.set(p.x, p.y + .13 + Math.sin(seconds * 2.7) * .09, p.z); sheet.rotation.y = p.yaw; }
    for (let i = 0; i < reflections.length; i++) { reflections[i].visible = s.started && inMirror(w, me, i); reflections[i].position.x = p ? Math.max(-.4, Math.min(.4, (p.z - MIRRORS[i].z) * .16)) : 0; }
    for (const q of w.players) {
      if (!carried[q.id]) { carried[q.id] = lantern(); carried[q.id].scale.setScalar(.85); dropped[q.id] = lantern(); scene.add(dropped[q.id]); }
      if (people[q.id]) people[q.id].hand.add(carried[q.id]);
      const l = s.lanterns[q.id];
      carried[q.id].visible = !!l?.held && q.id !== s.ghost && q.here;
      dropped[q.id].visible = !!l && !l.held && q.id !== s.ghost;
      if (l && dropped[q.id].visible) { dropped[q.id].position.set(l.x, ground(l.z) + .06, l.z); dropped[q.id].rotation.z = .4; }
    }
    const lights = LAMPS.filter((_, i) => s.lit[i]).map((l) => ({ x: l.x, y: l.floor * 3.6 + 1.65, z: l.z, power: 14 }));
    for (const q of w.players) if (q.here && q.id !== s.ghost && s.lanterns[q.id]?.held) lights.push({ x: q.x, y: q.y + .7, z: q.z, power: 5 });
    lights.sort((a, b) => Math.hypot(a.x - (self?.x ?? 0), a.z - (self?.z ?? 0)) - Math.hypot(b.x - (self?.x ?? 0), b.z - (self?.z ?? 0)));
    scene.lights.forEach((l, i) => { const at = lights[i]; l.intensity = at ? at.power * (1 + .025 * Math.sin(seconds * 7 + i)) : 0; if (at) l.position.set(at.x, at.y, at.z); });
    const boo = s.lanterns.reduce((n, l) => Math.max(n, l.until), 0);
    if (boo > oldBoo) oldBoo = boo;
    waves.position.x = Math.sin(seconds * .25) * .3;
    // A dropped lantern is a pratfall, never a frightening face or a jump cut.
    sheet.scale.y = 1 + (oldBoo - w.clock > 7.5 ? Math.sin(seconds * 20) * .08 : 0);
  };
}
