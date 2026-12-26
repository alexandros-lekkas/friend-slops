/** Everybody's finished shapes, loaded from the files tools/people.mjs makes. Each is fetched when somebody first needs it. */
import * as THREE from 'three';
import type { Mould } from './mould';
import type { Key } from './outfits';
import { unpack, type Person } from './pack';
import { skinned } from '../../../render/skin';

const SHAPES = import.meta.glob<string>('./made/*.bin', { query: '?url', import: 'default', eager: true });
const CLOTHES = import.meta.glob<string>('./made/*.webp', { query: '?url', import: 'default', eager: true });

/** `shape` holds both figures. `near` and `far` say which part of its index is which: first corner and how many. */
export interface Body { person: Person; shape: THREE.BufferGeometry; near: Range; far: Range; material: THREE.MeshStandardMaterial }
type Range = readonly [start: number, count: number];

/** One after the other in the same lists, so one mesh can show either. */
function together(a: Mould, b: Mould): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), points = a.position.length / 3;
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 4], ['uv', 2], ['skinIndex', 4], ['skinWeight', 4]] as const) {
    const all = name === 'skinIndex' ? new Uint16Array(a[name].length + b[name].length) : new Float32Array(a[name].length + b[name].length);
    all.set(a[name]);
    all.set(b[name], a[name].length);
    g.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  g.setIndex([...a.index, ...b.index.map((i) => i + points)]);
  return g;
}

async function fetched(key: Key): Promise<Body> {
  const file = await fetch(SHAPES[`./made/${key}.bin`]);
  if (!file.ok || !file.body) throw Error(`${key}: ${file.status}`);
  const raw = new Uint8Array(await new Response(file.body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const { person, near, far } = unpack(raw);
  let map: THREE.Texture | null = null;
  if (person.painted) {
    map = await new THREE.TextureLoader().loadAsync(CLOTHES[`./made/${key}.webp`]);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
  }
  return { person, shape: together(near, far), near: [0, near.index.length], far: [near.index.length, far.index.length], material: skinned(new THREE.MeshStandardMaterial({ vertexColors: true, map })) };
}

const bodies = new Map<Key, Promise<Body>>();
/** Waits longer after every failure, and never gives up: until then a stand-in plays. */
export function bodyOf(key: Key): Promise<Body> {
  let body = bodies.get(key);
  if (!body) {
    const again = async (): Promise<Body> => {
      for (let wait = 500; ; wait = Math.min(15000, wait * 2)) {
        try { return await fetched(key); } catch { await new Promise((done) => setTimeout(done, wait)); }
      }
    };
    bodies.set(key, (body = again()));
  }
  return body;
}
