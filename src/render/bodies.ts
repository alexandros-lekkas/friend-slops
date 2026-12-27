/** Everybody's finished shapes and materials, loaded from the files tools/people.mjs makes. */
import { cleanLook } from '../safe';
import * as THREE from 'three';
import type { KillerLook } from '../sim/game';
import { clothesOf } from './clothes';
import { PEOPLE, WEARS, dress, filesOf, pieceUses, sharedLook, wearing, type Wear } from './cast';
import { HAIR } from './weights';
import { HEAD, outfitFor, type Mould } from './mould';
import { KILLERS, type Outfit } from './outfits';
import { shapes } from './shapes';
import { skinned } from './skin';
import { slim } from './thrift';

const FILES = import.meta.glob<string>('../people/[a-z]*.bin', { query: '?url', import: 'default', eager: true });

export interface Body {
  key: string;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  weapon?: THREE.BufferGeometry;
  outfit: Outfit;
  ready: boolean;
}

/** For weapons. */
export const HELD = skinned(new THREE.MeshStandardMaterial({ vertexColors: true }), false, true);
/** The killer's weapon: the same shader, but it goes into the dark with him. */
export const ARMED = skinned(new THREE.MeshStandardMaterial({ vertexColors: true }), false, true);

let waiting = 0;

function fill(g: THREE.BufferGeometry, m: Mould): void {
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 4], ['uv', 2], ['skinIndex', 4], ['skinWeight', 4]] as const) {
    const data = m[name];
    if (data) g.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
}

/** Bodies belong to a room. Friends in it share the same clothes and faces, even while the files are on their way. */
export class Wardrobe {
  private downloads = new AbortController();
  readonly signal = this.downloads.signal;
  private made = new Map<string, Body>();
  // dress copies the arrays. Share the unpacked pieces until every combination using them has been made.
  private pieces = new Map<string, { body: Promise<Mould>; left: number }>();
  private uses: Map<string, number>;
  constructor(wears: readonly Wear[] = WEARS) { this.uses = pieceUses(wears); }

  private piece(name: string, later: boolean): Promise<Mould> {
    let part = this.pieces.get(name);
    if (!part) {
      const body = shapes('moulds', FILES[`../people/${name}.bin`], later, this.signal).then((m) => m.body);
      this.pieces.set(name, (part = { body, left: this.uses.get(name) ?? 1 }));
    }
    if (--part.left === 0) this.pieces.delete(name);
    return part.body;
  }

  /** Everybody asked for so far has their shape. */
  get ready(): boolean { return [...this.made.values()].every((body) => body.ready); }

  body(key: string, later = false): Body {
    // Model tools also accept bare look numbers. Use the same outfit as a match.
    if (/^\d+$/.test(key)) key = wearing('island', Number(key));
    const old = this.made.get(key);
    if (old) return old;
    const shared = sharedLook(key);
    if (shared !== key) {
      const source = this.body(shared, later);
      const alias = { ...source, key, get ready() { return source.ready; } };
      this.made.set(key, alias);
      return alias;
    }
    const outfit = outfitFor(key);
    const shape = () => {
      const g = new THREE.BufferGeometry();
      g.userData.keep = true;
      return g;
    };
    const [map, painted] = clothesOf(key, outfit);
    const body: Body = {
      key, outfit, ready: false, geometry: shape(), weapon: outfit.weapon && shape(),
      material: skinned(new THREE.MeshStandardMaterial({ vertexColors: true, map }), outfit.eyes.glow),
    };
    this.made.set(key, body);
    waiting++;
    const cast = filesOf(key);
    const shaped = cast
      ? Promise.all([this.piece(cast.clothes, later), this.piece(cast.head, later)]).then(([clothes, head]): Record<string, Mould> => ({ body: dress(clothes, head, cast.who) }))
      : shapes('moulds', FILES[`../people/${key}.bin`], later, this.signal);
    void Promise.all([shaped, painted]).then(([m]) => {
      if (this.signal.aborted) return;
      // Baked models split head weights across two joints. Only the Junkman needs the second for his lamp.
      const bones = m.body.skinIndex!;
      if (!outfit.hook) for (let i = 0; i < bones.length; i++) if (bones[i] === HAIR) bones[i] = HEAD;
      fill(body.geometry, m.body);
      slim(body.geometry);
      if (body.weapon) {
        fill(body.weapon, m.weapon);
        slim(body.weapon);
      }
      body.ready = true;
    }).catch((error) => {
      if (!this.signal.aborted) throw error;
    }).finally(() => waiting--);
    return body;
  }

  dispose(): void {
    this.downloads.abort();
    for (const { key, material, geometry, weapon } of this.made.values()) {
      if (sharedLook(key) !== key) continue;
      geometry.userData.eyes?.dispose();
      geometry.dispose();
      weapon?.dispose();
      material.map?.dispose();
      material.dispose();
    }
    this.pieces.clear();
    this.made.clear();
  }

  has(key: string): boolean { return this.made.has(key); }
}

const page = new Wardrobe(['plaza', 'island']);
export const makeBody = (key: string, _fine?: number, later = false) => page.body(key, later);

/** For the model pages in tools/. */
export const bodiesReady = () => waiting === 0;

/**
 * Fetch everybody while the player is still in the menu, so matches start sooner: `first` those who stand there already,
 * then, a look at a time and after everything else, the others.
 */
export function sculptAhead(first: readonly string[] = []): void {
  const now = first.map((key) => makeBody(key));
  const keys = [...PEOPLE.map((_, i) => wearing('island', i)), ...Object.keys(KILLERS)].filter((key) => !page.has(key));
  const next = () => {
    if (now.some((body) => !body.ready)) return void setTimeout(next, 100);
    const key = keys.shift();
    if (key === undefined) return;
    now[0] = makeBody(key, undefined, true);
    setTimeout(next, 60);
  };
  setTimeout(next, 300);
}
/** Who plays on the island, as makeBody wants them: people in their everyday clothes, or the killer. */
export const lookKey = (p: { role: string; look: number }, killer: KillerLook) => (p.role === 'killer' ? killer : wearing('island', cleanLook(p.look)));
