import { CircleGeometry, Color, ConeGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, AdditiveBlending, SpotLight, TorusGeometry } from 'three';
import { ball, shape, smooth, solid, tube } from '../../render/kit';
import { GLOW, SMOOTH } from '../../render/patterns';
import { egg, limb, melt, sculpt } from '../../render/sculpt';
import { TORCH, WIDE } from './rules';

const { sin, cos, max, min, abs, exp, acos, PI } = Math;
const NAVY = '#33507f', DARK = '#22324f', SKIN = '#e0a684', BRASS = '#e2b04a', HAIR = '#7a4526';
const dot = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string, worn = SMOOTH) => shape(ball(1, 16), color, worn, { at: [x, y, z], size: [sx, sy, sz] });
const WARM = new Color('#ffd27a'), ANGRY = new Color('#ff7a4a');

/** What the torch reaches, to the centimetre: whoever stands on it is seen. */
function puddle() {
  const half = acos(WIDE), g = new CircleGeometry(TORCH, 40, PI / 2 - half, half * 2).rotateX(PI / 2).scale(1, -1, 1);
  const p = g.attributes.position, c = [];
  for (let i = 0; i < p.count; i++) { const v = i ? 0.75 : 0.4; c.push(v, v, v); }
  g.setAttribute('color', new Float32BufferAttribute(c, 3));
  return g;
}

/** The night shift. Mostly belly and moustache. Feet at y = 0, front towards +z. */
export function guard() {
  const root = new Group(), body = new Group(), head = new Group();
  root.add(body);
  body.add(solid([
    sculpt([{ shape: melt(0.2, egg([0, 0.95, 0.05], [0.56, 0.56, 0.52]), egg([0, 1.35, -0.02], [0.44, 0.34, 0.36])), color: NAVY, worn: SMOOTH, shade: (_x, y) => 0.72 + 0.3 * min(1, max(0, y - 0.4)) }], [-0.8, 0.2, -0.7], [0.8, 1.9, 0.8], 0.07),
    shape(new TorusGeometry(0.545, 0.05, 8, 28), '#241c1c', SMOOTH, { at: [0, 0.8, 0.045], turn: [PI / 2, 0, 0], size: [1, 0.94, 1] }), dot(0, 0.8, 0.57, 0.1, 0.075, 0.03, BRASS),
    ...[0.98, 1.16, 1.34].map((y, i) => dot(0, y, [0.57, 0.53, 0.4][i], 0.035, 0.035, 0.025, BRASS)),
    dot(0.24, 1.36, 0.31, 0.08, 0.09, 0.03, BRASS), ...[-1, 1].map((s) => dot(s * 0.41, 1.5, 0, 0.16, 0.06, 0.15, BRASS)),
    shape(new TorusGeometry(0.1, 0.015, 6, 16), BRASS, SMOOTH, { at: [-0.5, 0.62, 0.2] }), ...[-1, 0, 1].map((i) => dot(-0.52, 0.5, 0.2 + i * 0.05, 0.018, 0.08, 0.018, BRASS)),
  ], smooth));
  head.position.set(0, 1.62, 0.04);
  body.add(head);
  head.add(solid([
    dot(0, 0.2, 0, 0.32, 0.3, 0.3, SKIN), dot(0, 0.17, 0.33, 0.085, 0.08, 0.1, '#d8855f'), ...[-1, 1].map((s) => dot(s * 0.32, 0.19, 0, 0.05, 0.08, 0.06, SKIN)),
    ...[-1, 1].map((s) => dot(s * 0.13, 0.075, 0.29, 0.16, 0.065, 0.08, HAIR).rotateZ(s * -0.18)), ...[-1, 1].map((s) => dot(s * 0.27, 0.08, 0.24, 0.08, 0.035, 0.04, HAIR).rotateZ(s * 0.22)),
    shape(tube(0.36, 0.31, 0.16, 24), DARK, SMOOTH, { at: [0, 0.46, 0] }), dot(0, 0.545, 0, 0.4, 0.07, 0.4, NAVY), dot(0, 0.39, 0.29, 0.28, 0.03, 0.18, '#17181d'), dot(0, 0.48, 0.34, 0.07, 0.07, 0.03, BRASS),
  ], smooth));
  const open = solid([-1, 1].flatMap((s) => [dot(s * 0.115, 0.26, 0.26, 0.062, 0.075, 0.045, '#ffffff'), dot(s * 0.108, 0.255, 0.3, 0.028, 0.036, 0.016, '#1d1714')]), smooth);
  const shut = solid([-1, 1].map((s) => shape(new TorusGeometry(0.06, 0.014, 6, 12, PI), '#4a2f26', SMOOTH, { at: [s * 0.115, 0.27, 0.285], turn: [0, 0, PI] })), smooth);
  head.add(open, shut);
  const legs = [-1, 1].map((s) => {
    const leg = new Group();
    leg.position.set(s * 0.21, 0.55, 0);
    leg.add(solid([shape(tube(0.17, 0.14, 0.42, 12), DARK, SMOOTH, { at: [0, -0.2, 0] }), dot(0, -0.47, 0.07, 0.15, 0.09, 0.23, '#17181d')], smooth));
    root.add(leg);
    return leg;
  });
  const arms = [-1, 1].map((s) => {
    const arm = new Group();
    arm.position.set(s * 0.47, 1.4, 0.02);
    arm.add(solid([sculpt([{ shape: limb([0, 0, 0], [s * -0.03, -0.55, 0], 0.13, 0.1), color: NAVY, worn: SMOOTH }], [-0.25, -0.8, -0.25], [0.25, 0.25, 0.25], 0.06), dot(s * -0.03, -0.63, 0, 0.1, 0.1, 0.1, '#f4efe2')], smooth));
    body.add(arm);
    return arm;
  });
  const torch = new Group();
  torch.position.set(0, 1.02, 0.66);
  torch.add(solid([shape(tube(0.06, 0.06, 0.34, 12), '#23272e', SMOOTH, { turn: [PI / 2, 0, 0] }), shape(tube(0.13, 0.07, 0.14, 16), BRASS, SMOOTH, { at: [0, 0, 0.21], turn: [PI / 2, 0, 0] })], smooth));
  const bulb = solid([shape(tube(0.115, 0.115, 0.02, 16), '#fff3c9', GLOW, { at: [0, 0, 0.29], turn: [PI / 2, 0, 0] })], smooth);
  torch.add(bulb);
  body.add(torch);

  const glow = (opacity: number) => new MeshBasicMaterial({ vertexColors: true, color: WARM, transparent: true, opacity, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: false });
  const pool = new Mesh(puddle(), glow(0.5));
  pool.position.y = 0.045;
  const long = TORCH, wide = Math.tan(acos(WIDE)) * long * 0.92, cone = new ConeGeometry(wide, long, 28, 6, true).translate(0, -long / 2, 0).rotateX(-PI / 2);
  // Bright at the lamp, nothing at the far end.
  const fade = [];
  for (let i = 0; i < cone.attributes.position.count; i++) { const v = max(0, 1 - cone.attributes.position.getZ(i) / long); fade.push(v ** 1.6, v ** 1.6, v ** 1.6); }
  cone.setAttribute('color', new Float32BufferAttribute(fade, 3));
  const beam = new Mesh(cone, glow(0.2));
  beam.position.set(0, 1.02, 0.6); beam.rotation.x = 0.12; beam.scale.y = 0.45;
  const light = new SpotLight('#ffdf9c', 0, 7.5, acos(WIDE), 0.25, 0.9);
  light.position.set(0, 1.5, 0.3); light.target.position.set(0, 0.5, 4);
  root.add(pool, beam, light, light.target);
  for (const o of [pool, beam]) { o.raycast = () => {}; o.renderOrder = 1; }

  let yaw = 0, on = 1, cross = 0;
  return {
    root,
    /** `proud`: somebody has just gone on show. */
    pose(g: { x: number; z: number; yaw: number; asleep: boolean }, alert: boolean, proud: boolean, seconds: number, dt: number) {
      const turn = (g.yaw - yaw) % (PI * 2), near = turn > PI ? turn - PI * 2 : turn < -PI ? turn + PI * 2 : turn;
      yaw += near * (1 - exp(-dt * 20));
      on += ((g.asleep ? 0 : 1) - on) * (1 - exp(-dt * 14));
      cross += ((alert ? 1 : 0) - cross) * (1 - exp(-dt * 12));
      const moved = Math.hypot(g.x - root.position.x, g.z - root.position.z) / max(dt, 0.001), walk = min(1, moved / 1.5), t = seconds * 7.2;
      root.position.set(g.x, 0, g.z);
      root.rotation.y = yaw;
      legs.forEach((leg, i) => { leg.rotation.x = sin(t + i * PI) * 0.55 * walk; });
      body.position.y = abs(cos(t)) * 0.045 * walk + (proud ? abs(sin(seconds * 13)) * 0.12 : 0);
      body.rotation.z = sin(t) * 0.05 * walk;
      // Asleep on his feet: chin down, arms out in front.
      head.rotation.set((1 - on) * (0.42 + sin(seconds * 2.2) * 0.12), 0, (1 - on) * 0.2);
      open.visible = on > 0.5; shut.visible = !open.visible;
      open.scale.y = 1 + cross * 0.12;
      arms.forEach((arm, i) => { const s = i ? 1 : -1; arm.rotation.set(-0.92 - (1 - on) * 0.6 - (proud && i ? 0 : 0), 0, s * -0.42 * on + (1 - on) * s * 0.05); });
      torch.rotation.x = (1 - on) * 0.9; torch.position.y = 1.02 - (1 - on) * 0.2;
      bulb.visible = on > 0.5;
      pool.visible = beam.visible = on > 0.02;
      for (const o of [pool, beam]) o.material.color.copy(WARM).lerp(ANGRY, cross * 0.6);
      pool.material.opacity = 0.62 * on; beam.material.opacity = 0.34 * on;
      light.intensity = 30 * on;
      light.color.copy(WARM).lerp(ANGRY, cross * 0.45);
    },
  };
}
