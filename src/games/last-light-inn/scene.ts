/** Everything in the inn that moves, burns or goes out. */
import { AdditiveBlending, type Camera, CanvasTexture, CircleGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Sprite, SpriteMaterial, TorusGeometry, Vector3 } from 'three';
import { ball, box, shape, smooth, solid, surface, tube } from '../../render/kit';
import { CANVAS, IRON, PLANKS, SMOOTH, WATER, WOOD_X, WOOD_Z } from '../../render/patterns';
import { night, type LitScene, type Mood } from '../../render/light';
import type { Anchors } from '../game';
import { ghost } from './ghost';
import { BRASS, house, IRONED, TIMBER, UP } from './house';
import { bodySeen, floorAt, ground, inMirror, lampAt, LAMPS, LENGTH, MIRRORS, SHUT, type World } from './rules';
import './inn.css';

export const midnight: Mood = {
  ...night, direction: [-0.6, 0.85, 0.75], sun: ['#8fb0ff', 1.25], sky: ['#5c7cc4', '#33305a', 0.68], fog: ['#22386b', 0.011],
  lamps: [11, 1.5, 6], exposure: 1.55, air: 0.02, bloom: 0.7, glow: 0.9, saturation: 1.12,
};
const { sin, cos, PI, max, min, exp, abs, hypot, ceil } = Math;
/** The flap at rest, like a drawbridge that is up. */
const UPRIGHT = 2.98;
const ease = (rate: number, dt: number) => 1 - exp(-rate * dt);
/** The world the pictures are drawn from, for `pose`, and when each seat was knocked aside by a door. */
let now: World | undefined, hit: number[] = [];
const dropped = (w: World, id: number) => { const l = w.state.lanterns[id]; return l && !l.held && id !== w.state.ghost ? w.clock - (l.until - 8) : 99; };

/** Straight up into the air at a boo, and round and round from a door. */
export function start(id: number, runner: { y: number; yaw: number }): void {
  if (!now?.state.started) return;
  const t = dropped(now, id), spin = now.clock - (hit[id] ?? -9);
  if (t < 0.55) runner.y += sin(t / 0.55 * PI) * 0.95;
  if (spin >= 0 && spin < 0.6) { runner.yaw += (1 - (1 - spin / 0.6) ** 2) * PI * 2; runner.y += sin(spin / 0.6 * PI) * 0.3; }
}
/** Hands in the air until the fright is over, then they shiver in the dark. */
export function hands(w: World, id: number, time: number, { arms }: { arms(side: number, lift: number, spread: number, bend: number): void }): void {
  const t = dropped(w, id), spin = w.clock - (hit[id] ?? -9);
  for (const side of [0, 1]) {
    const sign = side ? 1 : -1;
    if (t < 1.4) arms(side, -2.7 + sin(time * 24 + side * 2) * 0.35, sign * 0.5, -0.25);
    else if (t < 90) arms(side, -0.95 + sin(time * 40) * 0.05, sign * -0.12, -1.35);
    else if (spin >= 0 && spin < 0.6) arms(side, -0.4, sign * 1.4, -0.1);
  }
}
/** Where something happens, for sparks and dust. */
export const lampSpot = (i: number) => ({ x: LAMPS[i].x, y: LAMPS[i].floor * UP + 1.9, z: LAMPS[i].z });

function handLantern(halo: CanvasTexture) {
  const root = new Group();
  root.add(solid([shape(tube(0.12, 0.15, 0.07), BRASS, SMOOTH, { at: [0, 0.035, 0] }), shape(tube(0.06, 0.14, 0.12), BRASS, SMOOTH, { at: [0, 0.36, 0] }),
    ...[-1, 1].flatMap((s) => [-1, 1].map((t) => shape(box(0.018, 0.27, 0.018), BRASS, SMOOTH, { at: [s * 0.095, 0.19, t * 0.095] }))), shape(new TorusGeometry(0.1, 0.014, 6, 12), BRASS, SMOOTH, { at: [0, 0.48, 0] })], smooth));
  const flame = new Mesh(tube(0.085, 0.095, 0.23), new MeshBasicMaterial({ color: '#ffc873' }));
  flame.position.y = 0.19;
  const shine = gleam(halo, 0.6, 1.25);
  shine.position.y = 0.2;
  root.add(flame, shine);
  return root;
}
/** A street lamp that has been leant on. The glass comes apart from it, as it is dark or lit. */
function lampPost(lean: number) {
  const g = new Group();
  const parts = [shape(tube(0.17, 0.27, 0.16, 8), IRONED, IRON, { at: [0, 0.08, 0] }), shape(tube(0.11, 0.15, 0.14, 8), IRONED, IRON, { at: [0, 0.23, 0] }), shape(tube(0.045, 0.065, 1.2, 8), IRONED, IRON, { at: [0, 0.88, 0] }),
    shape(ball(0.09, 10), BRASS, SMOOTH, { at: [0, 0.95, 0], size: [1, 0.6, 1] }), shape(tube(0.16, 0.05, 0.16, 8), IRONED, IRON, { at: [0, 1.52, 0] }), shape(tube(0.06, 0.36, 0.25, 8), IRONED, IRON, { at: [0, 2.17, 0] }), shape(ball(0.065, 10), BRASS, SMOOTH, { at: [0, 2.35, 0] })];
  for (let i = 0; i < 4; i++) parts.push(shape(box(0.028, 0.48, 0.028), IRONED, IRON, { at: [cos(i * PI / 2 + PI / 4) * 0.25, 1.83, sin(i * PI / 2 + PI / 4) * 0.25], turn: [0, 0, -cos(i * PI / 2 + PI / 4) * 0.12] }));
  g.add(solid(parts, surface));
  g.rotation.z = lean;
  return g;
}
const glowPicture = (stops: [number, string][]) => {
  const c = document.createElement('canvas'), ctx = c.getContext('2d')!;
  c.width = c.height = 128;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
};
/** Where the picture is taken from. Light right before it would be all you see. */
const EYE = new Vector3(), AT = new Vector3();
let camera: Camera | undefined;
function gleam(map: CanvasTexture, strength: number, size: number) {
  const s = new Sprite(new SpriteMaterial({ map, color: '#ff9d3c', transparent: true, blending: AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size);
  s.userData.on = 1;
  s.onBeforeRender = () => {
    s.material.opacity = strength * s.userData.on * max(0, min(1, (EYE.distanceTo(AT.setFromMatrixPosition(s.matrixWorld)) - 1.6) / 3));
  };
  return s;
}
const FLAME = '<svg viewBox="0 0 12 16" aria-hidden="true"><path d="M6 .5C7 4 11 6 11 10.500A5 5 0 0 1 1 10.500C1 8 3 7 3.500 4.500 5 5.500 5.500 3 6 .5z"/></svg>';

export function hotel(scene: LitScene, signal: AbortSignal) {
  const hud = document.createElement('div');
  hud.className = 'inn-hud';
  hud.hidden = true;
  // The house itself, attic on top: one flame for each lamp where it stands.
  hud.innerHTML = `<div class="inn-house">${[2, 1, 0].map((f) => `<p>${[0, 2, 3, 1].map((n) => `<i data-lamp="${f * 4 + n}">${FLAME}</i>`).join('')}</p>`).join('')}</div><time></time>`;
  // The one word a ghost needs. On the page, so that names keep off it.
  const boo = document.createElement('b');
  boo.className = 'inn-boo';
  boo.textContent = 'BOO!';
  boo.hidden = true;
  document.body.append(hud, boo);
  now = undefined;
  hit = [];
  signal.addEventListener('abort', () => { hud.remove(); boo.remove(); now = camera = undefined; }, { once: true });
  const flames = LAMPS.map((_, i) => hud.querySelector(`[data-lamp="${i}"]`)!), rows = [2, 1, 0].map((i) => hud.querySelectorAll('p')[i]), clock = hud.querySelector('time')!;

  const inn = house(scene);
  // Sea, moon and a road of light between them.
  const sea = solid([shape(new PlaneGeometry(260, 260).rotateX(-PI / 2), '#1d3a66', WATER, { at: [0, -1.5, 0] })], surface);
  sea.castShadow = sea.frustumCulled = false;
  sea.onBeforeRender = (_r, _s, c) => { camera = c; EYE.setFromMatrixPosition(c.matrixWorld); };
  const moon = new Mesh(ball(4.2, 28), new MeshBasicMaterial({ color: '#e9efff', fog: false }));
  moon.position.set(-34, 40, -84);
  const halo = glowPicture([[0, '#fff'], [0.25, '#ffffff88'], [1, '#ffffff00']]);
  const ring = new Sprite(new SpriteMaterial({ map: halo, color: '#7f9be0', transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false, fog: false }));
  ring.position.copy(moon.position); ring.scale.setScalar(26);
  const bank = new Group();
  for (let i = 0; i < 12; i++) bank.add(new Mesh(ball(1, 9), new MeshStandardMaterial({ color: i % 2 ? '#2b3f6b' : '#263760', roughness: 1 })));
  bank.children.forEach((m, i) => { m.position.set(-88 + i * 16, -2.5, i % 3 * 9 + (i % 2 ? 78 : -74)); m.scale.set(13, 4 + i * 5 % 6, 7); });
  scene.add(sea, moon, ring, bank);

  const { root } = inn;
  const posts = LAMPS.map((l, i) => {
    const g = lampPost(sin(i * 4.3) * 0.07), y = l.floor * UP;
    g.position.set(l.x, y, l.z);
    g.rotation.y = i * 1.3;
    const glass = new Mesh(tube(0.23, 0.15, 0.44, 8), new MeshBasicMaterial({ color: '#26375c' })), flame = new Mesh(ball(0.1, 10), new MeshBasicMaterial({ color: '#fff3c4' }));
    glass.position.y = 1.83; flame.position.y = 1.8;
    g.add(glass, flame);
    scene.add(g);
    const shine = gleam(halo, 0.62, 2.9);
    shine.position.set(l.x, y + 1.83, l.z);
    const pool = new Mesh(new CircleGeometry(3.6, 40), new MeshBasicMaterial({ map: halo, color: '#ff9a3d', transparent: true, blending: AdditiveBlending, depthWrite: false }));
    pool.rotation.x = -PI / 2;
    pool.position.set(l.x, y + 0.05, l.z);
    root.add(shine, pool);
    return { g, glass: glass.material, flame, shine, pool, on: 0 };
  });

  // The more lamps, the warmer the sky over the roof.
  const sky = new Sprite(new SpriteMaterial({ map: halo, color: '#ff9440', transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false }));
  sky.position.copy(inn.eye);
  root.add(sky);

  // A great oak flap under a hoist beam. Up it is a drawbridge, down it is a problem.
  const flaps = [0, 1, 2].map((f) => {
    const g = new Group(), y = f * UP, z = -f * 12;
    root.add(solid([shape(box(0.26, 0.28, 6.5), TIMBER, WOOD_Z, { at: [0, y + 2.92, z - 0.9] }), shape(box(0.16, 1.5, 0.18), TIMBER, WOOD_Z, { at: [0, y + 2.45, z - 3.4], turn: [0.75, 0, 0] }), shape(ball(0.1, 12), BRASS, SMOOTH, { at: [0, y + 2.92, z + 2.42] })], surface));
    g.position.set(0, y + 2.76, z);
    const paint = ['#a33f3c', '#2f7271', '#725093'][f];
    g.add(solid([shape(box(0.13, 2.66, 4.36), paint, PLANKS, { at: [0, -1.36, 0] }), ...[-0.3, -1.4, -2.5].map((h) => shape(box(0.21, 0.2, 4.4), TIMBER, WOOD_Z, { at: [0, h, 0] })), ...[-2.12, 0, 2.12].map((d) => shape(box(0.21, 2.66, 0.2), TIMBER, WOOD_Z, { at: [0, -1.36, d] })),
      ...[-1, 1].flatMap((s) => [-1, 1].map((d) => shape(new TorusGeometry(0.17, 0.035, 7, 16), BRASS, SMOOTH, { at: [s * 0.15, -1.6, d * 0.7], turn: [0, PI / 2, 0] })))], surface));
    root.add(g);
    return { g, angle: UPRIGHT, speed: 0 };
  });

  const mirrors = MIRRORS.map((m) => {
    const g = new Group(), s = m.x < 0 ? 1 : -1;
    g.position.set(m.x - s * 0.62, m.floor * UP + 0.1, m.z);
    g.rotation.y = s * PI / 2;
    g.add(solid([shape(new TorusGeometry(0.85, 0.12, 10, 32), BRASS, SMOOTH, { at: [0, 1.4, 0], size: [1, 1.42, 1] }), shape(tube(0.86, 0.86, 0.05, 32), '#54709f', SMOOTH, { at: [0, 1.4, -0.02], turn: [PI / 2, 0, 0], size: [1, 1.42, 1] }), ...[-1, 1].map((k) => shape(ball(0.15, 10), BRASS, SMOOTH, { at: [k * 0.3, 2.68, 0] })), shape(ball(0.21, 12), BRASS, SMOOTH, { at: [0, 2.76, 0] }),
      ...[-1, 1].map((k) => shape(box(0.1, 2.3, 0.1), TIMBER, WOOD_Z, { at: [k * 1.08, 1.1, -0.05] })), shape(box(2.4, 0.1, 0.4), TIMBER, WOOD_X, { at: [0, 0, 0] })], smooth));
    root.add(g);
    const guest = ghost();
    guest.root.scale.setScalar(0.92);
    guest.root.position.set(0, 0.42, 0.12);
    guest.root.scale.z = 0.25;
    g.add(guest.root);
    return guest;
  });

  const sheet = ghost();
  root.add(sheet.root);
  const marker = new Group(), arrow = new MeshBasicMaterial({ color: '#ffd27a', fog: false, toneMapped: false });
  const tip = new Mesh(tube(0.2, 0.01, 0.34, 4), arrow), hoop = new Mesh(new TorusGeometry(0.5, 0.035, 6, 32).rotateX(PI / 2), arrow);
  marker.add(tip, hoop);
  root.add(marker);
  const moths = Array.from({ length: 6 }, () => { const m = solid([-1, 1].map((s) => shape(ball(0.035, 6), '#f6e6c0', CANVAS, { at: [s * 0.03, 0, 0], size: [1, 0.15, 0.8] })), smooth); root.add(m); return m; });

  const held: Group[] = [], loose: Group[] = [], dim = new Color('#26375c'), hot = new Color('#ffb648'), blue = new Color('#8fb0ff'), gold = new Color('#ffd27a');
  let dawn = 0, over = 0, was = 0, count = -1, shown = -1;
  return (w: World, dt: number, seconds: number, me: number, people: Anchors[]) => {
    if (w.clock < was) hit = [];
    was = w.clock;
    now = w;
    const s = w.state, spook = w.players[s.ghost], self = w.players[me] ?? w.players[0], haunts = me === s.ghost, playing = s.started && !s.winner;
    over = s.winner ? over + dt : 0;
    const lineup = over > 0.15 && !!spook, here = floorAt(self?.z ?? 0);

    // Lamps, their windows, and the whole inn with them.
    let lit = 0;
    for (const [i, p] of posts.entries()) {
      const on = s.winner === 'friends' || s.lit[i] && s.winner !== 'ghost';
      lit += +on;
      // A flame catches with a leap and goes out at once.
      p.on += ((on ? 1 : 0) - p.on) * ease(on ? 9 : 16, dt);
      const flicker = p.on * (1 + sin(seconds * 9 + i * 2) * 0.03 + sin(seconds * 23 + i) * 0.02);
      p.glass.color.lerpColors(dim, hot, flicker);
      
      p.flame.scale.set(flicker, 1.6 * flicker + sin(seconds * 14 + i) * 0.12, flicker);
      p.shine.userData.on = flicker;
      // One that stands right before the camera steps aside.
      const close = playing && hypot(EYE.x - LAMPS[i].x, EYE.z - LAMPS[i].z) < 1.1 && abs(EYE.y - LAMPS[i].floor * UP - 2) < 1.8;
      for (const part of p.g.children) if (part !== p.flame) part.visible = !close;
      p.shine.scale.setScalar(2.4 + 0.5 * flicker);
      p.pool.material.opacity = 0.34 * flicker;
      p.flame.visible = p.on > 0.05 && !close;
      p.pool.visible = p.shine.visible = p.on > 0.02;
      inn.glass[i].color.lerpColors(inn.dark, inn.warm, flicker);
    }
    const all = lit === LAMPS.length;
    dawn += (lit / 12 - dawn) * ease(3, dt);
    sky.scale.setScalar(12 + dawn * 34);
    sky.material.opacity = dawn * (all ? 0.75 : 0.45);
    inn.beacon.color.lerpColors(inn.dark, inn.warm, min(1, lit / 12 * 0.8 + (all ? 0.2 : 0))).multiplyScalar(all ? 1.6 + sin(seconds * 5) * 0.25 : 1);

    for (const [f, flap] of flaps.entries()) {
      const left = s.doors[f] - w.clock, shut = playing && left > 0, before = flap.angle;
      if (shut) {
        // It falls, hits the stop and shudders.
        flap.speed = min(flap.speed, before > 0.5 ? -9 : 9) - 70 * dt;
        flap.angle += flap.speed * dt;
        if (flap.angle < 0) { flap.angle = 0; flap.speed = abs(flap.speed) > 1.5 ? -flap.speed * 0.22 : 0; }
        if (before > 0.6 && flap.angle <= 0.6 || left > SHUT - 0.05) for (const q of w.players) {
          if (q.id !== s.ghost && q.here && floorAt(q.z) === f && abs(q.x) < 1.6 && abs(q.z + f * 12) < 2.2 && w.clock - (hit[q.id] ?? -9) > 1) hit[q.id] = w.clock;
        }
      } else { flap.speed = 0; flap.angle += (UPRIGHT - flap.angle) * ease(3.5, dt); }
      flap.g.rotation.z = flap.angle;
    }

    // One arrow: where to go now.
    let goal: { x: number; y: number; z: number } | undefined;
    const lantern = s.lanterns[me], near = playing && self ? lampAt(w, me) : -1;
    if (playing && self) {
      if (!haunts && lantern && !lantern.held) goal = { x: lantern.x, y: ground(lantern.z) + 0.75, z: lantern.z };
      else {
        const far = (l: typeof LAMPS[number]) => hypot(l.x - self.x, l.z - self.z) + abs(l.floor - here) * 9;
        const next = LAMPS.filter((_, i) => s.lit[i] === haunts && (haunts || s.smoke[i] <= w.clock)).sort((a, b) => far(a) - far(b))[0];
        if (next) goal = next.floor === here ? { x: next.x, y: next.floor * UP + 2.75, z: next.z }
          : { x: self.x < 0 ? -8.7 : 8.7, y: ground(-(here + min(0, next.floor - here)) * 12 - 6) + 2, z: -(here + min(0, next.floor - here)) * 12 - 6 };
      }
    }
    marker.visible = !!goal;
    if (goal) {
      arrow.color.copy(haunts ? blue : gold);
      marker.position.set(goal.x, goal.y, goal.z);
      tip.position.y = abs(sin(seconds * 3.5)) * 0.22;
      tip.rotation.y = seconds * 1.6;
      hoop.visible = near >= 0;
      hoop.position.y = -2.68;
      hoop.scale.setScalar(1 + sin(seconds * 5) * 0.08);
    }

    const since = w.clock - s.boo;
    sheet.root.visible = s.started && (lineup || !!spook?.here && bodySeen(w, me));
    if (sheet.root.visible && spook) {
      if (lineup) { sheet.root.position.set((s.ghost - (w.players.length - 1) / 2) * 1.35, 0, 0); sheet.root.rotation.y = 0; }
      else { sheet.root.position.set(spook.x, spook.y, spook.z); 
        // A boo is for whoever looks: it shows everybody its face.
        const face = since >= 0 && since < 1.3 ? min(1, since / 0.08) * min(1, (1.3 - since) / 0.2) : 0, turn = Math.atan2(EYE.x - spook.x, EYE.z - spook.z) - spook.yaw;
        sheet.root.rotation.y = spook.yaw + Math.atan2(sin(turn), cos(turn)) * face;
      }
      sheet.pose(dt, seconds, { boo: lineup ? 9 : since, speed: lineup ? 0 : hypot(spook.vx, spook.vz), sad: lineup && s.winner === 'friends', glad: lineup && s.winner === 'ghost' });
    }
    let said = playing && since >= 0 && since < 1.1 && sheet.root.visible && !!camera;
    if (said) {
      AT.set(spook.x, spook.y + 2.2, spook.z).project(camera!);
      said = AT.z < 1 && abs(AT.x) < 1.2;
      const k = min(1, since / 0.1) * (1 + 0.4 * exp(-since * 9)), x = max(90, min(innerWidth - 90, (AT.x + 1) / 2 * innerWidth + min(innerWidth * 0.24, innerHeight * 0.2))), y = max(innerHeight < 450 ? 128 : 172, (1 - AT.y) / 2 * innerHeight);
      boo.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${k}) rotate(${-5 + sin(since * 30) * 6 * exp(-since * 4)}deg)`;
    }
    if (boo.hidden === said) boo.hidden = !said;
    for (const [i, guest] of mirrors.entries()) {
      guest.root.visible = playing && inMirror(w, me, i);
      if (!guest.root.visible) continue;
      guest.root.position.x = max(-0.3, min(0.3, (spook.z - MIRRORS[i].z) * (MIRRORS[i].x < 0 ? -0.14 : 0.14)));
      guest.pose(dt, seconds + 1, { boo: since, speed: hypot(spook.vx, spook.vz) });
    }

    for (const q of w.players) {
      if (!held[q.id]) { held[q.id] = handLantern(halo); loose[q.id] = handLantern(halo); root.add(loose[q.id]); }
      if (people[q.id] && held[q.id].parent !== people[q.id].hand) people[q.id].hand.add(held[q.id]);
      const l = s.lanterns[q.id], t = dropped(w, q.id);
      held[q.id].visible = !!l?.held && q.id !== s.ghost && q.here;
      loose[q.id].visible = playing && t < 90;
      if (!loose[q.id].visible) continue;
      // Up, over and down with a hop.
      const up = t < 0.75 ? 1.1 * (1 - t / 0.75) + sin(t / 0.75 * PI) * 1.5 : t < 1.05 ? sin((t - 0.75) / 0.3 * PI) * 0.25 : 0;
      loose[q.id].position.set(l.x, ground(l.z) + 0.06 + up, l.z);
      loose[q.id].rotation.set(max(0, 0.75 - t) * 11, l.x * 5, 0.5);
    }

    const lights = LAMPS.flatMap((l, i) => posts[i].on > 0.02 ? [{ x: l.x, y: l.floor * UP + 1.95, z: l.z, power: 17 * posts[i].on }] : []);
    if (s.winner !== 'ghost') for (const q of w.players) if (q.here && q.id !== s.ghost && s.lanterns[q.id]?.held) {
      lights.push(lineup || !s.started ? { x: (q.id - (w.players.length - 1) / 2) * 1.35, y: 1, z: 1, power: 5 } : { x: q.x + sin(q.yaw) * 0.4, y: q.y + 1, z: q.z + cos(q.yaw) * 0.4, power: 7 });
    }
    const [mx, mz] = lineup || !self ? [0, 0] : [self.x, self.z];
    lights.sort((a, b) => hypot(a.x - mx, a.z - mz) - hypot(b.x - mx, b.z - mz));
    scene.lights.forEach((l, i) => {
      const at = lights[i];
      l.intensity = at ? at.power * (1 + 0.03 * sin(seconds * 7 + i)) : 0;
      if (at) { l.position.set(at.x, at.y, at.z); l.color.set('#ffab60'); }
    });
    // A ghost sees in the dark. Everybody else has to do without.
    scene.ambient.intensity += ((haunts && playing ? 1.5 : 0.68) - scene.ambient.intensity) * ease(3, dt);
    moths.forEach((m, i) => {
      const at = LAMPS.map((_, n) => n).filter((n) => posts[n].on > 0.5)[i];
      m.visible = at !== undefined && hypot(EYE.x - LAMPS[at].x, EYE.z - LAMPS[at].z) > 2.2;
      if (!m.visible) return;
      const a = seconds * (2.1 + i * 0.3) + i * 2, r = 0.5 + sin(seconds * 1.3 + i) * 0.15;
      m.position.set(LAMPS[at].x + sin(a) * r, LAMPS[at].floor * UP + 1.9 + sin(a * 1.7) * 0.25, LAMPS[at].z + cos(a) * r);
      m.rotation.set(0, a, sin(seconds * 40 + i) * 0.6);
    });

    hud.hidden = !playing;
    if (hud.hidden) return;
    const left = max(0, ceil(LENGTH - w.clock)), full = s.lit.filter(Boolean).length;
    flames.forEach((e, i) => e.classList.toggle('lit', s.lit[i]));
    rows.forEach((e, f) => e.classList.toggle('here', f === here));
    hud.classList.toggle('all', full === 12);
    hud.style.setProperty('--hold', `${min(1, s.hold / 5) * 100}%`);
    if (full !== count) hud.setAttribute('aria-label', `${count = full} of 12 lamps lit`);
    if (left !== shown) { clock.textContent = `${Math.floor((shown = left) / 60)}:${String(left % 60).padStart(2, '0')}`; clock.classList.toggle('late', left <= 20); }
  };
}
