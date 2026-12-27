import { Mesh, MeshBasicMaterial, RingGeometry, Shape, ShapeGeometry, Vector2, Vector3, type Camera, type PerspectiveCamera } from 'three';
import { game } from '../game';
import { look, Particles, Shape as Bit } from '../../render/particles';
import { goldenHour } from '../../render/light';
import { Hud } from './hud';
import landscape from './landscape';
import { animal, COLORS, dye, enclosure, kerchief } from './models';
import { HEARS, LAST, mouth, PEN, pen, ROUND, scores, SEATS, sheep, type Cue, type World } from './rules';
import { height } from './terrain';

const HEART = look(Bit.heart, '#ff5a6a', { life: [.8, 1.3], size: [.16, .26], gravity: -1.2, drag: 1.5, lit: 0 });
const DUST = look(Bit.puff, '#d8c49a', { alpha: .6, life: [.5, .95], size: [.16, .3], grow: 2.6, drag: 3, gravity: -.3, lit: 0 });
const WOOL = look(Bit.puff, '#fff6e2', { alpha: .95, life: [.8, 1.5], size: [.09, .17], grow: 1.3, drag: 2.4, gravity: 1.6, lit: 0 });
const GRASS = look(Bit.leaf, '#7f9c3a', { life: [.5, 1], size: [.06, .1], gravity: 8, drag: 1.6, spin: 7, lit: 0 });
const POW = look(Bit.burst, '#ffd25e', { life: [.2, .24], size: [.8, .9], grow: 1.5, glow: .6, lit: 0 });
const STAR = look(Bit.glow, '#ffe08a', { bright: 1.4, life: [.6, 1], size: [.05, .09], grow: .4, gravity: 2, drag: 1.5, lit: 0, glow: 1 });
const SEED = look(Bit.glow, '#fff3cf', { alpha: .8, life: [5, 8], size: [.025, .05], drag: .3, gravity: -.02, lit: 0, glow: .6 });

/** What the camera and the sounds know of the last picture. */
const eye = { me: 0, at: new Vector3(), fresh: true, w: undefined as World | undefined, now: [] as Cue[] };
const far = (x: number, z: number) => 1 / (1 + (Math.hypot(x - eye.at.x, z - eye.at.z) / 7) ** 2);

export default game({
  title: 'Fleece Heist', players: [1, 8], rules: sheep,
  color: '#ceb16c', style: { letters: '#fff1cf', plate: '#344d43', font: 'Lexend' }, music: 'sneaky',
  mood: { ...goldenHour, direction: [-40, 33, 15], sun: ['#ffdca6', 3.9], sky: ['#c6e0ff', '#a8925f', 1.15], fog: ['#c3d6d3', .0062], zenith: '#3f86cf', exposure: 1.34, saturation: 1.12, contrast: 1.05 },
  sounds: ['sheep-bleat', 'fall-whistle', 'ref-whistle', 'rubber-bounce', 'soft-thud', 'heavy-thud', 'cloth-flap', 'wood-creak', 'gate-slam', 'metal-rattle'],
  tension: w => Math.max(w.clock > ROUND - LAST ? 1 : .15, w.clock / ROUND * .6),
  scores,
  winner(w) { const n = scores(w), best = Math.max(...n); return n.filter(v => v === best).length > 1 ? 'A woolly draw!' : n.indexOf(best); },
  /** From above and behind, always the same way up: pens, trains and thieves in one picture. */
  view(camera: PerspectiveCamera, w, dt, stage) {
    if (stage) { eye.fresh = true; return false; }
    const p = w.players[eye.me]; if (!p) return false;
    const x = Math.max(-8.5, Math.min(8.5, p.x)), z = Math.max(-9, Math.min(8, p.z)), k = eye.fresh ? 1 : 1 - Math.exp(-dt * 6);
    eye.fresh = false;
    eye.at.x += (x - eye.at.x) * k; eye.at.z += (z - eye.at.z) * k; eye.at.y = 0;
    const tall = Math.max(0, Math.min(1, (1.35 - camera.aspect) / .85)), back = 9.9 + tall * 4.6, up = 6.7 + tall * 4.6;
    if (camera.view?.enabled) camera.clearViewOffset();
    camera.position.set(eye.at.x, up, eye.at.z + back);
    camera.lookAt(eye.at.x, .5 + tall * .4, eye.at.z - 1.6);
    camera.fov = 47 + tall * 9;
    camera.updateProjectionMatrix();
    return true;
  },
  pose(id, _count, p) {
    const w = eye.w, age = w ? w.clock - w.state.thrown[id] : 9;
    if (p.y > .15 && age < 1.5) p.yaw += age * 11;
    p.y += height(p.x, p.z);
  },
  arms(w, id, t, actor) {
    const s = w.state, call = w.clock - s.calls[id], push = w.clock - s.shoves[id], air = w.players[id].y > .15 && w.clock - s.thrown[id] < 1.5;
    for (const side of [0, 1]) {
      const sign = side ? 1 : -1;
      if (air) actor.arms(side, -2.4 + Math.sin(t * 24 + side * 2) * .9, sign * .8, -.3);
      else if (push < .34) actor.arms(side, push < .08 ? -.4 : -1.62, sign * .1, push < .08 ? -1.5 : -.05);
      else if (side && call >= 0 && call < .6) actor.arms(side, -1.35, -.42, -1.75);
    }
  },
  buttons: [{ label: 'Whistle', key: 'KeyE', action: { k: 'whistle' } }, { label: 'Shove', key: 'KeyF', action: { k: 'shove' } }],
  event(e, me, sound) {
    eye.now.push(e);
    const w = eye.w; if (!w) return;
    const { x, z } = e.k === 'bleat' ? w.state.flock[e.id] : e.k === 'bell' || e.k === 'lost' || e.k === 'gate' ? pen(e.id, w.players.length) : w.players[e.id], gain = far(x, z);
    if (e.k === 'bleat') { if (gain > .12) sound.effect('sheep-bleat', { rate: e.id ? .86 + e.id % 7 * .07 : .55, gain: gain * .7 }); }
    else if (e.k === 'call') sound.effect('fall-whistle', { rate: 1.75 + e.id % 4 * .14, gain: e.id === me ? .8 : gain * .6 });
    else if (e.k === 'shove') sound.effect('cloth-flap', { rate: 1.3, gain: gain * .8 });
    else if (e.k === 'hit') { sound.effect('rubber-bounce', { gain }); sound.effect('soft-thud', { gain, wait: .62 }); }
    else if (e.k === 'butt') { sound.effect('heavy-thud', { gain }); sound.effect('fall-whistle', { gain: gain * .8, rate: .9, wait: .12 }); }
    else if (e.k === 'gate') sound.effect('wood-creak', { rate: 1.5, gain: gain * .35 });
    else if (e.k === 'last') { sound.effect('ref-whistle'); sound.effect('gate-slam', { gain: .8, wait: .1 }); }
    else if (e.id === me) sound.effect(e.k === 'bell' ? 'chime' : 'metal-rattle', { gain: .8 });
  },
  scene(scene, signal) {
    const coast = landscape(), hud = new Hud(signal), bits = new Particles();
    bits.ambient.setScalar(1); scene.add(coast.root, bits.mesh);
    eye.w = undefined; eye.now = []; eye.fresh = true;
    let camera: Camera | undefined, seeds = 0, cleared = 0;
    scene.onBeforeRender = (_r, _s, c) => { camera = c; };
    const flock = Array.from({ length: 19 }, (_, i) => animal(!i));
    const coats = flock.map(s => { const coat = new Mesh(dye(0), s.body.material); coat.visible = false; s.body.add(coat); return coat; });
    flock.forEach((s, i) => { s.root.scale.setScalar(i ? .94 + i % 5 * .025 : 1.12); scene.add(s.root); });
    const pens = COLORS.map(enclosure); pens.forEach(p => scene.add(p.root));
    const flat = (color: string, inner: number, order = 1) => { const m = new Mesh(new RingGeometry(inner, 1, 56).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -60 })); m.renderOrder = order; scene.add(m); return m; };
    const calls = COLORS.map(c => flat(c, .93)), feet = COLORS.map(c => flat(c, .74));
    // Footsteps of light from me to my gate.
    const chevron = new Shape([[-.34, -.12], [0, .2], [.34, -.12], [.34, .12], [0, .44], [-.34, .12]].map(([x, y]) => new Vector2(x, y)));
    const way = Array.from({ length: 7 }, () => { const m = new Mesh(new ShapeGeometry(chevron).rotateX(-Math.PI / 2).rotateY(Math.PI), new MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -60 })); m.renderOrder = 2; scene.add(m); return m; });
    const scarves = COLORS.map(kerchief), spots = COLORS.map(() => new Vector3()), body = new Vector3(), home = new Vector3();

    const spark = (e: Cue, w: World) => {
      const n = w.players.length, r = Math.random;
      const burst = (l: typeof DUST, x: number, y: number, z: number, count: number, speed: number, rise: number) => { for (let i = 0; i < count; i++) { const a = r() * 6.28, v = speed * (.4 + r()); bits.spawn(l, x, y, z, Math.sin(a) * v, rise * (.4 + r()), Math.cos(a) * v, 1, .04); } };
      if (e.k === 'bell') { const h = pen(e.id, n); burst(HEART, h.x, 1.5, h.z, 2, 2, 2.2); burst(STAR, h.x, 1, h.z, 4, 2.4, 3); }
      else if (e.k === 'gate') { const h = mouth(e.id, n); burst(DUST, h.x, .15, h.z, 3, .8, .4); }
      else if (e.k === 'hit' || e.k === 'butt') { const p = w.players[e.id]; bits.spawn(POW, p.x, 1, p.z); burst(DUST, p.x, .2, p.z, 9, 2.6, .8); burst(GRASS, p.x, .2, p.z, 10, 3, 4); if (e.k === 'butt') burst(STAR, p.x, 1, p.z, 12, 4, 5); }
      else if (e.k === 'lost') { const h = pen(e.id, n); burst(WOOL, h.x, 1, h.z, 5, 1.5, 2); if (e.id === eye.me) hud.alarm = w.clock + 2.5; }
      else if (e.k === 'call' && e.id === eye.me) hud.whistled = true;
    };
    return (w, dt, seconds, me, people) => {
      eye.me = me; eye.w = w;
      const n = w.players.length, begun = w.clock > 0 && w.clock < ROUND, stage = !begun, s = w.state, h = pen(me, n);
      if (!w.clock) { hud.whistled = hud.whistled && begun; hud.alarm = 0; }
      coast.update(seconds); bits.begin(dt);
      for (const e of eye.now.splice(0)) spark(e, w);
      if ((seeds += dt) > .22) { seeds = 0; bits.spawn(SEED, eye.at.x + (Math.random() - .5) * 18, .4 + Math.random() * 2.2, eye.at.z + 3 - Math.random() * 14, .3, .05, .1); }
      const seats = stage ? Math.max(n, SEATS) : n;
      if (cleared !== seats) coast.clear(Array.from({ length: cleared = seats }, (_, i) => pen(i, seats)));
      pens.forEach((p, i) => {
        const { x, z, angle } = pen(i, seats);
        // The one in front would stand before the camera of the lobby.
        p.root.visible = i < seats && !(stage && z > 1); if (!p.root.visible) return;
        p.root.position.set(x, height(x, z), z); p.root.rotation.y = angle + Math.PI; p.wave(seconds + i);
        p.gate.rotation.y += ((s.gates[i] ? -1.45 : 0) - p.gate.rotation.y) * Math.min(1, dt * 9);
      });
      people.forEach((hold, i) => { if (!scarves[i].parent) hold.chest.add(scarves[i]); if (i < n) hold.chest.getWorldPosition(spots[i]); });
      body.copy(spots[me]); const ground = height(body.x, body.z);
      feet.forEach((ring, i) => {
        ring.visible = begun && i < n && w.players[i].here; if (!ring.visible) return;
        const { x, z } = spots[i]; ring.position.set(x, height(x, z) + .07, z);
        ring.scale.setScalar(i === me ? .62 + Math.sin(seconds * 5) * .03 : .46); (ring.material as MeshBasicMaterial).opacity = i === me ? .95 : .7;
      });
      const winner = scores(w), best = w.clock >= ROUND ? Math.max(...winner) : -1;
      flock.forEach((a, i) => {
        const f = s.flock[i], root = a.root, speed = stage ? 0 : Math.hypot(f.vx, f.vz);
        // Before and after a round they stand about behind everybody.
        const row = Math.floor(i / 6), x = stage ? ((i + 3) % 6 - 2.5) * 1.75 + (row % 2 ? .6 : -.3) + Math.sin(seconds * .5 + i) * .1 : f.x, z = stage ? -2.1 - row * 1.7 - noiseOf(i) * .7 : f.z;
        const k = Math.min(1, dt * 16);
        root.position.x += (x - root.position.x) * k; root.position.z += (z - root.position.z) * k;
        const yaw = speed > .1 ? Math.atan2(f.vx, f.vz) : stage ? Math.sin(i * 2.4 + seconds * .2) * .9 : root.rotation.y;
        const pawing = !stage && !i && w.clock < s.windup;
        root.rotation.y += Math.atan2(Math.sin(yaw - root.rotation.y), Math.cos(yaw - root.rotation.y)) * Math.min(1, dt * 9);
        if (pawing) root.rotation.y = Math.atan2(s.aim.x, s.aim.z);
        root.position.y = height(root.position.x, root.position.z);
        const owner = f.owner >= 0 ? f.owner : stage ? -1 : f.lead, glad = best > 0 && owner >= 0 && winner[owner] === best;
        const gait = Math.sin(seconds * (speed * 3 + 2) + i * 2), hop = glad || (begun && w.clock < f.joy) ? Math.abs(Math.sin(seconds * 11 + i)) * .3 : 0;
        a.body.position.y = f.sitting ? -.27 : Math.abs(gait) * Math.min(.11, speed * .025) + hop;
        a.head.position.y = a.body.position.y;
        a.front.rotation.x = pawing ? Math.sin(seconds * 24) * .65 : f.sitting ? 1.2 : gait * Math.min(.6, speed * .16);
        a.back.rotation.x = f.sitting ? -1.2 : -a.front.rotation.x;
        a.body.rotation.z = begun && w.clock < f.panic ? Math.sin(seconds * 24) * .14 : 0;
        const leader = begun ? w.players[f.lead] : undefined, turn = leader ? Math.atan2(leader.x - f.x, leader.z - f.z) - root.rotation.y : 0;
        a.head.rotation.y += (Math.max(-.8, Math.min(.8, Math.atan2(Math.sin(turn), Math.cos(turn)))) - a.head.rotation.y) * Math.min(1, dt * 12);
        coats[i].visible = owner >= 0; if (owner >= 0) coats[i].geometry = dye(owner);
        const charging = !stage && !i && w.clock < s.charge;
        root.rotation.x = charging ? pawing ? .14 : -.22 : 0;
        if (charging && Math.random() < dt * 30) bits.spawn(DUST, root.position.x, .15, root.position.z, 0, .5, 0, 1, .03);
        else if (speed > 4.5 && Math.random() < dt * 4) bits.spawn(DUST, root.position.x, root.position.y + .1, root.position.z, 0, .3, 0, .6, .03);
      });
      calls.forEach((ring, i) => {
        const p = w.players[i], age = w.clock - s.calls[i]; ring.visible = begun && !!p && age >= 0 && age < .7; if (!ring.visible) return;
        ring.position.set(p.x, height(p.x, p.z) + .12, p.z); ring.scale.setScalar(.4 + HEARS * Math.sqrt(age / .7)); (ring.material as MeshBasicMaterial).opacity = (1 - age / .7) * .9;
      });
      const door = mouth(me, n), dx = door.x - body.x, dz = door.z - body.z, long = Math.hypot(dx, dz), leading = begun && s.flock.some(f => f.lead === me) && Math.hypot(h.x - body.x, h.z - body.z) > PEN + .8;
      way.forEach((m, i) => {
        const at = .9 + ((i + seconds * 2.2) % way.length) * .95; m.visible = leading && at < long + 1.2; if (!m.visible) return;
        const x = body.x + dx / long * at, z = body.z + dz / long * at;
        m.position.set(x, height(x, z) + .1, z); m.rotation.y = Math.atan2(dx, dz);
        const paint = m.material as MeshBasicMaterial; paint.color.set(COLORS[me]); paint.opacity = Math.min(1, (at - .7) * 1.5, (way.length * .95 + .9 - at));
      });
      body.y = ground; hud.update(w, me, begun, camera, body, home.set(h.x, 1, h.z)); bits.end();
    };
  },
});
const noiseOf = (i: number) => { const v = Math.sin(i * 91.7) * 4375.5; return v - Math.floor(v); };
