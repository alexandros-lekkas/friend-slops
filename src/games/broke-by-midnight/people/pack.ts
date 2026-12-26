/** A person as a small file: joints and colours as JSON, then the near and the far shape. Written by tools/people.mjs, read by cast.ts. */
import type { Frame } from '../../../render/dress';
import type { Mould } from './mould';
import { unpress, type Column } from './press';

export interface Person {
  /** The joints of the finished figure, in metres. */
  frame: Frame;
  /** As in the outfit, but on the finished figure. */
  eyes: { x: number; y: number; z: number; w: number; h: number };
  mouth?: { x: number; y: number; z: number; w: number };
  /** The colour of the face, for lids and lips. */
  skin: string;
  painted: boolean;
}
export interface Unpacked { person: Person; near: Mould; far: Mould }

/** Steps of position, direction, colour, what it is made of, place on the painting, and pull of a bone. */
const [PLACE, WAY, PAINT, FINISH, UV, PULL] = [1 / 12000, 1 / 1000, 1 / 255, 1 / 256, 1 / 32000, 1 / 255];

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
