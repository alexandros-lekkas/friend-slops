/** A marquee with a clock at midnight, between two stacks of chips. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WORDMARK } from '../games/broke-by-midnight/ui/icons';
import { ball, box, shape, tube } from '../render/kit';
import { SMOOTH } from '../render/patterns';
import { RADIUS, along, type Gate } from './layout';

export function marquee(g: Gate): THREE.Mesh {
  const cream = '#fff1ce', red = '#ae2545', gold = '#ffbc3c', green = '#12564d';
  const parts: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z = 0) => parts.push(shape(geo, color, SMOOTH, { at: [x, y, z] }));
  for (const x of [-3.5, 3.5]) {
    for (let i = 0; i < 11; i++) add(tube(0.62, 0.62, 0.28, 16), i % 2 ? cream : red, x, 0.14 + 0.28 * i);
    add(ball(0.45), gold, x, 3.45);
  }
  add(box(6.6, 4.8, 2.5), green, 0, 2.4, -3);
  add(box(7.8, 1.55, 1.6), gold, 0, 4.35);
  add(box(7.55, 1.3, 1.7), red, 0, 4.35);
  for (let i = -6; i <= 6; i++) if (Math.abs(i) > 2) add(ball(0.17), cream, i * 0.55, 4.35, 0.9);
  const coin = (radius: number, color: string, z: number) => add(tube(radius, radius, 0.35, 32).rotateX(Math.PI / 2), color, 0, 4.75, z);
  coin(1.52, gold, 0.93);
  coin(1.28, cream, 0.99);
  for (let i = 0; i < 12; i++) add(ball(0.08), red, Math.sin(i * Math.PI / 6) * 1.1, 4.75 + Math.cos(i * Math.PI / 6) * 1.1, 1.19);
  add(box(0.14, 0.95, 0.12), green, 0, 5.2, 1.2);
  add(ball(0.15), red, 0, 4.75, 1.25);
  // Keep the name above Slop's speech bubble when a friend first arrives.
  add(box(8.1, 2.85, 0.38), gold, 0, 7.55);
  add(box(7.92, 2.67, 0.43), '#54152c', 0, 7.55);
  const sign = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ vertexColors: true }));
  const [x, z] = along(g.turn, RADIUS - 3);
  sign.position.set(x, 0, z);
  sign.rotation.y = -g.turn;
  sign.castShadow = sign.receiveShadow = true;
  const svg = WORDMARK.replace('<svg ', '<svg width="723" height="230" color="#fff1ce" ');
  const map = new THREE.TextureLoader().load('data:image/svg+xml,' + encodeURIComponent(svg));
  map.colorSpace = THREE.SRGBColorSpace;
  const title = new THREE.Mesh(new THREE.PlaneGeometry(7.1, 2.26), new THREE.MeshBasicMaterial({ map, transparent: true, fog: false }));
  title.position.set(0, 7.55, 0.24);
  sign.add(title);
  return sign;
}
