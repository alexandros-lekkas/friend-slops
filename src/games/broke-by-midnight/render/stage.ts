import { reducedMotion } from '../../../settings';
/** The place behind the menus: a felt table by the entrance, the crew at its rail, the casino behind them. Buttons lie on the felt (ui/menu.css). */
import * as THREE from 'three';
import type { Wardrobe } from '../../../render/bodies';
import { Kit, paint } from '../party/kit';
import { DISPLAY, nap } from './art';
import { Crown } from './crown';
import { BRASS, WALNUT } from './fittings';
import { Human, LOOKS } from './people';

export interface Actor { id: number; look: number; talks?: boolean; mood?: 'glad' | 'sad'; crown?: boolean }
/** Who stands there. `rail` is how far down the screen the rail lies, 0 to 1. `sign` hears where the top of each head is. */
export interface Cast {
  crew: Actor[]; rail: number;
  /** The one in the middle is me, the others wait half a step behind. */
  choosing: boolean;
  /** The first three stand on steps, the richest on top, and the others at the rail beside them. */
  podium?: boolean;
  sign?(id: number, x: number, y: number): void;
  /** The last spin has a stage of its own (finale.ts). */
  last?: { free: number; sign(id: number, x: number, y: number, far: number): void };
}

/** The rail: how high, and how far from the eye. Whoever stands at it has both fists on it. */
const HIGH = 0.92, FAR = 2.75, EYE = 1.5, REACH = 0.45, BODY = FAR + REACH;
/** The steps of the podium by rank: to the side, how high, and how far away they all are. */
const STEPS: [x: number, y: number][] = [[0, 1.42], [-0.98, 1.24], [0.98, 1.12]], AWAY = 3.8;


interface One { human: Human; look: number; angle: number; back: number; high: number; top?: number }
interface Spot { angle: number; back: number; high: number }

/** Where each of `n` stands: the turn from the middle, how far behind the rail, and how high. */
function places(n: number, choosing: boolean, tall: boolean): Spot[] {
  if (choosing) { const a = tall ? 0.2 : 0.235, back = tall ? 0.7 : 0.35; return [[0, 0], [-a, back], [a, back]].map(([angle, behind]) => ({ angle, back: behind, high: 0 })); }
  const front = n <= 3 || (!tall && n === 4) ? n : Math.ceil(n / 2), gap = tall ? 0.217 : 0.26;
  // Two rows, the second in the gaps of the first, on a step or nobody would see them.
  const off = n - front === front ? gap / 4 : 0;
  return Array.from({ length: n }, (_, i) => i < front ? { angle: (i - (front - 1) / 2) * gap - off, back: 0, high: 0 } : { angle: (i - front - (n - front - 1) / 2) * gap + off, back: 0.91, high: tall ? 0.67 : 0.49 });
}
/** The same after a night, by rank. */
function ranked(n: number, tall: boolean): Spot[] {
  const beside = tall ? [-0.21, 0.21, 0, -0.42, 0.42] : [-0.48, 0.48, -0.69, 0.69, 0];
  return Array.from({ length: n }, (_, i) => {
    if (i > 2) return { angle: beside[i - 3], back: 0, high: 0 };
    const [x, y] = STEPS[i];
    return { angle: Math.atan2(x, AWAY), back: Math.hypot(x, AWAY) - BODY, high: y + (tall && n > 3 ? LIFT : 0) };
  });
}
/** On a narrow screen the rest stand in front of the steps, so those are higher. */
const LIFT = 0.85;

export class Stage {
  emote(id: number, n: number): void { this.crew.get(id)?.human.play(n); }

  private root = new THREE.Group();
  private crew = new Map<number, One>();
  private lens = 0;
  private rail = 0;
  private eye = EYE;
  private side = 0;
  private steps?: THREE.Group;
  readonly crown = new Crown();

  constructor(scene: THREE.Scene, private weak: boolean, private wardrobe: Wardrobe) {
    // Turned so that the shark's tank is seen between the people.
    this.root.position.set(-0.74, 0, 12.45);

    const k = new Kit();
    // Its own cloth, painted with its light, with a thin line of brass along the rail and the light in the middle.
    const cloth = paint(1024, 1024, (g, w) => {
      const c = w / 2, light = g.createRadialGradient(c, c, 0, c, c, c);
      for (const [at, color] of [[0, '#0b4a39'], [0.5, '#0a4434'], [0.86, '#063226'], [1, '#021a14']] as const) light.addColorStop(at, color);
      g.fillStyle = light;
      g.fillRect(0, 0, w, w);
      g.strokeStyle = '#bd9846';
      for (let i = 0; i < 96; i++) {
        g.save(); g.translate(c, c); g.rotate(i * Math.PI / 48);
        g.fillStyle = i % 4 ? '#b495505c' : '#cda058a8';
        g.beginPath(); g.moveTo(0, -453); g.lineTo(4, -441); g.lineTo(0, i % 4 ? -433 : -415); g.lineTo(-4, -441); g.fill();
        g.restore();
      }
      nap(g, 0.58);
      for (const [r, wide] of [[0.925, 5], [0.908, 2]]) { g.lineWidth = wide; g.beginPath(); g.arc(c, c, c * r, 0, 7); g.stroke(); }
    });
    cloth.anisotropy = 4;
    const top = new THREE.Mesh(new THREE.CircleGeometry(FAR, 72), new THREE.MeshBasicMaterial({ map: cloth, fog: false }));
    top.rotation.x = -Math.PI / 2;
    top.position.y = HIGH - 0.03;
    this.root.add(top);
    const [r, y] = [FAR, HIGH - 0.025];
    k.turned('metal', BRASS, Array.from({ length: 7 }, (_, i): [number, number] => { const a = -0.5 + (i / 6) * (Math.PI + 1); return [r + Math.cos(a) * 0.052, y + Math.sin(a) * 0.04]; }), {}, 72);
    k.turned('wood', WALNUT, [[1.8, 0], [1.9, 0.05], [2.45, 0.72], [FAR + 0.02, 0.86], [FAR + 0.02, HIGH - 0.04]], {}, 72);
    this.root.add(k.build());
    scene.add(this.root);
  }

  /** Three steps of walnut with brass edges, and their numbers in gold. */
  private build(): THREE.Group {
    const k = new Kit(), g = new THREE.Group();
    STEPS.forEach(([x, y], i) => {
      const deep = 0.94, wide = 0.94, z = -AWAY + 0.02;
      k.box('wood', WALNUT, wide, y + 1, deep, { x, y: y / 2 - 0.5, z }, 0.02);
      k.box('metal', BRASS, wide + 0.05, 0.045, deep + 0.05, { x, y: y - 0.02, z }, 0.018);
      k.box('felt', 0x781427, wide - 0.05, 0.012, deep - 0.05, { x, y: y + 0.005, z }, 0);
      const map = paint(256, 256, (c, w) => { c.font = `190px ${DISPLAY}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f6c65a'; c.fillText(String(i + 1), w / 2, w * 0.54); });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map, transparent: true, fog: false }));
      sign.position.set(x, y - 0.24, z + deep / 2 + 0.012);
      g.add(sign);
    });
    g.add(k.build());
    this.root.add(g);
    return g;
  }

  frame(dt: number, { crew, rail, choosing, podium, sign }: Cast, camera: THREE.PerspectiveCamera, mouse: { x: number; y: number }): void {
    const fresh = !this.lens || !this.root.visible;
    this.root.visible = true;
    const tall = innerWidth < innerHeight, spots = (podium ? ranked(crew.length, tall) : places(crew.length, choosing, tall)).slice(0, crew.length);
    this.root.rotation.y = tall ? -0.125 : 0.09;
    if (podium) this.steps ??= this.build();
    if (this.steps) { this.steps.visible = Boolean(podium); this.steps.position.y = tall && crew.length > 3 ? LIFT : 0; }
    // Whoever is wanted under another number stays where they are.
    const spare = [...this.crew.keys()].filter((id) => !crew.some((a) => a.id === id));
    for (const a of crew) if (!this.crew.has(a.id)) {
      const same = spare.findIndex((id) => this.crew.get(id)!.look === a.look);
      if (same >= 0) { const [id] = spare.splice(same, 1); this.crew.set(a.id, this.crew.get(id)!); this.crew.delete(id); }
    }
    for (const id of spare) this.forget(id);

    // How much of the room is seen: enough for everybody, and more on a narrow screen.
    const widest = Math.max(...spots.map((s) => Math.abs(s.angle)), 0), aspect = innerWidth / innerHeight;
    // Look over the rail for a group portrait, so the clock clears the back row.
    const eye = !choosing && !podium && crew.length > 3 ? (tall ? 2.56 : 2) : EYE;
    // Whoever stands highest has to fit between the words and the rail.
    const peak = Math.max(...spots.map((s, i) => { const one = this.crew.get(crew[i].id); return (s.high + (one ? this.top(one) : 1.8) + (crew[i].crown ? 0.14 : 0) - eye) / (BODY + s.back); }));
    const words = podium ? 0.085 : choosing ? (tall ? 0.31 : innerHeight < 520 ? 0.17 : 0.3) : tall ? 0.2 : 0.15;
    const lens = Math.max(tall ? 0.545 : choosing ? 0.3 : 0.465, Math.tan(widest + (tall ? 0.13 : 0.15)) / aspect, (peak + (eye - HIGH) / FAR) / 2 / (rail - words));
    const quick = fresh || reducedMotion() ? 1 : 1 - Math.exp(-5 * dt);
    this.lens += (lens - this.lens) * quick;
    this.eye += (eye - this.eye) * quick;
    this.rail += (rail - this.rail) * quick;
    this.side += ((reducedMotion() ? 0 : mouse.x) * 0.09 - this.side) * (1 - Math.exp(-3 * dt));
    camera.position.copy(this.root.localToWorld(new THREE.Vector3(this.side, this.eye, 0)));
    camera.rotation.set(0, this.root.rotation.y, 0);
    camera.fov = (2 * Math.atan(this.lens) * 180) / Math.PI;
    // The eye stays level and the picture is shifted, so pillars stay upright and the rail lies where the buttons begin.
    const shift = 1 - 2 * this.rail + (this.eye - HIGH) / FAR / this.lens;
    camera.setViewOffset(innerWidth, innerHeight, 0, (shift * innerHeight) / 2, innerWidth, innerHeight);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    const company = crew.map(({ id }, i) => {
      const { angle, back, high } = spots[i], far = BODY + back;
      return { id, x: Math.sin(angle) * far, y: high, z: -Math.cos(angle) * far, yaw: -angle, aim: -angle, tilt: 0,
        speed: 0, status: 'up', hiding: -1, emote: this.crew.get(id)?.human.emote ?? 0 };
    });
    crew.forEach((a, i) => {
      const { angle, back, high } = spots[i];
      let one = this.crew.get(a.id);
      if (one && one.look !== a.look) { this.forget(a.id); one = undefined; }
      // Friends come in from the side.
      one ??= this.add(a, fresh || reducedMotion() ? angle : angle < 0 ? angle - 0.45 : angle + 0.45, back, high);
      const { human } = one, turn = angle - one.angle, pace = reducedMotion() ? 99 : 1.5;
      one.angle += Math.sign(turn) * Math.min(Math.abs(turn), pace * dt);
      one.back += (back - one.back) * quick;
      one.high += (high - one.high) * quick;
      const far = BODY + one.back;
      human.root.position.set(Math.sin(one.angle) * far, one.high, -Math.cos(one.angle) * far);
      if (a.crown) this.crown.wear(human);
      human.gazes = a.mood !== 'sad';
      human.gaze.copy(camera.position);
      human.live(dt, { now: performance.now() / 1000, yaw: -one.angle, talks: Boolean(a.talks), hold: a.mood === 'glad' ? 'up' : a.mood === 'sad' ? 'hide' : high || back > 0.4 ? undefined : 'rail', rail: [HIGH, REACH + one.back] }, a.id, company);
    });
    if (!crew.some((a) => a.crown)) this.crown.wear();
    if (!sign) return;
    this.root.updateMatrixWorld();
    for (const a of crew) {
      // From the size of the body, not where the head is now, so the sign does not bob.
      const one = this.crew.get(a.id)!;
      const p = this.root.localToWorld(one.human.root.position.clone().multiplyScalar((BODY + one.back - (one.back > 0.4 ? 0.2 : 0.3)) / (BODY + one.back)).setY(one.human.root.position.y + this.top(one))).project(camera);
      if (a.crown) p.y += 0.055;
      sign(a.id, ((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight);
    }
  }

  /** The top of the hat, once the body is there. */
  private top(one: One): number {
    if (!one.top) one.human.root.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      one.top = Math.max(one.top ?? 0, o.geometry.boundingBox!.max.y);
    });
    return (one.top ?? 1.75) + 0.03;
  }
  private add(a: Actor, angle: number, back: number, high: number): One {
    const one: One = { human: new Human(LOOKS[a.look % LOOKS.length], this.weak, this.wardrobe), look: a.look, angle, back, high };
    this.root.add(one.human.root);
    this.crew.set(a.id, one);
    return one;
  }
  private forget(id: number): void {
    const one = this.crew.get(id);
    one?.human.root.removeFromParent();
    one?.human.dispose();
    this.crew.delete(id);
  }
  /** The game has the camera now. */
  hide(): void {
    if (!this.root.visible) return;
    this.root.visible = false;
    this.crown.wear();
    for (const id of [...this.crew.keys()]) this.forget(id);
  }
}
