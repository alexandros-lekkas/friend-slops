import * as THREE from 'three';
import * as art from '../../render/art';
import { Screen } from '../../party/kit';
import { PLACES } from '../../sim/room';
import type { Scene, Tables } from '../../render/tables';
import { BRASS } from '../../render/furniture';
import { fine } from '../../render/fittings';
import { board, flip, frame, loft, outline, pane, pipe, ENAMEL, NIGHT } from '../../render/deco';
import { money } from '../../money';
import { BOMBS, TILES, bombAt, takeMines } from './rules';
import { FACE, X, across, board as mine, look, up } from './touch';

/** Light painted into the edges: bright on top, dark below. */
function shaded(geo: THREE.BufferGeometry, face = 1): THREE.BufferGeometry {
  const n = geo.attributes.normal, c = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) c.fill(face * (n.getZ(i) > 0.95 ? 0.94 : 1.12 + n.getY(i) * 0.5 - n.getX(i) * 0.12), i * 3, i * 3 + 3);
  return geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
}

/** A cut stone with light behind it: a low dome, bright in the middle, with a shine at the top. */
function jewel(): THREE.BufferGeometry {
  const W = 0.168, H = 0.142, line = pane(W, H, 0.034).extractPoints(fine(2, 1)).shape.filter((p, i, all) => p.distanceTo(all[(i + 1) % all.length]) > 1e-5);
  const rings = [[0, 0, 0.3], [0, 0.014, 0.28], [0.009, 0.031, 1.4], [0.018, 0.038, 0.87]].filter((_, i) => i !== fine(-1, 1)).map(([cut, z, light]) => line.map(({ x, y }) =>
    ({ at: [x * (1 - cut / (W / 2)), y * (1 - cut / (H / 2)), z], light: light + (cut === 0.009 ? y / H * 2.2 - x / W * 0.45 : cut ? 0 : y > 0 ? 0.12 : 0) })));
  const top = { at: [0, -0.006, 0.041], light: 1.03 }, pos: number[] = [], color: number[] = [];
  const add = (...points: { at: number[]; light: number }[]) => { for (const p of points) { pos.push(...p.at); color.push(p.light, p.light, p.light); } };
  line.forEach((_, i) => {
    const j = (i + 1) % line.length;
    for (let s = 0; s < rings.length - 1; s++) add(rings[s][i], rings[s][j], rings[s + 1][j], rings[s][i], rings[s + 1][j], rings[s + 1][i]);
    add(rings[rings.length - 1][i], rings[rings.length - 1][j], top);
  });
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
}

/** A broad table and five coloured facets, visible even on the smallest board. */
function diamond() {
  const geo = new THREE.BufferGeometry();
  const a = [-0.06, 0.015, 0], b = [-0.035, 0.045, 0], c = [0.035, 0.045, 0], d = [0.06, 0.015, 0];
  const e = [-0.026, 0.015, 0.02], f = [0.026, 0.015, 0.02], tip = [0, -0.055, 0];
  const points: number[] = [], colors: number[] = [];
  const face = (shade: number, ...vertices: number[][]) => {
    const color = new THREE.Color(shade);
    for (const v of vertices) { points.push(...v); colors.push(color.r, color.g, color.b); }
  };
  face(0x84e1ff, a, e, b, f, d, c); face(0xffffff, b, e, f, b, f, c);
  face(0x278dd1, a, tip, e); face(0xb9f9ff, e, tip, f); face(0x42caff, f, tip, d);
  return geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)).setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
}

export function scene(tables: Tables, ids: number[]): Scene {
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true });
  const many = (geo: THREE.BufferGeometry, n: number) => {
    const mesh = new THREE.InstancedMesh(geo, lit, n);
    mesh.setColorAt(0, new THREE.Color());
    mesh.frustumCulled = false;
    tables.root.add(mesh);
    return mesh;
  };
  const tiles = many(jewel(), ids.length * TILES);
  const gems = many(diamond(), ids.length * TILES);
  const bombs = many(shaded(new THREE.SphereGeometry(0.05, 12, 8), 1), ids.length);
  tiles.onBeforeRender = (_r, _s, camera) => { if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) look(camera); };
  const m = new THREE.Matrix4(), size = new THREE.Vector3(), c = new THREE.Color();
  const flipAxis = new THREE.Matrix4();
  const facing = new THREE.Matrix4().makeRotationY(Math.PI / 2);
  const reveal = ids.map(() => ({ count: 0, at: -1, from: 0, take: 0 }));
  const screens = ids.map((s) => {
    const screen = new Screen(1.02, 0.13, 512, 66, 1.15);
    screen.mesh.rotation.y = Math.PI / 2;
    tables.add(screen.mesh, X + FACE + 0.004, 0.976, PLACES[s].z);
    return screen;
  });
  return {
    still({ k, stools, sign }) {
      const foot = loft([[0, 1.62, -0.67, 0.71], [0.07, 1.62, -0.67, 0.71], [0.1, 1.58, -0.65, 0.69]], 0.1);
      const base = loft([[0.08, 1.56, -0.64, 0.68], [0.5, 1.54, -0.63, 0.67], [0.915, 1.52, -0.62, 0.655]], 0.11, 0.07, 5);
      const head = loft([[0.88, 1.34, -0.4, 0.09], [1.06, 1.33, -0.36, 0.09], [2.0, 1.32, -0.3, 0.09]], 0.07, 0.06, 4);
      const post = new THREE.CylinderGeometry(0.062, 0.062, 1.13, fine(12, 8), 1, true).translate(0, 0.565, 0);
      const lamp = pipe([[0, 0, 0], [0, 0.5, 0], [0, 0.98, 0]], 0.032, 1, 8);
      const face = board(pane(1.08, 1.08, 0.04), 0.03, 0.008);
      const socket = board(frame(0.184, 0.156, 0.006, 0.038), 0.008, 0, 1);
      const edge = board(frame(1.14, 1.12, 0.03, 0.05), 0.045, 0.01);
      const plate = board(pane(1.16, 0.5, 0.05), 0.03, 0.02);
      const rim = board(frame(1.24, 0.58, 0.03, 0.07), 0.024, 0.008);
      const vee = board(outline([[-0.3, 0.13], [0, -0.06], [0.3, 0.13], [0.3, 0.065], [0, -0.13], [-0.3, 0.065]]), 0.024, 0.008);
      // Armour at the sides, sweeping from the table up to the shoulders.
      const wing = (grow: number, bevel: number) => board(outline([[-0.07, 0.86], [0.5 + grow, 0.86], [0.49 + grow, 1.0 + grow], [0.36 + grow, 1.09 + grow], [0.27 + grow, 1.3], [0.23 + grow, 1.62], [0.2 + grow, 1.8 + grow], [0.1, 1.88 + grow], [-0.07, 1.88 + grow]]), 0.05, bevel);
      const inner = wing(0, fine(0.02, 0)), outer = wing(0.028, 0);
      // The plates at the sides are seen from further away.
      const low = board(pane(1.24, 0.58, 0.05), 0.024, 0), flat = board(pane(1.11, 0.45, 0.04), 0.03, fine(0.014, 0));
      const cradle = board(outline([[-0.3, 0], [0.3, 0], [0.33, 0.2], [0.25, 0.2], [0.17, 0.1], [0.06, 0.065], [-0.06, 0.065], [-0.17, 0.1], [-0.25, 0.2], [-0.33, 0.2]]), 0.24, 0.025);
      for (const s of ids) {
        const { z } = PLACES[s];
        stools(s);
        k.from(X, 0, z, Math.PI / 2);
        k.add('metal', BRASS, foot).add('satin', ENAMEL, base).add('satin', ENAMEL, head);
        // Armour on the front: a riveted plate with chevrons.
        k.add('metal', BRASS, rim, { y: 0.42, z: 0.668 }).add('satin', 0x0a4633, plate, { y: 0.42, z: 0.664 });
        for (const y of [0.52, 0.41, 0.3]) k.add('metal', BRASS, vee, { y, z: 0.69, sx: 0.8, sy: 0.72 });
        for (const x of [-0.5, 0.5]) for (const y of [0.24, 0.6]) k.ball('metal', BRASS, 0.024, { x, y, z: 0.692, sz: 0.6 }, 7);
        for (const side of [-1, 1]) {
          const [edge, armour] = side > 0 ? [outer, inner] : [flip(outer), flip(inner)];
          k.add('metal', BRASS, edge, { x: side * 0.645, ry: side * Math.PI / 2 }).add('satin', 0x12694d, armour, { x: side * 0.672, ry: side * Math.PI / 2 });
          k.add('metal', BRASS, low, { x: side * 0.758, y: 0.42, z: 0.02, ry: side * Math.PI / 2, sx: 0.86 }).add('satin', 0x0a4633, flat, { x: side * 0.762, y: 0.42, z: 0.02, ry: side * Math.PI / 2, sx: 0.86 });
          for (const y of [0.47, 0.35]) k.add('metal', BRASS, vee, { x: side * 0.784, y, z: 0.02, ry: side * Math.PI / 2, sx: 0.62, sy: 0.6 });
        }
        // The striped edge everybody leans on.
        for (let i = -3; i <= 3; i++) k.box('satin', i % 2 ? 0x1d1712 : 0xe5a42c, 0.222, 0.15, 0.1, { x: i * 0.219, y: 0.835, z: 0.665 }, 0.026);
        // Front of the game.
        k.add('metal', BRASS, edge, { y: 1.45, z: 0.08 }).add('satin', NIGHT, face, { y: 1.45, z: 0.085 });
        for (let i = 0; i < TILES; i++) k.add('metal', BRASS, socket, { x: across(i), y: up(i), z: FACE + 0.002 });
        for (const x of [-0.635, 0.635]) {
          k.add('metal', BRASS, post, { x, y: 0.9, z: 0.07 });
          k.box('metal', 0x8a5c24, 0.085, 1.06, 0.04, { x, y: 1.44, z: 0.118 }, 0.016);
          k.add('glow', 0x59e88e, lamp, { x, y: 0.95, z: 0.132, bright: 1.9 });
          k.turned('metal', BRASS, [[0.07, 0], [0.082, 0.012], [0.082, 0.03], [0.07, 0.04], [0.066, 0.065], [0.046, 0.092], [0, 0.104]], { x, y: 2.02, z: 0.07 }, 12);
        }
        // The mine, asleep in its cradle.
        k.add('metal', BRASS, cradle, { y: 1.985, z: -0.25 });
        k.ball('gloss', 0x211d25, 0.262, { y: 2.285, z: -0.13 }, 18);
        k.ring('metal', 0x4a4650, 0.262, 0.012, { y: 2.285, z: -0.13, ry: Math.PI / 2 });
        for (const [a, b] of [[0.18, 0], [Math.PI - 0.18, 0], [1.05, 0], [Math.PI - 1.05, 0], [0.75, 0.95], [Math.PI - 0.75, 0.95], [1.57, 0.75], [1.57, -0.95]]) {
          const dir = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
          const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir)));
          const horn = (r: number) => ({ x: dir[0] * r, y: 2.285 + dir[1] * r, z: -0.13 + dir[2] * r, rx: turn.x, ry: turn.y, rz: turn.z });
          k.turned('metal', 0xb3adb6, [[0.056, -0.02], [0.05, 0.01], [0.034, 0.02], [0.026, 0.108], [0, 0.114]], horn(0.262), 8);
        }
      }
      sign('MINES', 0xffb52e, 0.95, -17.65, 3.4, -12.3, Math.PI / 2);
    },
    event(view, e, _w, me, at) {
      if (e.k !== 'bomb' || !at) return;
      view.burst(70, at.x - 1.2, 1.4, at.z, 3.6, 0xff5a20);
      if (e.p === me) view.shake = 0.9;
    },
    camera({ z, eye, target, box, portrait }) {
      eye.y = target.y = 1.45;
      box(-16.99, target.y, z, 0, 1.08, portrait ? 1.01 : 1.22);
    },
    frame(w) {
      let gem = 0, blown = 0;
      const put = (mesh: THREE.InstancedMesh, n: number, s: number, i: number, out: number, color: number, light = 1, big = 1, flat = 1) => {
        m.copy(facing).scale(size.set(big, big, flat)).setPosition(X + FACE + out, up(i), PLACES[s].z - across(i));
        mesh.setMatrixAt(n, m);
        mesh.setColorAt(n, c.setHex(color).multiplyScalar(light));
      };
      ids.forEach((s, n) => {
        const t = w.tables[s];
        const b = t.bets[0];
        const open = b?.cards ?? [], bomb = bombAt(t);
        const last = reveal[n];
        const take = b ? takeMines(w, s, b) : 0;
        if (last.count !== open.length || last.take !== take) {
          last.count = open.length;
          last.at = w.clock;
          last.from = last.take;
          last.take = take;
        }
        const age = Math.max(0, w.clock - last.at);
        const turn = Math.min(1, age / 0.26);
        const amount = Math.round(take + (last.from - take) * (1 - Math.min(1, age / 0.28)) ** 2);
        for (let i = 0; i < TILES; i++) {
          const safe = open.includes(i), hit = i === bomb;
          const focus = mine.s === s && mine.over === i && !safe && !hit;
          const flipping = safe && i === open.at(-1) && turn < 1;
          const lift = flipping ? Math.sin(Math.PI * turn) : 0;
          const show = safe && (!flipping || turn >= 0.5);
          const shade = hit ? 0xff3b30 : flipping ? 0xffd351 : show ? 0x784118 : focus ? 0x77ffa9 : b ? 0x13b377 : 0x117d5a;
          const height = focus ? mine.held ? 0.025 : 0.013 : lift * 0.049;
          const scale = focus && mine.held ? 1.075 : focus ? 1.04 : 1;
          put(tiles, n * TILES + i, s, i, height, shade, 1 + lift, scale, show || hit ? 0.32 : 1);
          if (flipping) {
            m.multiply(flipAxis.makeRotationX(Math.PI * Math.min(turn, 1 - turn)));
            tiles.setMatrixAt(n * TILES + i, m);
          }
          if (show) put(gems, gem++, s, i, 0.035 + lift * 0.05, 0xffffff, 1, 1 + lift * 0.24);
        }
        if (bomb >= 0) put(bombs, blown++, s, bomb, 0.03, 0x2a0a10, 1, 1 + Math.sin(w.clock * 20) * 0.08, 0.7);
        screens[n].show(JSON.stringify([!!b, open.length, bomb, amount]), (g, cw, ch) => {
          g.fillStyle = '#190c0b'; g.fillRect(0, 0, cw, ch);
          g.strokeStyle = '#db862d'; g.lineWidth = 3;
          g.beginPath(); g.roundRect(2, 2, cw - 4, ch - 4, 28); g.stroke();
          g.fillStyle = '#ffdf74';
          for (const x of [24, 50, cw - 50, cw - 24]) {
            g.beginPath(); g.arc(x, ch / 2, 5, 0, 2 * Math.PI); g.fill();
          }
          g.fillStyle = bomb >= 0 ? '#ff5a4a' : '#ffcf6a'; g.font = `54px ${art.DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(bomb >= 0 ? 'BOOM' : b && open.length ? money(amount) : b ? 'PICK A TILE' : `${BOMBS} MINES`, cw / 2, ch / 2 + 4, cw - 134);
        });
      });
      gems.count = gem;
      bombs.count = blown;
      for (const mesh of [tiles, gems, bombs]) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}
