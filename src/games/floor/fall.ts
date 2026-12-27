import { Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Vector3, type PerspectiveCamera, type Scene } from 'three';
import { ball, blade, pointed, shape, solid, tube } from '../../render/kit';
import { fern } from '../../render/plants';
import type { Anchors } from '../game';
import { FLIGHT, LAND, nearest, xOf, zOf, type World } from './rules';

const smooth = (n: number) => { const t = Math.max(0, Math.min(1, n)); return t * t * (3 - 2 * t); };
const eye = new Vector3(), look = new Vector3(), under = new Vector3();

export function roofCamera(cam: PerspectiveCamera, w: World, id: number, dt: number) {
  const { fell, tick } = w.state, age = fell[id] ? tick - fell[id] : 0;
  const body = w.players[id], { x, y, z } = body;
  const back = cam.aspect < 1 ? 7.4 : 6.6;
  eye.set(x, y + 4.4, z + back);
  look.set(x, y + 0.7, z - 1.8);
  if (age > 0) {
    // Break through beside the runner, then look up at the next tomato target.
    eye.y -= 1.5 * smooth(age / LAND);
    const focus = nearest(w, id) ?? body, watch = smooth((age - LAND) / 50);
    eye.lerp(under.set(focus.x, -3.25, focus.z + 3.2), watch);
    look.lerp(under.set(focus.x, 0.62, focus.z), watch);
  }
  if (age > LAND + 50) cam.position.lerp(eye, 1 - Math.exp(-7 * dt));
  else cam.position.copy(eye);
  cam.lookAt(look);
  cam.fov = cam.aspect < 1 ? 70 : 57;
  cam.updateProjectionMatrix();
}

export function antics(scene: Scene) {
  const tomato = solid([shape(ball(0.26, 12).scale(1, 0.87, 1), '#db422e'), shape(tube(0.03, 0.1, 0.13, 5), '#396043', undefined, { at: [0, 0.24, 0] })]);
  const leaf = blade([[0,0,0],[0.1,0.3,0.06],[0.04,0.7,0.16]], pointed(0.12), '#79a642');
  const dust = new InstancedMesh(leaf, new MeshStandardMaterial({ vertexColors: true, side: 2 }), 8 * 18);
  dust.frustumCulled = false;
  scene.add(dust);
  const dummy = new Object3D();
  const seats = Array.from({ length: 8 }, () => {
    const fruit = tomato.clone(), bed = solid([fern(true)]), splat = new Group();
    for (let j = 0; j < 8; j++) {
      const drop = new Mesh(tomato.geometry, tomato.material);
      const a = j * 2.4, r = j ? 0.26 + j * 0.045 : 0;
      drop.position.set(r * Math.cos(a), 0, r * Math.sin(a));
      const size = j ? 0.25 + (j % 3) * 0.16 : 1.25;
      drop.scale.set(size, 0.1, size);
      splat.add(drop);
    }
    scene.add(fruit, splat, bed);
    return { fruit, splat, bed };
  });
  return (w: World, people: Anchors[]) => {
    const { tick, fell, thrown, target, end } = w.state;
    let leaves = 0;
    seats.forEach(({ fruit, bed, splat }, id) => {
      const p = w.players[id], age = tick - fell[id], air = tick - thrown[id];
      const fallen = !!p?.here && !!fell[id] && (!end || tick < end);
      fruit.visible = splat.visible = bed.visible = false;
      if (!fallen) return;
      let root = people[id]?.head;
      while (root?.parent && root.parent !== scene) root = root.parent;
      const drop = smooth(age / LAND), recover = smooth((age - LAND - 12) / 38);
      if (root?.parent === scene) {
        root.rotation.set(drop * (Math.PI * 2 + 1.32) - recover * 1.32, p.yaw, 0.38 * Math.sin(drop * Math.PI), 'YXZ');
        root.position.y = p.y + 0.58 * Math.sin(drop * Math.PI);
      }
      bed.visible = age > LAND - 15;
      bed.position.set(p.x, -5.25, p.z);
      bed.scale.setScalar(0.86 + 0.18 * Math.sin(Math.max(0, age - LAND) * 0.2) * (1 - recover));
      const t = (age - LAND + 2) / 60;
      if (t > 0 && t < 1.1) for (let j = 0; j < 18; j++) {
        const a = j * 2.4 + id, speed = 1.4 + (j % 5) * 0.33;
        dummy.position.set(p.x + Math.cos(a) * (0.25 + t * speed), -4.55 + t * (3.5 + j % 4) - 5 * t * t, p.z + Math.sin(a) * (0.25 + t * speed));
        dummy.rotation.set(j + t * 5, a + t, t * 3);
        dummy.scale.setScalar(0.8);
        dummy.updateMatrix();
        dust.setMatrixAt(leaves++, dummy.matrix);
      }
      if (!thrown[id] || air < 0) return;
      const x = xOf(target[id]), z = zOf(target[id]);
      if (air < FLIGHT) {
        const t = air / FLIGHT;
        fruit.visible = true;
        fruit.position.set(p.x + (x - p.x) * t, -3.65 * (1 - t) ** 2, p.z + (z - p.z) * t);
        fruit.rotation.z = t * 6;
      } else if (air < FLIGHT + 25) {
        splat.visible = true;
        splat.position.set(x, -0.048, z);
        splat.scale.setScalar(0.65 + 0.6 * smooth((air - FLIGHT) / 5));
      }
    });
    dust.count = leaves;
    dust.instanceMatrix.needsUpdate = true;
  };
}
