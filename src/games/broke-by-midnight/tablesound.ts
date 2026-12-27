/** What is heard of a table without an event: a ball, a cup or a card that moves. Everybody near it hears it, seated or not. */
import type { Play, Sound } from './audio';
import type { Body } from '../party/types';
import type { Table, World } from './sim/world';
import { CUPS, PLACES, PUSHER, TRACK, type Kind } from './sim/room';
import { DROP, ROWS, binOf } from './games/plinko/rules';
import { HORSES, RACE, horseAt } from './games/horses/rules';
import { TURN, live } from './games/poker/rules';
import { lane } from './games/pusher/rules';
import { rocketAt } from './games/rocket/rules';
import { ballAt } from './games/roulette/ball';
import { slotsPay } from './games/slots/rules';
import { lay } from './games/sounds';
import { travel } from './games/wheel/motion';
import { LAST_SPIN } from './sim/evening';
import { stands, turning } from './sim/final';
import { MONEY_SPIN, MONEY_WHEEL, moneyWheelPay } from './games/wheel/rules';

type Own = (name: string, o?: Play) => void;
/** What belongs to the state of a table, so that a change of it is heard once. */
const state = (t: Table) => `${t.phase}/${t.since}`;
const SAYS: Partial<Record<Kind, { key(t: Table): string; hear(own: Own, t: Table, was: Table | undefined, s: Sound): void }>> = {
  slots: { key: state, hear(own, t) {
    if (t.phase === 'run') own('reels', { vary: 0.012 });
    else if (t.phase === 'done' && t.bets.length && slotsPay(t.result) >= 6) own('reel-bells', { vary: 0 });
  } },
  pusher: { key: state, hear(own, t) {
    if (t.phase === 'run') own('push-shelf', { at: 0.42, vary: 0.02 });
    if (t.phase !== 'deal') return;
    const n = t.result[0] ?? 0;
    if (!n) own('push-none', { at: 0.1 });
    // One for each that falls. They leave the shelf together and land one by one.
    for (let i = 0; i < n; i++) own('coin', { at: 0.2 + i * 0.07 + Math.random() * 0.05, gain: 1.2 });
    if (n > 2) own('coins', { at: 0.3, gain: 0.6 });
  } },
  cups: { key: state, hear(own, t) {
    const long = t.until - t.since;
    if (t.phase === 'run' && t.result.length === 2) {
      // They get faster, and so does the sound of them.
      own('cup-slide', { rate: Math.min(1.7, 0.42 / long) });
      own('cup-down', { at: long * 0.84, gain: 0.55 });
    } else if (t.phase === 'run') { own('cup-slide', { gain: 0.6, rate: 1.3 }); own('cup-down', { at: 1.18 }); }
    else if (t.phase === 'done' && (t.bets[0]?.pick ?? -1) >= 0) {
      own('cup-slide', { gain: 0.6, rate: 1.4 });
      own(t.result[0] === t.bets[0].pick ? 'cup-found' : 'cup-empty', { at: 0.2, vary: 0.02 });
    }
  } },
  liars: { key: (t) => `${state(t)}/${t.liars?.bid}/${t.liars?.shown}`, hear(own, t) {
    const r = t.liars;
    if (!r) return;
    if (t.phase === 'run') {
      if (r.bid) own('knock', { rate: 0.85 + 0.5 * Math.min(1, r.bid / (r.hands.length * 12)), gain: 0.9 });
      else { for (let i = 0; i < Math.min(3, r.hands.length); i++) own('dice-shake', { at: i * 0.05, gain: 0.7 }); own('dice-slam', { at: 0.86, gain: 0.8 }); }
    } else if (t.phase === 'deal') {
      // Somebody says liar: a fist on the table. Then cup after cup is lifted.
      if (r.shown) own('dice-lift', { rate: 0.94 + r.shown * 0.035 });
      else for (const at of [0, 0.17]) own('dice-slam', { at, rate: at ? 0.9 : 1 });
    }
  } },
  blackjack: { key: state, hear(own, t, was) {
    if (t.phase === 'run') for (let i = 0; i < t.bets.length * 2 + 1; i++) own('card', { at: 0.05 + i * 0.13 });
    // The dealer turns the one that lay face down.
    if (t.phase === 'deal' && was?.phase === 'run') own('card', { rate: 0.85 });
  } },
  poker: { key: (t) => `${t.phase}/${t.poker?.showing}/${t.poker?.hands.map((h) => `${h.last}${h.at}`)}`, hear(own, t, was, s) {
    const k = t.poker;
    if (!k) return;
    if (t.phase === 'count' && was?.phase !== 'count') own('shuffle');
    if (k.showing && !was?.poker?.showing) live(k).forEach((_, i) => { own('card', { at: 0.3 + i * TURN, rate: 0.9 }); own('card', { at: 0.42 + i * TURN, rate: 0.96 }); });
    for (const h of k.hands) {
      const before = was?.poker?.hands.find((q) => q.p === h.p);
      if (!h.last || !before || (before.at === h.at && before.last === h.last)) continue;
      // Calls and raises come with their chips.
      if (h.last === 'check') own('knock');
      if (h.last === 'fold') { own('card', { rate: 0.78 }); own('card', { at: 0.07, rate: 0.84, gain: 0.7 }); }
      if (h.last === 'all in') { lay(s, h.all, 0.1); own('rake', { at: 0.1 }); }
    }
  } },
  horses: { key: (t) => t.phase, hear(own, t, was) {
    if (t.phase === 'run') { own('race-bell'); own('reel-stop', { at: 0.1, gain: 1.3 }); }
    if (was?.phase === 'run') own('race-bell', { rate: 1.12, gain: 0.7 });
  } },
};

/** The alley and the kitchen have a stone floor. Everywhere else there is carpet on boards. */
const stony = (x: number, z: number) => x > 12.65 && z < -6.35;
/** Metres to a step: they get longer the faster somebody goes. */
export const stride = (speed: number) => 0.3 + 0.17 * speed;

export function tableSounds(sound: Sound): (w: World | undefined, poses?: Body[], me?: number) => void {
  const own: Own = (name, o) => sound.play(`casino-${name}`, o);
  const place = (kind: Kind) => PLACES.findIndex((p) => p.kind === kind);
  const at = { roulette: place('roulette'), horses: place('horses'), wheel: place('wheel'), rocket: place('rocket'), plinko: place('plinko') };
  let seen: { key?: string; t?: Table }[] = [];
  let world: World | undefined;
  let clock = 0, tick = 0, race = 0, final = '', pegs = 0;
  const passed = { roulette: 0, wheel: 0 };
  const feet = new Map<number, { x: number; z: number; gone: number; foot: boolean; up: boolean }>();
  /** Two that never stop while they run: the ball on the rim, and the rocket. */
  let roll: { gain: GainNode; tone: BiquadFilterNode; way: ReturnType<Sound['way']> } | undefined;
  let engine: { osc: OscillatorNode; gain: GainNode; air: BiquadFilterNode; way: ReturnType<Sound['way']> } | undefined;

  const rolling = () => {
    if (roll) return roll;
    const { ctx } = sound, way = sound.way(), src = ctx.createBufferSource(), tone = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = sound.noise;
    src.loop = true;
    tone.type = 'bandpass';
    tone.Q.value = 2.5;
    gain.gain.value = 0;
    src.connect(tone).connect(gain).connect(way.into);
    src.start();
    return (roll = { gain, tone, way });
  };
  const burning = () => {
    if (engine) return engine;
    const { ctx } = sound, way = sound.way(), osc = ctx.createOscillator(), soft = ctx.createBiquadFilter(), low = ctx.createGain();
    const src = ctx.createBufferSource(), air = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = sound.noise;
    src.loop = true;
    osc.type = 'sawtooth';
    soft.type = 'lowpass';
    soft.frequency.value = 900;
    low.gain.value = 0.3;
    air.type = 'bandpass';
    air.Q.value = 0.6;
    gain.gain.value = 0;
    osc.connect(soft).connect(low).connect(gain);
    src.connect(air).connect(gain).connect(way.into);
    osc.start();
    src.start();
    return (engine = { osc, gain, air, way });
  };
  const still = (it: { gain: GainNode } | undefined) => it?.gain.gain.setTargetAtTime(0, sound.ctx.currentTime, 0.03);

  /** The nearest few who walk, in the same shoes as on the island. */
  const walk = (w: World, poses: Body[], me: number) => {
    const mine = poses[me];
    if (!mine) return;
    const others = w.players.filter((p) => p.here && p.id !== me && p.at < 0 && w.clock >= p.down && Math.hypot(poses[p.id].vx, poses[p.id].vz) > 0.45)
      .map((p) => ({ id: p.id, far: Math.hypot(poses[p.id].x - mine.x, poses[p.id].z - mine.z) })).filter((q) => q.far < 11).sort((a, b) => a.far - b.far).slice(0, 2);
    for (const id of [me, ...others.map((q) => q.id)]) {
      const p = poses[id], q = w.players[id], f = feet.get(id) ?? { x: p.x, z: p.z, gone: 0, foot: false, up: false };
      feet.set(id, f);
      const far = Math.hypot(p.x - f.x, p.z - f.z), up = p.y > 0.05, landed = f.up && !up;
      Object.assign(f, { x: p.x, z: p.z, up });
      if (q.at >= 0 || w.clock < q.down || up || far > 1.5) { f.gone = 0; if (!landed) continue; }
      f.gone += far;
      const gain = id === me ? 1 : 0.6;
      if (landed) sound.at(p.x, p.z, () => sound.play('land', { gain: 0.6 * gain, dull: 2600 }));
      else if (f.gone > stride(Math.hypot(p.vx, p.vz))) {
        f.gone = 0;
        f.foot = !f.foot;
        const stone = stony(p.x, p.z);
        sound.at(p.x, p.z, () => sound.play(stone ? 'step-stone' : 'step-planks', { gain: gain * (f.foot ? 0.86 : 0.68), dull: stone ? 0 : 1700, vary: 0.07 }));
      }
    }
  };
  const shark = (w: World) => {
    const it = w.shark;
    if (!it) { feet.delete(-1); return; }
    const f = feet.get(-1) ?? { x: it.x, z: it.z, gone: 0, foot: false, up: false };
    feet.set(-1, f);
    f.gone += Math.hypot(it.x - f.x, it.z - f.z);
    Object.assign(f, { x: it.x, z: it.z });
    if (f.gone < 0.95) return;
    f.gone = 0;
    f.foot = !f.foot;
    sound.at(it.x, it.z, () => own('shark-step', { gain: f.foot ? 1.1 : 0.9, rate: f.foot ? 1 : 0.94 }));
  };

  /** The last wheel stands before everybody, wherever they were in the room. */
  const lastSpin = (w: World, me: number) => {
    const f = w.phase === 'final' ? w.final : undefined, key = !f || f.result === undefined ? '' : stands(w) ? 'stands' : 'turns';
    if (f && key === 'turns') {
      const since = turning(w), n = travel({ result: [f.result!] }, since * MONEY_SPIN / LAST_SPIN).passed;
      if (final !== 'turns') own('push-shelf', { rate: 0.8, vary: 0 });
      else if (n > pegs) own('peg', { gain: 0.7 + 0.5 * since / LAST_SPIN, rate: 1.1 - 0.35 * since / LAST_SPIN });
      pegs = n;
    }
    if (f && key === 'stands' && final === 'turns') {
      const bet = f.bets[me];
      own('wheel-stop', { vary: 0 });
      own('coins', { at: 0.9 });
      if (bet?.amt) own(moneyWheelPay(bet.pick, f.result!) ? 'jackpot' : 'lost', { at: 0.5, vary: 0, rate: 1 + 0.03 * MONEY_WHEEL[f.result!] });
    }
    final = key;
  };

  return (w, poses = [], me = 0) => {
    // Another evening, or none: nothing of the last one may go on.
    if (w !== world) { seen = []; feet.clear(); clock = w?.clock ?? 0; tick = race = pegs = 0; passed.roulette = passed.wheel = 0; final = ''; world = w; }
    if (!w) { still(roll); still(engine); return; }
    const { ctx } = sound, now = ctx.currentTime, was = clock;
    clock = w.clock;

    PLACES.forEach((p, s) => {
      const says = SAYS[p.kind], t = w.tables[s];
      if (!says) return;
      const key = says.key(t), old = seen[s];
      if (old?.key === key) return;
      // The rules change a table in place, so the last picture of it has to be a copy.
      seen[s] = { key, t: { ...t, poker: t.poker && { ...t.poker, hands: t.poker.hands.map((h) => ({ ...h })) } } };
      if (old) sound.at(p.kind === 'pusher' ? PUSHER.x + lane(t.bets[0]?.pick ?? 1) : p.kind === 'cups' ? CUPS.x : p.x, p.z, () => says.hear(own, t, old.t, sound));
    });

    const r = w.tables[at.roulette], ring = PLACES[at.roulette];
    const ball = r.phase === 'run' ? ballAt(r.since, r.result[0], w.clock) : undefined;
    if (ball && ball.fall < 1) {
      const { gain, tone, way } = rolling();
      way.move(ring.x - 1.22, ring.z);
      // It hums round the rim, lower and lower, then drops and knocks from pocket to pocket.
      tone.frequency.setTargetAtTime(500 + ball.speed * 1500, now, 0.05);
      gain.gain.setTargetAtTime((0.05 + ball.speed * 0.13) * Math.max(0, 1 - ball.fall / 0.5), now, 0.05);
      if (ball.knocks > passed.roulette) sound.at(ring.x - 1.22, ring.z, () => own('die', { gain: 0.6 + 0.5 * ball.fall, rate: 1.25 }));
      passed.roulette = ball.knocks;
    } else {
      still(roll);
      if (passed.roulette && r.phase !== 'open') sound.at(ring.x - 1.22, ring.z, () => own('bin'));
      passed.roulette = 0;
    }

    const h = w.tables[at.horses], t = w.clock - h.since;
    if (h.phase === 'run' && t < RACE) {
      const lead = Math.max(...HORSES.map((_, i) => horseAt(i, h.result[0], h.result[1 + i], t)));
      // Three hooves and a breath, at the pace of the legs. Louder down the last stretch.
      const pace = Math.floor((w.clock * 11) / (Math.PI * 2) * 4);
      if (pace > race && pace % 4) sound.at(TRACK.x, TRACK.z + 4.9 - lead * 9.6, () => own('hoof', { gain: (0.5 + 0.6 * Math.max(0, t / RACE - 0.6)) * [0, 1, 0.75, 0.9][pace % 4], rate: [1, 1, 0.88, 1.1][pace % 4] }));
      race = pace;
    } else race = 0;

    const m = w.tables[at.wheel], since = w.clock - m.since, wheel = PLACES[at.wheel];
    if (m.phase === 'run' && since >= 0 && since < MONEY_SPIN) {
      const n = travel(m, since).passed;
      // The strap slaps hard while it flies past, and only taps at the end.
      if (n > passed.wheel) sound.at(wheel.x, wheel.z, () => own('peg', { gain: 0.65 + 0.35 * Math.max(0, 1 - since / 2), rate: 1.16 - 0.3 * since / MONEY_SPIN }));
      passed.wheel = n;
    } else passed.wheel = 0;

    const up = w.tables[at.rocket];
    if (up.phase === 'run') {
      const { osc, gain, air, way } = burning(), high = Math.log(rocketAt(w.clock - up.since));
      way.move(PLACES[at.rocket].x, PLACES[at.rocket].z);
      osc.frequency.setTargetAtTime(85 + 150 * high, now, 0.05);
      air.frequency.setTargetAtTime(420 + 330 * high, now, 0.05);
      gain.gain.setTargetAtTime(0.2, now, 0.08);
    } else still(engine);

    const plinko = PLACES[at.plinko];
    // Only what we have just seen. A late picture must not replay a whole fall.
    if (clock - was < 0.5) for (const b of w.tables[at.plinko].bets) {
      const row = Math.floor((clock - b.out!) * ROWS / DROP), old = Math.floor((was - b.out!) * ROWS / DROP);
      if (row <= old || row < 1 || row > ROWS) continue;
      const mine = b.p === me ? 1 : 0.55;
      sound.at(plinko.x, plinko.z, () => row === ROWS ? own('bin', { gain: mine, rate: 1 + Math.abs(binOf(b.pick) - ROWS / 2) * 0.05 }) : own('pin', { gain: mine, rate: (810 + row * 76) / 880, vary: 0.02 }));
    }

    if (w.phase === 'day' || w.phase === 'last') { walk(w, poses, me); shark(w); }
    // The big clock is heard in the last half minute, louder and louder.
    const left = w.phase === 'day' ? Math.ceil(w.until - w.clock) : 0;
    if (left > 0 && left < 31 && left !== tick) own('tick', { gain: 0.45 + 0.85 * (1 - left / 31), rate: left % 2 ? 1 : 0.86, vary: 0.01 });
    tick = left;
    lastSpin(w, me);
  };
}
