/** A person as a small file: joints and colours as JSON, then the near and the far shape. Written by tools/people.mjs, read by cast.ts. */
import type { Frame, Outfit } from './dress';
import type { Mould } from './mould';
import { press, unpress, walk, type Column } from './press';

export interface Person {
  /** The joints of the finished figure, in metres. */
  frame: Frame;
  /** As in the outfit, but on the finished figure. */
  eyes: Outfit['eyes'];
  mouth?: Outfit['mouth'];
  /** The colour of the face, for lids and lips. */
  skin: string;
  painted: boolean;
}
export interface Unpacked { person: Person; near: Mould; far: Mould }

/** Steps of position, direction, colour, what it is made of, place on the painting, and pull of a bone. */
const [PLACE, WAY, PAINT, FINISH, UV, PULL] = [1 / 12000, 1 / 1000, 1 / 255, 1 / 256, 1 / 32000, 1 / 255];

function squeeze(m: Mould): Uint8Array {
  const count = m.position.length / 3;
  const steps = (data: ArrayLike<number>, wide: number, step: number, from = 0, all = wide) => Int32Array.from({ length: count * wide }, (_, i) => Math.round(data[Math.floor(i / wide) * all + (i % wide) + from] / step));
  const columns: Column[] = [
    { kind: 'place', wide: 3, bits: 16, signed: true, data: steps(m.position, 3, PLACE) },
    { kind: 'way', wide: 3, bits: 16, signed: true, data: steps(m.normal, 3, WAY) },
    { kind: 'paint', wide: 3, bits: 8, signed: false, data: steps(m.color, 3, PAINT, 0, 4) },
    { kind: 'plain', wide: 1, bits: 16, signed: false, data: steps(m.color, 1, FINISH, 3, 4) },
    { kind: 'plain', wide: 2, bits: 16, signed: false, data: steps(m.uv, 2, UV) },
    { kind: 'plain', wide: 4, bits: 8, signed: false, data: steps(m.skinIndex, 4, 1) },
    { kind: 'pull', wide: 4, bits: 8, signed: false, data: steps(m.skinWeight, 4, PULL) },
  ];
  return press(walk({ count, index: m.index, columns }));
}

export function pack({ person, near, far }: Unpacked): Uint8Array<ArrayBuffer> {
  const says = new TextEncoder().encode(JSON.stringify(person));
  const parts = [Uint8Array.of(says.length & 255, says.length >> 8), says, squeeze(near), squeeze(far)];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  parts.reduce((at, p) => (out.set(p, at), at + p.length), 0);
  return out;
}

export function unpack(file: Uint8Array): Unpacked {
  let at = 2 + (file[0] | (file[1] << 8));
  const person = JSON.parse(new TextDecoder().decode(file.subarray(2, at))) as Person;
  const next = (): Mould => {
    const [{ count, index, columns }, end] = unpress(file, at);
    at = end;
    const floats = ({ data }: Column, step: number) => Float32Array.from(data, (v) => v * step);
    const [place, way, paint, finish, uv, bones, pull] = columns;
    const color = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) color[i * 4 + k] = paint.data[i * 3 + k] * PAINT;
      color[i * 4 + 3] = finish.data[i] * FINISH;
    }
    return { position: floats(place, PLACE), normal: floats(way, WAY), color, index, uv: floats(uv, UV), skinIndex: Uint16Array.from(bones.data), skinWeight: floats(pull, PULL) };
  };
  return { person, near: next(), far: next() };
}
