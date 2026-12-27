import { tableHands } from '../reach';
import * as THREE from 'three';
import * as art from '../../render/art';
import { Kit, paint } from '../../party/kit';
import { MONEY_WHEEL_AT } from '../../sim/room';
import type { Scene, Tables } from '../../render/tables';
import { BRASS, WOOD } from '../../render/furniture';
import { fine } from '../../render/fittings';
import { board, loft, moving, outline, pane, LACQUER, NIGHT } from '../../render/deco';
import { travel } from './motion';
import { MONEY_COLORS, MONEY_PRIZES, MONEY_WHEEL } from './rules';

const TAU = Math.PI * 2, HIGH = 1.92, R = 1.24, N = MONEY_WHEEL.length, STEP = TAU / N;
const css = (n: number, light: number) => { const c = new THREE.Color(n).multiplyScalar(light); return `#${c.getHexString()}`; };

/** The enamel: one wedge per prize, darker to the hub, with its number as large as the wedge allows. */
const enamel = () => paint(1024, 1024, (g) => {
  g.translate(512, 512);
  MONEY_WHEEL.forEach((prize, i) => {
    const mid = -Math.PI / 2 - i * STEP, best = prize === 3;
    const shade = g.createRadialGradient(0, 0, 90, 0, 0, 512);
    shade.addColorStop(0, css(MONEY_COLORS[prize], 0.62)); shade.addColorStop(0.55, css(MONEY_COLORS[prize], 1.25)); shade.addColorStop(1, css(MONEY_COLORS[prize], 1.55));
    g.fillStyle = shade;
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 512, mid - STEP / 2, mid + STEP / 2); g.fill();
    g.save();
    g.rotate(mid + Math.PI / 2);
    g.strokeStyle = best ? '#fff0c0' : '#f3d08a66'; g.lineWidth = best ? 7 : 4;
    g.beginPath(); g.arc(0, 0, 462, -Math.PI / 2 - STEP * 0.4, -Math.PI / 2 + STEP * 0.4); g.stroke();
    g.translate(0, -346);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const text = String(MONEY_PRIZES[prize]), big = `${best ? 96 : 134}px ${art.DISPLAY}`, small = `${best ? 54 : 66}px ${art.DISPLAY}`;
    g.font = big; const wide = g.measureText(text).width;
    g.font = small; const all = wide + g.measureText('×').width;
    g.strokeStyle = '#1a0c10'; g.fillStyle = best ? '#fff3cf' : '#ffe8b8'; g.lineWidth = 14;
    for (const [font, what, at, down] of [[big, text, (wide - all) / 2, 0], [small, '×', wide / 2, best ? 12 : 18]] as const) { g.font = font; g.strokeText(what, at, down); g.fillText(what, at, down); }
    g.restore();
  });
});

export function scene(tables: Tables, ids: number[]): Scene {
  const { x, z } = MONEY_WHEEL_AT;
  const wheel = new THREE.Group();
  tables.add(wheel, x, HIGH, z + 0.075);
  const picture = enamel();
  const face = new THREE.Mesh(new THREE.CircleGeometry(R, 72), new THREE.MeshStandardMaterial({ map: picture, emissiveMap: picture, emissive: 0x8a8a8a, roughness: 0.42, envMapIntensity: 0.6 }));
  face.receiveShadow = true;
  wheel.add(face);

  const rib = board(outline([[-0.012, 0.26], [0.012, 0.26], [0.02, 1.2], [-0.02, 1.2]]), 0.026, 0.008);
  const petal = board(outline([[-0.03, 0.12], [0.03, 0.12], [0.026, 0.28], [0, 0.35], [-0.026, 0.28]]), 0.034, 0.01);
  const short = board(outline([[-0.024, 0.12], [0.024, 0.12], [0, 0.27]]), 0.026, 0.008);
  const rotor = new Kit().ring('metal', BRASS, R - 0.02, 0.026, {});
  for (let i = 0; i < N; i++) {
    rotor.add('metal', BRASS, rib, { rz: (i + 0.5) * STEP }).add('metal', BRASS, petal, { rz: i * STEP, z: 0.004 }).add('metal', 0xa8742c, short, { rz: (i + 0.5) * STEP, z: 0.012 });
    // Pegs the flapper clicks over.
    const a = (i + 0.5) * STEP + Math.PI / 2;
    rotor.turned('metal', 0xf0c978, [[0.022, 0], [0.018, 0.07], [0.026, 0.085], [0.018, 0.105], [0, 0.112]], { x: Math.cos(a) * 1.185, y: Math.sin(a) * 1.185, z: 0.01, rx: Math.PI / 2 }, 7);
  }
  rotor.turned('metal', BRASS, [[0.17, 0], [0.17, 0.045], [0.15, 0.065], [0.1, 0.07], [0.085, 0.1], [0.05, 0.125], [0, 0.132]], { rx: Math.PI / 2 }, 32)
    .turned('gloss', LACQUER, [[0.145, 0.066], [0.128, 0.077], [0.105, 0.072]], { rx: Math.PI / 2 }, 32);
  wheel.add(moving(rotor));

  // The flapper hangs from a hinge at the top and flicks over the pegs.
  const flapper = moving(new Kit()
    .add('satin', 0xfff0cf, board(outline([[-0.13, 0.07], [0.13, 0.07], [0.115, -0.06], [0.014, -0.36], [-0.014, -0.36], [-0.115, -0.06]]), 0.03, 0.01), { z: -0.015 })
    .turned('metal', BRASS, [[0, -0.045], [0.052, -0.045], [0.052, 0.045], [0.034, 0.06], [0, 0.062]], { rx: Math.PI / 2 }, 18));
  tables.add(flapper, x, HIGH + 1.43, z + 0.2);

  // The wedge that stopped at the top lights up.
  const lit = new THREE.Mesh(new THREE.RingGeometry(0.34, R - 0.05, 8, 1, Math.PI / 2 - STEP / 2, STEP), new THREE.MeshBasicMaterial({ color: 0xe8a02c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  tables.add(lit, x, HIGH, z + 0.1);

  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.21), new THREE.MeshBasicMaterial({ map: paint(640, 96, (g, w, h) => {
    g.fillStyle = '#1b0d12'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd98c'; g.font = `62px ${art.DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('◆    ◆    ◆', w / 2, h / 2 + 4);
  }) }));
  plate.rotation.x = -0.16;
  tables.add(plate, x, 0.41, z + 0.636);

  return {
    held: tableHands,
    still({ k, stools }) {
      stools(ids[0]);
      k.from(x, 0, z);
      // A stepped foot, a waist, and shoulders that hold the drum.
      k.add('metal', BRASS, loft([[0, 2.86, -0.68, 0.72], [0.05, 2.86, -0.68, 0.72], [0.075, 2.82, -0.66, 0.7]], 0.1));
      k.add('satin', LACQUER, loft([[0.06, 2.78, -0.65, 0.68], [0.235, 2.74, -0.63, 0.66]], 0.1, 0.05));
      k.add('metal', BRASS, loft([[0.2, 2.1, -0.56, 0.63], [0.245, 2.1, -0.56, 0.63], [0.26, 2.07, -0.55, 0.62]], 0.08));
      k.add('satin', LACQUER, loft([[0.24, 2.0, -0.53, 0.6], [0.56, 1.86, -0.5, 0.55], [0.6, 1.8, -0.48, 0.5]], 0.09, 0.03));
      k.add('satin', LACQUER, loft([[0.55, 1.5, -0.46, 0.0], [0.8, 0.92, -0.42, -0.04], [1.3, 0.56, -0.38, -0.06], [1.9, 0.44, -0.36, -0.06]], 0.09));
      k.add('metal', BRASS, board(pane(1.5, 0.3, 0.05), 0.03, 0.012), { y: 0.41, z: 0.602, rx: -0.16 });
      // Fluted wings beside the waist.
      for (const side of [-1, 1]) [[0.5, 0.5], [0.66, 0.36], [0.82, 0.22]].forEach(([at, h]) => {
        k.add('satin', 0x541019, loft([[0.55, 0.14, -0.4, 0.1], [0.58 + h, 0.14, -0.38, 0.06]], 0.06, 0.05, fine(2, 1)), { x: side * at });
        k.add('metal', BRASS, loft([[0.57 + h, 0.1, -0.33, 0.01], [0.62 + h, 0.1, -0.33, 0.01]], 0.045, 0.03, fine(2, 1)), { x: side * at });
      });
      // The drum behind, and a rim with lamps that stays still.
      k.turned('wood', WOOD, [[1.42, -0.15], [1.42, 0.15]], { y: HIGH, z: -0.13, rx: Math.PI / 2 }, 48);
      // Its back is what people at the races look at: a lacquer dish with brass rays, a rim and a hub.
      const back = { y: HIGH, z: -0.27, rx: -Math.PI / 2 };
      k.turned('satin', LACQUER, [[1.33, 0.02], [0.9, 0.05], [0, 0.07]], back, 40);
      k.turned('metal', BRASS, [[1.42, -0.03], [1.46, -0.02], [1.46, 0.03], [1.42, 0.055], [1.34, 0.055], [1.31, 0.015]], back, 40);
      k.turned('metal', BRASS, [[0.8, 0.045], [0.785, 0.075], [0.74, 0.075], [0.725, 0.05]], back, 28);
      const ray = board(outline([[-0.05, 0.3], [0.05, 0.3], [0.02, 1.34], [-0.02, 1.34]]), 0.075, 0.012), dart = board(outline([[-0.055, 0.78], [0.055, 0.78], [0, 1.24]]), 0.07, 0.012);
      for (let i = 0; i < N; i++) if (i !== 6) k.add('metal', BRASS, ray, { y: HIGH, z: -0.27, ry: Math.PI, rz: i * STEP }).add('metal', 0xa8742c, dart, { y: HIGH, z: -0.27, ry: Math.PI, rz: (i + 0.5) * STEP });
      k.turned('metal', BRASS, [[0.42, 0.04], [0.42, 0.17], [0.39, 0.195], [0.31, 0.2], [0.29, 0.175]], back, 24);
      k.turned('satin', LACQUER, [[0.3, 0.17], [0.2, 0.21], [0.16, 0.215]], back, 28).turned('metal', BRASS, [[0.17, 0.2], [0.15, 0.24], [0.08, 0.265], [0, 0.27]], back, 20);
      k.turned('satin', NIGHT, [[1.24, 0], [1.24, 0.04]], { y: HIGH, z: 0.02, rx: Math.PI / 2 }, 60);
      k.turned('metal', BRASS, [[1.445, -0.02], [1.455, 0.06], [1.44, 0.1], [1.41, 0.115], [1.4, 0.1]], { y: HIGH, z: 0.02, rx: Math.PI / 2 }, 60);
      k.turned('satin', LACQUER, [[1.405, 0.1], [1.35, 0.112], [1.295, 0.1]], { y: HIGH, z: 0.02, rx: Math.PI / 2 }, 60);
      k.turned('metal', BRASS, [[1.3, 0.1], [1.29, 0.118], [1.265, 0.115], [1.25, 0.09], [1.245, 0.0]], { y: HIGH, z: 0.02, rx: Math.PI / 2 }, 60);
      for (let i = 0; i < 24; i++) {
        const a = (i + 0.5) / 24 * TAU + Math.PI / 2;
        const p = { x: Math.cos(a) * 1.35, y: HIGH + Math.sin(a) * 1.35, rx: Math.PI / 2 };
        k.turned('metal', BRASS, [[0.052, 0], [0.048, 0.018], [0.034, 0.018]], { ...p, z: 0.125 }, 9);
        k.ball('glow', 0xffd28a, 0.036, { ...p, z: 0.142, bright: 1.7 }, 7);
      }
      // What the flapper hangs from: a small stepped crown.
      k.box('metal', BRASS, 0.62, 0.15, 0.3, { y: HIGH + 1.47, z: 0 }, 0.03);
      k.box('metal', BRASS, 0.42, 0.13, 0.26, { y: HIGH + 1.58, z: 0 }, 0.03);
      k.box('metal', BRASS, 0.2, 0.13, 0.22, { y: HIGH + 1.68, z: 0 }, 0.03);
      k.box('metal', BRASS, 0.13, 0.1, 0.14, { y: HIGH + 1.44, z: 0.09 }, 0.03);
    },
    camera({ x, z, eye, target, box }) {
      eye.y = 1.54;
      target.y = 2.16;
      // Give the outermost stools a sight line past their neighbours.
      eye.x = x + (eye.x - x) * 0.64;
      eye.z = z + 2.22;
      box(x, 2.16, z, 2.79, 2.91, 0.12);
    },
    frame(w) {
      const t = w.tables[ids[0]];
      const to = -(t.result[0] ?? t.last?.[0] ?? 0) * STEP;
      const since = w.clock - t.since;
      // Leaves from where it stopped the last time and turns clockwise, five rounds and the rest.
      const left = t.phase === 'run' ? travel(t, since).left * STEP : 0;
      // It climbs the last peg, does not get over it, and rocks to rest.
      const rock = t.phase === 'done' ? Math.sin(since * 11) * 0.045 * Math.exp(-since * 3.2) : 0;
      wheel.rotation.z = to + left - rock;
      const landed = t.phase === 'run' && left < STEP * 0.5;
      lit.visible = landed || (t.phase === 'done' && since < 2.4);
      const won = t.bets.some((b) => (b.pay ?? 0) > b.amt);
      if (lit.visible) lit.material.opacity = landed ? 0.18 * (1 - left * 2 / STEP) : (won ? 0.4 : 0.18) * Math.min(1, (2.4 - since) / 0.6) * (won ? 0.7 + 0.3 * Math.cos(since * 14) : 1);
      // How far the next peg has pushed the flapper.
      const peg = ((((wheel.rotation.z / STEP + 0.5) % 1) + 1) % 1);
      const speed = left / (TAU * 5);
      flapper.rotation.z = t.phase === 'run' ? -Math.max(0, 1 - peg * 2.6) * (0.35 + speed * 0.35) : rock * 5;
    },
  };
}
