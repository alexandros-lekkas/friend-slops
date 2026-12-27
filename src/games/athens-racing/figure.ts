/**
 * The people of the plaza as plain lists, for the race. It has a three.js of its own, so nothing made with ours can stand in it:
 * race/Tools/friend-figure.js makes a body of these and puts it behind a wheel.
 */
import * as THREE from 'three';
import { Wardrobe } from '../../render/bodies';
import { wearing } from '../../render/cast';
import { HEAD } from '../../render/mould';
import { Person, pivots } from '../../render/person';
import { finished } from '../../render/weights';

export interface Figure {
  position: Float32Array; normal: Float32Array; uv: Float32Array;
  /** Linear, with the shade of folds in it. */
  color: Float32Array;
  skinIndex: Uint16Array; skinWeight: Float32Array; index: Uint32Array;
  /** Where every bone turns, at rest. Bones follow mould.ts and weights.ts. */
  rest: number[][];
  hand: [number, number, number];
  /** What is printed on the clothes. */
  picture?: { width: number; height: number; data: Uint8Array };
}

/** Skin, cloth and the rest are told apart in alpha, with the shade beside it (render/skin.ts). */
function paint(r: number, g: number, b: number, a: number): [number, number, number] {
  const kind = Math.floor(a * 0.5 + 0.02);
  if (kind < 1 || kind === 5) return [r, g, b];
  const open = 0.42 + 0.58 * Math.min(1, Math.max(0, (a * 0.5 - kind) / 0.9375));
  return [r * r * open, g * g * open, b * b * open];
}

async function make(look: number, signal: AbortSignal): Promise<Figure> {
  const wardrobe = new Wardrobe(['plaza']), stop = () => wardrobe.dispose();
  signal.addEventListener('abort', stop);
  try {
    const body = wardrobe.body(wearing('plaza', look));
    while (!body.ready) {
      signal.throwIfAborted();
      await new Promise((done) => setTimeout(done, 30));
    }
    const person = new Person(body, false), g = body.geometry, f = finished(body.outfit), rest = pivots(f);
    const eyes: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
    person.head.updateMatrixWorld(true);
    const back = person.head.matrixWorld.clone().invert();
    person.head.traverse((o) => { if (o instanceof THREE.Mesh) eyes.push({ g: o.geometry, m: new THREE.Matrix4().makeTranslation(rest[HEAD]).multiply(back).multiply(o.matrixWorld) }); });
    const many = g.attributes.position.count, all = many + eyes.reduce((n, e) => n + e.g.attributes.position.count, 0);
    const out = { position: new Float32Array(all * 3), normal: new Float32Array(all * 3), uv: new Float32Array(all * 2), color: new Float32Array(all * 3), skinIndex: new Uint16Array(all * 4), skinWeight: new Float32Array(all * 4) };
    const { position, normal, uv, color, skinIndex, skinWeight } = g.attributes;
    for (let i = 0; i < many; i++) {
      out.position.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
      out.normal.set([normal.getX(i), normal.getY(i), normal.getZ(i)], i * 3);
      if (uv) out.uv.set([uv.getX(i), uv.getY(i)], i * 2);
      out.color.set(paint(color.getX(i), color.getY(i), color.getZ(i), color.getW(i)), i * 3);
      for (let k = 0; k < 4; k++) { out.skinIndex[i * 4 + k] = skinIndex.getComponent(i, k); out.skinWeight[i * 4 + k] = skinWeight.getComponent(i, k); }
    }
    const list = g.index!, from = g.drawRange.start, index = Array.from({ length: Math.min(g.drawRange.count, list.count - from) }, (_, i) => list.getX(from + i));
    let at = many;
    const v = new THREE.Vector3();
    for (const { g: e, m } of eyes) {
      const p = e.attributes.position, n = e.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(out.position, (at + i) * 3);
        if (n) v.fromBufferAttribute(n, i).transformDirection(m).toArray(out.normal, (at + i) * 3); else out.normal[(at + i) * 3 + 2] = 1;
        out.color.fill(0.86, (at + i) * 3, (at + i) * 3 + 3);
        out.skinIndex[(at + i) * 4] = HEAD;
        out.skinWeight[(at + i) * 4] = 1;
      }
      const count = e.index?.count ?? p.count;
      for (let i = 0; i < count; i++) index.push(at + (e.index ? e.index.getX(i) : i));
      at += p.count;
    }
    // The eyes have no print. They read it where most of it is white, or not at all.
    const image = body.material.map?.image as Figure['picture'] | undefined;
    person.dispose();
    return { ...out, index: Uint32Array.from(index), rest: rest.map((p) => p.toArray()), hand: f.hand as Figure['hand'], ...(image?.data && { picture: { width: image.width, height: image.height, data: image.data } }) };
  } finally {
    signal.removeEventListener('abort', stop);
    wardrobe.dispose();
  }
}

const made = new Map<number, Promise<Figure>>();
/** Each of them once, while somebody races. */
export function figureOf(look: number, signal: AbortSignal): Promise<Figure> {
  let figure = made.get(look);
  if (!figure) {
    made.set(look, figure = make(look, signal));
    figure.catch(() => made.delete(look));
  }
  return figure;
}
export const forget = (): void => made.clear();
