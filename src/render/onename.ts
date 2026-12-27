import { Vector3, type Camera } from 'three';
import { pictureHeight } from '../glass';

const v = new Vector3();
/** Where a point in the world is on screen, in CSS pixels. Update the camera once before projecting. */
export function project(camera: Camera, x: number, y: number, z: number) {
  v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
  const behind = v.z > -0.1;
  v.applyMatrix4(camera.projectionMatrix);
  return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * pictureHeight(), behind };
}

export interface Spot { x: number; y: number; feet: number; id: number; hidden?: boolean }
export function nameAt(cam: Camera, p: { x: number; y: number; z: number }, id: number, tall = 1.76): Spot {
  const { x, y, behind } = project(cam, p.x, p.y + tall, p.z);
  return { x, y, feet: project(cam, p.x, p.y, p.z).y, id, hidden: behind };
}

/** Names of friends who stand one behind the other: two on one spot can be read by nobody. */
export interface NameBox { id: number; /** Middle on the screen, and half its size. */ x: number; y: number; w: number; h: number; /** How far off. */ far: number }

/** So much of the smaller one may be covered, each way, before it goes. And so far off it has to be before it comes back, so nothing flickers. */
const TOUCH = 0.3;
const AIR = 6;

/** Which names stay: always the nearest, or a name would hang over the head of whoever stands before its owner. `gone` holds who had to go, from one picture to the next. */
export function oneName(names: NameBox[], gone: Set<number>): void {
  const kept: NameBox[] = [];
  for (const a of [...names].sort((p, q) => p.far - q.far)) {
    const was = gone.has(a.id);
    const over = kept.some((b) => {
      const [w, h] = [a.w + b.w - Math.abs(a.x - b.x), a.h + b.h - Math.abs(a.y - b.y)];
      return was ? w > -AIR && h > -AIR : w > 2 * TOUCH * Math.min(a.w, b.w) && h > 2 * TOUCH * Math.min(a.h, b.h);
    });
    if (over) gone.add(a.id);
    else {
      gone.delete(a.id);
      kept.push(a);
    }
  }
  for (const id of gone) if (!names.some((n) => n.id === id)) gone.delete(id);
}

type Box = Omit<NameBox, 'id' | 'far'>;
/** A name that would lie on one of these, such as the line at the top, hangs right below it. */
export function below(front: Box[], a: NameBox): NameBox {
  for (const b of front) if (a.w + b.w > Math.abs(a.x - b.x) && a.h + b.h > Math.abs(a.y - b.y)) a = { ...a, y: b.y + b.h + a.h + 3 };
  return a;
}

/** Names in a game keep off everything that lies on the picture and off my own body, and stay whole at the edge. Who is out of the picture has none. */
export function clearNames(front: Box[], me: Box | undefined, names: NameBox[], rows: Map<number, number>, wide: number, high: number, number?: Box): NameBox[] {
  const top = front.filter((b) => b.y < high / 4), edge = 4;
  const moved = names.flatMap((a) => {
    if (a.x < -a.w || a.x > wide + a.w) return [];
    // Three, two, one: over the number, not behind it. Below it when there is no room.
    if (number && a.w + number.w > Math.abs(a.x - number.x) && a.h + number.h > Math.abs(a.y - number.y)) {
      const over = number.y - number.h - a.h - 3;
      a = { ...a, y: over < 2 * a.h ? number.y + number.h + a.h + 3 : over };
    }
    a = below(top, { ...a, x: Math.max(a.w + edge, Math.min(wide - a.w - edge, a.x)) });
    // Right over my head at most, or it would seem to be mine.
    if (me && a.w + me.w > Math.abs(a.x - me.x) && a.h + me.h > Math.abs(a.y - me.y)) a = { ...a, y: me.y - me.h - a.h - 3 };
    return [a];
  });
  return apart(me ? [...front, me] : front, moved, rows);
}

/** Rows a name may rise above its head, on the plaza, before it goes. */
const ROWS = 2;
/** The nearest keeps its place. Whoever would lie on a name or on something of `front` (buttons, news, what Slop says) rises over it, and goes only when no row is free. `rows` holds where each one hangs, from one picture to the next. */
export function apart(front: Omit<NameBox, 'id' | 'far'>[], names: NameBox[], rows: Map<number, number>): NameBox[] {
  const kept: NameBox[] = [];
  for (const a of [...names].sort((p, q) => p.far - q.far)) {
    const was = rows.get(a.id) ?? 0;
    let row = 0;
    for (; row <= ROWS; row++) {
      const y = a.y - row * (2 * a.h + 5), air = row < was ? AIR : -1;
      if (y < a.h || [...front, ...kept].some((b) => a.w + b.w - Math.abs(a.x - b.x) > -air && a.h + b.h - Math.abs(y - b.y) > -air)) continue;
      kept.push({ ...a, y });
      break;
    }
    rows.set(a.id, row);
  }
  for (const id of rows.keys()) if (!names.some((n) => n.id === id)) rows.delete(id);
  return kept;
}
