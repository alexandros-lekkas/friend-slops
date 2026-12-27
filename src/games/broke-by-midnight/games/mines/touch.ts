/** Opening tiles on the machine itself: with the mouse, a finger or the arrow keys. */
import * as THREE from 'three';
import { PLACES } from '../../sim/room';
import { cursor } from '../cursor';
import { TILES } from './rules';

/** The front of the cabinet: where its tiles lie, how far apart, and how high the middle is. */
export const X = -17.1, FACE = 0.115, MID = 1.42, WIDE = 0.196, TALL = 0.166, TOP = 0.4;
/** Where a tile is, from its number: along the front and up. */
export const across = (i: number) => ((i % 5) - 2) * WIDE, up = (i: number) => MID + TOP - Math.floor(i / 5) * TALL;
/** The tile at a point of the front, or -1. The gaps belong to the nearest tile. */
export function tileAt(x: number, y: number): number {
  const col = Math.round(x / WIDE) + 2, row = Math.round((MID + TOP - y) / TALL);
  return col >= 0 && col < 5 && row >= 0 && row < 5 ? row * 5 + col : -1;
}
/** The next tile for an arrow key. It stays on the board. */
export function step(i: number, code: string): number {
  if (i < 0) return (TILES - 1) / 2;
  const col = i % 5, row = Math.floor(i / 5);
  const x = col + Number(code === 'ArrowRight') - Number(code === 'ArrowLeft'), y = row + Number(code === 'ArrowDown') - Number(code === 'ArrowUp');
  return Math.max(0, Math.min(4, y)) * 5 + Math.max(0, Math.min(4, x));
}

export const board = {
  /** The machine I sit at, or -1, and what I point at there. */
  s: -1, over: -1,
  /** A tile is held down. */
  held: false,
  /** The arrow keys chose it. */
  keyed: false,
  /** When the panel last said that tiles can be opened. */
  ready: 0,
  can: (_tile: number) => true as boolean,
  go: (_tile: number) => {},
  camera: undefined as THREE.Camera | undefined,
};
const live = () => performance.now() - board.ready < 250;

const ray = new THREE.Raycaster(), spot = new THREE.Vector2();
let mouse = false, x = 0, y = 0;
function find(): number {
  if (!live() || !board.camera || board.s < 0) return -1;
  ray.setFromCamera(spot.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), board.camera);
  const { origin, direction } = ray.ray, far = (X + FACE + 0.02 - origin.x) / direction.x;
  if (!(far > 0)) return -1;
  const tile = tileAt(PLACES[board.s].z - (origin.z + direction.z * far), origin.y + direction.y * far);
  return tile >= 0 && board.can(tile) ? tile : -1;
}
export function clearBoard(): void {
  mouse = false;
  board.camera = undefined;
  board.s = board.over = -1;
  board.ready = -Infinity;
  board.keyed = board.held = false;
  board.can = () => true;
  board.go = () => {};
}
/** Before every picture: the camera sways, so what is under a still mouse changes. */
export function look(camera: THREE.Camera): void {
  board.camera = camera;
  if (!live()) { board.over = -1; board.held = board.keyed = false; } else if (mouse && !board.keyed) board.over = find();
}
export function listen(canvas: HTMLElement): void {
  let id = -1;
  const at = (e: PointerEvent) => { [x, y] = [e.clientX, e.clientY]; board.keyed = false; board.over = find(); };
  canvas.addEventListener('pointerdown', (e) => {
    if (id >= 0 || e.button !== 0) return;
    at(e);
    if (board.over < 0) return;
    id = e.pointerId;
    board.held = true;
    canvas.setPointerCapture?.(id);
    e.stopImmediatePropagation();
    e.preventDefault();
  }, true);
  canvas.addEventListener('pointermove', (e) => {
    if (id >= 0 ? e.pointerId !== id : e.pointerType !== 'mouse') return;
    mouse = e.pointerType === 'mouse';
    at(e);
    cursor(canvas, 'mines', board.over >= 0 ? 'pointer' : '');
  }, true);
  canvas.addEventListener('pointerleave', () => { mouse = false; if (id < 0 && !board.keyed) board.over = -1; });
  // It opens where the finger is lifted. Slide off the board to think better of it.
  const drop = (e: PointerEvent, counts: boolean) => {
    if (e.pointerId !== id) return;
    id = -1;
    at(e);
    const tile = board.over;
    board.held = false;
    if (e.pointerType !== 'mouse') board.over = -1;
    if (counts && tile >= 0) board.go(tile);
  };
  canvas.addEventListener('pointerup', (e) => drop(e, true), true);
  canvas.addEventListener('pointercancel', (e) => drop(e, false), true);
}
