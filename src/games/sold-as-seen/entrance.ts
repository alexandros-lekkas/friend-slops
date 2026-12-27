import { AlwaysDepth, Group, MathUtils, Mesh, MeshBasicMaterial, RingGeometry, type PerspectiveCamera, SpotLight, Sprite, SpriteMaterial, CanvasTexture, SRGBColorSpace } from 'three';
import { box, shape, solid } from '../../render/kit';
import { lamplitNight } from '../../render/light';
import { CANVAS, GLOW, IRON } from '../../render/patterns';
import { game } from '../game';
import type { Library } from '../gate';
import { brass, cream, eyes, furniture, leg, metal, TALL } from './models';
import { closest, dark, DARK, HALF, inView, market, nearest, searches, titles, worth, type Bell, type Lot, type Market } from './rules';
import { sign, street } from './street';

/** The host has the whole truth. Its own picture shows no more than everybody else's. */
const shown = (w: Market, seat: number) => market.visible!(w, 'state', seat) as Market['state'];
const mine = (w: Market, seat: number): Lot | undefined => w.state.lots[w.state.owners[seat]];
const watched = (w: Market, lot: Lot) => w.players.some((p) => {
  if (!p.here || !searches(w.state, p.id)) return false;
  const d = Math.hypot(p.x - lot.x, p.z - lot.z);
  return d < 9 && (d < 1.5 || inView(p, w.state.look[p.id], lot)) && (lot.x - p.x) * Math.sin(w.state.look[p.id]) + (lot.z - p.z) * Math.cos(w.state.look[p.id]) > 0;
});
const seconds = (w: Market) => Math.max(0, Math.ceil(w.state.end - w.clock));

/** What the one button does now. */
function verb(w: Market, seat: number): string {
  const s = w.state;
  if (searches(s, seat)) return dark(w) ? '' : 'Grab';
  return dark(w) ? 'Change' : w.clock < s.ready[seat] ? '' : 'Sneeze +' + worth(w, seat);
}

/** A cry on paper, for a sneeze nobody saw as well. */
function cry(words: string, color: string) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!;
  canvas.width = 512;
  canvas.height = 256;
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const paint = () => {
    ctx.clearRect(0, 0, 512, 256);
    ctx.beginPath();
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * Math.PI * 2, r = i % 2 ? 0.76 : 1;
      ctx.lineTo(256 + Math.cos(a) * 248 * r, 128 + Math.sin(a) * 122 * r);
    }
    ctx.closePath();
    ctx.fillStyle = cream;
    ctx.fill();
    ctx.lineWidth = 9;
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.stroke();
    ctx.font = '900 92px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(words, 256, 134, 380);
    map.needsUpdate = true;
  };
  paint();
  void document.fonts.load('900 92px Nunito').then(paint);
  const sprite = new Sprite(new SpriteMaterial({ map, depthFunc: AlwaysDepth, depthWrite: true, alphaTest: 0.5, fog: false, toneMapped: false }));
  sprite.renderOrder = 9;
  sprite.raycast = () => {};
  sprite.visible = false;
  return sprite;
}

/** Soft dust. */
function puffs() {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!;
  canvas.width = canvas.height = 64;
  const soft = ctx.createRadialGradient(32, 32, 4, 32, 32, 31);
  soft.addColorStop(0, '#fff3dcaa');
  soft.addColorStop(0.55, '#f1dfc066');
  soft.addColorStop(1, '#f1dfc000');
  ctx.fillStyle = soft;
  ctx.fillRect(0, 0, 64, 64);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return new SpriteMaterial({ map, depthWrite: false, transparent: true });
}

/** A paper bag over the head, with the face of somebody who has a good time. */
function bag() {
  const root = new Group();
  root.add(solid([shape(box(0.8, 0.8, 0.86), '#c89a63', CANVAS, { at: [0, 0, -0.06] }), shape(box(0.83, 0.07, 0.89), '#b58752', CANVAS, { at: [0, -0.37, -0.06] }), shape(box(0.8, 0.06, 0.12), '#a97c4b', CANVAS, { at: [0, 0.41, -0.06], turn: [0.3, 0, 0] })]));
  const face = sign('', '#4a2f20', '#c89a63', 0.62, 0.6, (c, w, h) => {
    c.lineWidth = 22;
    c.lineCap = 'round';
    for (const x of [0.3, 0.7]) { c.beginPath(); c.arc(w * x, h * 0.42, w * 0.09, Math.PI, 0); c.stroke(); }
    c.beginPath(); c.arc(w / 2, h * 0.58, w * 0.2, 0.15, Math.PI - 0.15); c.stroke();
  });
  face.position.z = 0.378;
  root.add(face);
  root.position.y = -0.14;
  return root;
}

/** SOLD, in front and behind. */
function tag() {
  const root = new Group();
  for (const s of [-1, 1]) {
    const card = sign('SOLD', '#b8473a', cream, 0.5, 0.26);
    card.position.set(0, -0.12, s * 0.3);
    card.rotation.set(s * -0.12, s < 0 ? Math.PI : 0, s * 0.1);
    root.add(card);
  }
  return root;
}

interface Thing { root: Group; body: Mesh; eyes: Mesh; legs: Mesh[]; walk: number; x: number; z: number; still: number; kind: number }
interface Tower { key: string; tiers: Group[]; root: Group }

/** The scene knows the view, the sounds and the clock only through what the game hands to each part. */
let view: PerspectiveCamera | undefined;
let tap: Library['sound'] | undefined;
let bells: { e: Bell; sound: Library['sound'] }[] = [];

export default game<Market, { do: 'use' }, Bell>({
  title: 'Sold As Seen', players: [1, 8], rules: market,
  color: '#f0b35c', style: { letters: '#fff0ce', plate: '#4a2f3d' },
  mood: { ...lamplitNight, sun: ['#aebfff', 1.15], sky: ['#8b93dc', '#8a5a55', 1.15], direction: [-14, 24, 13], fog: ['#4b4a78', 0.016], exposure: 1.5, zenith: '#232a5e', lamps: [9, 1.5, 5], glow: 0.9 },
  music: 'sneaky',
  tension(w, me) {
    const lot = mine(w, me);
    return lot && !dark(w) ? MathUtils.clamp(1.25 - closest(w, lot) / 7, 0, 1) : seconds(w) < 20 ? 0.8 : 0.25;
  },
  sounds: ['steam-jet', 'toy-squeak', 'rubber-squeak', 'wood-knock', 'spring-release', 'glass-shatter', 'wood-tumble', 'crowd-cheer', 'crowd-groan', 'metal-rattle'],
  visible: (w, id) => w.state.guard < 0 || market.over(w) || searches(w.state, id),
  inside: (x, z, pad) => Math.abs(x) > 9.7 - pad || Math.abs(z) > 7 - pad,
  winner(w) {
    const away = w.players.filter((p) => w.state.owners[p.id] >= 0).map((p) => p.name);
    return !away.length ? 'Sold out!' : away.length > 2 ? away.length + ' got away!' : away.join(' and ') + ' got away!';
  },
  scores: (w) => w.state.points,
  follow(w, seat) {
    if (searches(w.state, seat) || w.state.guard < 0) return;
    const lot = mine(w, seat);
    return lot && { x: lot.x, y: 0, z: lot.z };
  },
  buttons: [{ label: 'Grab', key: 'KeyE', action: { do: 'use' } }],
  prompt(w, seat) {
    const s = w.state, wait = Math.ceil(DARK - w.clock), time = '  ·  ' + seconds(w);
    if (searches(s, seat)) {
      if (dark(w)) return 'They are hiding  ·  ' + wait;
      if (seat !== s.guard && s.ready[seat] - w.clock > 0 && w.players[seat].y > 0) return 'Found!';
      if (w.clock - s.missAt < 1.6) return 'Just a thing. You wear it now  ·  −4';
      return (s.left === 1 ? '1 thing is a friend' : s.left + ' things are friends') + time;
    }
    const lot = mine(w, seat);
    if (!lot) return time;
    if (dark(w)) return 'Hide! You’re a' + (/^[aeiou]/.test(titles[lot.kind]) ? 'n ' : ' ') + titles[lot.kind] + '  ·  ' + wait;
    const left = s.itch[seat] - w.clock;
    if (left < 3.6) return 'A' + 'a'.repeat(4 - Math.max(1, Math.ceil(left))) + 'h…';
    return (watched(w, lot) ? 'Stand still!' : 'You’re a' + (/^[aeiou]/.test(titles[lot.kind]) ? 'n ' : ' ') + titles[lot.kind]) + time;
  },
  event(e, _me, sound) {
    tap = sound;
    bells.push({ e, sound });
  },
  // Nothing of the round goes through here. It is how the scene gets at the camera.
  props(_scene, camera) {
    view = camera;
    let now: { world: Market; me: number } | undefined;
    return {
      press() {},
      frame(s) { now = s; return undefined; },
      // Once a picture, after the usual camera and before the names find their places.
      pose(_actor, id) {
        if (id || !now || now.world.state.guard < 0) return;
        const lot = searches(now.world.state, now.me) ? undefined : mine(now.world, now.me);
        stepBack(camera, lot ? 1.5 : 0.8, lot ? 0.5 : 0.18, lot);
      },
    };
  },
  stopped() { bells = []; },
  scene(scene, signal) {
    const carts = street(scene), things: Thing[] = [], towers = new Map<number, Tower>(), tags = new Map<number, Group>(), hood = bag();
    const bright = scene.lights.map((l) => l.intensity);
    const torch = solid([shape(box(0.12, 0.13, 0.28), metal, IRON), shape(box(0.15, 0.16, 0.09), brass, IRON, { at: [0, 0, 0.14] }), shape(box(0.12, 0.13, 0.015), cream, GLOW, { at: [0, 0, 0.195] })]);
    const light = new SpotLight('#ffe9b0', 34, 10, 0.5, 0.6, 1.1);
    const cries = [...Array(3)].map(() => cry('Achoo!', '#2f7a78')), bursts = [...Array(3)].map(() => cry('AACHOO!', '#b8473a'));
    const smoke = puffs();
    const dust = Array.from({ length: 18 }, (_, i) => {
      const puff = new Sprite(smoke);
      puff.raycast = () => {};
      puff.visible = false;
      return { puff, at: -9, x: 0, y: 0, z: 0, a: i * 2.4 };
    });
    scene.add(torch, light, light.target, ...cries, ...bursts, ...dust.map((d) => d.puff));
    // Only you see which one you are.
    const ring = new Mesh(new RingGeometry(0.5, 0.57, 40).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#ffd889', transparent: true, opacity: 0.75, depthWrite: false }));
    ring.raycast = () => {};
    scene.add(ring);
    const style = document.createElement('style');
    style.textContent = '[data-inside=sold-as-seen] .gate-play > .move[data-off] { visibility: hidden } [data-inside=sold-as-seen] .gate-play > .move[data-itch] { background: #b8473a; animation: sold-itch .12s infinite alternate } @keyframes sold-itch { to { rotate: 2deg; translate: 2px 0 } }';
    document.head.append(style);
    signal.addEventListener('abort', () => { style.remove(); view = tap = undefined; });
    const blow = (x: number, y: number, z: number, now: number, n = 9) => {
      for (const d of [...dust].sort((a, b) => a.at - b.at).slice(0, n)) Object.assign(d, { at: now, x, y, z });
    };
    const pan = (x: number, z: number) => {
      if (!view) return { pan: 0, gain: 1 };
      const dx = x - view.position.x, dz = z - view.position.z, d = Math.hypot(dx, dz);
      return { pan: MathUtils.clamp((dx * view.matrixWorld.elements[0] + dz * view.matrixWorld.elements[2]) / Math.max(d, 1), -1, 1) * 0.85, gain: 1.15 - Math.min(0.75, d / 18) };
    };
    let last = 0, heard = -9, calm = 0;

    const make = (i: number, lot: Lot): Thing => {
      const root = new Group(), body = furniture(lot.kind, i), look = eyes(lot.kind);
      const legs = [leg(), leg()];
      look.visible = false;
      body.add(look);
      root.add(body, ...legs);
      scene.add(root);
      return { root, body, eyes: look, legs, walk: 0, x: lot.x, z: lot.z, still: 9, kind: lot.kind };
    };
    const drop = (t: Thing) => {
      scene.remove(t.root);
      t.eyes.geometry.dispose();
      for (const l of t.legs) l.geometry.dispose();
    };

    return (w, dt, now, seat, people) => {
      const s = shown(w, seat), playing = s.guard >= 0, done = playing && market.over(w), stage = !playing || done;
      const black = dark(w), me = w.players[seat], own = playing && !searches(s, seat) ? s.owners[seat] : -1;
      if (w.clock < last - 1) for (const t of things.splice(0)) drop(t);
      last = w.clock;
      for (const c of carts) c.visible = !stage;
      // Behind the friends in the lobby two of the things are not quite honest.
      const lots = !stage ? s.lots : Array.from({ length: 13 }, (_, i): Lot => {
        const go = i === 4 || i === 9 ? MathUtils.pingpong(Math.floor(now / 5 + i) + Math.min(1, (now / 5 + i) % 1 * 3), 2) : 0;
        return { x: (i - 6) * 1.25 + go * 0.62, z: -2.7 - i * 7 % 4 * 0.75 + (go ? 0.4 : 0), kind: i * 3 % 7, turn: go % 1 ? 1.57 : Math.sin(i * 9) * 0.6, by: -1, who: -1, at: 0 };
      });
      while (things.length > lots.length) drop(things.pop()!);
      for (const [i, lot] of lots.entries()) {
        let t = things[i];
        if (t && t.kind !== lot.kind) {
          if (!stage) blow(lot.x, 0.5, lot.z, now, 6);
          drop(t);
          t = things[i] = make(i, lot);
        }
        t ??= things[i] = make(i, lot);
        const { root, body, legs } = t;
        const dx = lot.x - t.x, dz = lot.z - t.z, far = Math.hypot(dx, dz), age = w.clock - lot.at;
        // Far off means nobody looked meanwhile: it was there all along.
        const pull = far > 0.6 ? 1 : 1 - Math.exp(-dt * 16);
        t.still = far > 0.012 && far < 0.6 ? 0 : t.still + dt;
        t.x += dx * pull;
        t.z += dz * pull;
        const walking = t.still < 0.16 && lot.by < 0;
        t.walk = MathUtils.damp(t.walk, walking ? 1 : 0, 14, dt);
        const swing = now * 17 + i;
        const sneeze = stage ? undefined : s.sneezes.find((e) => e.lot === i), a = sneeze ? w.clock - sneeze.at : 9;
        const itch = i === own && !black ? MathUtils.clamp(1 - (s.itch[seat] - w.clock) / 3.6, 0, 1) : 0;
        const hop = a < 0.55 ? Math.sin(a / 0.55 * Math.PI) * (sneeze!.big ? 0.8 : 0.45) : 0;
        const squash = a < 0.16 ? 0.62 + a * 2.4 : 1 + itch * 0.1 * Math.sin(now * 40) + (a < 1.1 ? Math.sin(a * 24) * 0.12 * Math.exp(-a * 4) : 0);
        if (walking && !stage && Math.floor(swing / Math.PI) !== Math.floor((swing - dt * 17) / Math.PI) && Math.floor(swing / Math.PI) % 2) {
          // Tiptoe can be heard, a little.
          const from = pan(t.x, t.z);
          tap?.effect('wood-knock', { pan: from.pan, gain: from.gain * 0.16, rate: 1.7 });
        }
        root.visible = true;
        root.position.set(t.x, 0.012, t.z);
        root.rotation.y = lot.turn;
        root.scale.setScalar(1);
        body.position.y = t.walk * (0.3 + Math.abs(Math.sin(swing)) * 0.05) + hop;
        body.rotation.set(0, 0, t.walk * Math.sin(swing) * 0.11 + itch * Math.sin(now * 47) * 0.035);
        body.scale.set(2 - squash, squash, 2 - squash);
        t.eyes.visible = t.walk > 0.25 || a < 1.3 || (i === own && !black && itch > 0) || (i === own && black);
        t.eyes.scale.set(1, a < 0.35 || now * 0.7 % 3 < 0.09 ? 0.12 : 1, 1);
        t.eyes.position.y = t.eyes.scale.y < 1 ? (TALL[lot.kind] * 0.55) * (1 - t.eyes.scale.y) : 0;
        legs.forEach((l, k) => {
          l.visible = t.walk > 0.05 || hop > 0.05;
          l.position.set((k ? 1 : -1) * 0.13, 0.36 * Math.max(t.walk, 0.4) + hop + Math.max(0, Math.sin(swing + k * Math.PI)) * 0.09 * t.walk, 0);
          l.rotation.x = Math.sin(swing + k * Math.PI) * 0.6 * t.walk + (hop ? (k ? 0.7 : -0.7) * hop : 0);
          l.scale.setScalar(Math.max(0.2, Math.min(1, t.walk + hop * 3)));
        });
        if (lot.by >= 0) {
          // Up it goes, onto somebody's head.
          const to = lot.who >= 0 ? lot.who : lot.by, p = w.players[to], u = MathUtils.clamp(age / 0.5, 0, 1);
          root.visible = u < 1 && !stage;
          root.position.set(MathUtils.lerp(lot.x, p.x, u), Math.sin(u * Math.PI) * 1.4 + u * (1.7 + p.y), MathUtils.lerp(lot.z, p.z, u));
          root.rotation.y = lot.turn + u * 6.3;
          root.scale.setScalar(1 - 0.5 * u);
        }
      }

      // What everybody has bought so far, in one pile. At the end it also tells who was what.
      for (const p of w.players) {
        const head = people[p.id]?.head;
        if (!head) continue;
        const pile = !playing ? [] : s.lots.flatMap((l, i) => (l.who === p.id || (l.by === p.id && l.who < 0)) && (done || w.clock - l.at > 0.5) ? [{ i, at: l.at }] : [])
          .sort((a, b) => a.at - b.at).map(({ i }) => i);
        if (done && s.owners[p.id] >= 0) pile.push(s.owners[p.id]);
        const key = pile.map((i) => i + ':' + s.lots[i].kind).join();
        let tower = towers.get(p.id);
        if (tower?.key !== key) {
          tower?.root.removeFromParent();
          const root = new Group(), tiers: Group[] = [];
          let onto: Group = root;
          pile.slice(0, 9).forEach((i, n) => {
            const tier = new Group(), thing = furniture(s.lots[i].kind, i);
            tier.position.y = n ? TALL[s.lots[pile[n - 1]].kind] * 0.5 - 0.02 : 0;
            thing.scale.setScalar(0.5);
            thing.rotation.y = i * 1.7;
            tier.add(thing);
            onto.add(tier);
            onto = tier;
            tiers.push(tier);
          });
          towers.set(p.id, tower = { key, tiers, root });
        }
        if (tower.root.parent !== head) head.add(tower.root);
        const lean = Math.min(0.07, 0.02 + p.speed * 0.008);
        tower.tiers.forEach((tier, n) => tier.rotation.set(n ? Math.sin(now * 3.1 - n * 0.7) * lean : 0, 0, Math.sin(now * 4.3 - n * 0.6 + p.id) * lean * (n ? 1 : 0.4)));
        const sold = playing && !!s.found[p.id];
        if (sold && !tags.has(p.id)) tags.set(p.id, tag());
        const card = tags.get(p.id);
        if (card) {
          card.visible = sold;
          if (card.parent !== people[p.id].chest) people[p.id].chest.add(card);
        }
      }
      ring.visible = !stage && !!things[own];
      if (ring.visible) ring.position.set(things[own].x, 0.05, things[own].z);
      hood.visible = black;
      if (black && people[s.guard] && hood.parent !== people[s.guard].head) people[s.guard].head.add(hood);

      const torchBy = !stage && !black ? w.players[searches(s, seat) ? seat : s.guard] : undefined;
      torch.visible = !!torchBy;
      light.intensity = torchBy ? 34 : 0;
      if (torchBy) {
        const yaw = s.look[torchBy.id] ?? torchBy.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw);
        torch.position.set(torchBy.x + sx * 0.27 - cz * 0.27, torchBy.y + 1.02, torchBy.z + cz * 0.27 + sx * 0.27);
        torch.rotation.set(0.12, yaw, 0, 'YXZ');
        light.position.copy(torch.position);
        light.target.position.set(torchBy.x + sx * 4, torchBy.y + 0.3, torchBy.z + cz * 4);
        light.target.updateMatrixWorld();
      }
      // With a bag over your head it is dark.
      calm = MathUtils.damp(calm, black && searches(s, seat) ? 0.22 : 1, 6, dt);
      scene.lights.forEach((l, i) => { l.intensity = bright[i] * calm * (1 + Math.sin(now * 5 + i * 2) * 0.025); });

      for (const [list, big] of [[cries, false], [bursts, true]] as const) {
        const now3 = stage ? [] : s.sneezes.filter((e) => e.big === big).slice(-3);
        list.forEach((c, i) => {
          const e = now3[i], age = e ? w.clock - e.at : 9;
          c.visible = age < 1.5;
          if (!c.visible) return;
          const size = (big ? 1.9 : 1.5) * MathUtils.clamp(age * 7, 0.2, 1) * (1 + 0.25 * Math.exp(-age * 7) * Math.sin(age * 30)) * Math.min(1, (1.5 - age) * 6);
          c.scale.set(size, size / 2, 1);
          c.position.set(e.x, (e.lot >= 0 ? TALL[s.lots[e.lot].kind] + 0.75 : 1.9) + age * 0.25, e.z);
        });
      }
      for (const e of s.sneezes) if (e.at > heard && e.lot >= 0) blow(e.x, 0.25, e.z, now);
      for (const { e, sound } of bells.splice(0)) {
        if (e === 'lights') sound.effect('metal-rattle', { gain: 0.8 });
        else if (e === 'sneeze' || e === 'burst') {
          const from = s.sneezes.at(-1), { pan: side, gain } = from ? pan(from.x, from.z) : { pan: 0, gain: 1 }, big = e === 'burst';
          sound.effect('rubber-squeak', { pan: side, gain: gain * 0.7, rate: big ? 0.9 : 1.35 });
          sound.effect('steam-jet', { pan: side, gain: gain * (big ? 1.1 : 0.7), rate: big ? 1.3 : 1.9, wait: 0.16 });
          sound.effect('toy-squeak', { pan: side, gain: gain * 0.6, rate: big ? 0.7 : 1.2, wait: 0.3 });
        } else {
          const lot = s.lots.filter((l) => l.by >= 0).sort((a, b) => b.at - a.at)[0];
          if (lot) blow(lot.x, 0.5, lot.z, now, 9);
          if (e === 'sold') { sound.effect('spring-release'); sound.effect('crowd-cheer', { gain: 0.7, wait: 0.2 }); }
          else {
            sound.effect(lot && lot.kind < 2 ? 'glass-shatter' : 'wood-tumble', { gain: 0.8 });
            sound.effect('crowd-groan', { gain: 0.5, wait: 0.25 });
          }
        }
      }
      heard = s.sneezes.reduce((n, e) => Math.max(n, e.at), w.clock < heard ? -9 : heard);
      for (const d of dust) {
        const age = now - d.at;
        d.puff.visible = age >= 0 && age < 0.7;
        if (!d.puff.visible) continue;
        const r = 0.45 + (1 - Math.exp(-age * 5)) * 0.65;
        d.puff.position.set(d.x + Math.sin(d.a) * r, d.y + Math.sin(d.a * 1.7) * 0.15 + age * 0.25, d.z + Math.cos(d.a) * r);
        d.puff.scale.setScalar((0.34 + age * 0.45) * Math.min(1, (0.7 - age) * 3));
      }

      const button = document.querySelector<HTMLButtonElement>('.gate-play > .move');
      if (button && !stage) {
        const words = verb(w, seat), ready = !!words && (!searches(s, seat) || nearest(w, seat) >= 0);
        if (words && button.textContent !== words) button.textContent = words;
        button.toggleAttribute('data-off', !ready);
        button.toggleAttribute('data-itch', own >= 0 && !black && s.itch[seat] - w.clock < 3.6);
      }
      if (view && !stage && me) {
        // Nothing right before the lens.
        for (const [i, t] of things.entries()) if (i !== own && Math.hypot(t.x - view.position.x, t.z - view.position.z) < 1.2) t.root.visible = false;
      }
    };
  },
});

/** A thing is low and wants to see who comes: farther off, a little from above, and never outside the street. */
function stepBack(camera: PerspectiveCamera, back: number, up: number, own?: { x: number; z: number }) {
  const e = camera.matrixWorld.elements;
  camera.position.set(MathUtils.clamp(camera.position.x + e[8] * back, -HALF.x - 1.1, HALF.x + 1.1), Math.max(1.5, camera.position.y + up), MathUtils.clamp(camera.position.z + e[10] * back, -HALF.z - 0.75, HALF.z + 0.75));
  let down = own ? 0.17 : 0.04;
  if (own) {
    // With a wall behind it looks down farther, so that you never slip out of the picture.
    const far = Math.max(0.5, Math.hypot(own.x - camera.position.x, own.z - camera.position.z));
    const pitch = Math.asin(MathUtils.clamp(-e[9], -1, 1));
    const low = Math.atan2(camera.position.y - 0.3, far) - MathUtils.degToRad(camera.fov) * 0.36;
    down = MathUtils.clamp(low + pitch, down, 0.36);
  }
  camera.rotateX(-down);
  camera.updateMatrixWorld();
}
