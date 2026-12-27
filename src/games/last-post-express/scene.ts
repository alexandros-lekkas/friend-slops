import { AdditiveBlending, Color, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, Vector3, type PerspectiveCamera, type SkinnedMesh } from 'three';
import type { Anchors } from '../game';
import type { LitScene, Mood } from '../../render/light';
import { ball } from '../../render/kit';
import { look, Particles, Shape } from '../../render/particles';
import { swaying } from '../../settings';
import { night } from './night';
import { post } from './post';
import { curve, END, trolleys, type Train } from './rules';
import { wagon } from './wagon';

export const mood: Mood = {
  sun: ['#9fbcff', 1.9], sky: ['#8fa6d8', '#7d4a34', .72], direction: [-.8, .5, -.3], fog: ['#22335c', .007], air: .12, zenith: '#1c2f5c',
  exposure: 1.42, lamps: [11, 1.5, 6], glow: 1.05, bloom: .55, saturation: 1.12, contrast: 1.04,
};
const { sin, cos, PI, max, min, exp, hypot } = Math;
const SMOKE = look(Shape.puff, '#3a3237', { alpha: .85, life: [.9, 1.9], size: [.3, .55], grow: 3, drag: 2.6, gravity: -.7 });
const FLAME = look(Shape.puff, '#ff8a2c', { alpha: .9, bright: 1.7, life: [.18, .4], size: [.3, .5], grow: 2.6, drag: 3, glow: 1, lit: 0 });
const STAR = look(Shape.burst, '#fff0b8', { bright: 1.7, life: [.2, .26], size: [1.5, 1.8], grow: 1.8, glow: 1, lit: 0 });
const RING = look(Shape.ring, '#ffe0a0', { alpha: .7, life: [.4, .45], size: [.6, .6], grow: 8, glow: .8, lit: 0 });
const SPARK = look(Shape.line, '#ffb545', { bright: 1.5, life: [.3, .7], size: [.02, .04], drag: 2, gravity: 7, stretch: .5, glow: 1, lit: 0 });
const FEATHER = look(Shape.leaf, '#fff8ec', { life: [2.6, 5], size: [.09, .17], gravity: 1.5, drag: 2.7, spin: 3 });
const STEAM = look(Shape.puff, '#efe6dc', { alpha: .5, life: [.4, .8], size: [.07, .13], grow: 3, drag: 2, gravity: -1.6 });
const REEK = look(Shape.puff, '#4a4248', { alpha: .55, life: [.8, 1.6], size: [.07, .12], grow: 3.4, drag: 1, gravity: -1.1 });

/** The world the pictures are drawn from, for whoever is asked between them. */
let now: Train | undefined;
export const anger = (w: Train) => w.state.holder < 0 || !w.state.started ? 0 : max(0, min(1, 1 - (w.state.deadline - w.clock) / min(14, w.state.fuse)));
export const spot = (seat: number) => now?.players[seat] ?? { x: 0, y: 0, z: 0 };

/** Whoever has it holds it as far away as arms go. Whoever is near wants none of it. */
export function arms(w: Train, id: number, time: number, person: { arms(side: number, lift: number, spread: number, bend: number): void }) {
  const s = w.state, p = w.players[id], bang = w.clock - s.burst.at;
  if (s.winner !== -1 && !s.out.includes(id)) return;
  const wild = bang < .9 && s.out.at(-1) === id;
  const h = w.players[s.holder], near = h && h !== p && !s.out.includes(id) ? hypot(p.x - h.x, p.z - h.z) : 9;
  if (id !== s.holder && !wild && near > 2.6) return;
  for (const side of [0, 1]) {
    const o = side ? 1 : -1;
    if (wild) person.arms(side, -2.2 + sin(time * 21 + side * 2) * .8, o * (.8 + sin(time * 17) * .4), -.3);
    else if (id === s.holder) person.arms(side, -2.85 + sin(time * 30 + side) * .04 * anger(w), o * .3, -.12);
    else person.arms(side, -1.75 + sin(time * 15 + side * 2.6 + id) * .28, o * .35, -.55);
  }
}

const M = new Matrix4(), AT = new Vector3(), TO = new Vector3(), Q = new Quaternion(), X = new Vector3(1, 0, 0);
const MAIL = 150;
/** Letters lie about from the start. A bang adds a sackful, and feet send them up again. */
function letters(scene: LitScene) {
  const mesh = new InstancedMesh(new PlaneGeometry(.26, .17), new MeshStandardMaterial({ side: DoubleSide, roughness: .9 }), MAIL);
  const all = Array.from({ length: MAIL }, (_, i) => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, turn: i * 2.4, spin: 0, air: false }));
  mesh.frustumCulled = false; mesh.castShadow = true;
  let next = 0, busy = true;
  const color = new Color();
  all.forEach((l, i) => {
    mesh.setColorAt(i, color.set(['#fff4d8', '#efdcb0', '#fffaf0', '#c9dce0', '#f0b9a0'][i % 5]));
    if (i < 34) Object.assign(l, { x: sin(i * 7.3) * 3.4, y: .012 + i * .0004, z: cos(i * 4.1) * (END - .8) });
  });
  scene.add(mesh);
  return {
    clear() { all.forEach((l, i) => { if (i >= 34) { l.y = -9; l.air = false; } }); next = 34; busy = true; },
    burst(x: number, y: number, z: number, n: number) {
      for (let i = 0; i < n; i++) {
        const l = all[next = (next + 1) % MAIL], a = Math.random() * PI * 2, k = 1 + Math.random() * 5;
        Object.assign(l, { x, y, z, vx: sin(a) * k, vz: cos(a) * k, vy: 1.5 + Math.random() * 5, spin: 4 + Math.random() * 9, air: true });
      }
    },
    frame(dt: number, players: Train['players'], lean: number) {
      for (const p of players) if (p.here && p.y < .3 && hypot(p.vx, p.vz) > 2.5) for (const l of all) {
        if (l.air || l.y < 0 || Math.abs(l.x - p.x) > .3 || Math.abs(l.z - p.z) > .3) continue;
        Object.assign(l, { vx: p.vx * .3 + sin(l.turn) * .8, vz: p.vz * .3 + cos(l.turn) * .8, vy: 1.3 + Math.random(), spin: 5, air: true });
      }
      let moved = busy; busy = false;
      all.forEach((l, i) => {
        if (l.air) {
          const k = exp(-dt * 1.9); l.vx *= k; l.vz *= k; l.vy = max(-1.15, l.vy - 7 * dt);
          l.x += (l.vx + sin(l.turn * 3) * .5) * dt; l.y = min(3.6, l.y + l.vy * dt); l.z += l.vz * dt; l.turn += l.spin * dt * .5;
          if (Math.abs(l.x) > 3.7) l.x = Math.sign(l.x) * 3.7;
          if (Math.abs(l.z) > END - .3) l.z = Math.sign(l.z) * (END - .3);
          if (l.y < .02) { l.y = .012 + i * .0004; l.air = false; }
          moved = true;
        } else if (lean && l.y > 0) { l.x = max(-3.7, min(3.7, l.x + lean * dt * .5)); moved = true; }
        else if (!busy && !moved) return;
        const flat = l.air ? sin(l.turn * 2.3) * .9 : 0;
        Q.setFromAxisAngle(X, -PI / 2 + flat); M.makeRotationY(l.turn).multiply(new Matrix4().makeRotationFromQuaternion(Q)).setPosition(l.x, l.y, l.z);
        mesh.setMatrixAt(i, M);
      });
      if (moved) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Grey with ash from head to foot, whatever was below it. Only the eyes are left. */
const SOOT = new Color(.05, .075, .1), ASH = new Color('#33363d'), blackened = new WeakMap<object, MeshStandardMaterial>();
function blacken(root: Object3D) {
  root.traverse((o) => {
    const mesh = o as SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const worn = mesh.material as MeshStandardMaterial;
    // While somebody makes way they wear a glassy copy of their own.
    if (worn.transparent) { worn.color.copy(SOOT); worn.emissive.copy(ASH); return; }
    let black = blackened.get(worn);
    if (!black) {
      black = worn.clone(); black.defines = { ...worn.defines };
      black.onBeforeCompile = worn.onBeforeCompile; black.customProgramCacheKey = worn.customProgramCacheKey; black.color.copy(SOOT); black.emissive.copy(ASH);
      blackened.set(worn, black);
    }
    mesh.material = black;
  });
}

let eye: PerspectiveCamera | undefined;
/** Only to know the camera, which leans with the train. */
export const props = (_scene: LitScene, camera: PerspectiveCamera) => { eye = camera; return { press() {}, frame: () => undefined, pose() {} }; };

export function carriage(scene: LitScene, signal: AbortSignal) {
  const { swings, slides, carts, lamps } = wagon(scene), way = night(scene), mail = letters(scene);
  const dots = new Particles(); dots.ambient.setRGB(.62, .56, .55); dots.lamps = scene.lights; scene.add(dots.mesh);
  const parcel = post(); let put = false;
  const flash = new Mesh(ball(1, 20), new MeshBasicMaterial({ color: '#ffd98c', transparent: true, blending: AdditiveBlending, depthWrite: false })); flash.visible = false; flash.raycast = () => {};
  signal.addEventListener('abort', () => { parcel.dispose(); now = undefined; eye = undefined; }, { once: true });
  // Names keep off whatever a game puts on the page. This keeps them off its face.
  const face = document.createElement('div'); face.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none'; document.body.append(face);
  signal.addEventListener('abort', () => face.remove(), { once: true });
  const lit = new Color('#ffd09a'), cold = new Color('#bcd0ff'), warm = new Color('#ffb45c'), hot = new Color('#ff5a26');
  const from = new Vector3(), crown = new Vector3();
  let holder = -1, hop = 1, bang = -10, sway = 0, rate = 0, jolt = 0, steam = 0, reek = 0, dark = 0;
  return (w: Train, dt: number, seconds: number, _me: number, people: Anchors[]) => {
    now = w;
    // Not one of the loose things of this place: it must never fade.
    if (!put) { scene.add(parcel.root, flash); put = true; }
    const s = w.state, calm = !swaying(), lean = curve(w.clock, s.turn), age = w.clock - s.burst.at, angry = anger(w);
    const { deep, lamp, every } = way.frame(w.clock, dt, calm);
    if (w.clock < 1 && bang > 0) { bang = -10; mail.clear(); }

    // A spring that every bend and every bang pulls at.
    const rattle = calm ? 0 : sin(seconds * 2.1) * .035 + sin(seconds * 5.3) * .014;
    rate += ((lean * (calm ? .12 : .34) + rattle - sway) * 26 - rate * 3.2) * dt; sway += rate * dt;
    jolt *= exp(-dt * 2.4);
    for (const { hung, long, lag } of swings) hung.rotation.z = (sway * (1.1 / (.6 + long)) + (calm ? 0 : sin(seconds * 13 + lag) * jolt * .35 + sin(seconds * 3 + lag * 2) * .03));
    for (const { bag, x, z, free } of slides) { bag.position.z = z + (sway * 1.6 + sin(seconds * 17 + z) * jolt * .1) * free; bag.rotation.y = sway * free * .8; bag.position.x = x + sway * .1; }
    trolleys(w.clock, s.turn).forEach((t, i) => { const c = carts[i]; c.rotation.y += (t.x - c.position.x) * 1.4; c.rotation.z = -sway * .35; c.position.set(t.x, 0, t.z);
      // For the line-up the camera may stand right behind it.
      c.visible = (w.clock > 0 && s.winner === -1) || !eye || eye.position.distanceTo(c.position) > 3;
    });
    way.outside.rotation.z = calm ? 0 : -sway * .22;
    if (eye && w.clock && !calm) { eye.rotateZ(-sway * .085 + sin(seconds * 11) * .0012); eye.updateMatrixWorld(); }

    dark += (deep - dark) * (1 - exp(-dt * 9));
    scene.moon.intensity = mood.sun[1] * (1 - dark); scene.ambient.intensity = mood.sky[2] * (1 - dark * .55);
    lamps.forEach((z, i) => {
      const l = scene.lights[i], swing = swings[i].hung.rotation.z; l.color.copy(lit); l.position.set(sin(swing) * .9, 3.05, z);
      l.intensity = 17 * (1 - dark * .42) * (1 - (calm ? 0 : jolt * .5 * (.5 + .5 * sin(seconds * 13 + i * 2))));
    });

    // The parcel goes from hand to hand in a short hop.
    const carrier = s.holder >= 0 && s.started && s.winner === -1 ? people[s.holder] : undefined;
    parcel.root.visible = !!carrier?.head.parent;
    if (carrier?.head.parent) {
      carrier.head.updateWorldMatrix(true, false); carrier.head.getWorldPosition(crown); crown.y += .5;
      if (s.holder !== holder) { from.copy(holder < 0 ? AT.set(crown.x, 3.7, crown.z) : parcel.root.position); hop = 0; holder = s.holder; }
      hop = min(1, hop + dt / .24);
      parcel.root.position.lerpVectors(from, crown, hop); parcel.root.position.y += sin(hop * PI) * .35;
      parcel.pose(angry, min(1, 1 - (s.deadline - w.clock) / s.fuse), seconds, calm);
      // It never takes its eyes off you.
      if (eye) { eye.getWorldPosition(TO); parcel.root.rotation.set(0, Math.atan2(TO.x - crown.x, TO.z - crown.z) + (1 - hop) * 5, 0); }
      if (eye) {
        const far = AT.copy(crown).applyMatrix4(eye.matrixWorldInverse).z, tall = far < -.5 ? innerHeight * .5 * eye.projectionMatrix.elements[5] / -far : 0;
        AT.copy(crown).project(eye); face.style.width = `${tall * .7}px`; face.style.height = `${tall * 1.2}px`;
        face.style.transform = `translate(${(AT.x + 1) / 2 * innerWidth - tall * .35}px,${(1 - AT.y) / 2 * innerHeight - tall * .8}px)`; face.hidden = !tall;
      }
      if ((steam -= dt) < 0 && angry > .3) {
        steam = .28 - angry * .2;
        for (const o of [-1, 1]) dots.spawn(STEAM, crown.x + o * .2, crown.y + .3, crown.z, o * (.5 + angry), .6 + angry, 0, .7 + angry * .8);
        if (angry > .6) dots.spawn(SPARK, crown.x, crown.y + .3, crown.z, sin(seconds * 50) * 1.8, 2, cos(seconds * 37) * 1.8);
      }
    } else { holder = -1; face.hidden = true; }
    const glow = scene.lights[4]; glow.color.copy(warm).lerp(hot, angry); glow.position.copy(parcel.root.position); glow.position.y += .15;
    glow.intensity = parcel.root.visible ? 2 + angry * angry * (15 + (calm ? 0 : sin(seconds * (5 + angry * 10)) * 5)) : 0;

    if (s.burst.at > 0 && s.burst.at !== bang && age < 1) {
      bang = s.burst.at; if (!calm) jolt = 1;
      const { x, z } = s.burst, y = 1.6, n = calm ? .4 : 1;
      dots.spawn(STAR, x, y, z); dots.spawn(RING, x, y, z);
      const round = (l: ReturnType<typeof look>, count: number, out: number, up: number, scale = 1, delay = 0) => { for (let i = 0; i < count * n; i++) { const a = Math.random() * PI * 2, k = .25 + Math.random(); dots.spawn(l, x + sin(a) * .2, y, z + cos(a) * .2, sin(a) * out * k, (Math.random() * 1.6 - .4) * up, cos(a) * out * k, scale, .03, delay); } };
      round(FLAME, 16, 5, 3); round(SMOKE, 26, 4.5, 2.4, 1, .05); round(SPARK, 34, 9, 6); round(FEATHER, 75, 6, 5);
      mail.burst(x, y, z, calm ? 12 : 34);
      if (swaying()) rate += 2.4;
    }
    const pop = age >= 0 && age < .22 ? 1 - age / .22 : 0;
    flash.visible = pop > 0; flash.position.set(s.burst.x, 1.6, s.burst.z); flash.scale.setScalar(.4 + (1 - pop) * 1.9); (flash.material as MeshBasicMaterial).opacity = pop * .85;
    // The sixth lamp goes by outside, unless something has just gone off.
    const by = scene.lights[5], blast = age >= 0 && age < .7 ? 1 - age / .7 : 0;
    if (blast) { by.color.copy(warm); by.position.set(s.burst.x, 2, s.burst.z); by.intensity = 90 * blast * blast; }
    else { by.color.copy(dark > .5 ? warm : cold); by.position.set(dark > .5 ? 4.4 : -4.8, 2.3, lamp); by.intensity = calm ? 0 : max(0, cos(lamp / every * PI)) ** 2 * (dark > .5 ? 26 : 12); }

    if ((reek -= dt) < 0) {
      reek = .16;
      for (const id of s.out) { const head = people[id]?.head; if (head?.parent && w.clock - s.burst.at < 14) { head.getWorldPosition(AT); dots.spawn(REEK, AT.x, AT.y + .1, AT.z, 0, .4, 0); } }
    }
    for (const id of s.out) {
      const head = people[id]?.head; if (!head?.parent) continue;
      let root: Object3D = head; while (root.parent && root.parent !== scene) root = root.parent;
      blacken(root);
      // Once over in the air.
      if (id !== s.out.at(-1) || age < 0 || age > .77 || s.winner !== -1 && age > 2) continue;
      const { x, y, z } = root.position; Q.setFromAxisAngle(X, -age / .77 * PI * 2); root.quaternion.multiply(Q);
      AT.set(0, -.8, 0).applyQuaternion(root.quaternion); root.position.set(x + AT.x, y + .8 + AT.y, z + AT.z); root.updateMatrixWorld(true);
    }
    mail.frame(dt, w.players, lean);
    dots.begin(dt); dots.end();
  };
}
