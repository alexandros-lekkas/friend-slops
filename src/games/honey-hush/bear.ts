import { DoubleSide, Group, Mesh, MeshBasicMaterial, Object3D, TorusGeometry, Vector3 } from 'three';
import { ball, shape, smooth, solid, surface, tube, type Vec3 } from '../../render/kit';
import { HAIR, SMOOTH } from '../../render/patterns';
import { cut, egg, grow, limb, melt, mirror, sculpt, type Shape, type V } from '../../render/sculpt';
import { LICK, type HoneyWorld } from './rules';

const FUR = '#75594a', DARK = '#2b1f1b', PALE = '#cdb18b';
const { sin, cos, max, min, PI } = Math;
const step = (a: number, b: number, x: number) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Fur falls in clumps: long furrows that part and meet again. */
const furry = (a: Shape, deep: number): Shape => grow(a, (x, y, z) => deep * (sin(x * 7 + sin(z * 3 + y * 2) * 1.6) * sin(y * 4.6 + z * 5 + sin(x * 3) * 1.4) + 0.5 * sin(z * 11 + x * 6 + y * 3)));
const tuft = (at: V, to: V, r: number) => limb(at, to, r, 0.02);
const shade = (from: number, to: number) => (x: number, y: number, z: number) => (0.62 + 0.42 * step(from, to, y)) * (1 + 0.1 * sin(x * 9 + z * 4) * sin(y * 7 + z * 6));

const A = new Vector3(), B = new Vector3();
/** Lay a unit limb, made along +z from 0 to 1, from one place to another. */
function lay(o: Object3D, a: Vec3, b: Vec3, thick = 1): void {
  o.position.set(...a);
  const way = B.set(...b).sub(A.set(...a)), l = way.length();
  o.rotation.set(-Math.asin(way.y / (l || 1)), Math.atan2(way.x, way.z), 0, 'YXZ');
  o.scale.set(thick, thick, l);
}
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** It lies on its belly with its chin on its paws and its face to you. Feet at y = 0, front towards +z. */
export function bear() {
  const root = new Group(), body = new Group(), head = new Group(), jaw = new Group();
  root.add(body, head);
  const trunk = melt(0.7,
    egg([0, 1.35, -1.5], [2.25, 1.75, 2.2]), egg([0, 1.4, 0.35], [1.75, 1.35, 1.3]),
    mirror(egg([1.75, 0.75, -1.9], [0.95, 0.95, 1.35])), mirror(egg([2.1, 0.32, -0.75], [0.52, 0.42, 0.85])),
    egg([0, 1.5, -3.6], [0.45, 0.42, 0.45]));
  const mane = melt(0.16, trunk, ...Array.from({ length: 26 }, (_, i) => {
    const a = (i / 25 - 0.5) * PI * 1.25, z = 0.3 - (i % 3) * 0.75, r = 1.55 + (i % 3) * 0.26;
    return tuft([sin(a) * r, 1.35 + cos(a) * r * 0.78, z], [sin(a) * (r + 0.42), 1.25 + cos(a) * (r * 0.78 + 0.36), z - 0.5], 0.26);
  }));
  body.add(solid([sculpt([{ shape: furry(mane, 0.035), color: FUR, worn: HAIR, shade: shade(0, 2.6) }], [-3.1, -0.1, -4.4], [3.1, 3.6, 2.1], 0.115, 0.3)], surface));
  const neck = solid([sculpt([{ shape: furry(limb([0, 0, 0], [0, 0, 1], 1.15, 0.92), 0.03), color: FUR, worn: HAIR, shade: shade(-1.5, 0.9) }], [-1.4, -1.4, -1.4], [1.4, 1.4, 2.2], 0.14)], surface);
  root.add(neck);

  const skull = melt(0.3, egg([0, 0.12, 0], [1.16, 0.95, 0.95]), mirror(egg([0.72, -0.25, 0.12], [0.56, 0.5, 0.6])),
    ...[-1, 1].flatMap((s) => Array.from({ length: 5 }, (_, i) => tuft([s * (0.95 - i * 0.05), 0.1 - i * 0.17, -0.1 + i * 0.05], [s * (1.42 - i * 0.12), -0.1 - i * 0.24, -0.25], 0.17))),
    ...[-0.2, 0, 0.2].map((x) => tuft([x, 0.95, 0], [x * 1.8, 1.32, 0.12], 0.13)));
  const snout = melt(0.18, egg([0, -0.2, 0.92], [0.58, 0.4, 0.56]), mirror(egg([0.27, -0.33, 1.18], [0.35, 0.27, 0.3])));
  head.add(solid([sculpt([
    { shape: furry(skull, 0.022), color: FUR, worn: HAIR, shade: shade(-0.9, 0.7) },
    { shape: cut(snout, limb([0, -0.5, 1.7], [0, -0.15, 1.5], 0.035)), color: PALE, worn: 0.12, shade: shade(-1.2, 0.1) },
  ], [-1.6, -1.2, -1.2], [1.6, 1.5, 1.7], 0.075)], surface));
  const nose = solid([shape(ball(1, 18), '#1d1514', SMOOTH, { size: [0.3, 0.2, 0.17] }), shape(ball(1, 10), '#6d6262', SMOOTH, { at: [-0.09, 0.12, 0.1], size: [0.09, 0.035, 0.04] })], smooth);
  nose.position.set(0, 0.03, 1.46);
  head.add(nose);
  const ears = [-1, 1].map((s) => {
    const ear = new Group();
    ear.position.set(s * 0.86, 0.78, -0.08);
    ear.add(solid([sculpt([
      { shape: cut(egg([0, 0.12, 0], [0.42, 0.44, 0.24]), egg([0, 0.14, 0.24], [0.27, 0.29, 0.16])), color: FUR, worn: HAIR },
      { shape: egg([0, 0.12, 0.03], [0.29, 0.3, 0.1]), color: '#ad8268' },
    ], [-0.6, -0.5, -0.4], [0.6, 0.7, 0.4], 0.06)], surface));
    head.add(ear);
    return ear;
  });
  const eyes = [-1, 1].map((s) => {
    const eye = new Group(), ball2 = new Group(), pupil = new Group();
    eye.position.set(s * 0.44, 0.27, 0.86);
    eye.rotation.set(-0.12, s * 0.3, 0);
    ball2.add(solid([shape(ball(1, 18), '#fff4dc', SMOOTH, { size: [0.23, 0.29, 0.12] })], smooth), pupil);
    pupil.add(solid([shape(ball(1, 14), '#1b1212', SMOOTH, { at: [0, 0, 0.085], size: [0.1, 0.14, 0.06] }), shape(ball(1, 8), '#ffffff', SMOOTH, { at: [-0.035, 0.055, 0.14], size: [0.028, 0.034, 0.015] })], smooth));
    // Asleep it is one soft line.
    const shut = solid([shape(new TorusGeometry(0.21, 0.032, 6, 14, PI * 0.8), DARK, SMOOTH, { at: [0, 0.12, 0.06], turn: [0, 0, PI * 1.1], size: [1, 0.72, 1] })], smooth);
    const lid = solid([shape(ball(1, 14), FUR, HAIR, { at: [0, 0.25, 0.02], size: [0.31, 0.13, 0.17] })], surface);
    eye.add(ball2, shut, lid);
    head.add(eye);
    return { eye, ball: ball2, pupil, shut, lid };
  });
  const brows = [-1, 1].map((s) => {
    const brow = solid([shape(ball(1, 12), DARK, HAIR, { size: [0.29, 0.075, 0.1] })], surface);
    brow.position.set(s * 0.44, 0.62, 0.8); brow.rotation.x = -0.5;
    head.add(brow);
    return brow;
  });
  jaw.position.set(0, -0.46, 0.55);
  jaw.add(solid([
    shape(ball(1, 16), PALE, undefined, { at: [0, -0.06, 0.38], size: [0.45, 0.2, 0.47] }),
    shape(ball(1, 14), '#5a1f1f', SMOOTH, { at: [0, 0.05, 0.38], size: [0.37, 0.12, 0.4] }),
    ...[-1, 1].map((s) => shape(tube(0.01, 0.06, 0.2, 7), '#fff1d2', SMOOTH, { at: [s * 0.25, 0.2, 0.64] })),
  ], surface));
  const throat = solid([shape(ball(1, 14), '#421516', SMOOTH, { at: [0, -0.42, 0.72], size: [0.4, 0.2, 0.42] })], smooth);
  const tongue = solid([shape(ball(1, 14), '#d9727a', SMOOTH, { at: [0, 0, 0.5], size: [0.22, 0.06, 0.55] })], smooth);
  tongue.position.set(0, 0.1, 0.35);
  jaw.add(tongue);
  head.add(jaw, throat);

  const film = new MeshBasicMaterial({ color: '#d8eef2', transparent: true, opacity: 0.35, depthWrite: false, side: DoubleSide });
  const bubble = new Group();
  const skin = new Mesh(ball(1, 22), film), glint = new Mesh(ball(1, 8), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }));
  skin.position.y = 0.9; glint.position.set(-0.4, 1.4, 0.7); glint.scale.set(0.16, 0.24, 0.08);
  bubble.add(skin, glint);
  bubble.position.set(0.17, 0, 1.6); bubble.rotation.z = -0.5;
  head.add(bubble);
  const steam = Array.from({ length: 6 }, () => {
    const puff = new Mesh(ball(1, 9), new MeshBasicMaterial({ color: '#ffe9cf', transparent: true, opacity: 0, depthWrite: false }));
    root.add(puff);
    return puff;
  });

  const arm = sculpt([{ shape: furry(limb([0, 0, 0], [0, 0, 1], 0.62, 0.46), 0.025), color: FUR, worn: HAIR, shade: shade(-0.7, 0.4) }], [-0.8, -0.8, -0.8], [0.8, 0.8, 1.6], 0.1);
  const hand = sculpt([
    { shape: furry(melt(0.16, egg([0, 0, 0.1], [0.56, 0.36, 0.6]), ...[-0.36, -0.12, 0.12, 0.36].map((x) => egg([x, -0.05, 0.62 - Math.abs(x) * 0.25], [0.17, 0.2, 0.22]))), 0.012), color: FUR, worn: HAIR, shade: shade(-0.4, 0.3) },
    { shape: melt(0.05, egg([0, -0.31, 0.12], [0.3, 0.09, 0.26]), ...[-0.33, -0.11, 0.11, 0.33].map((x) => egg([x, -0.22, 0.62 - Math.abs(x) * 0.25], [0.09, 0.07, 0.1]))), color: '#5b3228' },
    { shape: melt(0.01, ...[-0.36, -0.12, 0.12, 0.36].map((x) => limb([x, -0.02, 0.78 - Math.abs(x) * 0.25], [x, -0.14, 1 - Math.abs(x) * 0.25], 0.065, 0.02))), color: '#f0deb8', worn: SMOOTH },
  ], [-0.8, -0.55, -0.7], [0.8, 0.5, 1.15], 0.065);
  const arms = [0, 1].map(() => {
    const upper = solid([arm.clone()], surface), paw = solid([hand.clone()], surface);
    root.add(upper, paw);
    return { upper, paw };
  });

  let alert = 0, half = 0, roar = 0, gaze = 0, nod = 0;
  const reach = [0, 0];
  /** `z` is where the bear stands in the cave. */
  const pose = (w: HoneyWorld, dt: number, seconds: number, z: number) => {
    const s = w.state, asleep = s.phase === 'sleep', stir = s.phase === 'stir', since = w.clock - s.since;
    const to = (now: number, want: number, up: number, down = up) => now + (want - now) * (1 - Math.exp(-dt * (want > now ? up : down)));
    alert = to(alert, s.phase === 'watch' ? 1 : stir ? 0.2 : 0, 9, 3);
    half = to(half, stir && since > 0.35 ? 1 : 0, 12, 7);
    const roaring = s.pockets.some((b) => b.paw < 0 && w.clock - b.flight < 1) || s.phase === 'watch' && since < 0.55;
    roar = to(roar, roaring ? 1 : 0, 16, 5);
    // In through the nose, a hold, and out over the lips. The whole mountain moves.
    const beat = (seconds % 3.6) / 3.6, breath = beat < 0.42 ? step(0, 0.42, beat) : 1 - step(0.5, 0.92, beat), calm = 1 - alert * 0.75;
    body.scale.set(1 + breath * 0.035 * calm, 1 + breath * 0.085 * calm, 1 + breath * 0.02);
    body.rotation.x = -alert * 0.2;
    body.position.y = alert * 0.1;
    const running = asleep && w.players.some((p) => p.here && p.z < 4 && Math.hypot(p.vx, p.vz) > 5.6);
    const held = s.pockets.map((b) => ({ b, t: w.clock - b.flight })).find(({ b, t }) => b.paw >= 0 && t < LICK.fly);
    const watched = w.players.filter((p) => p.here && p.z < 4.2).sort((a, b) => Math.hypot(b.vx, b.vz) - Math.hypot(a.vx, a.vz) || a.z - b.z)[0];
    // It looks from one to the other, and at once at whoever moves.
    const sweep = watched && Math.hypot(watched.vx, watched.vz) > 0.4 ? Math.atan2(watched.x, watched.z - z - 2) : sin(since * 2.7) * 0.75;
    gaze = to(gaze, s.phase === 'watch' && since < 0.5 ? 0 : held ? (held.b.paw ? 0.42 : -0.42) : s.phase === 'watch' ? sweep : stir ? sin(since * 4) * 0.12 : 0, 8);
    const sniff = stir ? max(0, sin(since * 19)) * step(0, 0.1, since) * step(0.75, 0.5, since) : asleep && beat < 0.42 ? sin(seconds * 26) * 0.12 : 0;
    nod = to(nod, held ? 0.12 : 0, 8);
    const low: Vec3 = [0, 1.02 + breath * 0.1 * calm + half * 0.3 + sniff * 0.05, 2.15], high: Vec3 = [gaze * 0.7, 3.15 + roar * 0.12, 1.75 + roar * 0.35];
    const face = mix(low, high, alert), quake = roar * sin(seconds * 47) * 0.035;
    head.position.set(face[0] + quake, face[1] + sin(alert * PI) * 0.15, face[2]);
    head.rotation.set((1 - alert) * 0.13 - half * 0.16 - sniff * 0.05 + nod - roar * 0.16 + alert * 0.16, gaze, (1 - alert) * (0.09 + sin(seconds * 0.5) * 0.02) + quake, 'YXZ');
    lay(neck, [0, 1.45 + alert * 0.35, 0.35], [face[0] * 0.8, face[1] + 0.05, face[2] - 0.55]);
    eyes.forEach(({ ball: white, pupil, shut, lid }, i) => {
      // Only the one. The other joins it when it means it.
      const open = max(step(0.3, 0.75, alert), i ? half * 0.62 : 0), blink = alert > 0.9 && (seconds * 0.45) % 1 > 0.965 ? 0.1 : 1;
      white.visible = open > 0.08; shut.visible = open <= 0.08;
      white.scale.y = max(0.05, open * blink);
      pupil.position.set(alert > 0.5 ? sin(since * 5) * 0.03 : sin(since * 7) * 0.075, 0, 0);
      pupil.scale.setScalar(1 - roar * 0.3);
      lid.position.y = open * 0.13 - 0.12;
      lid.rotation.z = (i ? 1 : -1) * alert * 0.28;
      const up = open * 0.1 + (i ? half * 0.07 : 0) - roar * 0.05;
      brows[i].position.set((i ? 1 : -1) * 0.44, 0.58 + up, 0.84 - up * 0.9);
      brows[i].rotation.z = (i ? 1 : -1) * (alert * 0.34 - (1 - alert) * 0.12);
    });
    ears.forEach((ear, i) => {
      const twitch = max(0, sin(seconds * 1.3 + i * 2.6) - 0.93) * 14 * sin(seconds * 34);
      ear.rotation.set(-alert * 0.1 + roar * 0.4, 0, (i ? -1 : 1) * (asleep ? 0.22 : -0.08) + (running ? sin(seconds * 30 + i) * 0.35 : twitch * 0.22));
    });
    nose.scale.set(1 + sniff * 0.22, 1 + sniff * 0.3, 1);
    nose.position.y = 0.03 + sniff * 0.05;
    const licking = held && held.t > 0.65 ? held.t - 0.65 : -1, lap = licking >= 0 ? Math.abs(sin(licking * 8.5)) : 0;
    jaw.rotation.x = max(roar * 0.75, licking >= 0 ? 0.42 : 0, calm * (1 - breath) * step(0.5, 0.6, beat) * 0.2);
    tongue.visible = roar > 0.2 || licking >= 0;
    tongue.scale.z = 0.7 + lap * 1.1;
    tongue.rotation.x = licking >= 0 ? -0.75 - sin(licking * 17) * 0.4 : roar * sin(seconds * 40) * 0.12;
    const size = asleep ? 0.05 + 0.33 * step(0.45, 0.98, beat) * (running ? 0.4 : 1) : 0;
    bubble.visible = size > 0.06;
    bubble.scale.set(size, size * (1 + sin(seconds * 9) * 0.03), size);
    steam.forEach((puff, i) => {
      const t = ((seconds / 3.6 + i / 24) % 1 - 0.5) / 0.4, on = t > 0 && t < 1;
      puff.visible = on;
      if (!on) return;
      const s2 = i % 2 ? 1 : -1;
      puff.position.set(face[0] + s2 * (0.14 + t * 0.35) + sin(gaze) * 1.5, face[1] - 0.05 + t * 0.35, face[2] + 1.55 + t * (0.7 + i * 0.07));
      puff.scale.setScalar(0.07 + t * 0.2);
      (puff.material as MeshBasicMaterial).opacity = 0.1 * (1 - t) * min(1, t * 3);
    });
    arms.forEach(({ upper, paw }, i) => {
      const side = i ? 1 : -1, bag = s.pockets.find((b) => b.paw === i && w.clock - b.flight < LICK.fly + 0.45), t = bag ? w.clock - bag.flight : 0;
      reach[i] = to(reach[i], bag ? 1 : 0, 22, 5);
      const scratch = asleep && i === 0 ? step(0.86, 0.9, sin(seconds * 0.42)) : 0;
      let at: Vec3 = mix([side * 0.98, 0.3, 2.75], [side * 1.75, 0.32, 1.9], alert), turn = side * (0.12 + alert * 0.2), tip = 0;
      if (scratch) { at = mix(at, [-1.35, 1.5 + sin(seconds * 23) * 0.12, 2.2], scratch); tip = -1.2 * scratch; }
      if (bag) {
        const away = step(LICK.fly - 0.18, LICK.fly + 0.12, t), hold = step(0, LICK.up, t);
        const here: Vec3 = mix([bag.fromX, 0.9, bag.fromZ - z - 0.35], [side * 1.25, 2.2, -3.5 - z - 0.3], hold);
        at = mix(at, mix(here, [side * 2.4, 3.4, 4.6], away), reach[i]);
        turn = side * -0.3 * hold; tip = -0.5 - away * 0.9;
      }
      paw.position.set(...at);
      paw.rotation.set(tip, turn, 0, 'YXZ');
      const shoulder: Vec3 = [side * 1.45, 1.05 + alert * 0.75, 0.55];
      lay(upper, shoulder, [at[0] - sin(turn) * 0.3, at[1] + (tip ? -0.05 : 0.06), at[2] - 0.35]);
    });
  };
  return { root, pose };
}
