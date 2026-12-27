import { CanvasTexture, CircleGeometry, Color, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Shape as Outline, ShapeGeometry, SphereGeometry, Vector3, type PerspectiveCamera } from 'three';
import type { LitScene, Mood } from '../../render/light';
import { IRON, METAL, WOOD_X } from '../../render/patterns';
import { Particles, Shape, look } from '../../render/particles';
import type { Actor } from '../../render/stage';
import { swaying } from '../../settings';
import { Emote } from '../../sim/emotes';
import type { Anchors, Props } from '../game';
import { WINDOW, PORTS, hull } from './hull';
import { BRASS, INK, OAK, PIPES, bulb, captain, flotsam, knob, loose, ring, rod, slab, wheel } from './parts';
import { BOW, HELM, PIPES as FIRST, REEFS, SCOPE, STERN, ahead, docked, nearby, pipeSide, stations, strain, voyage, waterline, type Event, type World } from './rules';
import { EYE, LANE, outside, squid } from './sea';
import { flood } from './water';

export const mood: Mood = {
  zenith: false, sun: ['#ffe2b4', 0.55], direction: [-2, 7, 3], sky: ['#c9b48c', '#3d5650', 0.62],
  fog: ['#4d5a50', 0.004], exposure: 1.22, lamps: [15, 1.35, 6], glow: 0.95, saturation: 1.08, contrast: 1.05, skin: [0.92, 0.97, 1.02],
};
const DEEP = new Color('#4d5a50'), MURK = new Color('#1b7484'), GRAVE = new Color('#0d5563'), SKY = new Color('#a5d6e4');
const HAZE = new Color('#c9b98d'), AIR = new Color('#c9b48c'), BLUE = new Color('#6fd3d6');
const GLASS = new Color('#2f97a0'), DAWN = new Color('#ffe7bd'), WARM = new Color('#ffbd73'), OFF = new Color('#3a2c24'), RED = new Color('#ff3a24');

const DROPS = look(Shape.drop, '#bfeee6', { life: [0.55, 0.95], size: [0.014, 0.034], gravity: 9, stretch: 0.4, lit: 0.7, glow: 0.25 });
const SPRAY = look(Shape.puff, '#cfeee6', { alpha: 0.3, life: [0.35, 0.7], size: [0.1, 0.2], grow: 3, drag: 1.8, gravity: 3, lit: 0.7, glow: 0.15 });
const STEAM = look(Shape.puff, '#f1e6d2', { alpha: 0.4, life: [0.5, 1], size: [0.08, 0.14], grow: 4, drag: 2.4, gravity: -1.2 });
const SPARKS = look(Shape.line, '#ffd27a', { bright: 1.5, life: [0.25, 0.6], size: [0.014, 0.028], drag: 2, gravity: 7, stretch: 0.5, glow: 1, lit: 0 });
const BUBBLES = look(Shape.glow, '#a8efe6', { alpha: 0.5, life: [1.2, 2.4], size: [0.04, 0.11], grow: 1.5, gravity: -0.9, drag: 0.8, lit: 0.2, glow: 0.35 });
const PAPER = ['#e8503a', '#f4bf3a', '#3f96d0', '#6cb552', '#fff1d0'].map((c) => look(Shape.chip, c, { life: [2.6, 4.4], size: [0.045, 0.075], gravity: 1.5, drag: 1.5, spin: 6, lit: 0.8, glow: 0.3 }));
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export interface Boat {
  draw(w: World, dt: number, seconds: number, me: number, people: Anchors[]): void;
  props(camera: PerspectiveCamera): Props<World>;
  event(e: Event): void;
  /** Tilt the view, or put an eye to the scope. Before the names are placed. */
  aim(): void;
  /** How high somebody floats. */
  lift(x: number, z: number): number;
}

function cracks() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#eafff8';
  for (let i = 0; i < 11; i++) {
    let a = i * 0.571 + (i * 7 % 5) * 0.09, x = 128, y = 128;
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 5; j++) { a += (((i * 13 + j * 29) % 7) - 3) * 0.12; x += Math.cos(a) * 23; y += Math.sin(a) * 23; g.lineTo(x, y); }
    g.stroke();
    if (i % 2) { g.lineWidth = 1.7; g.beginPath(); g.arc(128, 128, 22 + i * 6, a, a + 0.75); g.stroke(); }
  }
  return new CanvasTexture(c);
}

export function build(scene: LitScene, signal: AbortSignal): Boat {
  const world = new Group(), sway = swaying() ? 1 : 0.3;
  scene.add(world);
  scene.background = DEEP.clone();
  hull(world);
  const sea = outside(world), beast = squid(world), water = flood(), dots = new Particles();
  dots.lamps = scene.lights;
  world.add(water.mesh, dots.mesh);
  dots.mesh.renderOrder = 5;

  const seaGlass = new MeshBasicMaterial({ color: GLASS });
  for (const [s, z] of PORTS) {
    const pane = new Mesh(new CircleGeometry(0.4, 24), seaGlass);
    pane.position.set(s * 4.7, 2.1, z);
    pane.rotation.y = -s * Math.PI / 2;
    world.add(pane);
  }
  const pane = new Mesh(new CircleGeometry(WINDOW.r, 40), new MeshBasicMaterial({ color: '#6fd0cc', transparent: true, opacity: 0.09, depthWrite: false }));
  pane.position.set(0, WINDOW.y, BOW + 0.03);
  world.add(pane);
  const broken = [[-0.5, 0.45, 1.3, 0], [0.62, -0.2, 1.5, 2], [-0.2, -0.6, 1.2, 4]].map(([x, y, size, turn]) => {
    const m = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map: cracks(), transparent: true, depthWrite: false, opacity: 0.9 }));
    m.position.set(x, WINDOW.y + y, BOW + 0.06);
    m.rotation.z = turn;
    world.add(m);
    return m;
  });

  // Three arrows to steer by, and round the window a lamp for each bit of the way.
  const arrow = new Outline();
  arrow.moveTo(0, 0.23); arrow.lineTo(0.23, -0.02); arrow.lineTo(0.09, -0.02); arrow.lineTo(0.09, -0.22); arrow.lineTo(-0.09, -0.22); arrow.lineTo(-0.09, -0.02); arrow.lineTo(-0.23, -0.02); arrow.closePath();
  const arrows = [-1, 0, 1].map((turn) => {
    const m = bulb(world, [turn * 0.82, 3.77, BOW + 0.45], 1.12, new ShapeGeometry(arrow));
    m.rotation.set(0.16, 0, -turn * Math.PI / 2);
    return m;
  });
  const way = Array.from({ length: REEFS * 3 }, (_, i) => {
    const a = Math.PI + (i + 0.5) / (REEFS * 3) * Math.PI * 2, r = WINDOW.r + 0.175;
    return bulb(world, [Math.sin(a) * r, WINDOW.y + Math.cos(a) * r, BOW + 0.3], 0.085);
  });

  const helm = loose(world, wheel(0.5, OAK, 8, true), [stations[HELM].x, 1.16, -6.98]);
  const warn = PIPES.map((_, i) => bulb(world, [stations[HELM].x + (i - 1.5) * 0.36, 1.99, -7.5], 0.125));
  const beam = loose(world, [slab(0.12, 0.12, 1.9, OAK, [0, 0, 0], [0, 0, 0], WOOD_X), ...[-1, 1].flatMap((s) => [rod(0.04, 0.9, BRASS, [0.18, 0.04, s * 0.92], [0, 0, Math.PI / 2]), rod(0.03, 0.6, '#c9c3ae', [0, -0.3, s * 0.3])])], [-3.72, 1.56, 4.4]);
  const lever = loose(world, [slab(0.09, 0.8, 0.09, '#d9b25c', [0, 0.4, -0.18]), slab(0.09, 0.8, 0.09, '#d9b25c', [0, 0.4, 0.18]), rod(0.055, 0.6, '#c9402d', [-0.06, 0.8, 0], [Math.PI / 2, 0, 0])], [4.18, 1.05, 4.4]);
  const pilot = bulb(world, [4.1, 2.28, 4.4], 0.13);
  const valves = PIPES.map((color, i) => {
    const g = loose(world, wheel(0.33, color, 5), [pipeSide(i) * 4.02, 1.3, stations[i + FIRST].z]);
    g.rotation.y = -pipeSide(i) * Math.PI / 2;
    return g;
  });
  const dials = PIPES.map((_, i) => {
    const s = pipeSide(i), g = loose(world, [rod(0.21, 0.06, '#efe2bd', [0, 0, 0], [Math.PI / 2, 0, 0]), ring(0.21, 0.035, BRASS, [0, 0, 0.03]), knob(0.03, INK, [0, 0, 0.05]), ...[-2, -1, 0, 1, 2].map((k) => slab(0.018, 0.05, 0.01, k === 2 ? '#d4432f' : INK, [Math.sin(k * 0.55) * 0.15, Math.cos(k * 0.55) * 0.15, 0.035], [0, 0, -k * 0.55]))], [s * 4.18, 2.05, stations[i + FIRST].z]);
    g.rotation.y = -s * Math.PI / 2;
    return loose(g, [slab(0.022, 0.16, 0.012, '#c9402d', [0, 0.06, 0.05])]);
  });

  // Lanterns on hooks. They hang straight down, whatever the boat does.
  const tinted = new MeshBasicMaterial({ color: WARM });
  const lanterns = [[-0.9, -4.5], [1, 0.9], [-0.9, 5.2]].map(([x, z], i) => {
    const g = loose(world, [rod(0.015, 0.7, INK, [0, -0.3, 0]), rod(0.27, 0.16, '#a5432f', [0, -0.62, 0], [0, 0, 0], METAL, 0.09), ring(0.2, 0.02, BRASS, [0, -0.72, 0], [Math.PI / 2, 0, 0], 20), ...[0, 1, 2, 3].map((k) => rod(0.012, 0.3, INK, [Math.sin(k * Math.PI / 2) * 0.17, -0.86, Math.cos(k * Math.PI / 2) * 0.17], [0, 0, 0], IRON)), rod(0.15, 0.04, BRASS, [0, -1.02, 0])], [x, 4.08, z]);
    const glow = new Mesh(new SphereGeometry(0.125, 14, 10), tinted);
    glow.position.y = -0.86;
    g.add(glow);
    water.uniforms.lamps.value[i].set(x, 3.2, z);
    scene.lights[i].position.set(x, 3.05, z);
    scene.lights[i].color.copy(WARM);
    return g;
  });
  const [, , , front, alarm, glint] = scene.lights;
  front.position.set(0, 2.1, BOW + 1.1);
  alarm.position.set(3.2, 2.9, 4.2);
  alarm.color.copy(RED);
  glint?.position.set(stations[HELM].x, 2, -6.7);

  const things = flotsam.map(({ at, up, parts }, i) => ({ g: loose(world, parts(), at), at, up, vx: 0, vz: 0, spin: i }));
  const hat = loose(world, captain());
  hat.scale.setScalar(1.12);
  const bowls = Array.from({ length: 8 }, (_, i) => {
    const g = loose(world, [ring(0.21, 0.035, BRASS, [0, -0.32, 0], [Math.PI / 2, 0, 0], 24), knob(0.07, ['#ff8a2b', '#ffd23f', '#e8503a'][i % 3], [0.3, 0.1, 0.12], [1.3, 0.8, 0.5], 0.05), rod(0.055, 0.08, ['#ff8a2b', '#ffd23f', '#e8503a'][i % 3], [0.2, 0.1, 0.12], [0, 0, -Math.PI / 2], 0.05, 0.005, 5)]);
    const glass = new Mesh(new SphereGeometry(0.42, 24, 16), new MeshBasicMaterial({ color: '#c8fff4', transparent: true, opacity: 0.1, depthWrite: false }));
    glass.renderOrder = 6;
    g.add(glass);
    g.visible = false;
    return g;
  });
  signal.addEventListener('abort', () => { for (const k of ['gasket', 'call', 'wet']) delete document.body.dataset[k]; }, { once: true });

  let camera: PerspectiveCamera | undefined, current: World | undefined, viewer = 0, shown: World['state'] | undefined;
  let dodge = 0, roll = 0, rolling = 0, pitch = 0, pitching = 0, lane = 0, level = 0, rough = 0, shake = 0, spying = false, clapped = 0, bob = 0, along = 0, dawn = 0;
  const actors: Actor[] = [], tilt = new Quaternion(), spin = new Quaternion(), up = new Vector3(0, 1, 0), pivot = new Vector3(), was: { x: number; z: number }[] = [];
  const [X, Z] = [new Vector3(1, 0, 0), new Vector3(0, 0, 1)];
  const levelAt = (x: number, z: number) => level - (up.x * x + up.z * z) / up.y;

  const burst = (l: ReturnType<typeof look>, n: number, at: [number, number, number], push: [number, number, number], wild: number, floor = -5) => {
    for (let i = 0; i < n; i++) dots.spawn(l, ...at, push[0] + rnd(-wild, wild), push[1] + rnd(-wild, wild) * 0.7, push[2] + rnd(-wild, wild), 1, floor);
  };

  return {
    lift: (x, z) => Math.max(0, levelAt(x, z) - 1.22),
    props(cam) {
      camera = cam;
      return {
        press() {},
        frame(s) {
          current = s?.world;
          viewer = s?.me ?? 0;
          return undefined;
        },
        pose(actor, id) { actors[id] = actor; },
      };
    },
    event(e) {
      const i = e.i ?? 0, s = pipeSide(i), pipe = stations[i % 4 + FIRST];
      if (e.k === 'burst') { burst(DROPS, 40, [s * 3.9, 1.5, pipe.z], [-s * 4, 1.5, 0], 2.4); burst(STEAM, 10, [s * 3.9, 1.6, pipe.z], [-s * 2, 1, 0], 1); shake = Math.max(shake, 0.25); }
      if (e.k === 'sealed' || e.k === 'tight') { burst(SPARKS, 16, [s * 3.9, 1.3, pipe.z], [-s * 1.2, 1.4, 0], 1.8); burst(STEAM, 7, [s * 3.9, 1.5, pipe.z], [-s, 1, 0], 0.6); }
      if (e.k === 'dark' || e.k === 'light') burst(SPARKS, 34, [4, 1.5, 4.4], [-1.6, 1.6, 0], 2.6);
      if (e.k === 'crash') { rolling += i > (current?.state.wheel ?? 0) ? 2.1 : -2.1; pitching -= 1.5; shake = 1; rough = 1; burst(DROPS, 60, [0, 1.6, BOW + 0.4], [0, 2, 5], 3); }
      if (e.k === 'pass') rolling += (Math.random() - 0.5) * 0.3;
      if (e.k === 'knock') { beast.root.scale.set(1.25, 0.72, 1); burst(BUBBLES, 14, [spying ? dodge : 0, 1.9, spying ? EYE - 1.6 : BOW - 0.4], [0, 0.4, 0], 0.7); }
      if (e.k === 'stroke') { const l = Math.max(0.05, levelAt(-3, 4.4)); burst(DROPS, 6, [-3.7, 1.4, 4.4], [1, 1.6, 0], 0.9); burst(SPRAY, 3, [-3, l, 4.4], [0, 0.6, 0], 0.5); }
      if (e.k === 'sunk') { shake = 0.8; rough = 1; }
    },
    aim() {
      const w = current, me = w?.players[viewer];
      if (!camera || !w || !me) return;
      spying = nearby(me) === SCOPE && !w.state.fate;
      if (spying) {
        // Lanes stay left, middle and right as they are called. Only right before the rocks the boat swerves into the one it steers for.
        const near = ahead(w, viewer)?.reduce((best, { at }) => Math.min(best, Math.abs(at - along)), 9) ?? 9;
        dodge = lane * LANE * MathUtils.smoothstep(2.6 - near, 0, 1.7) + lane * 0.5;
        camera.position.set(dodge, 1.5 + Math.sin(bob * 0.9) * 0.06, EYE);
        camera.quaternion.setFromAxisAngle(Z, -roll * 1.3);
        camera.fov = camera.aspect < 1 ? 84 : 58;
      } else {
        pivot.set(me.x, 1.2, me.z);
        camera.position.sub(pivot).applyQuaternion(tilt).add(pivot);
        camera.quaternion.premultiply(tilt);
        const [x, y] = [camera.position.x, camera.position.y];
        camera.position.set(MathUtils.clamp(x, -4.3, 4.3), MathUtils.clamp(y, Math.min(3.5, levelAt(x, camera.position.z) + 0.22), 3.62), camera.position.z);
        if (shake > 0.01) camera.position.add(pivot.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(shake * 0.05 * sway));
      }
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
    draw(w, dt, seconds, me, people) {
      const { state: s, clock, players } = w, playing = !!current && players[me], stage = !playing;
      const sunk = s.fate === 'sunk', home = docked(w), lost = sunk && stage;
      if (s !== shown && !clock) { roll = pitch = lane = 0; dawn = 0; along = s.along; }
      shown = s;
      dots.begin(dt);
      bob = seconds;
      dawn += ((home ? 1 : 0) - dawn) * ease(1.6, dt);
      rough += ((sunk ? 0.7 : 0) - rough) * ease(0.8, dt);
      shake *= Math.exp(-4 * dt);
      // A heavy boat on a soft spring.
      const step = Math.min(dt, 0.04), leaning = stage ? 0 : s.wheel * 0.045 + Math.sin(seconds * 0.7) * 0.012;
      const diving = lost ? -0.1 : sunk ? -0.27 : home ? 0.06 : -0.015 - s.water * 0.1 + Math.sin(seconds * 0.5) * 0.01;
      rolling += ((leaning - roll) * 22 - rolling * 2.6) * step;
      pitching += ((diving - pitch) * 18 - pitching * 3) * step;
      roll = MathUtils.clamp(roll + rolling * step, -0.24, 0.24);
      pitch = MathUtils.clamp(pitch + pitching * step, -0.3, 0.2);
      // `tilt` turns what is upright in the world into the boat, which stands still in this picture.
      tilt.setFromAxisAngle(Z, roll * sway).multiply(spin.setFromAxisAngle(X, pitch * sway)).invert();
      up.set(0, 1, 0).applyQuaternion(tilt);
      lane += (s.wheel - lane) * ease(1.5, dt);
      along += (s.along - along) * (Math.abs(s.along - along) > 2 ? 1 : ease(12, dt));
      const goal = lost ? 3.75 : home ? -0.7 : waterline(s.water) + (sunk ? Math.min(1, (clock - s.end) / 2.5) * 0.55 : 0);
      level += (goal - level) * ease(lost ? 6 : 3, dt);

      water.mesh.position.y = level;
      water.mesh.quaternion.copy(tilt);
      water.uniforms.time.value = seconds;
      water.uniforms.rough.value = rough;
      water.uniforms.day.value = dawn;
      const power = s.lamp ? 1 - 0.12 * Math.max(0, Math.sin(seconds * 31) * Math.sin(seconds * 2.3)) : 0;
      const fade = lost ? 0.5 : sunk ? 0.22 : power;
      water.uniforms.lit.value = 0.1 + fade * 0.9;
      const spot = (i: number) => stage ? { x: 99, z: 99 } : players[i] ?? { x: 99, z: 99 };
      for (let i = 0; i < 8; i++) {
        const p = players[i], { x, z } = spot(i);
        water.uniforms.people.value[i].set(p?.here && levelAt(x, z) > 0 ? x : 99, z, p ? Math.min(1, Math.hypot(p.vx, p.vz) / 6) : 0);
      }

      // Light.
      scene.lights.slice(0, 3).forEach((l, i) => { l.intensity = fade * [17, 15, 15][i] * (home ? 0.8 : 1); });
      tinted.color.copy(OFF).lerp(WARM, fade).multiplyScalar(1 + fade * 0.5);
      scene.ambient.intensity = 0.16 + fade * 0.46 + dawn * 0.5 + (lost ? 0.55 : sunk ? 0.3 : 0) + (spying ? 1.1 : 0);
      scene.ambient.color.copy(AIR).lerp(BLUE, lost ? 0.8 : spying ? 0.6 : 0);
      scene.moon.intensity = 0.1 + fade * 0.45 + dawn * 1.7 + (spying ? 1.5 : 0);
      front.color.copy(GLASS).lerp(DAWN, dawn);
      front.intensity = s.squid ? 3 : 12 - dawn * 4;
      seaGlass.color.copy(GLASS).multiplyScalar(0.75 + 0.1 * Math.sin(seconds * 1.3)).lerp(DAWN, dawn);
      const turning = 0.55 + 0.45 * Math.sin(seconds * 8);
      alarm.intensity = lost || home ? 0 : (s.lamp ? Math.max(0, s.water - 0.55) * 30 : 13) * turning;
      pilot.material.color.copy(s.lamp ? new Color('#79d06a') : RED).multiplyScalar(s.lamp ? 1 : 0.4 + turning * 1.3);
      const fog = scene.fog;
      fog.color.copy(lost ? GRAVE : spying ? MURK : DEEP).lerp(HAZE, dawn);
      fog.density = lost ? 0.085 : spying ? s.lamp ? 0.032 : 0.12 : home ? 0.00005 : 0.004;
      (scene.background as Color).copy(fog.color).lerp(SKY, dawn);

      // Telegraph and way.
      const fresh = clock - s.called < 1.6 ? 0.65 + 0.35 * Math.sin(seconds * 22) : 1;
      arrows.forEach((a, i) => a.material.color.set('#ffb43c').multiplyScalar(s.lamp && s.call === i - 1 && !stage ? 1.7 * fresh : 0.13));
      const done = Math.floor(voyage(w) * way.length + 0.001);
      way.forEach((l, i) => l.material.color.set(i < done || home ? '#ffd98a' : '#4a3a2a').multiplyScalar(i < done || home ? 1.35 : i === done && !stage ? 0.8 + turning * 1.6 : 0.8));
      const strained = playing ? strain(w, me) : undefined;
      warn.forEach((l, i) => l.material.color.set(PIPES[i]).multiplyScalar(strained?.pipe === i ? 0.5 + turning * 1.1 : 0.14));
      if (glint) {
        glint.intensity = strained ? turning * 5 : 0;
        if (strained) glint.color.set(PIPES[strained.pipe]);
      }

      // Machines.
      helm.rotation.z += (s.wheel * -1.9 - helm.rotation.z) * ease(7, dt);
      const pumped = clock - s.stroke.at;
      beam.rotation.x += ((pumped < 0.5 ? (s.stroke.by % 2 ? 0.34 : -0.34) * (Math.floor(s.stroke.at * 3) % 2 && !s.stroke.good ? -1 : 1) : 0) - beam.rotation.x) * ease(13, dt);
      lever.rotation.z += ((s.lamp ? 0 : 1.15) - lever.rotation.z) * ease(14, dt);
      valves.forEach((v, i) => {
        if (s.fixing[i] > clock) v.rotation.z -= dt * 11;
        const nervous = s.shaking === i || s.leaks & (1 << i);
        v.position.z = stations[i + FIRST].z + (nervous ? Math.sin(seconds * 61 + i) * 0.022 : 0);
        dials[i].rotation.z = nervous ? -1.15 + Math.sin(seconds * 43) * 0.14 : 0.75 + Math.sin(seconds * 0.8 + i) * 0.1;
        const { x, z } = stations[i + FIRST], side = Math.sign(x), jet = water.uniforms.jets.value[i];
        jet.set(side * 1.6, z, 0);
        if (s.shaking === i && Math.random() < dt * 22) burst(STEAM, 1, [side * 3.95, rnd(1, 2), z], [-side, 0.8, 0], 0.5);
        if (!(s.leaks & (1 << i)) || stage) return;
        const held = s.fixing[i] > clock ? 0.35 : 1, floor = Math.max(-0.02, levelAt(side * 1.6, z));
        jet.z = level > 0.03 ? held : 0;
        for (let n = 110 * dt * held + Math.random(); n >= 1; n--) dots.spawn(DROPS, side * 3.9, 1.5, z + rnd(-0.06, 0.06), -side * rnd(4, 6.2) * (held < 1 ? 0.6 : 1), rnd(0.1, 1.5), rnd(-0.7, 0.7) / held, 1, floor);
        for (let n = 34 * dt * held + Math.random(); n >= 1; n--) dots.spawn(SPRAY, side * rnd(2.6, 3.8), 1.5 + rnd(-0.1, 0.1), z, -side * rnd(3, 5), rnd(0, 0.8), rnd(-0.4, 0.4), 1, floor);
        if (Math.random() < dt * 26) dots.spawn(SPRAY, side * 1.6 + rnd(-0.4, 0.4), floor + 0.05, z + rnd(-0.4, 0.4), rnd(-0.6, 0.6), rnd(0.6, 1.8), rnd(-0.6, 0.6), 1.2, floor);
      });
      lanterns.forEach((g, i) => { g.quaternion.copy(tilt); g.rotation.z += Math.sin(seconds * 1.7 + i) * 0.025; });
      broken.forEach((m, i) => { m.visible = s.bumps > i; });

      // Outside.
      const seen = playing ? ahead(w, me) : undefined;
      sea.under.visible = dawn < 0.5;
      sea.murk.visible = !spying && dawn < 0.5;
      sea.home.visible = dawn > 0.3;
      sea.home.position.y = -2.2 * (1 - dawn) + Math.sin(seconds * 0.8) * 0.06;
      sea.scar.visible = !spying && clock - s.hit < 1.3 && !stage;
      sea.update(along, seconds, spying ? seen : undefined);
      const size = beast.root.scale;
      size.lerp(pivot.set(1, 1, 1), ease(7, dt));
      beast.root.visible = s.squid > 0 || lost;
      if (lost) { beast.root.position.set(Math.sin(seconds * 0.5) * 1.7, 2.1 + Math.sin(seconds * 0.9) * 0.25, -3.1); size.setScalar(1.15); } else if (spying) beast.root.position.set(dodge + Math.sin(seconds) * 0.05, 1.42, EYE - 1.75);
      else beast.root.position.set(Math.sin(seconds * 0.9) * 0.15, WINDOW.y - 0.25, BOW - 0.62);
      beast.root.rotation.z = Math.sin(seconds * 2.1) * 0.09;
      beast.arms.forEach((a, i) => { a.rotation.z = Math.PI - (i * Math.PI / 4 + 0.39) + Math.sin(seconds * 2.7 + i * 0.9) * 0.24; });

      // Loose things: they slide on the floor, float on the water and are kicked aside.
      for (const t of things) {
        const p = t.g.position, here = levelAt(p.x, p.z), afloat = here > t.up * 0.55;
        const slope = afloat ? 0.5 : Math.hypot(up.x, up.z) > 0.09 ? 7 : 0;
        t.vx += (-up.x * slope + (afloat ? Math.sin(seconds * 0.31 + t.spin * 2) * 0.12 : 0)) * dt;
        t.vz += (-up.z * slope + (afloat ? Math.cos(seconds * 0.27 + t.spin) * 0.12 : 0)) * dt;
        if (!stage) for (const q of players) {
          const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
          if (q.here && d < 0.55 && d > 0.01) { t.vx += dx / d * dt * 22; t.vz += dz / d * dt * 22; }
        }
        const slow = Math.exp(-(afloat ? 0.9 : 5) * dt);
        t.vx *= slow; t.vz *= slow;
        p.x += t.vx * dt; p.z += t.vz * dt;
        if (Math.abs(p.x) > 4) { p.x = Math.sign(p.x) * 4; t.vx *= -0.5; }
        if (p.z < BOW + 1 || p.z > STERN - 1.2) { p.z = MathUtils.clamp(p.z, BOW + 1, STERN - 1.2); t.vz *= -0.5; }
        if (stage && Math.abs(p.x) < 2.7 && p.z > -1.5 && !lost) p.x += dt * Math.sign(p.x || 1) * 3;
        const y = afloat ? Math.min(3.6, here - t.up * 0.45) + Math.sin(seconds * 2.2 + t.spin) * 0.03 : 0;
        p.y += (Math.max(0, y) - p.y) * ease(9, dt);
        t.g.rotation.set(afloat ? Math.sin(seconds * 1.7 + t.spin) * 0.16 : 0, t.spin * 1.7 + (afloat ? seconds * 0.12 : 0) + p.x * 0.7, afloat ? Math.sin(seconds * 1.3 + t.spin * 2) * 0.2 : 0);
      }

      // People.
      const skipper = playing && !s.fate ? players.findIndex((p) => p.here && nearby(p) === HELM) : -1;
      hat.visible = skipper >= 0 || (home && stage);
      const wears = people[skipper] ?? people[0];
      if (hat.visible && wears && hat.parent !== wears.head) wears.head.add(hat);
      bowls.forEach((b, i) => {
        b.visible = lost && i < players.length;
        if (b.visible && people[i] && b.parent !== people[i].head) { people[i].head.add(b); b.position.y = -0.22; }
        b.rotation.y = seconds * 1.6 + i;
      });
      actors.forEach((a, i) => {
        const root = a.person?.root, p = players[i];
        if (!root || !p) return;
        if (lost) {
          root.rotateZ(Math.sin(seconds * 0.8 + i * 1.9) * 0.32);
          root.position.y += 0.42 + Math.sin(seconds * 1.1 + i * 2.1) * 0.22;
          if (Math.random() < dt * 5) dots.spawn(BUBBLES, root.position.x, root.position.y + 1.7, root.position.z + 0.2, rnd(-0.1, 0.1), 0.6, 0);
        } else if (playing && level > 0.05) {
          const v = Math.hypot(p.vx, p.vz), here = levelAt(p.x, p.z);
          if (here > 0.04 && v > 2 && Math.random() < dt * v * 4) dots.spawn(Math.random() < 0.5 ? DROPS : SPRAY, p.x + rnd(-0.2, 0.2), here, p.z + rnd(-0.2, 0.2), p.vx * 0.3 + rnd(-0.6, 0.6), rnd(1, 2.3), p.vz * 0.3 + rnd(-0.6, 0.6), 1, here - 0.05);
        }
        was[i] = { x: p.x, z: p.z };
      });
      if (stage && s.fate && seconds > clapped) {
        clapped = seconds + 3.2;
        actors.forEach((a, i) => { if (players[i]?.here) a.act(home ? i % 2 ? Emote.dance : Emote.clap : [Emote.wave, Emote.facepalm, Emote.shiver, Emote.laugh][i % 4], seconds + i * 0.2); });
      }
      if (home && Math.random() < dt * 34) dots.spawn(PAPER[Math.floor(Math.random() * 5)], rnd(-3.4, 3.4), 3.8, rnd(-4, 3.5), rnd(-0.6, 0.6), rnd(-0.6, 0), rnd(-0.6, 0.6), 1, 0);
      if (lost && Math.random() < dt * 9) dots.spawn(BUBBLES, rnd(-4, 4), 0.1, rnd(-6, 2), 0, 0.5, 0, 1.5);

      const flag = document.body.dataset, at = playing && !s.fate ? nearby(players[me]) : -1;
      const where = at === HELM ? 'helm' : at === SCOPE ? s.squid ? 'squid' : 'scope' : 'away';
      if (at < FIRST && at !== 2 && at !== 3 || !playing) { if (flag.gasket !== where) flag.gasket = where; }
      const call = String(at === SCOPE ? s.call ?? '' : at === HELM ? s.wheel : '');
      if (flag.call !== call) flag.call = call;
      dots.end();
    },
  };
}
