import { CanvasTexture, CircleGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Vector3, type PerspectiveCamera, type Scene } from 'three';
import { ball, blade, pointed, shape, solid, tube } from '../../render/kit';
import { SMOOTH } from '../../render/patterns';
import { fern } from '../../render/plants';
import type { Anchors } from '../game';
import { BED, CLIMB, COOLDOWN, DAZED, EDGE, FINISH, FLIGHT, LAND, ready, xOf, zOf, type World } from './rules';

const smooth = (n: number) => { const t = Math.max(0, Math.min(1, n)); return t * t * (3 - 2 * t); };
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const eye = new Vector3(), look = new Vector3(), aim = new Vector3();

/** From above on the roof, from behind and upwards in the beds, and round the winner at the end. */
export function roofCamera() {
  let started = false;
  return (cam: PerspectiveCamera, w: World, id: number, dt: number) => {
    const { fell, up, end, winner, tick } = w.state, { x, y, z } = w.players[id], tall = cam.aspect < 1;
    const down = !!fell[id] && tick - fell[id] > LAND - 10 && !up[id];
    let rate = 7, fov = tall ? 68 : 55;
    if (end && winner >= 0) {
      const p = w.players[winner], t = (tick - end + FINISH) / 60, a = 0.7 - t * 0.25, far = tall ? 5.4 : 4.3;
      eye.set(p.x + Math.sin(a) * far, 1.35, p.z + Math.cos(a) * far);
      look.set(p.x, 1.15, p.z);
      rate = 3.2;
      fov = 48;
    } else if (down) {
      eye.set(x, BED + (tall ? 1.2 : 1.5), z + (tall ? 5 : 4.2));
      eye.z = Math.min(eye.z, EDGE - 0.45);
      look.set(x, BED + (tall ? 3 : 3.3), z - 1.9);
      rate = 9;
      fov = tall ? 80 : 68;
    } else {
      const lift = Math.min(0, y) * 0.75;
      eye.set(x * 0.94, 5.2 + lift, z + (tall ? 8.4 : 7));
      // On a low screen the far side would hide behind the prompt.
      look.set(x * 0.97, 0.3 + lift, z - (innerHeight < 480 ? 4.4 : 2.6));
    }
    if (!started) { cam.position.copy(eye); aim.copy(look); cam.fov = fov; started = true; }
    cam.position.lerp(eye, ease(rate, dt));
    aim.lerp(look, ease(rate, dt));
    cam.fov += (fov - cam.fov) * ease(rate, dt);
    cam.lookAt(aim);
    cam.updateProjectionMatrix();
  };
}

const red = '#ee3a20';
const fruitShape = () => [shape(ball(0.2, 14).scale(1, 0.87, 1), red, SMOOTH), shape(tube(0.02, 0.09, 0.08, 5), '#4f8a3c', SMOOTH, { at: [0, 0.18, 0] })];
/** One metre high, leaves on alternate sides. It is stretched as it grows. */
function stalk() {
  const parts = [];
  for (let i = 0; i < 22; i++) {
    const t = i / 22, a = t * 15, side = [Math.cos(a) * 0.16, Math.sin(a) * 0.16];
    for (const k of [1, -1]) parts.push(shape(tube(0.09, 0.1, 0.075, 6), k > 0 ? '#5d9440' : '#467a36', undefined, { at: [side[0] * k, t, side[1] * k], turn: [Math.cos(a) * 0.5 * k, 0, -Math.sin(a) * 0.5 * k] }));
    if (i % 2) parts.push(blade([[side[0], t, side[1]], [side[0] * 3.6, t + 0.03, side[1] * 3.6], [side[0] * 6, t - 0.012, side[1] * 6]], pointed(0.2), '#6fa844'));
  }
  return solid(parts);
}

/** Tumbles, tomatoes, beanstalks, leaves and petals. All of it follows from the state, so everybody sees the same. */
export function antics(scene: Scene) {
  const leaf = blade([[0,0,0],[0.1,0.3,0.06],[0.04,0.7,0.16]], pointed(0.12), '#79a642');
  const dust = new InstancedMesh(leaf, new MeshStandardMaterial({ vertexColors: true, side: 2 }), 8 * 18);
  const petal = new CircleGeometry(0.075, 5).scale(1, 0.6, 1);
  const petals = new InstancedMesh(petal, new MeshBasicMaterial({ color: '#ffb6c4', side: 2 }), 150);
  dust.frustumCulled = petals.frustumCulled = false;
  scene.add(dust, petals);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!, dark = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  dark.addColorStop(0, 'rgba(10,30,34,.62)');
  dark.addColorStop(1, 'rgba(10,30,34,0)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, 64, 64);
  const shade = new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false });
  const tomato = solid(fruitShape()), dummy = new Object3D(), vine = stalk(), bedOf = solid([fern(true)]);
  const spot = new CircleGeometry(0.62, 20).rotateX(-Math.PI / 2);
  const seats = Array.from({ length: 8 }, () => {
    const fruit = tomato.clone(), held = tomato.clone(), bed = bedOf.clone(), splat = new Group(), bean = vine.clone(), foot = new Mesh(spot, shade);
    const score = Array.from({ length: 6 }, () => { const t = tomato.clone(); scene.add(t); return t; });
    for (let j = 0; j < 11; j++) {
      const drop = new Mesh(tomato.geometry, tomato.material), a = j * 2.4, r = j ? 0.35 + j * 0.06 : 0, size = j ? 0.4 + (j % 3) * 0.3 : 2.3;
      drop.position.set(r * Math.cos(a), 0, r * Math.sin(a));
      drop.scale.set(size, 0.12, size);
      splat.add(drop);
    }
    foot.renderOrder = 2;
    held.position.set(0, -0.04, 0.07);
    scene.add(fruit, splat, bed, bean, foot);
    return { fruit, splat, bed, bean, foot, held, score, bent: 0 };
  });
  return (w: World, people: Anchors[], dt: number, seconds: number) => {
    const { tick, fell, thrown, target, end, up, breaks, stomp, drops, winner } = w.state;
    const results = !!end && tick >= end, lined = results || !tick, n = w.players.length;
    let leaves = 0;
    seats.forEach((seat, id) => {
      const { fruit, bed, splat, bean, foot, held, score } = seat;
      const p = w.players[id], age = tick - fell[id], air = tick - thrown[id], place = (id - (n - 1) / 2) * 1.35;
      fruit.visible = splat.visible = bed.visible = held.visible = foot.visible = false;
      score.forEach((t, i) => {
        t.visible = results && !!p?.here && i < drops[id];
        t.position.set(place + [-0.2, 0.2, 0, 0, -0.1, 0.1][i], [0.17, 0.17, 0.17, 0.48, 0.48, 0.78][i], 0.62 + [0, 0, 0.32, 0.16, 0.1, 0.12][i]);
      });
      const growing = !!p && !!up[id] && !results;
      // A beanstalk shoots up and slowly sinks back once you are off.
      seat.bent = growing ? Math.min(1, (tick - up[id]) / CLIMB) : Math.max(0, seat.bent - dt * 0.8);
      bean.visible = seat.bent > 0;
      if (growing) bean.position.set(p.x, BED, p.z);
      const tallness = -BED * (seat.bent * seat.bent * (3 - 2 * seat.bent));
      bean.scale.set(0.75 + seat.bent * 0.5, Math.max(0.01, tallness), 0.75 + seat.bent * 0.5);
      bean.rotation.y = seat.bent * 2.5;
      if (!p?.here) return;
      foot.visible = lined || !fell[id] || growing;
      foot.position.set(lined ? place : p.x, lined || p.y >= -0.01 ? 0.022 : p.y - 0.02, lined ? 0 : p.z);
      foot.scale.setScalar(1 / (1 + Math.max(0, p.y)));
      let root = people[id]?.head;
      while (root?.parent && root.parent !== scene) root = root.parent;
      const smash = (tick - stomp[id] + COOLDOWN) / 20;
      if (root?.parent === scene && !fell[id] && !lined && stomp[id] && smash >= 0 && smash < 1) root.position.y += Math.sin(smash * Math.PI) * 0.55;
      if (root?.parent === scene && end && !results && id === winner) root.position.y += Math.abs(Math.sin(seconds * 7)) * 0.32;
      const flown = air - FLIGHT, x = xOf(target[id]), z = zOf(target[id]);
      if (thrown[id] && air >= 0 && !results) {
        if (air < FLIGHT) {
          const t = air / FLIGHT;
          fruit.visible = true;
          fruit.position.set(p.x + (x - p.x) * t, (BED + 1.5) * (1 - t) ** 1.8, p.z + (z - p.z) * t);
          fruit.rotation.set(t * 5, 0, t * 9);
          fruit.scale.setScalar(1.5);
        } else if (flown < 25 && tick - breaks[target[id]] < 12) {
          splat.visible = true;
          splat.position.set(x, -0.045, z);
          splat.scale.setScalar(0.65 + 0.6 * smooth(flown / 5));
        }
      }
      if (!fell[id] || results) return;
      if (ready(w, id)) {
        people[id]?.hand.add(held);
        held.visible = true;
      }
      const drop = smooth(age / LAND), recover = smooth((age - LAND - 6) / (DAZED - 6));
      if (root?.parent === scene && age < LAND + DAZED) {
        root.rotation.set(drop * (Math.PI * 2 + 1.32) - recover * 1.32, p.yaw, 0.38 * Math.sin(drop * Math.PI), 'YXZ');
        root.position.y = p.y + 0.58 * Math.sin(drop * Math.PI);
      }
      bed.visible = age > LAND - 15 && age < LAND + DAZED + 20;
      bed.position.set(p.x, BED - 0.05, p.z);
      bed.scale.setScalar(0.86 + 0.18 * Math.sin(Math.max(0, age - LAND) * 0.2) * (1 - recover));
      const t = (age - LAND + 2) / 60;
      if (t > 0 && t < 1.1) for (let j = 0; j < 18; j++) {
        const a = j * 2.4 + id, speed = 1.4 + (j % 5) * 0.33;
        dummy.position.set(p.x + Math.cos(a) * (0.25 + t * speed), BED + 0.4 + t * (3.5 + j % 4) - 5 * t * t, p.z + Math.min(0.6, Math.sin(a) * (0.25 + t * speed)));
        dummy.rotation.set(j + t * 5, a + t, t * 3);
        dummy.scale.setScalar(0.55);
        dummy.updateMatrix();
        dust.setMatrixAt(leaves++, dummy.matrix);
      }
    });
    dust.count = leaves;
    dust.instanceMatrix.needsUpdate = true;
    // Blossom comes down on whoever is left.
    const q = w.players[winner];
    petals.visible = !!end && !!q;
    if (!petals.visible) return;
    const cx = results ? 0 : q.x, cz = results ? 0 : q.z, wide = results ? 5 : 3;
    for (let i = 0; i < petals.count; i++) {
      const f = (seconds * (0.16 + (i % 7) * 0.012) + i * 0.618) % 1, a = i * 2.4, r = wide * Math.sqrt((i * 0.37) % 1);
      dummy.position.set(cx + Math.cos(a) * r + Math.sin(seconds + i) * 0.2, 4.6 * (1 - f), cz + Math.sin(a) * r);
      dummy.rotation.set(seconds * 2 + i, i, seconds + i * 2);
      dummy.scale.setScalar(0.7 + (i % 4) * 0.2);
      dummy.updateMatrix();
      petals.setMatrixAt(i, dummy.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  };
}
