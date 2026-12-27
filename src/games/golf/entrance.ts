import { game } from '../game';
import type { Open } from '../load';
import type { Session } from '../party/session';
import { fairground } from './place';
import { golf, holes, LIMIT, rolling, type Course, type Shot } from './rules';
import './golf.css';

const names = ['Through the wheel', 'Tea for trouble', 'The waltzer', 'Let sleeping dragons lie', 'Last ride'];
const entrance: Open = app => {
  let session: Session<Course, Shot, 'knock' | 'chime' | 'bell'> | undefined;
  let ax = 0, az = -.62, drag: { id: number; x: number; y: number } | undefined;
  let charging = false, charge = 0, angle = 0;
  const pad = document.createElement('button'), arrow = document.createElement('span');
  pad.className = 'golf-putt'; pad.type = 'button'; pad.ariaLabel = 'Drag back and release to putt. E or right trigger to charge. Arrow keys or right stick to aim.';
  pad.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="43"/><path d="M60 92V28m-9 12 9-12 9 12"/><circle cx="60" cy="92" r="5"/></svg><b>Pull back · release</b>';
  arrow.className = 'golf-charge'; pad.append(arrow); pad.hidden = true;
  const shoot = () => {
    const s = session, b = s?.world.state.balls[s.me];
    if (s && b && !s.finished) s.act({ x: ax, z: az, hole: s.world.state.hole, strokes: b.strokes });
  };
  const visit = game<Course, Shot, 'knock' | 'chime' | 'bell'>({
    freeCursor: true, floor: true,
    title: 'Bumper Putt', players: [1, 8], rules: golf, color: '#b58d55',
    style: { letters: '#f0dfb8', plate: '#293d36' },
    mood: { direction: [-30, 36, 20], sun: ['#ffdfb1', 2.5], sky: ['#e0eee8', '#aaa58b', 1.55], fog: ['#b7bcaa', .001], zenith: '#8cacae', exposure: 1.25, air: 0, saturation: 1.13, contrast: 1.17 },
    scores: w => w.state.balls.map(b => b.points),
    winner: w => {
      const scores = w.state.balls.map(b => b.points), best = Math.max(...w.players.filter(p => p.here).map(p => scores[p.id]));
      const winners = w.players.filter(p => p.here && scores[p.id] === best);
      return winners.length === 1 ? winners[0].id : 'A shared victory!';
    },
    view(camera) {
      const portrait = camera.aspect < .8;
      camera.fov = portrait ? 44 : 40;
      camera.position.set(0, portrait ? 22.8 : 16.8, portrait ? 24.2 : 17.6);
      camera.lookAt(0, 0, portrait ? 2.8 : -.3); camera.updateProjectionMatrix();
      return true;
    },
    event(e, _me, sound) { sound.effect(e); },
    prompt(w, me) {
      const b = w.state.balls[me];
      return `${w.state.hole + 1}/${holes.length} · ${names[w.state.hole]} · ${Math.max(0, Math.ceil(LIMIT - w.clock + w.state.start))}s${b ? ` · ${b.points} pts` : ''}`;
    },
    scene(scene, signal) {
      document.body.append(pad);
      signal.addEventListener('abort', () => pad.remove());
      const draw = fairground(scene);
      // Overview games keep their cursor when somebody clicks the scenery.
      app.drawing.element.addEventListener('mousedown', e => e.stopPropagation(), { signal });
      pad.addEventListener('mousedown', e => e.stopPropagation(), { signal });
      pad.addEventListener('pointerdown', e => {
        e.stopPropagation(); e.preventDefault(); pad.setPointerCapture(e.pointerId);
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; ax = az = 0;
      }, { signal });
      pad.addEventListener('pointermove', e => {
        if (drag?.id !== e.pointerId) return;
        ax = (drag.x - e.clientX) / 80; az = (drag.y - e.clientY) / 80;
        const cap = Math.max(1, Math.hypot(ax, az)); ax /= cap; az /= cap;
        angle = Math.atan2(ax, -az);
      }, { signal });
      pad.addEventListener('pointerup', e => {
        if (drag?.id !== e.pointerId) return;
        shoot(); drag = undefined;
      }, { signal });
      pad.addEventListener('pointercancel', () => { drag = undefined; ax = az = 0; }, { signal });
      return (w, dt, _seconds, me) => {
        session = visit.current as typeof session;
        const b = w.state.balls[me], playing = !!session && !session.finished && document.querySelector('.gate-play')?.getAttribute('data-screen') === 'play';
        pad.hidden = !playing;
        pad.disabled = !b || b.sunk || rolling(b) || !!w.state.next;
        const gp = Array.from(navigator.getGamepads?.() ?? []).find(p => p?.connected);
        if (!drag && playing && !pad.disabled) {
          if (app.controls.held('ArrowLeft')) angle -= dt * 1.5;
          if (app.controls.held('ArrowRight')) angle += dt * 1.5;
          if (gp && Math.hypot(gp.axes[2] ?? 0, gp.axes[3] ?? 0) > .25) angle = Math.atan2(gp.axes[2], -gp.axes[3]);
          const held = app.controls.held('KeyE') || !!gp?.buttons[7]?.pressed;
          if (held) { charge = Math.min(1, charge + dt * .58); charging = true; }
          ax = Math.sin(angle) * (charging ? charge : .62); az = -Math.cos(angle) * (charging ? charge : .62);
          if (!held && charging) { shoot(); charge = 0; charging = false; }
        } else if (pad.disabled || !playing) { charging = false; charge = 0; drag = undefined; }
        pad.style.setProperty('--power', String(Math.hypot(ax, az)));
        pad.querySelector('svg')!.style.transform = `rotate(${angle}rad)`;
        pad.querySelector('b')!.textContent = b?.sunk ? 'In the cup!' : b && rolling(b) ? 'Go bump a friend' : 'Pull back · release';
        draw(w, me, playing && !pad.disabled ? ax : 0, playing && !pad.disabled ? az : 0);
      };
    },
  })(app);
  return visit;
};
export default entrance;
