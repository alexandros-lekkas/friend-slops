import * as THREE from 'three';
import { Kit } from '../../party/kit';
import { onCounter } from '../counter';

function goblet(drink: number) {
  const k = new Kit();
  k.turned('metal', 0xffc15e, [[0, 0], [0.26, 0], [0.26, 0.034], [0.09, 0.09], [0.045, 0.14], [0.045, 0.48], [0.14, 0.53]], {}, 24);
  k.turned('glass', 0xffde9c, [[0.329, 0.94], [0.31, 1.06], [0.27, 1.13]], {}, 24);
  k.turned('satin', drink, [[0, 0.5], [0.16, 0.56], [0.285, 0.68], [0.329, 0.88], [0.32, 0.94], [0, 0.94]], {}, 24);
  k.ring('metal', 0xffbe47, 0.28, 0.027, { y: 1.13, rx: Math.PI / 2 });
  k.ball('glow', 0xffedb5, 0.029, { x: -0.21, y: 0.96, z: 0.25, sy: 2.8, bright: 1.6 }, 10);
  return k.build(false);
}

/** Contact coincides with the first sound. The server already spaces toasts 800 ms apart. */
export function glasses() {
  const pair = new THREE.Group(), cups = [goblet(0xeb1939), goblet(0xff9f14)];
  const k = new Kit();
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.55;
    k.pill('glow', i % 2 ? 0xff9920 : 0xffff79, 0.029, 0.092, { x: Math.sin(a) * 0.31, y: Math.cos(a) * 0.31, rz: -a, bright: 1.65 });
  }
  const spark = k.build(false);
  pair.add(...cups, spark);
  return (camera: THREE.PerspectiveCamera, age: number) => {
    if (age < 0 || age > 0.78) return;
    const rise = 1 - (1 - Math.min(1, age / 0.14)) ** 2;
    const fall = Math.max(0, (age - 0.44) / 0.34) ** 2;
    const recoil = Math.min(1, Math.max(0, (age - 0.14) / 0.23));
    const scale = Math.min(innerHeight * 0.218, innerWidth * 0.355);
    const y = innerHeight * 0.704 + (1 - rise + fall) * innerHeight * 0.5;
    onCounter(camera, pair, innerHeight < 521 && innerWidth > innerHeight ? innerWidth * 0.38 : innerWidth / 2, y, scale);
    cups.forEach((cup, i) => {
      const side = i ? 1 : -1;
      cup.rotation.z = side * (0.25 * rise - 0.3 * recoil);
      cup.position.x = side * (0.54 + (1 - Math.min(1, age / 0.14)) * 0.79 + fall * 0.44 + Math.sin(recoil * Math.PI) * 0.07);
    });
    spark.visible = age >= 0.14 && age < 0.46;
    spark.position.y = 1.15 + 0.22 * recoil;
    spark.scale.setScalar(Math.sin(Math.PI * (age - 0.14) / 0.32));
    return pair;
  };
}
