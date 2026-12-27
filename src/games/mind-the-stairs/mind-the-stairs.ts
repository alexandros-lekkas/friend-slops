import { Group, MathUtils, Mesh, MeshBasicMaterial, RingGeometry, Shape as Outline, ShapeGeometry, Vector2 } from 'three';
import { look, Particles, Shape } from '../../render/particles';
import { swaying } from '../../settings';
import { game } from '../game';
import type { Open } from '../load';
import { FLOORS, height, ITEMS, PROPS } from './course';
import { house } from './house';
import { along, broken, CALL, closePhysics, grip, heading, HEAVE, LIMIT, REST, rules, wrap, type Heave, type ItemEvent, type State, type World } from './move';
import { warmPhysics } from './physics';
import { furniture } from './woodwork';

await warmPhysics();

const CHIP = ['#3f7f8a', '#f4ecd8', '#c4543a', '#8a5637'].map((c) => look(Shape.chip, c, { life: [0.7, 1.3], size: [0.05, 0.11], gravity: 12, drag: 0.6, spin: 10 }));
const SWEAT = look(Shape.drop, '#bfe6f2', { life: [0.4, 0.7], size: [0.02, 0.035], gravity: 9, drag: 0.4, stretch: 0.4 });
const NOTE = look(Shape.ring, '#fff2cf', { alpha: 0.5, life: [0.35, 0.45], size: [0.3, 0.4], grow: 3.4 });

/** The ends of the load stand on different steps. */
function rest(s: State) {
  const { width, depth } = ITEMS[s.item], c = Math.cos(s.yaw), n = Math.sin(s.yaw);
  const at = (x: number, z: number) => height(s.x + x * c + z * n, s.z - x * n + z * c);
  const [a, b, front, back] = [at(-width / 2, 0), at(width / 2, 0), at(0, depth / 2), at(0, -depth / 2)];
  return { y: (a + b) / 2, roll: Math.atan2(b - a, width), pitch: Math.atan2(back - front, depth) };
}

const open: Open = (app) => {
  let shown: State | undefined, lastClock = 0, age = 0, mine = 0, count = 2, now = 0, pressed = -9, tall = false;
  const lift = { y: 0, roll: 0, pitch: 0 };
  /** Where a blow has thrown the load, on a spring. */
  const kick = { y: 0, v: 0, roll: 0, w: 0 };
  const bits = new Particles();
  const burst = (looks: ReturnType<typeof look>[], n: number, x: number, y: number, z: number, speed: number, up: number, floor = -1e3) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8);
      bits.spawn(looks[i % looks.length], x + Math.cos(a) * 0.15, y, z + Math.sin(a) * 0.15, Math.cos(a) * v, up * (0.5 + Math.random()), Math.sin(a) * v, 1, floor);
    }
  };
  /** Seconds since this one threw their weight in. Your own counts from the press, not from when the host has heard of it. */
  const since = (s: State, id: number) => {
    const told = now - (s.heaves[id] ?? -9);
    return id === mine && now - pressed < 1 ? now - pressed : told;
  };
  return game<World, Heave, ItemEvent>({
    title: 'Mind the Stairs',
    players: [1, 8],
    rules,
    floor: true,
    music: 'sneaky',
    tension: ({ clock, state }) => Math.min(1, clock / LIMIT * 0.6 + state.delivered * 0.2),
    sounds: ['heavy-thud', 'soft-thud', 'wood-knock', 'wood-tumble', 'wood-creak', 'glass-shatter', 'metal-clang', 'metal-rattle', 'crowd-cheer', 'cloth-flap', 'toy-squeak'],
    stopped() { closePhysics(); shown = undefined; },
    color: '#f0ce8d',
    style: { letters: '#f7eed6', plate: '#254c49', font: 'Lexend, sans-serif' },
    // No night mist: `air` is the banks that lie over the island.
    mood: {
      sun: ['#ffe2b0', 3.6], direction: [-22, 30, 20], sky: ['#dcecf2', '#b48a62', 1.25],
      fog: ['#b9d3dc', 0.0012], air: 0, zenith: '#5f9fca', exposure: 1.18, glow: 1.1, saturation: 1.08, contrast: 1.05,
    },
    winner({ state: s }) { return `${s.delivered} of 3 · ${broken(s)} broken`; },
    prompt({ clock, state: s }) {
      const left = Math.ceil(LIMIT - clock);
      return `${s.next ? 'Loaded!' : ITEMS[s.item].name}  ·  ${s.delivered}/3  ·  ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    },
    props: () => ({
      press({ world }) {
        if (world.state.next || now - pressed < REST) return;
        pressed = now;
        app.sound.effect('cloth-flap', { gain: 0.8 });
      },
      frame: () => undefined,
      pose() {},
    }),
    buttons: [{ label: 'Heave', key: 'KeyE', icon: 'up', action: { k: 'heave' }, ready: ({ clock, state }, me) => Math.min(1, (clock - (state.heaves[me] ?? -9)) / REST) }],
    event(event, _me, sound, juice) {
      const s = shown;
      if (event === 'heave' && now - pressed > 0.8) sound.effect('cloth-flap', { gain: 0.8 });
      if (event === 'together') { sound.effect('wood-creak'); sound.effect('soft-thud', { rate: 1.2 }); kick.v += 1.5; }
      if (event === 'loaded') { sound.effect('heavy-thud'); sound.effect('crowd-cheer', { gain: 0.6, wait: 0.12 }); juice.shake(0.012); }
      if (event === 'break') sound.effect('glass-shatter', { rate: 0.95 + Math.random() * 0.15 });
      if (event === 'knock') sound.effect(s?.item === 2 ? 'metal-clang' : 'heavy-thud', { gain: 0.8 });
      if (event === 'piano') { sound.effect('wood-tumble'); sound.effect('metal-rattle', { rate: 0.55, gain: 0.8 }); }
      if (event === 'knock' && s?.item === 2) sound.effect('toy-squeak', { wait: 0.18 });
      if (!s) return;
      const y = lift.y + 0.5;
      if (event === 'loaded') juice.burst('confetti', s.x, y + 0.6, s.z, 2);
      if (event === 'knock' || event === 'piano' || event === 'break') {
        kick.v += 2.2; kick.w += (Math.random() < 0.5 ? -1 : 1) * 2.4; juice.shake(0.022);
        for (const side of [-1, 1]) {
          const x = Math.cos(s.yaw) * side * ITEMS[s.item].width / 2, z = -Math.sin(s.yaw) * side * ITEMS[s.item].width / 2;
          juice.burst('dust', s.x + x, y, s.z + z, 0.8);
        }
        if (s.item === 1) bits.spawn(NOTE, s.x, y + 0.9, s.z);
      }
    },
    view(camera, w, dt, stage) {
      if (stage) { shown = undefined; pressed = -9; return false; }
      const s = w.state;
      count = w.players.length;
      // Between two snapshots, and over a gap in them, the load goes on the way it was going.
      age = w.clock === lastClock ? age + dt : 0;
      now = w.clock + Math.min(age, 0.3);
      const ahead = s.next ? 0 : Math.min(age, 0.16);
      const x = s.x + s.vx * ahead, z = s.z + s.vz * ahead, yaw = s.yaw + s.spin * ahead;
      if (!shown || shown.item !== s.item || w.clock < lastClock || Math.hypot(x - shown.x, z - shown.z) > 3) {
        shown = { ...s };
        Object.assign(lift, rest(shown));
      } else {
        const ease = 1 - Math.exp(-13 * dt);
        shown = { ...s, x: MathUtils.lerp(shown.x, x, ease), z: MathUtils.lerp(shown.z, z, ease), yaw: shown.yaw + wrap(yaw - shown.yaw) * ease };
        const to = rest(shown), soft = 1 - Math.exp(-11 * dt);
        for (const k of ['y', 'roll', 'pitch'] as const) lift[k] = MathUtils.lerp(lift[k], to[k], soft);
      }
      lastClock = w.clock;
      const step = Math.min(dt, 0.04);
      kick.v += (-kick.y * 190 - kick.v * 13) * step; kick.y += kick.v * step;
      kick.w += (-kick.roll * 150 - kick.w * 9) * step; kick.roll += kick.w * step;
      const narrow = tall = camera.aspect < 1, wide = camera.aspect > 1.95;
      camera.fov = narrow ? 50 : wide ? 38 : 40;
      const px = shown.x, py = lift.y;
      camera.position.set(px, py + (narrow ? 8.1 : 6.4), shown.z + (narrow ? 6 : 5.8));
      camera.lookAt(px, py + 0.5, shown.z - (narrow ? 0.45 : 0.5));
      camera.updateProjectionMatrix();
      return true;
    },
    pose(id, n, runner) {
      if (!shown) return;
      // Feet first: whoever heaves goes down and then up with it.
      const t = since(shown, id), effort = t < HEAVE + 0.2 ? Math.sin(t / (HEAVE + 0.2) * Math.PI) : 0;
      const at = grip(shown, id, n, 0.3 + effort * 0.05);
      Object.assign(runner, { ...at, y: height(at.x, at.z) + Math.max(0, kick.y) * 1.3, yaw: heading(shown.x - at.x, shown.z - at.z) + Math.sin(now * 9 + id * 2) * Math.min(0.12, Math.abs(kick.roll)) });
    },
    arms(w, id, time, actor) {
      const s = w.state, t = since(s, id), heave = t >= 0 && t < HEAVE ? 0.35 : 0, moving = Math.min(1, Math.hypot(s.vx, s.vz) + (id === mine && app.controls.pushes ? 0.6 : 0));
      for (const side of [0, 1]) actor.arms(side, -1.02 - heave - moving * 0.08 + Math.sin(time * 7 + id + side * 2) * 0.05 * moving, (side ? 1 : -1) * (0.12 + Math.min(0.5, Math.abs(kick.roll) * 3)), -0.42 - heave);
    },
    scene(scene) {
      const room = house(), pieces = ITEMS.map((_, i) => furniture(i));
      const carried = new Group(), tilt = new Group();
      tilt.add(...pieces);
      carried.add(tilt);
      const arrow = new Group(), bright = new MeshBasicMaterial({ color: '#fff2be', transparent: true, opacity: 0.95, depthTest: false, depthWrite: false });
      const mark = new ShapeGeometry(new Outline([[-0.42, -0.2], [0, 0.18], [0.42, -0.2], [0.42, 0.02], [0, 0.4], [-0.42, 0.02]].map(([x, y]) => new Vector2(x, y))));
      for (const row of [0, 1]) {
        const m = new Mesh(mark, bright);
        m.position.y = row * 0.38;
        m.renderOrder = 3;
        arrow.add(m);
      }
      const ring = new Mesh(new RingGeometry(0.33, 0.41, 28).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: 0.85, depthWrite: false }));
      room.root.add(carried, arrow, ring);
      scene.add(room.root, bits.mesh);
      const gone = new Set<number>();
      let sweat = 0;
      return (w, dt, seconds, me) => {
        const s = shown;
        mine = me;
        bits.begin(dt);
        bits.end();
        // Before the round everybody stands on the pavement, and the house front is behind them.
        room.root.position.set(s ? 0 : 5, s ? 0 : -FLOORS[2] + 0.02, s ? 0 : -13.1);
        room.across.visible = !!s;
        room.root.rotation.y = s ? 0 : Math.PI;
        for (const [i, item] of pieces.entries()) item.visible = i === (s?.item ?? 0);
        for (const [id, prop] of room.props.entries()) {
          const smashed = !!(w.state.broken & (1 << id));
          prop.shards.visible = smashed;
          prop.intact.visible = !smashed;
          if (smashed && !gone.has(id) && s && w.clock > 0.2) {
            const { x, z } = PROPS[id], y = height(x, z);
            burst(CHIP, 24, x, y + 0.6, z, 2.4, 3.4, y + 0.03);
          }
          if (smashed) gone.add(id); else gone.delete(id);
        }
        for (const l of room.lintels) l.mesh.visible = !s || !l.across || s.z > l.z - 0.35 || s.z < l.z - 7 || Math.abs(s.x - l.x) > 3.5;
        arrow.visible = !!s && !s.next;
        ring.visible = !!s && !!w.players[me]?.here;
        if (!s) {
          carried.position.set(3.3, FLOORS[2], -12.1);
          carried.rotation.y = 2.9;
          tilt.rotation.set(0, 0, 0);
          return;
        }
        const heft = Math.sin(seconds * 8) * 0.018 * Math.min(1, Math.hypot(s.vx, s.vz));
        carried.position.set(s.x, lift.y + 0.4 + heft + kick.y * 1.1, s.z);
        carried.rotation.y = s.yaw;
        tilt.rotation.set(lift.pitch, 0, lift.roll + kick.roll + heft * 0.8);
        const spot = grip(s, mine, count, 0.3);
        ring.position.set(spot.x, height(spot.x, spot.z) + 0.11, spot.z);
        // A friend is heaving and you are not yet: now.
        const called = since(s, me) > REST && w.players.some((p) => p.id !== me && p.here && !p.bot && since(s, p.id) < CALL);
        ring.scale.setScalar(MathUtils.lerp(ring.scale.x, called ? 1.55 : 1, 1 - Math.exp(-18 * dt)));
        // Whoever throws their weight in sweats for it.
        if ((sweat -= dt) < 0 && swaying()) {
          sweat = 0.06;
          for (const p of w.players) if (p.here && since(s, p.id) < HEAVE) {
            const at = grip(s, p.id, count, 0.3);
            bits.spawn(SWEAT, at.x, height(at.x, at.z) + 1.6, at.z, (Math.random() - 0.5) * 2.4, 1.8, (Math.random() - 0.5) * 2.4);
          }
        }
        if (!arrow.visible) return;
        // Clear of the friend in front, who stands taller on the screen when they walk away from the camera.
        const away = Math.max(0, s.z - along(s, 2.9).z) / 2.9, reach = 2.7 + away * (tall ? 2 : 1.1) + Math.sin(seconds * 4) * 0.14;
        const spotAhead = along(s, reach), before = along(s, reach - 0.4);
        arrow.position.set(spotAhead.x, MathUtils.lerp(height(spotAhead.x, spotAhead.z), lift.y, away) + 0.2, spotAhead.z);
        arrow.rotation.order = 'YXZ';
        arrow.rotation.set(-Math.PI / 2, heading(before.x - spotAhead.x, before.z - spotAhead.z), 0);
      };
    },
  })(app);
};

export default open;
