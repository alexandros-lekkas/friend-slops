/** The last spin: a wheel twice as tall as a person before the pit, everybody still in standing before it, and the room dark round it. */
import * as THREE from 'three';
import type { Wardrobe } from '../../../render/bodies';
import { PLAIN } from '../../../render/quality';
import { scene } from '../games/wheel/scene';
import { MONEY_COLORS, MONEY_SPIN, MONEY_WHEEL, moneyWheelPay } from '../games/wheel/rules';
import { Kit, paint } from '../party/kit';
import { LAST_SPIN } from '../sim/evening';
import { stands, turning } from '../sim/final';
import { MONEY_WHEEL_AT } from '../sim/room';
import type { World } from '../sim/world';
import { Crown } from './crown';
import { BRASS, WALNUT } from './fittings';
import { Human, LOOKS } from './people';
import type { Actor } from './stage';
import type { Tables } from './tables';

const { abs, atan2, cos, exp, hypot, max, min, PI, sin } = Math;
/** Where the wheel stands, how much larger than its sister by the slot machines, and how high its middle is. */
const AT = { x: 0, z: 5.9 }, BIG = 1.62, MIDDLE = 2.68, HUB = 1.92, LAMPS = 24;
/** The winner comes out here. */
const FRONT = { x: 0, z: 8.7 };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

interface One { human: Human; look: number; x: number; z: number; vx: number; vz: number; crown?: Crown; high?: number; cheered?: boolean }
/** What the camera frames: a place, half the height it shows there, how far away it stands, how high, and which part of the picture is free. */
interface Shot { y: number; half: number; z: number; eye: number; far: number; middle: number }

/** Where each of `n` waits. On a wide screen beside the wheel, on a narrow one before its foot. */
function places(n: number, tall: boolean): [x: number, z: number][] {
  if (tall) {
    const front = n < 5 ? n : Math.ceil(n / 2), gap = [0, 0, 1.1, 0.95, 0.76][front];
    return Array.from({ length: n }, (_, i) => i < front ? [(i - (front - 1) / 2) * gap, 9.1] : [(i - front - (n - front - 1) / 2) * 0.9 + (n % 2 ? 0 : 0.38), 8.05]);
  }
  const side: [number, number][] = [[2.3, 7.3], [3.05, 7.45], [3.3, 8], [3.05, 9.5]];
  return Array.from({ length: n }, (_, i) => { const [x, z] = side[i >> 1]; return [i % 2 ? x : -x, z]; });
}

export class Finale {
  private root = new THREE.Group();
  private people = new Map<number, One>();
  private turn: (w: World) => void;
  private lamps: THREE.InstancedMesh;
  private dark: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private beams: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  /** What lights up when it stands. */
  private wedge: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private shot?: Shot;
  private rained = 0;
  private c = new THREE.Color();
  private state = { phase: 'open', since: 0, until: 0, bets: [], result: [0], last: [0] } as unknown as World['tables'][number];

  constructor(parent: THREE.Scene, private weak: boolean, private wardrobe: Wardrobe, private rain: (n: number, x: number, y: number, z: number, force: number) => void) {
    // The same machine, built once more and larger. Its foot is below the floor and a step hides that.
    const machine = new THREE.Group(), k = new Kit();
    const tables = { add(mesh: THREE.Object3D, x = 0, y = 0, z = 0) { mesh.position.set(x, y, z); machine.add(mesh); } } as unknown as Tables;
    const wheel = scene(tables, [0]);
    wheel.still!({ k, stools() {} } as unknown as Parameters<NonNullable<typeof wheel.still>>[0]);
    machine.add(k.build(false));
    this.wedge = machine.children.find((o): o is typeof this.wedge => o instanceof THREE.Mesh && o.geometry instanceof THREE.RingGeometry)!;
    machine.scale.setScalar(BIG);
    machine.position.set(AT.x - MONEY_WHEEL_AT.x * BIG, MIDDLE - HUB * BIG, AT.z - MONEY_WHEEL_AT.z * BIG);
    const world = { tables: [this.state] } as unknown as World;
    this.turn = (w) => { world.clock = w.clock; wheel.frame!(world); };

    const step = new Kit().from(AT.x, 0, AT.z);
    step.box('wood', WALNUT, 5.5, 0.34, 2.9, { y: 0.17, z: 0.1 }, 0.03).box('metal', BRASS, 5.56, 0.05, 2.96, { y: 0.34, z: 0.1 }, 0.02).box('felt', 0x781427, 5.4, 0.02, 2.8, { y: 0.36, z: 0.1 }, 0)
      .box('wood', WALNUT, 6.1, 0.17, 3.5, { y: 0.085, z: 0.1 }, 0.03).box('metal', BRASS, 6.16, 0.04, 3.56, { y: 0.17, z: 0.1 }, 0.015).box('felt', 0x781427, 6, 0.02, 3.4, { y: 0.185, z: 0.1 }, 0);
    this.root.add(machine, step.build(false));

    this.lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.04 * BIG, 10, 7), new THREE.MeshBasicMaterial(), LAMPS);
    for (let i = 0; i < LAMPS; i++) {
      const a = (i + 0.5) / LAMPS * PI * 2 + PI / 2;
      this.lamps.setMatrixAt(i, new THREE.Matrix4().makeTranslation(AT.x + cos(a) * 1.35 * BIG, MIDDLE + sin(a) * 1.35 * BIG, AT.z + 0.142 * BIG));
      this.lamps.setColorAt(i, this.c.set(0));
    }
    this.lamps.frustumCulled = false;
    this.root.add(this.lamps);

    // Night round the wheel: the far side of a shell hides nothing that stands inside it.
    this.dark = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 14), new THREE.MeshBasicMaterial({ color: 0x07030a, transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false, fog: false }));
    this.dark.position.set(AT.x, 1, AT.z + 4.4);
    this.dark.scale.set(1.2, 1, 0.64);
    this.dark.renderOrder = 4;
    const pool = paint(256, 256, (g, w) => {
      const s = g.createRadialGradient(w / 2, w / 2, w * 0.1, w / 2, w / 2, w / 2);
      s.addColorStop(0, '#0000'); s.addColorStop(0.5, '#00000059'); s.addColorStop(1, '#000000d9');
      g.fillStyle = s; g.fillRect(0, 0, w, w);
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(15, 13), new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, fog: false }));
    floor.rotation.x = -PI / 2;
    floor.position.set(AT.x, 0.03, AT.z + 2.6);
    this.root.add(this.dark, floor);

    // Two lamps from the ceiling. They swing while it turns and meet on whoever won.
    if (!PLAIN) for (const side of [-1, 1]) {
      const ray = paint(64, 256, (g, w, h) => {
        const down = g.createLinearGradient(0, 0, 0, h);
        down.addColorStop(0, '#ffe0a8'); down.addColorStop(1, '#000');
        g.fillStyle = down; g.fillRect(0, 0, w, h);
      });
      const shape = new THREE.ConeGeometry(0.95, 6.4, 28, 1, true).translate(0, -3.2, 0);
      const beam = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map: ray, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      beam.position.set(side * 3.9, 5.7, AT.z + 1.9);
      beam.renderOrder = 6;
      this.beams.push(beam);
      this.root.add(beam);
    }
    this.root.visible = false;
    parent.add(this.root);
  }

  /** Builds one of those who may stand here later. False once all of them are there. */
  expect(crew: { id: number; look: number }[]): boolean {
    const next = crew.find((a) => this.people.get(a.id)?.look !== a.look);
    if (next) { this.forget(next.id); this.enter(next.id, next.look); }
    return !!next;
  }
  traverse(f: (o: THREE.Object3D) => void): void { this.root.traverse(f); }
  private enter(id: number, look: number): One {
    const one: One = { human: new Human(LOOKS[look % LOOKS.length], this.weak, this.wardrobe), look, x: 0, z: 0, vx: 0, vz: 0 };
    this.root.add(one.human.root);
    this.people.set(id, one);
    return one;
  }

  /** `sign` hears where to write above each head, and with -99 where the hub is. `free` is how much of the picture above the buttons is mine. */
  frame(dt: number, w: World, crew: Actor[], free: number, camera: THREE.PerspectiveCamera, sign: (id: number, x: number, y: number, far: number) => void): void {
    const fresh = !this.root.visible || !this.shot, still = calm.matches;
    this.root.visible = true;
    const f = w.final!, since = turning(w), turns = since >= 0, done = stands(w), won = since - LAST_SPIN, over = w.phase === 'over';
    const tall = innerWidth < innerHeight, spots = places(crew.length, tall);
    // Never by rank: the purses are settled before the wheel stands, and people changing places would tell.
    crew = [...crew].sort((a, b) => a.id - b.id);

    // --- The wheel ---------------------------------------------------------------------------------------
    const t = this.state;
    t.result = [f.result ?? 0];
    t.phase = done ? 'done' : turns && f.result !== undefined ? 'run' : 'open';
    // It is the same wheel, only heavier: its four seconds take longer.
    t.since = done ? w.clock - (over ? 9 : won) : w.clock - max(0, since) * MONEY_SPIN / LAST_SPIN;
    this.turn(w);
    const prize = this.c.setHex(MONEY_COLORS[MONEY_WHEEL[f.result ?? 0]]).clone();
    this.wedge.material.color.copy(prize).multiplyScalar(2.4);
    for (let i = 0; i < LAMPS; i++) {
      // Round and round while they choose, faster while it turns, all together when it stands.
      const chase = 0.5 + 0.5 * cos((i / LAMPS * 3 - w.clock * (turns ? 1.5 : 0.35)) * PI * 2), light = done ? 0.75 + 0.45 * cos(w.clock * 9 + (i % 2) * PI) : 0.28 + 1.3 * chase ** 3;
      this.lamps.setColorAt(i, this.c.setHex(0xffc56e).lerp(prize.clone().multiplyScalar(2.2), done ? 0.35 : 0).multiplyScalar(light));
    }
    this.lamps.instanceColor!.needsUpdate = true;
    const night = PLAIN ? 0.8 : turns && !done ? 0.9 : 0.8;
    this.dark.material.opacity += (night - this.dark.material.opacity) * (fresh || still ? 1 : 1 - exp(-3 * dt));
    this.beams.forEach((beam, i) => {
      const k = i ? 1 : -1, swing = turns && !done ? sin(w.clock * 1.7 + i * 2) * 0.35 : 0, to = done ? FRONT.x : k * 0.9 + swing;
      const dx = to - beam.position.x, dz = (done ? FRONT.z : AT.z + 1.2) - beam.position.z;
      beam.rotation.set(-atan2(dz, 5.7), 0, atan2(dx, 5.7), 'ZXY');
      beam.material.opacity = done ? 0.12 : 0.06;
    });

    // --- The people --------------------------------------------------------------------------------------
    for (const id of [...this.people.keys()]) if (!crew.some((a) => a.id === id && a.look === this.people.get(id)!.look)) this.forget(id);
    const winners = done ? crew.filter((a) => a.crown) : [];
    crew.forEach((a, i) => {
      let one = this.people.get(a.id), [x, z] = spots[i];
      const first = winners.indexOf(a);
      if (first >= 0 && won > 0.35) [x, z] = [FRONT.x + (first - (winners.length - 1) / 2) * 1.05, FRONT.z];
      else if (winners.length && tall && z > 8.5) [x, z] = [x + Math.sign(x || 1) * 0.35, 7.9];
      if (!one || fresh) { one ??= this.enter(a.id, a.look); one.x = x; one.z = z; }
      const dx = x - one.x, dz = z - one.z, far = hypot(dx, dz), go = min(far, (still ? 99 : 3.1) * dt), pace = far > 1e-3 ? go / far : 0;
      one.x += dx * pace; one.z += dz * pace;
      one.vx = still ? 0 : dx * pace / max(dt, 1e-3); one.vz = still ? 0 : dz * pace / max(dt, 1e-3);
      const { human } = one, bet = f.bets[a.id < 200 ? a.id : 199 - a.id], paid = bet && bet.amt > 0 ? moneyWheelPay(bet.pick, f.result ?? 0) > 0 : undefined;
      const wheel = atan2(AT.x - one.x, AT.z + 0.4 - one.z), walks = far > 0.05;
      // To us while they choose, to the wheel while it turns, and to whoever won.
      const yaw = walks ? atan2(dx, dz) : first >= 0 ? 0 : done ? (abs(one.x) < 0.3 ? 0 : -Math.sign(one.x) * 0.45) : turns ? wheel : -Math.sign(one.x) * (tall ? 0.25 : 0.6) * min(1, abs(one.x));
      human.root.position.set(one.x, 0, one.z);
      human.mood = done ? (first >= 0 || paid ? 'glee' : paid === false ? 'sulk' : 'calm') : turns ? 'tense' : 'calm';
      human.gazes = true;
      if (done) human.gaze.set(first >= 0 ? camera.position.x : FRONT.x, first >= 0 ? camera.position.y : 1.5, first >= 0 ? camera.position.z : FRONT.z);
      else human.gaze.set(AT.x, turns ? MIDDLE + 1.8 : 1.9, turns ? AT.z : 13);
      if (done && !one.cheered) { one.cheered = true; if (first < 0 && !over) human.does(paid ? 'cheer' : paid === false ? 'sulk' : 'clap', 0.15 + i * 0.07); }
      const looks = turns && !done;
      human.live(dt, { now: w.clock, vx: one.vx, vz: one.vz, yaw, pitch: looks ? -0.42 : 0, tense: looks, hold: walks ? undefined : first >= 0 && won > 0.9 ? 'up' : done && paid === false && first < 0 && won > 1.3 ? 'hide' : undefined });
      if (first >= 0) {
        // It comes down from above and sits askew.
        (one.crown ??= new Crown()).wear(human);
        const down = over || still ? 1 : min(1, max(0, (won - 1) / 0.45));
        one.crown.mesh.visible = down > 0;
        if (one.crown.mesh.parent) { one.high ??= one.crown.mesh.position.y; one.crown.mesh.position.y = one.high + 1.5 * (1 - down * down); }
      }
    });
    // Coins, once the crown is on.
    if (winners.length && won > 1.15 && won < 4.2 && (this.rained -= dt) < 0) {
      this.rained = 0.07;
      this.rain(this.weak ? 4 : 9, FRONT.x + (Math.random() - 0.5) * 3.4, 4.9, FRONT.z - 0.9 + Math.random() * 1.3, 0.9);
    }

    // --- The camera --------------------------------------------------------------------------------------
    const aspect = innerWidth / innerHeight;
    // The rim is 2.4 wide to each side: at least that much has to fit while they choose.
    let to: Shot;
    if (winners.length && won > 0.3) to = { y: 1.45, half: max(1.5, 1.25 * max(1, winners.length * 0.6) / aspect), z: FRONT.z, eye: 1.45, far: tall ? 5.2 : 4.4, middle: over ? (tall ? 0.29 : 0.27) : 0.5 };
    else if (turns && !tall) to = { y: MIDDLE + 0.12, half: 2.62, z: AT.z + 0.2, eye: 1.7, far: 5.1, middle: 0.5 };
    // Upright only half the wheel fits, so that is the half with the pointer.
    else if (turns) to = { y: MIDDLE + 0.7, half: 1.85 / aspect, z: AT.z + 0.2, eye: 1.9, far: 8.3, middle: 0.47 };
    else to = { y: tall ? 2.5 : 2.7, half: max(tall ? 0 : 2.85 / free, 2.5 / aspect), z: AT.z + 0.2, eye: 1.95, far: 8.3, middle: free / 2 + 0.012 };
    // The last pegs, seen from near by.
    const near = turns && !done && !still ? min(1, max(0, (since - LAST_SPIN * 0.62) / (LAST_SPIN * 0.3))) : done && won <= 0.3 ? 1 : 0;
    if (near) { const e = near * near * (3 - 2 * near); to.y += (tall ? 0.85 : 1.15) * e; to.half *= 1 - (tall ? 0.42 : 0.5) * e; }
    if (over && winners.length) to.half = max(to.half * (tall ? 1.45 : 1.75), 1.15 / aspect);
    const s = this.shot ??= { ...to }, quick = fresh || still ? 1 : 1 - exp(-(done && won > 0.3 ? 4.5 : turns ? 3.2 : 5) * dt);
    for (const key of Object.keys(to) as (keyof Shot)[]) s[key] += (to[key] - s[key]) * quick;
    camera.position.set(AT.x, s.eye, s.z + s.far);
    camera.rotation.set(0, 0, 0);
    const lens = s.half / s.far;
    camera.fov = 2 * Math.atan(lens) * 180 / PI;
    // The eye stays level and the picture is shifted, so the wheel stays round.
    const shift = (0.5 - s.middle) - (s.y - s.eye) / s.far / lens / 2;
    camera.setViewOffset(innerWidth, innerHeight, 0, shift * innerHeight, innerWidth, innerHeight);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const at = new THREE.Vector3(), tell = (id: number, x: number, y: number, z: number) => { at.set(x, y, z).project(camera); sign(id, (at.x + 1) / 2 * innerWidth, (1 - at.y) / 2 * innerHeight, camera.position.z - z); };
    // On a narrow screen the front row has its purses at its feet, so nothing hides the wheel.
    for (const [id, one] of this.people) tell(id, one.x, tall && !turns && one.z > 8.5 ? -0.52 : one.crown ? 2.5 : 2.02, one.z);
    tell(-99, AT.x, MIDDLE, AT.z + 0.36);
  }

  private forget(id: number): void {
    const one = this.people.get(id);
    one?.crown?.wear();
    one?.human.root.removeFromParent();
    one?.human.dispose();
    this.people.delete(id);
  }
  hide(): void {
    if (!this.root.visible) return;
    this.root.visible = false;
    this.shot = undefined;
    this.dark.material.opacity = 0;
    this.clear();
  }
  clear(): void { for (const id of [...this.people.keys()]) this.forget(id); }
}
