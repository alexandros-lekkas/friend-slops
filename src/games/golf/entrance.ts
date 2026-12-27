import { Vector3 } from 'three';
import { reducedMotion } from '../../settings';
import { game } from '../game';
import type { Open } from '../load';
import type { Session } from '../party/session';
import { paint, park, shore, sunset, type Park } from './place';
import { golf, holes, LENGTH, LIMIT, rolling, WIDTH, type Course, type News, type Shot } from './rules';
import './golf.css';

/** So far one pulls for all of it, in pixels: a thumb on the pad, and a mouse anywhere. */
const PULL = 80, WIDE = 170;
const effects = ['wood-knock', 'rubber-bounce', 'spring-release', 'glass-clink', 'heavy-thud', 'crowd-cheer', 'crowd-clap', 'water-plop', 'splash-big', 'toy-squeak'];
/** What the silly thing of each hole sounds like when a ball hits it. */
const voices = ['metal-clang', 'wood-knock', 'splash-big', 'glass-clink', 'toy-squeak'];

const entrance: Open = app => {
  let session: Session<Course, Shot, News> | undefined, place: Park | undefined;
  let ax = 0, az = 0, drag: { id: number; x: number; y: number; full: number } | undefined;
  let charging = false, charge = 0, angle = 0, taught = false;
  const eye = new Vector3(), look = new Vector3(), want = new Vector3();
  let staged = true, wide = 0, party = 0;
  /** Let go while the ball still rolled, or before the host had seen it stop: it goes as soon as it can. */
  let shot: (Shot & { left: number; again: number }) | undefined;
  /** When each last putted, for the swing. */
  const swung: number[] = [];
  const pad = document.createElement('button');
  pad.className = 'golf-putt'; pad.type = 'button'; pad.ariaLabel = 'Drag back and release to putt. E or right trigger to charge. Arrow keys or right stick to aim.';
  // A hand pulls the ball back like a slingshot, over and over, until you have done it yourself.
  pad.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true"><g class="aim"><path class="way" d="M60 46V14m-13 14 13-14 13 14"/><path class="band" d="M60 60v34"/></g><circle class="ball" cx="60" cy="58" r="13"/><g class="hand"><path d="M54 84c0-8 12-8 12 0v16l11 3c6 2 8 6 7 12l-2 9H58l-13-17c-4-6 3-11 8-6l1 1z"/></g></svg>`;
  pad.hidden = true;
  const shoot = () => {
    const s = session, b = s?.world.state.balls[s.me];
    if (!s || !b || s.finished || b.sunk || Math.hypot(ax, az) < 0.04) return;
    shot = { x: ax, z: az, hole: s.world.state.hole, strokes: b.strokes, left: 2.5, again: 0 };
  };
  const visit = game<Course, Shot, News>({
    freeCursor: true, floor: (w, seat) => (w.players[seat]?.y ?? 0) <= 0.001,
    title: 'Bumper Putt', players: [1, 8], rules: golf, color: '#ffc23d',
    style: { letters: '#fff6de', plate: '#17606a' },
    mood: sunset, shore, music: 'happy-seaside', sounds: [...new Set([...effects, ...voices])],
    tension: w => w.state.hole / 8 + Math.min(0.5, Math.max(0, (w.clock - w.state.start - LIMIT + 12) / 12)),
    scores: w => w.state.balls.map(b => b.points),
    winner: w => {
      const scores = w.state.balls.map(b => b.points), best = Math.max(...w.players.filter(p => p.here).map(p => scores[p.id]));
      const winners = w.players.filter(p => p.here && scores[p.id] === best);
      return winners.length === 1 ? winners[0].id : 'A shared victory!';
    },
    view(camera, w, dt, stage) {
      if (stage) { staged = true; return false; }
      const s = session ?? visit.current as typeof session, me = s?.me ?? 0, b = w.state.balls[me], body = s?.poses[me] ?? w.players[me];
      if (!b || !body) return false;
      const tall = camera.aspect < 0.8, at = !b.sunk && place?.at(me) || b;
      // Your ball leads. Your body comes along as long as both fit.
      const lead = b.sunk ? 0 : 0.72, apart = b.sunk ? 0 : Math.hypot(at.x - body.x, at.z - body.z);
      want.set(at.x * lead + body.x * (1 - lead), 0, at.z * lead + body.z * (1 - lead));
      // Your own ball in the cup: stay for the party.
      party = Math.max(0, party - dt);
      if (party) { const cup = holes[w.state.hole]; want.set(cup.x, 0, cup.z + 1.6); }
      want.x = Math.max(-WIDTH + 1.6, Math.min(WIDTH - 1.6, want.x)) * (tall ? 1 : 0.85); want.z = Math.min(4.3, Math.max(-LENGTH + 2.4, want.z));
      const far = party ? 0 : Math.min(1, Math.max(0, apart - 2.5) / 7), k = staged ? 1 : 1 - Math.exp(-(rolling(b) ? 5 : 3.2) * dt);
      wide += (far - wide) * k; look.lerp(want, k); staged = false;
      const back = (tall ? 7.9 : 7.1) + wide * 5, up = (tall ? 6.2 : 4.9) + wide * 4.2;
      camera.fov = tall ? 56 : camera.aspect > 1.95 ? 43 : 47;
      camera.position.set(look.x * 0.94, up, look.z + back);
      camera.lookAt(look.x, 0.5, look.z - (tall ? 1.6 : 2.1)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      eye.copy(camera.position);
      return true;
    },
    event(e, me, sound, juice) {
      if (e.k === 'next') { sound.effect('bell'); return; }
      const here = { at: { x: e.x, y: e.y, z: e.z } };
      if (e.k === 'putt') { swung[e.id] = session?.world.clock ?? 0; sound.effect('wood-knock', { ...here, gain: 0.5 + e.v / 20, rate: 1.25 }); return; }
      if (e.k === 'clack') {
        sound.effect('glass-clink', { ...here, rate: 0.62, gain: 0.9 }); sound.effect('wood-knock', { ...here, rate: 1.6, gain: Math.min(1.5, 0.6 + e.v / 8) });
        juice.burst('sparks', e.x, e.y, e.z, Math.min(2, 0.5 + e.v / 6));
        place?.hop(e.id, e.v);
        if (e.id === me) juice.kick(Math.min(0.45, e.v / 18));
      }
      if (e.k === 'bonk') { sound.effect('rubber-bounce', here); juice.burst('dust', e.x, e.y, e.z, 0.7); if (e.id === me && e.v > 4) juice.kick(0.25); }
      if (e.k === 'wall') sound.effect('wood-knock', { ...here, gain: 0.35 + e.v / 24, rate: 0.9 });
      if (e.k === 'thing') {
        const hole = session?.world.state.hole ?? 0;
        sound.effect(voices[hole], { ...here, gain: Math.min(1, 0.4 + e.v / 10) });
        juice.burst(hole === 2 ? 'splash' : 'dust', e.x, e.y, e.z, Math.min(1.6, 0.5 + e.v / 8));
      }
      if (e.k === 'sunk') {
        sound.effect('chime', here); sound.effect('water-plop', here); sound.effect(e.points > 4 ? 'crowd-cheer' : 'crowd-clap', here);
        juice.burst('confetti', e.x, e.y + 0.3, e.z, e.points > 4 ? 3 : 2); juice.burst('sparks', e.x, e.y + 0.2, e.z, 2);
        place?.sunk(e.id, e.points);
        if (e.id === me) party = 1.9;
      }
    },
    prompt(w, me) {
      const b = w.state.balls[me];
      return `${w.state.hole + 1}/${holes.length} · ${Math.max(0, Math.ceil(LIMIT - w.clock + w.state.start))}s${b ? ` · ${b.points} pts` : ''}`;
    },
    arms(w, id, _seconds, person) {
      const b = w.state.balls[id];
      if (b?.sunk && w.players[id].y > 0.02) for (const side of [0, 1]) person.arms(side, -2.7, side ? 0.4 : -0.4, -0.3);
      const t = (w.clock - (swung[id] ?? -9)) / 0.55;
      if (t >= 0 && t < 1) for (const side of [0, 1]) person.arms(side, -0.3 - Math.sin(t * Math.PI) * 1.5, side ? -0.35 : 0.35, -0.15);
    },
    scene(scene, signal) {
      document.body.append(pad);
      signal.addEventListener('abort', () => pad.remove());
      place = park(scene);
      const { element } = app.drawing;
      const begin = (e: PointerEvent, full: number) => {
        e.stopPropagation(); e.preventDefault(); (e.currentTarget as Element).setPointerCapture(e.pointerId);
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, full }; ax = az = 0; charging = false; charge = 0; shot = undefined;
      };
      // Overview games keep their cursor when somebody clicks the scenery.
      element.addEventListener('mousedown', e => e.stopPropagation(), { signal });
      pad.addEventListener('mousedown', e => e.stopPropagation(), { signal });
      pad.addEventListener('pointerdown', e => begin(e, PULL), { signal });
      // With a mouse one pulls anywhere. On a phone the rest of the picture is for walking.
      element.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !e.button && !app.controls.touch && !pad.hidden) begin(e, WIDE); }, { signal });
      for (const on of [pad, element] as HTMLElement[]) {
        on.addEventListener('pointermove', e => {
          if (drag?.id !== e.pointerId) return;
          ax = (drag.x - e.clientX) / drag.full; az = (drag.y - e.clientY) / drag.full;
          const cap = Math.max(1, Math.hypot(ax, az)); ax /= cap; az /= cap;
          if (Math.hypot(ax, az) > 0.04) angle = Math.atan2(ax, -az);
        }, { signal });
        on.addEventListener('pointerup', e => {
          if (drag?.id !== e.pointerId) return;
          shoot(); drag = undefined; ax = az = 0;
        }, { signal });
        on.addEventListener('pointercancel', e => { if (drag?.id === e.pointerId) { drag = undefined; ax = az = 0; } }, { signal });
      }
      return (w, dt, _seconds, me, people) => {
        session = visit.current as typeof session;
        const b = w.state.balls[me], screen = document.querySelector<HTMLElement>('.gate-play')?.dataset.screen, playing = !!session && !session.finished && screen === 'play';
        pad.hidden = !playing;
        const ready = !!b && !b.sunk && !rolling(b) && !w.state.next;
        if (!playing) drag = undefined;
        const gp = Array.from(navigator.getGamepads?.() ?? []).find(p => p?.connected);
        if (!drag && playing) {
          const left = app.controls.held('ArrowLeft'), right = app.controls.held('ArrowRight'), stick = !!gp && Math.hypot(gp.axes[2] ?? 0, gp.axes[3] ?? 0) > 0.25;
          if (left) angle -= dt * 1.5;
          if (right) angle += dt * 1.5;
          if (stick) angle = Math.atan2(gp.axes[2], -gp.axes[3]);
          const held = ready && (app.controls.held('KeyE') || !!gp?.buttons[7]?.pressed);
          if (held) { shot = undefined; charge = Math.min(1, charge + dt * 0.58); charging = true; }
          const power = charging ? charge : left || right || stick ? 0.3 : 0;
          ax = Math.sin(angle) * power; az = -Math.cos(angle) * power;
          if (!held && charging) { if (ready) shoot(); charge = 0; charging = false; }
        }
        if (shot && b && (shot.hole !== w.state.hole || b.sunk || !playing || (shot.left -= dt) < 0)) shot = undefined;
        if (shot && b.strokes > shot.strokes) { shot = undefined; taught = true; }
        if (shot && ready && (shot.again -= dt) <= 0) {
          shot.again = 0.35;
          session!.act({ x: shot.x, z: shot.z, hole: shot.hole, strokes: shot.strokes });
        }
        // A friend may knock your ball away while you aim. You keep your pull and let go when it rests.
        pad.dataset.state = b?.sunk ? 'in' : !ready ? 'roll' : drag || charging ? 'pull' : taught || reducedMotion() ? 'rest' : 'show';
        pad.style.setProperty('--power', String(Math.hypot(ax, az)));
        pad.style.setProperty('--mine', paint[me]);
        pad.style.setProperty('--turn', `${angle}rad`);
        const aim = shot ?? { x: ax, z: az };
        place!.draw(w, dt, me, b?.sunk ? 0 : aim.x, b?.sunk ? 0 : aim.z, screen !== 'play' && screen !== 'pause', people, eye);
      };
    },
  })(app);
  return visit;
};
export default entrance;
