import { Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { game } from '../game';
import type { Open } from '../load';
import { height, ITEMS } from './course';
import { house } from './house';
import { broken, closePhysics, grip, heading, LIMIT, rules, target, wrap, type ItemEvent, type State, type World } from './move';
import { warmPhysics } from './physics';
import { furniture, workshop } from './woodwork';

await warmPhysics();

const open: Open = (app) => {
  let shown: State | undefined;
  let lastClock = 0;
  return game<World, never, ItemEvent>({
    title: 'Mind the Stairs',
    players: [1, 8],
    rules,
    floor: true,
    stopped() { closePhysics(); shown = undefined; },
    color: '#f0ce8d',
    style: { letters: '#f7eed6', plate: '#254c49', font: 'Lexend, sans-serif' },
    mood: {
      sun: ['#ffdfac', 3.5], direction: [-24, 36, 20], sky: ['#d9eee9', '#c58d65', 1.5],
      fog: ['#c7d2c4', 0.009], zenith: '#799eac', exposure: 1.12,
    },
    winner({ state: s }) { return `${s.delivered}/3 delivered · ${broken(s)} broken · ${s.scuffs} bumps`; },
    prompt({ clock, state: s }) {
      const left = Math.ceil(LIMIT - clock);
      const time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      const item = s.next ? 'Loaded!' : ITEMS[s.item].name;
      return `${item}  ·  ${s.delivered}/3  ·  ${time}`;
    },
    event(event, _me, sound) {
      sound.effect(event === 'loaded' ? 'found' : event === 'break' ? 'knock' : 'land');
    },
    view(camera, w, dt, stage) {
      if (stage) return false;
      const s = w.state;
      if (!shown || shown.item !== s.item || w.clock < lastClock || Math.hypot(s.x - shown.x, s.z - shown.z) > 3) shown = { ...s };
      else {
        const ease = 1 - Math.exp(-14 * dt);
        shown = {
          ...s, x: MathUtils.lerp(shown.x, s.x, ease), z: MathUtils.lerp(shown.z, s.z, ease),
          yaw: shown.yaw + wrap(s.yaw - shown.yaw) * ease,
        };
      }
      lastClock = w.clock;
      const { x, z } = shown, y = height(x, z), narrow = camera.aspect < 1;
      camera.fov = narrow ? 56 : 45;
      camera.position.set(x, y + (narrow ? 12.2 : 9.6), z + 7.5);
      camera.lookAt(x, y - 0.5, z - 2);
      camera.updateProjectionMatrix();
      return true;
    },
    pose(id, count, runner) {
      if (!shown) return;
      const at = grip(shown, id, count, 0.36);
      Object.assign(runner, { ...at, y: height(at.x, at.z), yaw: heading(shown.x - at.x, shown.z - at.z) });
    },
    scene(scene) {
      const cut = workshop(), room = house(cut);
      const pieces = ITEMS.map((_, i) => furniture(i, cut));
      const arrow = new Group(), material = new MeshBasicMaterial({ color: '#fff2be', transparent: true, opacity: 0.9 });
      const strip = new PlaneGeometry(0.115, 0.41);
      for (const side of [-1, 1]) {
        const mark = new Mesh(strip, material);
        mark.position.x = side * 0.13;
        mark.rotation.z = side * 0.65;
        arrow.add(mark);
      }
      const grips = Array.from({ length: 8 }, () => {
        const dot = cut(scene, '#f6bf6c', 0, 0, 0, 0.22, 0.07, 0.22, 0.034);
        dot.castShadow = false;
        return dot;
      });
      scene.add(room.root, ...pieces, arrow);
      return (w, _dt, seconds, me) => {
        const s = shown;
        for (const [i, item] of pieces.entries()) item.visible = i === (s?.item ?? 0);
        const piece = pieces[s?.item ?? 0];
        const x = s?.x ?? 0, z = s?.z ?? -2.05;
        piece.position.set(x, height(x, z) + 0.55, z);
        piece.rotation.y = s?.yaw ?? -0.14;
        for (const [id, prop] of room.props.entries()) {
          prop.shards.visible = !!(w.state.broken & (1 << id));
          prop.intact.visible = !prop.shards.visible;
        }
        for (const [id, dot] of grips.entries()) {
          dot.visible = !!s && id === me && !!w.players[id]?.here;
          if (s && dot.visible) {
            const at = grip(s, id, w.players.length);
            dot.position.set(at.x, height(s.x, s.z) + 1.18, at.z);
          }
        }
        arrow.visible = !!s && !s.next;
        if (!s || !arrow.visible) return;
        const next = target(s), distance = Math.hypot(next.x - x, next.z - z);
        const ahead = distance ? Math.min(1, (2.0 + Math.sin(seconds * 3) * 0.15) / distance) : 0;
        const ax = MathUtils.lerp(x, next.x, ahead), az = MathUtils.lerp(z, next.z, ahead);
        arrow.position.set(ax, height(ax, az) + 0.25, az);
        arrow.rotation.order = 'YXZ';
        arrow.rotation.set(-Math.PI / 2, heading(x - next.x, z - next.z), 0);
      };
    },
  })(app);
};

export default open;
