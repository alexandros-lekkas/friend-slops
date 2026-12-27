import * as THREE from 'three';
import { Kit } from '../../party/kit';
import { moving, pipe } from '../../render/deco';
import { BRASS } from '../../render/furniture';
import { HIDEABLE } from '../../render/part';

const skin = 0xa87a50, shirt = 0xffe6bf, ink = 0x301916;
const vertical = new THREE.Vector3(0, 1, 0), direction = new THREE.Vector3();

function face() {
  const k = new Kit();
  k.ball('matte', skin, 0.294, { sy: 0.9, sz: 0.88 }, 28);
  k.ball('matte', ink, 0.294, { z: -0.07, sy: 0.87, sz: 0.88 });
  for (const sign of [-1, 1]) {
    k.ball('matte', ink, 0.097, { x: 0.275 * sign, z: 0.025, sy: 1.16 });
    k.ball('glow', 0xfff2c9, 0.029, { x: 0.096 * sign, y: 0.021, z: 0.241, sy: 2, ry: 0.31 * sign, sz: 0.52, bright: 1.52 });
    k.ball('matte', ink, 0.049, { x: sign * 0.079, y: -0.091, z: 0.234, sx: 1.76, sy: 0.84, rz: -0.31 * sign, ry: sign * 0.23 });
    k.add('matte', ink, pipe([[sign * 0.062, -0.093, 0.25], [sign * 0.156, -0.117, 0.223],
      [sign * 0.193, -0.062, 0.19], [sign * 0.165, -0.051, 0.202]], 0.014));
  }
  k.ball('felt', 0x2a1a14, 0.33, { y: 0.157, z: 0.042, sy: 0.17, rz: 0.085, rx: 0.14 }, 28);
  k.ball('felt', 0x3e2f28, 0.377, { y: 0.217, z: 0.01, sy: 0.4, sz: 0.88, rz: 0.085, rx: 0.19 }, 28);
  k.ball('leather', 0x472019, 0.03, { y: 0.361, z: -0.024, sy: 0.45 });
  return moving(k);
}

function waistcoat() {
  const k = new Kit();
  for (const sign of [-1, 1]) {
    k.pill('matte', 0x33231e, 0.103, 0.5, { x: sign * 0.121, y: 0.43 });
    k.ball('leather', ink, 0.14, { x: sign * 0.121, y: 0.088, z: 0.047, sy: 0.61, sz: 1.3 });
  }
  k.pill('felt', 0x19352d, 0.255, 0.39, { y: 0.933, rx: 0.21, sx: 1.12, sz: 0.86 });
  k.ball('satin', shirt, 0.193, { y: 1.245, z: 0.087, sz: 0.83 });
  k.pill('satin', 0xb51b18, 0.04, 0.12, { y: 1.176, z: 0.235, rx: 0.14 });
  for (const a of [-1, 1]) {
    k.box('felt', 0x204538, 0.148, 0.42, 0.09, { x: a * 0.155, y: 1.138, z: 0.2, rz: -0.51 * a, ry: 0.32 * a, rx: 0.19 }, 0.04);
    k.box('satin', shirt, 0.11, 0.095, 0.064, { x: a * 0.072, y: 1.274, z: 0.241, rz: a * 0.56 });
  }
  for (const y of [0.945, 1.05]) k.ball('metal', BRASS, 0.028, { y, z: 0.249 });
  return moving(k);
}

function arm(side: number) {
  const k = new Kit();
  k.ball('matte', skin, 0.113, { sy: 0.7, sz: 0.96 });
  for (let i = -1; i <= 1; i++) k.pill('matte', skin, 0.038, 0.047,
    { x: i * 0.068, y: -0.036 + Math.abs(i) * 0.009, z: 0.09 - 0.016 * i * i, rx: -0.47 });
  k.pill('matte', skin, 0.042, 0.056, { x: -0.092 * side, y: -0.038, rx: -0.7 });
  const hand = moving(k), sleeve = moving(new Kit()
    .tube('satin', shirt, 0.102, 0.121, 0.68, { y: -0.14 })
    .tube('matte', skin, 0.079, 0.092, 0.32, { y: 0.34 })
    .tube('satin', 0xffedcd, 0.12, 0.115, 0.104, { y: 0.16 }));
  return { hand, sleeve, shoulder: new THREE.Vector3(), start: new THREE.Vector3(), target: new THREE.Vector3() };
}

/** The two visible paths drive the wrists. No knowledge of the ball is needed. */
export function dealer(root: THREE.Group, x: number, z: number) {
  const body = waistcoat(), head = face(), arms = [arm(-1), arm(1)];
  const figure = new THREE.Group();
  figure.name = HIDEABLE;
  figure.add(body, head);
  for (const a of arms) figure.add(a.sleeve, a.hand);
  root.add(figure);
  let move = -1;
  return Object.assign((time: number, since: number, cups: THREE.Mesh[], left: number, right: number, reach: number) => {
    const lean = 0.018 * Math.sin(time * 3);
    body.position.set(x - 0.26, 0, z - 0.802);
    head.position.set(x - 0.294 + lean, 1.573 + lean, z - 0.591);
    head.rotation.set(0.08 + lean, 0.226 + 0.06 * Math.sin(time * 2), 0.07 + lean);
    arms.forEach(({ hand, sleeve, shoulder, start, target }, i) => {
      const cup = cups[i === 0 ? left : right], side = i * 2 - 1;
      shoulder.set(body.position.x + side * 0.22, 1.233, z - 0.74);
      if (cup) target.set(0, 0.381, 0).applyQuaternion(cup.quaternion).add(cup.position);
      else target.set(x + side * 0.73, 1.198 + lean, z - 0.41);
      if (since !== move) start.copy(move < 0 ? target : hand.position);
      hand.position.lerpVectors(start, target, reach);
      hand.position.y += 0.12 * Math.sin(Math.PI * reach);
      hand.rotation.set(cup?.rotation.x ?? 0.52, side * 0.14, -side * 0.1);
      sleeve.position.lerpVectors(shoulder, hand.position, 0.5);
      direction.subVectors(hand.position, shoulder);
      sleeve.scale.y = direction.length();
      sleeve.quaternion.setFromUnitVectors(vertical, direction.normalize());
    });
    move = since;
  }, { figure });
}
