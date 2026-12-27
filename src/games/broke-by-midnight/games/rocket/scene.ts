import { colorOf } from '../friends';
import * as THREE from 'three';
import * as art from '../../render/art';
import { Kit, Screen, paint } from '../../party/kit';
import { ROCKET } from '../../sim/room';
import type { Scene, Tables } from '../../render/tables';
import { BRASS } from '../../render/furniture';
import { fine } from '../../render/fittings';
import { board, clear, crease, frame, labels, loft, moving, outline, pane, pipe, LACQUER, NIGHT } from '../../render/deco';
import { rocketHeight } from './rules';

const RED = 0xc81e34, GLASS = 0.6;
/** How high the rocket hangs at a multiplier. */
const lift = (m: number) => 1.95 + 2.5 * (1 - 1 / m ** 0.55);
const MARKS = [2, 3, 5, 10, 100], PIECES = 22;
const noise = (i: number) => { const n = Math.sin(i * 77.3 + 1.7) * 43758.5; return n - Math.floor(n); };

export function scene(tables: Tables, ids: number[]): Scene {
  const nose = new THREE.Vector3();
  const wing = new THREE.Shape().moveTo(0.1, 0.04).quadraticCurveTo(0.2, 0.01, 0.24, -0.14).lineTo(0.25, -0.27).quadraticCurveTo(0.25, -0.34, 0.2, -0.31).quadraticCurveTo(0.15, -0.24, 0.09, -0.2) as THREE.Shape;
  // Fat and round on both sides, like a toy.
  const fin = crease(new THREE.ExtrudeGeometry(wing, { depth: 0.022, bevelThickness: 0.024, bevelSize: 0.02, bevelSegments: fine(2, 1), curveSegments: fine(4, 2) }), 0.9).translate(0, 0, -0.011);
  const craft = new Kit()
    .turned('gloss', 0xf4ead6, [[0, -0.23], [0.085, -0.23], [0.118, -0.17], [0.15, -0.06], [0.158, 0.05], [0.148, 0.15], [0.12, 0.25], [0.112, 0.27]], {}, 22)
    .turned('gloss', RED, [[0.114, 0.268], [0.098, 0.31], [0.06, 0.375], [0.024, 0.415], [0, 0.424]], {}, 22)
    .turned('metal', BRASS, [[0.112, 0.255], [0.122, 0.258], [0.122, 0.274], [0.11, 0.278]], {}, 22)
    .turned('metal', BRASS, [[0.1, -0.21], [0.115, -0.215], [0.105, -0.25], [0.075, -0.255], [0.09, -0.3], [0.08, -0.3], [0.05, -0.24]], {}, 16)
    .turned('gloss', RED, [[0.157, -0.02], [0.161, -0.015], [0.161, 0.01], [0.158, 0.015]], {}, 22)
    .ball('gloss', 0x7cc4e8, 0.052, { y: 0.11, z: 0.13, sz: 0.55 }, 16)
    .ring('metal', BRASS, 0.057, 0.014, { y: 0.11, z: 0.148, rx: -0.08 });
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 * (i * 2 + 1);
    craft.add('gloss', RED, fin, { ry: a });
  }
  const rocket = moving(craft);
  rocket.scale.setScalar(1.35);
  tables.add(rocket, ROCKET.x, 1.95, ROCKET.z);
  const flame = new THREE.Mesh(
    new THREE.LatheGeometry([[0, -0.5], [0.05, -0.34], [0.088, -0.16], [0.075, -0.05], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 14),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff7a18).multiplyScalar(2), transparent: true, opacity: 0.9 }));
  flame.position.y = -0.27;
  rocket.add(flame);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(GLASS, GLASS, 3.74, 40, 1, true), clear(0xd8eef0, 0.8));
  glass.renderOrder = 2;
  tables.add(glass, ROCKET.x, 3.07, ROCKET.z);
  const count = new Screen(1.42, 0.37, 512, 134);
  count.mesh.rotation.x = -0.364;
  tables.add(count.mesh, ROCKET.x, 1.219, ROCKET.z + 1.13);

  // Heights on a scale beside the tube, large enough for the last stool.
  const text = paint(MARKS.length * 160, 96, (g) => MARKS.forEach((m, i) => {
    g.fillStyle = '#150c10'; g.fillRect(i * 160, 0, 160, 96); g.font = `${m > 99 ? 58 : 76}px ${art.DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe2a6'; g.fillText(`${m}×`, i * 160 + 80, 52);
  }));
  const scale = labels(text, MARKS.length, MARKS.map((m) => ({ at: new THREE.Matrix4().makeTranslation(-1.27, lift(m), 0.097), w: 0.51, h: 0.309 })));
  tables.add(scale, ROCKET.x, 0, ROCKET.z);
  const lights = scale.geometry.attributes.color;
  let lit = -1;

  // Everybody who rides has a bead that climbs beside the rocket and stays where they got out.
  const beads = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.052, 2), new THREE.MeshBasicMaterial(), 24);
  beads.setColorAt(0, new THREE.Color());
  beads.frustumCulled = false;
  tables.root.add(beads);
  // The end: a flash that fills the tube, a ring of light round it, and the pieces, which fall down inside.
  const light = (stops: [number, string][], color: number) => {
    const map = paint(256, 256, (g) => {
      const soft = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      for (const [at, ink] of stops) soft.addColorStop(at, ink);
      g.fillStyle = soft; g.fillRect(0, 0, 256, 256);
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: new THREE.Color(color).multiplyScalar(1.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sprite.visible = false;
    tables.root.add(sprite);
    return sprite;
  };
  const flash = light([[0, '#fff'], [0.16, '#fffc'], [0.45, '#fff3'], [1, '#fff0']], 0xffb45a), shock = light([[0.72, '#fff0'], [0.9, '#fffb'], [0.93, '#fff'], [1, '#fff0']], 0xff7a28);
  const bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 0), new THREE.MeshStandardMaterial({ roughness: 0.45 }), PIECES);
  bits.setColorAt(0, new THREE.Color());
  bits.frustumCulled = false;
  bits.count = 0;
  tables.root.add(bits);
  const spot = new THREE.Vector3(), tilt = new THREE.Quaternion(), spin = new THREE.Euler(), size = new THREE.Vector3();
  const m4 = new THREE.Matrix4(), hue = new THREE.Color();

  return {
    still({ k, sign }) {
      k.from(ROCKET.x, 0, ROCKET.z);
      k.add('metal', BRASS, loft([[0, 3.12, -1.26, 1.26], [0.06, 3.12, -1.26, 1.26], [0.09, 3.06, -1.23, 1.23]], 0.12));
      k.add('satin', 0x2a1a24, loft([[0.07, 3.0, -1.2, 1.2], [0.92, 2.94, -1.17, 1.17]], 0.13));
      k.add('metal', BRASS, loft([[0.9, 3.0, -1.2, 1.2], [0.92, 3.06, -1.23, 1.23], [0.99, 3.06, -1.23, 1.23]], 0.14, 0.03));
      k.add('satin', 0x35222c, loft([[0.98, 2.84, -1.12, 1.12], [1.004, 2.84, -1.12, 1.12]], 0.1));
      for (let i = -6; i <= 6; i++) k.box('satin', i % 2 ? 0x1d1712 : 0xe5a42c, 0.222, 0.15, 0.06, { x: i * 0.219, y: 0.77, z: 1.185 }, 0.024);
      const plate = board(pane(1.24, 0.42, 0.05), 0.02, 0.012), bolt = new THREE.SphereGeometry(0.022, fine(7, 5), fine(4, 3));
      const wing = board(outline([[-0.24, -0.09], [0, 0.07], [0.24, -0.09], [0.24, -0.035], [0, 0.125], [-0.24, -0.035]]), 0.022, 0.007);
      for (const x of [-0.72, 0.72]) {
        k.add('satin', 0x38232f, plate, { x, y: 0.375, z: 1.186, rx: -0.035 });
        for (const a of [-0.55, 0.55]) for (const y of [0.23, 0.52]) k.add('metal', BRASS, bolt, { x: x + a, y, z: 1.207, sz: 0.6 });
        for (const y of [0.27, 0.36, 0.45]) k.add('metal', BRASS, wing, { x, y, z: 1.2, rx: -0.035 });
      }
      // The launch pad.
      k.turned('metal', BRASS, [[0.8, 0.99], [0.8, 1.04], [0.74, 1.07], [0.72, 1.17], [0.69, 1.2], [0.6, 1.2], [0.57, 1.13], [0.4, 1.11], [0, 1.11]], {}, 40);
      k.turned('satin', 0x453038, [[0.36, 1.1], [0.3, 1.18], [0.17, 1.3], [0.15, 1.42], [0.19, 1.47], [0.12, 1.48], [0, 1.4]], {}, 28);
      k.ring('metal', BRASS, 0.18, 0.02, { y: 1.47, rx: Math.PI / 2 });
      for (let i = 0; i < 3; i++) { const a = i * 2.094; k.add('metal', BRASS, pipe([[Math.sin(a) * 0.42, 1.1, Math.cos(a) * 0.42], [Math.sin(a) * 0.36, 1.3, Math.cos(a) * 0.36], [Math.sin(a) * 0.2, 1.45, Math.cos(a) * 0.2]], 0.02, 8, 7)); }
      // The number, on a desk of its own in front.
      k.add('satin', NIGHT, loft([[0.98, 1.62, 0.8, 1.2], [1.0, 1.62, 0.8, 1.2], [1.43, 1.62, 0.86, 1.036], [1.45, 1.6, 0.87, 1.02]], 0.035));
      k.add('metal', BRASS, loft([[0.985, 1.72, 0.76, 1.24], [1.02, 1.72, 0.76, 1.24], [1.03, 1.68, 0.78, 1.22]], 0.05));
      // Side towers with neon, and the dome.
      const tower = loft([[1, 0.21, -0.12, 0.12], [4.92, 0.21, -0.12, 0.12]], 0.08, 0.075), tube = pipe([[0, 1.22, 0], [0, 3, 0], [0, 4.72, 0]], 0.03, 2, 10);
      for (const x of [-0.84, 0.84]) {
        k.add('satin', LACQUER, tower, { x, z: -0.06 });
        k.add('metal', BRASS, loft([[0.99, 0.29, -0.16, 0.16], [1.08, 0.29, -0.16, 0.16], [1.1, 0.25, -0.14, 0.14]], 0.09), { x, z: -0.06 });
        k.box('metal', BRASS, 0.1, 3.62, 0.03, { x, y: 2.97, z: 0.062 }, 0.012).add('glow', 0xff6a30, tube, { x, z: 0.09, bright: 1.9 });
        for (const y of [1.2, 4.74]) k.tube('metal', BRASS, 0.045, 0.045, 0.07, { x, y, z: 0.088 }, 12);
      }
      k.turned('metal', BRASS, [[0.58, 4.74], [0.66, 4.74], [0.72, 4.78], [0.72, 4.87], [0.67, 4.91], [0.67, 4.95], [0.74, 4.98], [0.74, 5.04], [0.66, 5.07], [0.5, 5.07]], {}, 36);
      k.turned('satin', LACQUER, [[0.64, 5.04], [0.64, 5.12], [0.6, 5.2], [0.5, 5.26], [0.3, 5.3], [0, 5.3]], {}, 40);
      k.turned('metal', BRASS, [[0.12, 5.29], [0.1, 5.33], [0.04, 5.35], [0.05, 5.4], [0, 5.44]], {}, 16);
      // Marks on the glass, at the heights they stand for.
      k.add('satin', NIGHT, board(pane(0.52, 2.2, 0.08), 0.08, 0.02), { x: -1.27, y: 3.45, z: 0.014 }).add('metal', BRASS, board(frame(0.58, 2.26, 0.035, 0.1), 0.095, 0.012), { x: -1.27, y: 3.45, z: 0.01 });
      k.box('metal', BRASS, 0.07, 1.4, 0.05, { x: -1.27, y: 1.7, z: 0.04 }, 0.02);
      for (const m of MARKS) k.box('metal', BRASS, 0.1, 0.03, 0.03, { x: -0.98, y: lift(m), z: 0.09 }, 0).box('glow', 0xffd98a, 0.16, 0.026, 0.008, { x: Math.sin(-0.72) * 0.606, y: lift(m), z: Math.cos(-0.72) * 0.606, ry: -0.72, bright: 1.3 }, 0);
      sign('ROCKET', 0xff6a2a, 0.75, ROCKET.x, 4.92, ROCKET.z + 0.86);
    },
    event(view, e, w, me) {
      if (e.k !== 'burst') return;
      view.burst(70, nose.x, nose.y, nose.z, 3.4, 0xff6a20);
      view.burst(40, nose.x, nose.y, nose.z, 2.4, 0xffe08a);
      if (w.players[me]?.at === ids[0]) view.shake = 0.5;
    },
    camera({ x, z, eye, target, portrait, box }) {
      eye.y = portrait ? 2.42 : 1.9;
      if (portrait) eye.z += 0.42;
      eye.x += (x - eye.x) * 0.82;
      target.y = 2.92;
      box(x - 0.28, 3.1, z, 2.5, 4.4, 1.06);
      box(x, 1.24, z + 1.05, 1.62, 0.42, 0);
    },
    frame(w) {
      const now = w.clock;
      const k = w.tables[ids[0]];
      const m = rocketHeight(k, now);
      const next = k.phase === 'run' ? MARKS.findIndex((mark) => mark > m) : -1;
      if (lit !== next) {
        lit = next;
        MARKS.forEach((_, i) => {
          const value = lit < 0 ? 1 : i === lit ? 1.65 : 0.64;
          for (let j = 0; j < 4; j++) lights.setXYZ(4 * i + j, value, value, value);
        });
        lights.needsUpdate = true;
      }
      rocket.visible = k.phase !== 'done';
      flame.visible = k.phase === 'run';
      flame.scale.set(1.15, 1.4 + Math.sin(now * 47) * 0.3, 1.15);
      const shake = k.phase === 'run' ? 0.012 : 0;
      // The height is rounded for the sign. The rocket itself climbs evenly.
      const high = k.phase === 'run' ? Math.exp(0.15 * Math.max(0, now - k.since)) : m;
      nose.set(ROCKET.x + Math.sin(now * 59) * shake, lift(high), ROCKET.z);
      if (k.phase !== 'done') rocket.position.copy(nose);

      const gone = k.phase === 'done' ? now - k.since : 9;
      flash.visible = gone < 0.45;
      shock.visible = gone < 0.8;
      if (gone < 0.8) {
        flash.position.copy(nose); shock.position.set(nose.x, nose.y, nose.z - 0.8);
        flash.scale.setScalar(2.2 + gone * 6);
        flash.material.opacity = 0.65 * Math.max(0, 1 - gone / 0.45) ** 2.2;
        shock.scale.setScalar(0.8 + (1 - (1 - gone / 0.8) ** 3) * 4);
        shock.material.opacity = (1 - gone / 0.8) ** 1.6 * 0.8;
      }
      bits.count = k.phase === 'done' ? PIECES : 0;
      for (let i = 0; i < bits.count; i++) {
        // Thrown out against the glass, then down along it to the pad.
        const a = noise(i) * 6.28, up = 0.6 + noise(i + 30) * 3.2, far = Math.min(0.47, 0.08 + gone * (1 + noise(i + 60) * 2)), y = nose.y + up * gone - 4.5 * gone * gone, down = y < 1.27;
        const roll = down ? i : gone * (5 + noise(i + 90) * 9);
        const s = 0.55 + noise(i + 20) * 0.9;
        bits.setMatrixAt(i, m4.compose(spot.set(ROCKET.x + Math.cos(a) * far, Math.max(1.25, y), ROCKET.z + Math.sin(a) * far), tilt.setFromEuler(spin.set(roll, i, roll * 0.7)), size.set(s, s * 0.45, s * 1.2)));
        bits.setColorAt(i, hue.setHex([0xf4ead6, RED, 0xf4ead6, 0xd9a24a][i % 4]).multiplyScalar(gone < 0.5 ? 1.6 : 1));
      }
      if (bits.count) { bits.instanceMatrix.needsUpdate = true; bits.instanceColor!.needsUpdate = true; }

      const riding = k.bets.filter((b) => b.pay === undefined).length;
      let n = 0;
      k.bets.slice(0, 24).forEach((b) => {
        const out = b.out !== undefined, burned = !out && b.pay !== undefined;
        const last = k.phase === 'run' && !out && riding === 1 && k.bets.length > 1;
        const lane = 0.14 + (b.p % 6) * 0.112;
        const big = last ? 1.35 + Math.sin(now * 9) * 0.25 : 1;
        m4.makeScale(big, big, 0.6).setPosition(ROCKET.x + lane, lift(out ? b.out! : high), ROCKET.z + 0.66);
        beads.setMatrixAt(n, m4);
        beads.setColorAt(n++, hue.set(burned ? 0x3a2026 : colorOf(w, b.p)).multiplyScalar(last ? 1.6 : out ? 1.15 : 0.95));
      });
      beads.count = n;
      beads.instanceMatrix.needsUpdate = true;
      if (beads.instanceColor) beads.instanceColor.needsUpdate = true;

      const says = k.phase === 'count' ? String(Math.max(0, Math.ceil(k.until - now))) : `${m.toFixed(2)}×`;
      const boom = k.phase === 'done';
      count.show(says + boom + k.phase, (g, cw, ch) => {
        g.fillStyle = boom ? '#4a0a10' : '#0d080c'; g.fillRect(0, 0, cw, ch);
        g.fillStyle = boom ? '#ff4a4a' : k.phase === 'run' ? '#7dff8a' : '#ffcf6a'; g.font = `98px ${art.DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(says, cw / 2, ch / 2 + 6);
      });
    },
  };
}
