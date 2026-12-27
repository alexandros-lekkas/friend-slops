import * as THREE from 'three';
import { Kit, detail } from '../party/kit';
import type { Body } from '../../party/types';
import type { Bet, Event, World } from '../sim/world';
import { ground, PLACES, SEAT_ANGLES, type Kind } from '../sim/room';
import * as scenes from '../games/scenes';
import type { View } from './view';
import type { CameraSetup } from './framing';
import type { Style } from './people';
import type { Floor } from './furniture';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GRAIN, GRAIN_SIZE } from '../party/kit';
import { evenly, grown, moved, slab, sweep, type Outline } from './joinery';
import { Stools, stool } from './chairs';
import * as prints from './prints';
import { fine } from './fittings';

export interface Scene {
  camera: CameraSetup;
  held?(canvas: HTMLElement, wardrobe: import('../../../render/bodies').Wardrobe): import('../games/roundtable').Held;
  /** A counter display at arm's length, visible only from this seat. */
  counter?(w: World, camera: THREE.PerspectiveCamera): THREE.Group | undefined;
  /** In turns, if it is a lot. */
  still?(floor: Floor): void | Generator<void>;
  rug?(flat: Floor['flat']): void;
  frame?(w: World, viewer?: number): void;
  event?(view: View, e: Event, w: World, me: number, at?: Body): void;
  hide?(pose: Body, eye: THREE.Vector3): boolean;
  staff?: [style: Style, x: number, z: number, yaw: number, y: number];
}

export const CHIP = [0xe6dcc4, 0xb01a2c, 0x23569c, 0x1b7a48, 0x2a2630, 0x6d2f86, 0xe0982a];
const CHIPS = 460, CARDS = 120, MARKS = 12;

export class Tables {
  readonly root = new THREE.Group();
  readonly side = new Kit();
  readonly chairs = new Stools();
  readonly list: Scene[] = [];
  readonly byKind = new Map<Kind, Scene>();
  private chips: THREE.InstancedMesh;
  private chipN = 0;
  private deck: THREE.InstancedMesh;
  private deckN = 0;
  private marks: THREE.InstancedMesh;
  private markN = 0;
  private cell: THREE.InstancedBufferAttribute;

  /** `slowly`: whoever makes it goes through `fill` in their own time. */
  constructor(slowly = false) {
    this.chips = new THREE.InstancedMesh(prints.chip(0.052, 0.018, fine(16, 12)), prints.chipMaterial(), CHIPS);
    this.chips.setColorAt(0, new THREE.Color());
    const card = prints.card();
    this.cell = new THREE.InstancedBufferAttribute(new Float32Array(CARDS * 3), 3);
    card.setAttribute('cell', this.cell);
    this.deck = new THREE.InstancedMesh(card, prints.cardMaterial(), CARDS);
    this.marks = new THREE.InstancedMesh(new THREE.TorusGeometry(0.088, 0.009, 5, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe08a).multiplyScalar(1.8) }), MARKS);
    for (const mesh of [this.chips, this.deck, this.marks]) { mesh.frustumCulled = false; mesh.receiveShadow = true; this.root.add(mesh); }

    this.root.add(this.chairs.root);
    if (!slowly) for (const _ of this.fill());
  }

  /** One kind of table at a time. */
  *fill(): Generator<void> {
    // Build once per kind, even when several machines share the same art.
    const kinds = new Map<Kind, number[]>();
    PLACES.forEach((p, i) => kinds.set(p.kind, [...(kinds.get(p.kind) ?? []), i]));
    for (const [kind, ids] of kinds) {
      // The runners in the horse race, the fish and the small machines are miniature even from a seat.
      const low = detail.low;
      if (['horses', 'shark', 'slots', 'mines', 'wheel'].includes(kind)) detail.low = true;
      const { x, z } = PLACES[ids[0]], height = ground(x, z), first = this.root.children.length;
      const mount = height ? new THREE.Matrix4().makeTranslation(0, height, 0) : undefined;
      this.side.on(mount);
      const scene = scenes[kind](this, ids);
      this.side.on();
      if (mount) {
        const parts = this.root.children.slice(first);
        if (parts.length) {
          const table = new THREE.Group();
          table.position.y = height;
          table.add(...parts);
          this.root.add(table);
        }
      }
      detail.low = low;
      this.list.push(scene);
      this.byKind.set(kind, scene);
      yield;
    }
    // The light bake includes the machines and the stools. Only people need moving shadows here.
    this.root.traverse((part) => { part.castShadow = false; });
    const rugs = new THREE.Mesh(mergeGeometries(this.woven), new THREE.MeshLambertMaterial({ vertexColors: true, map: GRAIN.felt }));
    rugs.receiveShadow = true;
    this.root.add(rugs);
  }

  add(mesh: THREE.Object3D, x = 0, y = 0, z = 0) {
    mesh.position.set(x, y, z);
    this.root.add(mesh);
  }

  /** A flat piece of cloth or inlay, printed with a picture w by d metres large round (cx, cz). */
  cloth(o: Outline, y: number, map: THREE.Texture, w: number, d: number, cx: number, cz: number) {
    const mesh = new THREE.Mesh(slab(o, y, w, d, cx, cz), new THREE.MeshLambertMaterial({ map }));
    mesh.receiveShadow = true;
    this.root.add(mesh);
    return mesh;
  }
  private readonly woven: THREE.BufferGeometry[] = [];
  /** A rug with gold lines, and a band of another colour if there is one. All rugs are one mesh, below the soft shadows at 0.018. */
  rug(o: Outline, x: number, z: number, color: number, band = color) {
    const gilt = 0x9c742f, at = moved(o, x, z);
    const lay = (hex: number, shape: THREE.BufferGeometry) => {
      const g = shape.index ? shape.toNonIndexed() : shape, p = g.attributes.position;
      const c = this.c.setHex(hex), colors = new Float32Array(p.count * 3), uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) { c.toArray(colors, i * 3); uv[i * 2] = p.getX(i) / GRAIN_SIZE.felt; uv[i * 2 + 1] = p.getZ(i) / GRAIN_SIZE.felt; }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      this.woven.push(g.translate(0, ground(x, z), 0));
    };
    const ring = (hex: number, from: number, to: number, y: number) => lay(hex, sweep(grown(at, -from), [[0, y], [from - to, y]]));
    lay(gilt, sweep(at, [[0, 0.002], [-0.02, 0.014], [-0.1, 0.014]]));
    ring(band, 0.1, 0.42, 0.013);
    ring(gilt, 0.42, 0.47, 0.013);
    lay(color, slab(grown(at, -0.47), 0.013));
    // Rays pointing at the table, a little above the ground colour.
    const inner = evenly(grown(at, -0.5), 0.3), tip = grown(inner, -0.34), rays: number[] = [];
    inner.forEach(([a, b], i) => {
      const [c, d] = tip[i], [p, q] = inner[(i + 1) % inner.length], long = Math.hypot(p - a, q - b), u = (p - a) / long * 0.02, v = (q - b) / long * 0.02;
      rays.push(a - u, 0.0145, b - v, a + u, 0.0145, b + v, c, 0.0145, d);
    });
    const fan = new THREE.BufferGeometry();
    fan.setAttribute('position', new THREE.Float32BufferAttribute(rays, 3));
    fan.computeVertexNormals();
    lay(gilt, fan);
  }
  stools(s: number) {
    for (const seat of PLACES[s].seats) stool(undefined, seat);
  }

  private m = new THREE.Matrix4();
  private axis = new THREE.Vector3();
  private c = new THREE.Color();
  /** Chips that are always there, such as a dealer's. */
  readonly rack: [x: number, y: number, z: number, color: number][] = [];
  /** Cards that are always there, such as the next one in a shoe. */
  readonly fixed: [c: number, x: number, y: number, z: number, turn: number, up?: number][] = [];
  /** A glass with a finger of whisky, for wherever somebody left one. (x, y, z) is under its foot. */
  tumbler(x: number, y: number, z: number) {
    this.side.from(x, y, z).turned('gloss', 0xb4641a, [[0.038, 0.002], [0.044, 0.05], [0, 0.051]], {}, 12)
      .turned('glass', 0xdfe6df, [[0.0445, 0.05], [0.05, 0.108], [0.045, 0.109], [0.041, 0.052]], {}, 14);
  }
  /** Chips somebody put down without squaring them up. */
  loose(x: number, y: number, z: number, colors: number[]) {
    colors.forEach((color, i) => this.rack.push([x + Math.sin(i * 2.3 + x) * 0.012, y + 0.01 + i * 0.019, z + Math.cos(i * 1.9 + z) * 0.012, CHIP[color]]));
    this.rack.push([x + 0.1, y + 0.01, z + 0.05, CHIP[colors[0]]]);
  }
  /** A chip in flight leans by `lean`, its front edge up, on its way in the direction (ax, az). */
  chip(x: number, y: number, z: number, color: number, lean = 0, ax = 0, az = 0): void {
    if (this.chipN >= CHIPS) return;
    if (lean) this.m.makeRotationAxis(this.axis.set(-az, 0, ax).normalize(), lean);
    else this.m.makeRotationY(Math.sin(y * 900) * 0.13);
    this.chips.setMatrixAt(this.chipN, this.m.setPosition(x, y + ground(x, z), z));
    this.chips.setColorAt(this.chipN++, this.c.setHex(color));
  }
  stack(x: number, y: number, z: number, amt: number): void {
    const size = Math.max(0, Math.floor(Math.log10(Math.max(1, amt))));
    const n = Math.min(10, 1 + Math.floor(amt / 10 ** size));
    for (let i = 0; i < n; i++) this.chip(x + Math.sin(i * 5) * 0.004, y + 0.01 + i * 0.019, z + Math.cos(i * 3) * 0.004, CHIP[Math.min(6, size)]);
  }
  /** A glowing ring on the cloth: look here. */
  mark(x: number, y: number, z: number): void {
    if (this.markN < MARKS) this.marks.setMatrixAt(this.markN++, this.m.makeTranslation(x, y + ground(x, z), z));
  }
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  /** `up` lifts its far edge, and half a turn puts it on its face. `bend` is how far both short ends curl up, in metres. */
  card(c: number, x: number, y: number, z: number, turn: number, up = 0, bend = 0, scale = 1): void {
    if (this.deckN >= CARDS) return;
    this.cell.setXYZ(this.deckN, c % 13, 4 - Math.floor(c / 13), bend);
    this.m.makeRotationFromEuler(this.e.set(up, turn, 0)).setPosition(x, y + ground(x, z), z);
    if (scale !== 1) this.m.scale(this.axis.setScalar(scale));
    this.deck.setMatrixAt(this.deckN++, this.m);
  }

  /** A card turns over where it lies, `s` from 0 (its back up) to 1 (its face up): it curls, leaves the cloth and slaps down. */
  flip(c: number, x: number, y: number, z: number, turn: number, s: number, scale = 1, slope = 0): void {
    const u = s * s * (3 - 2 * s), lift = Math.sin(u * Math.PI);
    this.card(u < 0.5 ? 52 : c, x, y + lift * 0.15, z, turn, slope + (u < 0.5 ? u : u - 1) * Math.PI, (u < 0.5 ? 1 : -1) * lift * 0.05, scale);
  }

  /** Cards stay where they were dealt when somebody gets up. */
  private seats = new Map<string, number>();
  seat(w: World, s: number, player: number): number {
    const p = w.players[player], key = PLACES[s].kind + player;
    if (p?.at === s) this.seats.set(key, p.seat);
    return this.seats.get(key) ?? 0;
  }
  hands(w: World, s: number, look: (b: Bet) => { spacing: number; best?: boolean }) {
    const at = PLACES[s], t = w.tables[s];
    const cz = at.z - 1.2;
    t.bets.forEach((b) => {
      const a = (SEAT_ANGLES[this.seat(w, s, b.p)] * Math.PI) / 180;
      const { spacing, best } = look(b), up = best ? Math.min(1, (w.clock - t.since) / 0.3) : 0;
      const sx = Math.sin(a), sz = Math.cos(a);
      this.stack(at.x + sx * 1.02, 0.886, cz + sz * 1.02, b.amt);
      if (best) this.mark(at.x + sx * 1.02, 0.892, cz + sz * 1.02);
      const cards = b.cards ?? [];
      cards.forEach((c, i) => {
        const side = (i - (cards.length - 1) / 2) * spacing;
        this.card(c, at.x + sx * 1.4 + sz * side, 0.9 + i * 0.003 + up * 0.075, cz + sz * 1.4 - sx * side, a, up * 0.45);
      });
    });
  }

  frame(w: World, viewer?: number) {
    this.chipN = this.deckN = this.markN = 0;
    for (const [x, y, z, color] of this.rack) this.chip(x, y, z, color);
    for (const card of this.fixed) this.card(...card);
    for (const scene of this.list) scene.frame?.(w, viewer);
    this.marks.count = this.markN;
    this.marks.instanceMatrix.needsUpdate = true;
    this.deck.count = this.deckN;
    this.deck.instanceMatrix.needsUpdate = this.cell.needsUpdate = true;
    this.chips.count = this.chipN;
    this.chips.instanceMatrix.needsUpdate = true;
    if (this.chips.instanceColor) this.chips.instanceColor.needsUpdate = true;
  }
}
