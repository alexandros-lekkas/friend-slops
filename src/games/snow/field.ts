import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Anchors, Props } from '../game';
import type { LitScene } from '../../render/light';
import type { Actor } from '../../render/stage';
import { rand } from '../../render/kit';
import { fadeTo } from '../../render/makeway';
import { belly, bucket, cap, COAT, nose, pack, scarf, snowhead, snowman, suit, topHat } from './props';
import { bases, duration, FIRE, height, onPond, radius, spot, team, travel, type News, type Rink } from './rules';
import type { Snowfx } from './effects';

const frost = new T.Color('#eef6ff'), shade = new T.Color('#a9c4e2');
const TAU = 2 * Math.PI, FLAKES = 700;

/** They fall in the shader. The processor only says what time it is. */
function flurries(scene: T.Object3D) {
  const seeds = Float32Array.from({ length: FLAKES * 4 }, (_, i) => rand(i + 1));
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(FLAKES * 3), 3));
  geometry.setAttribute('seed', new T.Float32BufferAttribute(seeds, 4));
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: { value: 0 } },
    vertexShader: `
      attribute vec4 seed; uniform float time; varying float shown;
      void main() {
        vec3 p = vec3((seed.x - 0.5) * 34.0 + 0.7 * sin(time * 0.8 + seed.y * 27.0), 9.0 * fract(seed.z - time * (0.05 + seed.w * 0.05)), (seed.y - 0.5) * 40.0 + 0.4 * sin(time * 0.6 + seed.x * 40.0));
        vec4 view = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = projectionMatrix[1][1] * (14.0 + 16.0 * seed.w) / max(1.0, -view.z);
        shown = smoothstep(1.5, 4.0, -view.z) * 0.8;
      }`,
    fragmentShader: `
      varying float shown;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(0.88, 0.95, 1.0, shown * smoothstep(1.0, 0.35, d)); }`,
  });
  const snow = new T.Points(geometry, material);
  snow.frustumCulled = false;
  scene.add(snow);
  return material.uniforms.time;
}

/** Shows the way: a wedge that points along +z. */
function wedge(size: number) {
  const s = new T.Shape([[0, 1], [0.8, -0.45], [0, -0.12], [-0.8, -0.45]].map(([x, y]) => new T.Vector2(x * size, y * size)));
  return new T.ExtrudeGeometry(s, { depth: size * 0.22, bevelEnabled: false }).rotateX(Math.PI / 2);
}

/** Bodies arrive a little after their owners. */
const dressed = (root: T.Object3D) => !!(root.getObjectByProperty('isSkinnedMesh', true) as T.SkinnedMesh | undefined)?.geometry.attributes.position;

export function snowfield(scene: LitScene, fx: Snowfx) {
  const dynamic = new T.Group();
  scene.add(dynamic);
  const white = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75 });
  const marks = new T.MeshBasicMaterial({ color: '#8fa9ca', transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const dummy = new T.Object3D(), tint = new T.Color(), axis = new T.Vector3();
  function batch(geometry: T.BufferGeometry, max: number, skin: T.Material, shadows = false) {
    const mesh = new T.InstancedMesh(geometry, skin, max);
    mesh.castShadow = mesh.receiveShadow = shadows;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0, frost);
    dynamic.add(mesh);
    return mesh;
  }
  // The first of each has no size. So the card has met them all before anybody throws one, and the first throw does not stick.
  const walls = batch(bucket(), 1 + 49 * 3, white, true), balls = batch(pack(1, 20, 0.05), 49, white, true);
  const tracks = batch(new T.CircleGeometry(1, 9).rotateX(-Math.PI / 2), 260, marks);
  // Whose side somebody is on.
  const sides = batch(new T.RingGeometry(0.42, 0.5, 28).rotateX(-Math.PI / 2), 9, new T.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const batches = [walls, balls, tracks, sides];
  function write(mesh: T.InstancedMesh, x: number, y: number, z: number, sx: number, sy: number, sz: number, color?: T.Color) {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count, dummy.matrix);
    if (color) mesh.setColorAt(mesh.count, color);
    mesh.count++;
  }

  const pals = bases.map(({ x, z }, i) => {
    const pal = new T.Group().add(snowman(COAT[i])), head = new T.Group();
    const faces = [snowhead(false), snowhead(true)];
    head.position.y = 1.62;
    head.add(...faces);
    pal.add(head);
    pal.position.set(x, 0, z);
    pal.rotation.y = i ? 0 : Math.PI;
    const ring = new T.Mesh(new T.TorusGeometry(1.7, 0.05, 6, 56).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: COAT[i] }));
    ring.position.set(x, 0.03, z);
    scene.add(pal, ring);
    const hat = topHat(COAT[i]);
    dynamic.add(hat);
    // Every hat it was brought goes on top of its own.
    const won = Array.from({ length: 9 }, () => topHat(COAT[1 - i]));
    head.add(...won);
    return { pal, ring, head, faces, hat, won, had: 0, grew: -9, shook: -9 };
  });
  const people = Array.from({ length: 8 }, (_, id) => {
    const color = COAT[team(id)];
    const wear = { scarf: scarf(color), belly: belly(), suit: suit(color), cap: cap(), nose: nose() };
    for (const thing of Object.values(wear)) thing.scale.setScalar(0.001);
    return { ...wear, root: undefined as T.Object3D | undefined, tumbled: false, size: { belly: 0, suit: 0, cap: 0 } };
  });
  const glow = new T.MeshBasicMaterial({ color: '#ffffff' });
  const pointer = mergeGeometries([new T.ConeGeometry(0.42, 0.55, 4).rotateX(Math.PI).translate(0, 0.27, 0), new T.CylinderGeometry(0.2, 0.2, 0.42, 4).translate(0, 0.72, 0)])!;
  const above = new T.Mesh(pointer, glow), below = new T.Mesh(wedge(0.4), glow.clone());
  dynamic.add(above, below);
  const time = flurries(dynamic);
  const feet: { x: number; z: number; size: number; yaw: number; end: number }[] = [];
  const last = Array.from({ length: 8 }, () => ({ x: 0, z: 0, side: 1 }));
  const met = new WeakSet<T.Object3D>(), peeked: T.Object3D[] = [];
  let before = 0, now: Rink | undefined, stage = true;

  /** Where this player should go next. */
  function goal({ state: { hats, coats } , players }: Rink, me: number): { at: { x: number; z: number }; color: string; high: number } | undefined {
    const t = team(me), own = hats[t], theirs = hats[1 - t];
    if (coats[me].ride) return;
    if (coats[me].ice) return { at: FIRE, color: '#ffb347', high: 3.4 };
    if (theirs.by === me) return { at: bases[t], color: COAT[t], high: 3.1 + now!.state.score[t] * 0.3 };
    if (own.by >= 0) return { at: players[own.by], color: COAT[t], high: 2.7 };
    if (own.until) return { at: own, color: COAT[t], high: 1.5 };
    if (theirs.by >= 0) return;
    return { at: theirs, color: COAT[1 - t], high: theirs.until ? 1.5 : 3.1 + now!.state.score[1 - t] * 0.3 };
  }

  function draw(w: Rink, dt: number, seconds: number, me: number, anchors: Anchors[]) {
    const { clock, players, state: { hats, coats, shots, score } } = w, playing = clock > 0 && clock < duration;
    now = w;
    time.value = seconds;
    fx.begin(dt);
    for (const o of peeked.splice(0)) o.visible = false;
    for (const mesh of batches) {
      mesh.count = 0;
      dummy.rotation.set(0, 0, 0);
      write(mesh, 0, -5, 0, 0, 0, 0, frost);
    }
    if (clock < before) { feet.length = 0; for (const pal of pals) pal.had = 0; }
    before = clock;

    pals.forEach((pal, t) => {
      // Behind everybody in the lobby and for the results, with what they won on their heads.
      const base = stage ? { x: t ? 3 : -3, z: -2.3 } : bases[t];
      pal.pal.position.set(base.x, 0, base.z);
      pal.pal.rotation.y = t || stage ? 0 : Math.PI;
      pal.ring.position.set(base.x, 0.03, base.z);
      const { by, until, x, z } = hats[t], worn = playing && by >= 0 ? anchors[by]?.head : undefined;
      // It looks after whoever comes too near, and after its hat.
      const near = players.filter(p => p.here && playing && (p.id === by || (team(p.id) !== t && Math.hypot(p.x - base.x, p.z - base.z) < 7)))
        .sort((a, b) => Math.hypot(a.x - base.x, a.z - base.z) - Math.hypot(b.x - base.x, b.z - base.z))[0];
      const to = near ? Math.atan2(Math.sin(Math.atan2(near.x - base.x, near.z - base.z) - (t ? 0 : Math.PI)), Math.cos(Math.atan2(near.x - base.x, near.z - base.z) - (t ? 0 : Math.PI))) : Math.sin(seconds * 0.6 + t) * 0.25;
      pal.head.rotation.y += (T.MathUtils.clamp(to, -2, 2) - pal.head.rotation.y) * Math.min(1, dt * 6);
      const bare = playing && (by >= 0 || until > 0);
      pal.head.rotation.z = bare ? Math.sin(seconds * 31) * 0.035 : Math.sin(seconds * 1.3 + t) * 0.03;
      const sad = bare || (clock >= duration && score[t] < score[1 - t]);
      pal.faces[0].visible = sad;
      pal.faces[1].visible = !sad;
      const place = worn ?? (bare ? dynamic : pal.head);
      if (pal.hat.parent !== place) place.add(pal.hat);
      pal.hat.rotation.set(0, 0, 0);
      if (worn) { pal.hat.position.set(0, -0.06, 0); pal.hat.rotation.z = 0.1 * Math.sin(seconds * 9); pal.hat.scale.setScalar(1.22); }
      else if (bare) { pal.hat.position.set(x, 0.12 + Math.abs(Math.sin(seconds * 4)) * 0.22, z); pal.hat.rotation.set(0, seconds * 2, 0.2); pal.hat.scale.setScalar(1.3); }
      else { pal.hat.position.set(0, 0.62, 0); pal.hat.scale.setScalar(1); }
      if (score[t] !== pal.had) { pal.had = score[t]; pal.grew = seconds; }
      const pop = Math.max(0, 1 - (seconds - pal.grew) * 2.5);
      pal.won.forEach((hat, i) => {
        hat.visible = i < score[t];
        hat.position.set(0.03 * Math.sin(i * 2.4 + seconds * 2) * i, (bare ? 0.62 : 0.95) + i * 0.33 + (i === score[t] - 1 ? pop * 1.4 : 0), 0);
        hat.rotation.set(0, i * 0.8, 0.07 * Math.sin(i * 2.1 + seconds * 1.7));
        hat.scale.setScalar(0.86);
      });
    });

    people.forEach((one, id) => {
      const p = players[id], c = coats[id], a = anchors[id];
      if (!a) return;
      if (one.scarf.parent !== a.chest) { a.chest.add(one.scarf, one.belly, one.suit); a.head.add(one.cap, one.nose); }
      const on = playing && !!p?.here, hatted = hats.some(h => h.by === id && on);
      const want = { cap: on && c.hits > 0 && !hatted && !c.ride, belly: on && c.hits === 2, suit: on && !!c.ice };
      for (const k of ['cap', 'belly', 'suit'] as const) {
        const s = one.size[k] += ((want[k] ? 1 : 0) - one.size[k]) * Math.min(1, dt * 16);
        // In the countdown too small to see, for the same reason as below.
        one[k].visible = s > 0.02 || !clock;
        one[k].scale.setScalar(Math.max(0.001, s));
      }
      one.nose.visible = one.suit.visible;
      one.nose.scale.copy(one.suit.scale);
      one.scarf.visible = !c?.ice || !on;
      one.scarf.scale.setScalar(1);
      if (!on) return;
      if (!c.ride && one.root?.visible && (one.root.userData.fade ?? 1) > 0.5) write(sides, p.x, 0.022, p.z, c.ice ? 1.5 : 1, 1, c.ice ? 1.5 : 1, tint.set(COAT[team(id)]));
      const mine = last[id], far = Math.hypot(p.x - mine.x, p.z - mine.z), speed = Math.hypot(p.vx, p.vz);
      if (far > 0.55 && p.y < 0.05 && !c.ride) {
        const yaw = Math.atan2(p.x - mine.x, p.z - mine.z);
        mine.side *= -1;
        if (far < 2 && !onPond(p)) feet.push({ x: p.x + Math.cos(yaw) * 0.11 * mine.side, z: p.z - Math.sin(yaw) * 0.11 * mine.side, size: c.ice ? 0.3 : 0.1, yaw, end: clock + 6 });
        if (speed > 5.5) for (let i = 0; i < 2; i++) fx.spray(p.x, 0.06, p.z, -p.vx * 0.2, -p.vz * 0.2);
        Object.assign(mine, { x: p.x, z: p.z });
      }
    });

    // Whoever comes between you and the camera is seen through, and making the shaders for that takes a moment, as for closed eyes.
    // Better now, for a single picture, than in play.
    if (!clock) for (const { pal, ring } of pals) if (!met.has(pal)) { met.add(pal); fadeTo(pal, 0.96, 1); fadeTo(ring, 0.96, 1); }
    if (!clock) for (const { root } of people) if (root?.visible && !met.has(root) && dressed(root)) {
      met.add(root);
      root.traverse(o => { if (o instanceof T.Mesh && !(o instanceof T.SkinnedMesh) && !o.visible) { o.visible = true; peeked.push(o); } });
      fadeTo(root, 0.96, 1);
    }

    for (const { x, z, hp, made, until } of w.state.walls) {
      if (stage && z > 0) continue;
      const salt = Math.floor((x + 10) * 491 + (z + 14) * 17);
      const rise = Math.min(1, (clock - made) * 6 + 0.1, until > 900 ? 1 : (until - clock) * 2 + 0.05);
      for (let i = 0; i < hp; i++) {
        const up = T.MathUtils.clamp(rise * 3 - i, 0.02, 1), wide = [0.62, 0.55, 0.4][i];
        dummy.rotation.set(0, rand(salt + i) * TAU, 0);
        tint.copy(frost).lerp(shade, 0.34 - i * 0.13 + rand(salt + i + 9) * 0.16);
        write(walls, x + (rand(salt + i + 4) - 0.5) * 0.08, [0, 0.49, 0.95][i] * rise, z + (rand(salt + i + 5) - 0.5) * 0.08, wide, [0.53, 0.5, 0.43][i] * up, wide, tint);
      }
    }
    for (const s of shots) {
      const r = radius(s, clock), at = spot(s, clock), far = travel(s, clock);
      let y = height(s, clock);
      axis.set(s.dz, 0, -s.dx).normalize();
      const inside = s.roll ? players.filter(p => p.here && coats[p.id].ride === s.id) : [];
      inside.forEach((p, i) => {
        const root = people[p.id].root;
        if (!root) return;
        // Head over heels, and the ball bumps over whoever is in it.
        const turn = far / Math.max(r, 0.7) + i * 2.1;
        root.quaternion.setFromAxisAngle(axis, turn);
        y = Math.max(y, Math.min(1.3, -Math.cos(turn) * 1.3 + 0.1));
        root.position.set(0, -0.34, 0).applyQuaternion(root.quaternion);
        root.position.x += at.x;
        root.position.z += at.z;
        people[p.id].tumbled = true;
      });
      for (const p of inside) if (people[p.id].root) people[p.id].root!.position.y += y;
      dummy.quaternion.setFromAxisAngle(axis, far / r);
      write(balls, at.x, y, at.z, r, r, r, frost);
      if (s.roll) {
        for (let i = 0; i < 2; i++) fx.spray(at.x - s.dx * r * 0.7 + (Math.random() - 0.5) * r, 0.1, at.z - s.dz * r * 0.7 + (Math.random() - 0.5) * r, -s.dx * 1.5, -s.dz * 1.5, 1 + r);
        const end = feet.at(-1);
        if (!end || Math.hypot(end.x - at.x, end.z - at.z) > 0.3) feet.push({ x: at.x, z: at.z, size: r * 0.62, yaw: Math.atan2(s.dx, s.dz), end: clock + 5 });
      } else fx.spray(at.x, y, at.z, 0, 0, 0.8);
    }
    while (feet.length > 250) feet.shift();
    for (let i = feet.length; i--;) if (feet[i].end <= clock) feet.splice(i, 1);
    for (const f of feet) {
      const fade = Math.min(1, f.end - clock);
      dummy.rotation.set(0, f.yaw, 0);
      write(tracks, f.x, 0.014, f.z, f.size * 0.75 * fade, 1, Math.max(0.17, f.size) * fade);
    }
    for (const mesh of batches) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }

    const to = playing && players[me] ? goal(w, me) : undefined, self = players[me];
    above.visible = !!to;
    below.visible = false;
    if (to) {
      const dx = to.at.x - self.x, dz = to.at.z - self.z, far = Math.hypot(dx, dz);
      (above.material as T.MeshBasicMaterial).color.set(to.color);
      above.position.set(to.at.x, to.high + Math.abs(Math.sin(seconds * 4)) * 0.3, to.at.z);
      above.rotation.y = seconds * 1.6;
      // As large from afar.
      above.scale.setScalar(T.MathUtils.clamp(far / 7, 1, 2.6));
      below.visible = far > 3.2;
      (below.material as T.MeshBasicMaterial).color.set(to.color);
      const reach = 1.75 + Math.sin(seconds * 6) * 0.09;
      below.position.set(self.x + dx / far * reach, 0.1, self.z + dz / far * reach);
      below.rotation.y = Math.atan2(dx, dz);
    }
    fx.end(dt);
  }

  const props = (): Props<Rink> => ({
    press() {},
    frame(s) { stage = !s; now = s?.world ?? now; return undefined; },
    pose(actor: Actor, id: number) {
      const one = people[id];
      one.root = actor.person.root;
      if (one.tumbled) { one.root.rotation.set(0, 0, 0); one.tumbled = false; }
      const c = now?.state.coats[id];
      if (stage && now && now.clock >= duration) {
        const { score } = now.state, ahead = score[team(id)] - score[1 - team(id)];
        if (ahead) actor.mood.act = ahead > 0 ? 'win' : 'lose';
      }
      if (!c || !now || stage || now.clock <= 0) return;
      const age = now.clock - c.threw;
      if (age >= 0 && age < 0.55) { actor.person.motion.toss = age; actor.person.motion.overarm = true; }
      actor.mood.scared = c.ride ? 1 : 0;
      if (c.ride) actor.mood.act = 'lose';
    },
  });
  return {
    draw, props,
    stage: () => stage,
    tell: (e: News) => fx.tell(e),
    /** Snowmen hop, and whoever is in a ball is where the ball is. */
    pose(id: number, runner: { x: number; y: number; z: number; yaw: number }) {
      const c = now?.state.coats[id];
      if (!c || !now) return;
      const s = c.ride ? now.state.shots.find(o => o.id === c.ride) : undefined;
      if (s) Object.assign(runner, spot(s, now.clock));
      else if (c.ice) {
        const { vx, vz } = now.players[id];
        runner.y += Math.abs(Math.sin(now.clock * 9)) * 0.2 * Math.min(1, Math.hypot(vx, vz));
      }
    },
    arms(w: Rink, id: number, at: number, person: { arms(side: number, lift: number, spread: number, bend: number): void }) {
      const c = w.state.coats[id];
      for (const side of [0, 1]) {
        const out = side ? 1 : -1;
        if (c.ride) person.arms(side, -2.4 + Math.sin(at * 17 + side * 2) * 0.6, out * 0.8, -0.3);
        else if (c.ice) person.arms(side, 0.1, out * 0.06, -0.2);
        // One hand keeps the hat on.
        else if (side && w.state.hats.some(h => h.by === id) && w.clock - c.threw > 0.55) person.arms(side, -2.75, 0.35, -0.75);
      }
    },
  };
}
