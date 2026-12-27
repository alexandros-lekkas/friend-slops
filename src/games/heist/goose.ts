import { Group, MeshStandardMaterial, type Material } from 'three';
import { ball, shape, smooth, solid, tube } from '../../render/kit';
import { SMOOTH } from '../../render/patterns';
import { egg, limb, melt, mirror, sculpt } from '../../render/sculpt';
import { rimmed } from '../../render/surface';

export const GOLD = '#f9c02f';
/** Polished, and a little light of its own, so it is the first thing one sees. */
export const gilt = rimmed(new MeshStandardMaterial({ vertexColors: true, roughness: 0.27, metalness: 0.42, emissive: '#7a5200', emissiveIntensity: 0.55 }), 0.4, { color: '#ffe9b0' });
const { sin, max, min, abs, exp, PI } = Math;
const dot = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string) => shape(ball(1, 16), color, SMOOTH, { at: [x, y, z], size: [sx, sy, sz] });
/** What stands still of any goose here: a pear with a tail. Feet at y = 0, front towards +z. */
export const plump = (color: string, cell = 0.055) => sculpt([{
  shape: melt(0.2, egg([0, 0.62, -0.08], [0.42, 0.36, 0.55]), egg([0, 0.68, 0.26], [0.34, 0.34, 0.31]), limb([0, 0.72, -0.45], [0, 0.98, -0.86], 0.2, 0.05), mirror(limb([0.1, 0.72, -0.5], [0.2, 0.92, -0.78], 0.12, 0.04))),
  color, worn: SMOOTH, shade: (_x, y) => 0.7 + 0.32 * max(0, min(1, (y - 0.3) / 0.6)),
}], [-0.6, 0.1, -1.05], [0.6, 1.2, 0.75], cell);
const feather = (color: string) => sculpt([{ shape: melt(0.05, egg([0, 0, -0.06], [0.075, 0.23, 0.4]), limb([0, -0.05, -0.3], [0, 0.03, -0.62], 0.08, 0.02), limb([0, -0.14, -0.2], [0, -0.1, -0.5], 0.07, 0.02)), color, worn: SMOOTH }], [-0.2, -0.4, -0.8], [0.2, 0.4, 0.5], 0.05);

const BONES = 6;
export interface Mind {
  /** Where to look, about its own middle: to the left and up, in radians. */
  turn: number; up: number;
  /** 0 asleep on its cushion, 1 in full cry. */
  honk: number;
  /** Being carried: feet and wings go. */
  wriggle: number;
  /** On its own feet. */
  walk: number;
}

/** The one everybody wants. It knows it. */
export function goose(body: string = GOLD, stuff: Material = gilt) {
  const root = new Group(), torso = new Group(), neck: Group[] = [];
  root.add(torso);
  torso.add(solid([plump(body)], stuff));
  const wings = [-1, 1].map((s) => {
    const wing = new Group();
    wing.position.set(s * 0.39, 0.76, 0.08);
    wing.add(solid([feather(body)], stuff));
    torso.add(wing);
    return wing;
  });
  let on: Group = torso;
  for (let i = 0; i < BONES; i++) {
    const bone = new Group(), r = 0.185 - i * 0.013;
    bone.position.set(0, i ? 0.125 : 0.86, i ? 0 : 0.34);
    bone.add(solid([dot(0, 0.05, 0, r, r * 1.75, r, body)], stuff));
    on.add(bone);
    neck.push(on = bone);
  }
  const head = new Group(), jaw = new Group();
  head.position.set(0, 0.17, 0.05);
  on.add(head);
  head.add(solid([dot(0, 0, 0, 0.225, 0.215, 0.255, body)], stuff), jaw);
  head.add(solid([dot(0, -0.015, 0.36, 0.1, 0.05, 0.25, '#e8661a'), dot(0, 0.045, 0.23, 0.085, 0.08, 0.13, '#e8661a')], smooth));
  jaw.position.set(0, -0.05, 0.13);
  jaw.add(solid([dot(0, -0.014, 0.2, 0.08, 0.032, 0.21, '#c9500f'), dot(0, 0.008, 0.18, 0.05, 0.018, 0.14, '#a51f33')], smooth));
  const eyes = [-1, 1].map((s) => {
    const eye = new Group(), pupil = new Group(), lid = new Group();
    eye.position.set(s * 0.12, 0.085, 0.175);
    eye.rotation.y = s * 0.36;
    eye.add(solid([dot(0, 0, 0, 0.098, 0.115, 0.062, '#fffaf0')], smooth), pupil, lid);
    pupil.add(solid([dot(0, 0, 0.052, 0.05, 0.064, 0.02, '#241712'), dot(-0.016, 0.024, 0.069, 0.015, 0.017, 0.008, '#ffffff')], smooth));
    lid.position.y = 0.085;
    lid.add(solid([dot(0, 0.02, 0.035, 0.105, 0.024, 0.045, '#8a4a10')], smooth));
    head.add(eye);
    return { pupil, lid, s };
  });
  const legs = [-1, 1].map((s) => {
    const leg = new Group();
    leg.position.set(s * 0.17, 0.36, -0.02);
    leg.add(solid([shape(tube(0.04, 0.035, 0.34, 8), '#ef7a24', SMOOTH, { at: [0, -0.17, 0] }), dot(0, -0.335, 0.09, 0.12, 0.028, 0.16, '#ef7a24')], smooth));
    torso.add(leg);
    return leg;
  });
  let turn = 0, up = 0, cry = 0;
  return {
    root, head,
    pose(m: Mind, seconds: number, dt: number) {
      const ease = 1 - exp(-dt * 9);
      turn += (max(-2.3, min(2.3, m.turn)) - turn) * ease;
      up += (max(-0.5, min(0.7, m.up)) - up) * ease;
      cry += (m.honk - cry) * (1 - exp(-dt * 22));
      const w = m.wriggle, t = seconds;
      torso.rotation.set(-cry * 0.16 + sin(t * 9.1) * 0.09 * w, sin(t * 6.3) * 0.16 * w, sin(t * 11) * 0.13 * w + sin(t * 9) * 0.12 * m.walk);
      torso.position.y = abs(sin(t * 9)) * 0.05 * m.walk;
      const breathe = 1 + sin(t * 2.1) * 0.012 + cry * 0.05;
      torso.scale.set(breathe, 1 + cry * 0.05, breathe);
      neck.forEach((bone, i) => {
        // An S that straightens for a cry.
        const s = [0.34, 0.12, -0.14, -0.24, -0.16, 0.06][i];
        bone.rotation.set(s * (1 - cry * 0.7) - up * 0.1 + sin(t * 7 + i) * 0.09 * w, turn / BONES, sin(t * 5.2 + i * 0.6) * 0.1 * w);
        bone.scale.y = 1;
        if (i) bone.position.y = 0.125 + cry * 0.045;
      });
      head.rotation.set(0.02 - up * 0.45 - cry * 0.5, turn * 0.12, sin(t * 0.9) * 0.05 + sin(t * 8) * 0.12 * w);
      jaw.rotation.x = cry * 0.75;
      const blink = (t * 0.31 + 0.2) % 1 < 0.035 ? 1 : 0;
      for (const { pupil, lid, s } of eyes) {
        pupil.position.set(s * -0.012 + max(-0.02, min(0.02, turn * 0.02)), 0.005 + up * 0.03, 0);
        pupil.scale.setScalar(1 - cry * 0.4);
        // Not amused.
        lid.rotation.z = s * (0.26 + cry * 0.25);
        lid.position.y = 0.088 - blink * 0.085 - (1 - cry) * 0.012;
        lid.scale.y = 1 + blink * 1.4;
      }
      wings.forEach((wing, i) => {
        const s = i ? 1 : -1, flap = max(w * (0.55 + 0.55 * sin(t * 17 + i * 0.6)), cry * (0.9 + 0.3 * sin(t * 40)), m.walk * (0.5 + 0.4 * sin(t * 19)));
        wing.rotation.set(0.12 - flap * 0.3, 0, s * (0.12 + flap * 1.1), 'ZXY');
      });
      legs.forEach((leg, i) => { leg.rotation.x = sin(t * (w ? 15 : 18) + i * PI) * (0.75 * max(w, m.walk)); });
    },
  };
}

/** A goose for the ages, in one piece: marble, bronze, whatever was at hand. */
export function statue(color: string, { headless = false, spread = 0, worn = SMOOTH } = {}) {
  const parts = [plump(color, 0.08)];
  for (let i = 0; i < (headless ? 2 : 6); i++) parts.push(dot(0, 0.9 + i * 0.125, 0.36 + [0, 0.05, 0.07, 0.05, 0.02, 0.02][i], 0.185 - i * 0.012, 0.19 - i * 0.012, 0.185 - i * 0.012, color));
  if (!headless) parts.push(dot(0, 1.67, 0.42, 0.2, 0.19, 0.23, color), dot(0, 1.65, 0.72, 0.1, 0.06, 0.2, color), ...[-1, 1].map((s) => dot(s * 0.15, 1.73, 0.55, 0.06, 0.07, 0.05, color)));
  for (const s of [-1, 1]) {
    parts.push(feather(color).translate(0, 0, 0.1).rotateX(spread * 0.7).rotateZ(s * (0.15 + spread * 1.9)).translate(s * 0.4, 0.78, 0.05));
    if (spread) parts.push(feather(color).scale(1, 1, 1.35).rotateX(spread * 1.1).rotateZ(s * spread * 1.2).translate(s * 0.48, 1.0, -0.12));
    parts.push(shape(tube(0.05, 0.05, 0.36, 8), color, worn, { at: [s * 0.17, 0.18, 0] }), dot(s * 0.17, 0.03, 0.08, 0.13, 0.04, 0.17, color));
  }
  return parts;
}
