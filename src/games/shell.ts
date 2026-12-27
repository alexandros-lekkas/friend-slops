import type { Plaza } from '../plaza/plaza';
import type { Stage } from '../render/stage';
import type { Library, Visit } from './gate';
import { GATES, keepGame, type GameName, type Gate, type Open } from './load';
import { invited, type Kept } from './party/match';
import { settings } from '../settings';

type Page = Omit<Library, 'id' | 'outside' | 'finish' | 'talking'> & {
  stage: Stage;
  island(): boolean;
  back(): void;
};

const PATIENCE = 4000;
/** A friend who comes late has the plaza to walk about in meanwhile, and would freeze in the middle of a round. */
const LATE = 15000;

/** Only the module is cached. All scenery, listeners and match state belong to one visit. */
export class Shell {
  active?: Visit;
  /** Made while somebody walks up to its gate, and not entered yet. */
  private next?: { gate: Gate; visit: Visit };
  /** Visits whose first picture can come at once. */
  private set = new WeakSet<Visit>();
  /** Since when somebody stands before these and waits. */
  private waited = new WeakMap<Visit, number>();
  private firstRound = new WeakMap<Visit, { round: NonNullable<Visit['current']>; ready: boolean }>();
  private gate?: Gate;
  private ready = new Map<Gate, Open>();
  private loading = new Map<Gate, Promise<void>>();
  private ended = new Set<number>();
  private arrival?: { round: number; timer: number };

  constructor(private page: Page) {}

  private prepare(gate: Gate): Promise<void> {
    if (!gate.load || this.ready.has(gate)) return Promise.resolve();
    const pending = this.loading.get(gate);
    if (pending) return pending;
    // Sounds only this game has. They are made while somebody walks up to it.
    this.page.sound.need(gate.game);
    const load = gate.load().then(({ default: open }) => { this.ready.set(gate, open); })
      .finally(() => this.loading.delete(gate));
    this.loading.set(gate, load);
    return load;
  }

  connect(plaza: Plaza): void {
    const ready = plaza.ready;
    plaza.nearGate = (gate) => {
      if (!gate.load || this.loading.has(gate)) return;
      if (!this.ready.has(gate)) return void this.prepare(gate).catch(() => plaza.slop.say('Try again in a moment!'));
      if (!this.active && this.next?.gate !== gate && this.page.room() && !this.page.island()) {
        this.drop();
        this.next = { gate, visit: this.make(gate) };
      }
    };
    plaza.ready = (gate) => {
      if (!gate.load) return ready(gate);
      plaza.nearGate?.(gate);
      return this.next?.gate === gate && this.there(this.next.visit);
    };
  }

  private open(gate: Gate): Visit {
    if (this.active && this.gate === gate) return this.active;
    this.close();
    this.gate = gate;
    keepGame(gate.game as GameName);
    if (this.next?.gate !== gate) this.drop();
    const visit = this.next?.visit ?? this.make(gate);
    this.next = undefined;
    return this.active = visit;
  }

  /** Whoever stands before it waits a few seconds at most. */
  private there(visit: Visit): boolean {
    const now = performance.now();
    if (!this.waited.has(visit)) this.waited.set(visit, now);
    if (this.set.has(visit)) return true;
    if (now - this.waited.get(visit)! < (visit.match && visit.prepareRound ? LATE : PATIENCE)) return false;
    this.set.add(visit);
    return true;
  }

  private roundThere(visit: Visit): boolean {
    if (visit.visible || !visit.match || !visit.prepareRound) return true;
    const round = visit.current;
    if (!round) return false;
    if (performance.now() - (this.waited.get(visit) ?? Infinity) > LATE) return true;
    const previous = this.firstRound.get(visit);
    if (previous?.round === round) return previous.ready;
    const waiting = { round, ready: false };
    this.firstRound.set(visit, waiting);
    void visit.prepareRound().catch((error) => console.warn('A round could not get ready.', error))
      .then(() => { waiting.ready = true; });
    return false;
  }

  private drop(): void {
    this.next?.visit.dispose();
    this.next = undefined;
  }

  private make(gate: Gate): Visit {
    const { stage } = this.page;
    const visit = this.ready.get(gate)!({
      ...this.page, id: gate.game,
      outside: () => stage.plaza?.comeOut(),
      finish: (winnerRow) => {
        if (this.page.nextGame?.departing()) return;
        const room = this.page.room(), plaza = stage.plaza;
        const back = () => {
          if (this.page.room() !== room || this.page.island() || this.active !== visit || this.active.match) return;
          plaza?.enter(false);
          if (winnerRow !== undefined) plaza?.celebrate(winnerRow);
          this.page.back();
        };
        if (plaza && !plaza.wipe.busy) plaza.wipe.close(gate.color, back);
        else back();
      },
      talking: () => new Set([...document.getElementById('members')!.children].flatMap((row, i) => {
        const seat = this.active?.match ? this.active.match.seatOf(i) : i;
        return seat !== undefined && row.classList.contains('speaks') ? [seat] : [];
      })),
    });
    // If something goes wrong on the way, the first picture takes what it takes.
    const set = () => void this.set.add(visit);
    if (visit.prepare) visit.prepare(() => this.active === visit).catch((error) => console.warn('A game could not get ready.', error)).then(set);
    else set();
    return visit;
  }

  /** Called in by a friend, and not there yet. */
  get called(): boolean {
    const visit = this.active;
    return !!visit && (!this.set.has(visit) || (!!visit.prepareRound && !visit.visible));
  }

  close(): void {
    if (!this.active) return;
    this.active.dispose();
    this.active = this.gate = undefined;
    this.page.sound.levels(settings.sounds, settings.music);
  }

  frame(dt: number, seconds: number): boolean {
    const { stage, sound } = this.page, plaza = stage.plaza;
    const gate = this.active?.match ? this.gate : stage.showing === 'lobby' ? plaza?.inside : undefined;
    if (gate?.load && this.page.room() && !this.page.island() && this.ready.has(gate)) {
      const game = this.open(gate);
      // Keep the previous screen up until the first picture has been prepared.
      if ((plaza || game.prepareRound) && !this.there(game)) return false;
      if (!this.roundThere(game)) return false;
      if (!game.visible) {
        if (plaza) plaza.hands.on = false;
        stage.onPlaza = false;
        delete document.body.dataset.plaza;
        document.body.dataset.inside = gate.game;
        document.getElementById('menu')!.hidden = true;
        if (game.ownSound) sound.mute(true);
      }
      if (!game.match) plaza?.idle();
      game.frame(dt, seconds);
      plaza?.wipe.open();
      return true;
    }
    if (this.next && (!this.page.room() || this.page.island() || (plaza?.inside && plaza.inside !== this.next.gate))) this.drop();
    if (this.active) {
      this.close();
      document.getElementById('menu')!.hidden = this.page.island();
    }
    return false;
  }

  cancel(): void {
    clearTimeout(this.arrival?.timer);
    this.arrival = undefined;
  }

  newRoom(): void {
    this.cancel();
    this.ended.clear();
    this.close();
    this.drop();
  }

  /** The host is gone, or this page was opened anew: the round goes on here. */
  resume(kept: Partial<Kept>, alone = false): void {
    const room = this.page.room();
    if (!room || this.page.island()) return;
    if (this.active?.match && (alone || this.gate?.game === kept.game)) return this.active.goOn?.(room, kept, alone);
    const gate = GATES.find((g) => g.game === kept.game);
    if (!gate?.load || alone) return;
    void this.prepare(gate).then(() => {
      if (this.page.room() === room && room.hosting && !this.page.island() && !this.active?.match) this.open(gate).goOn?.(room, kept);
    }).catch(() => this.page.stage.plaza?.slop.say('Try again in a moment!'));
  }

  /** The host can end a round while the game code or the first snapshot is in flight. */
  receive(peer: string, data: unknown): void {
    const room = this.page.room();
    if (!room || this.page.island()) return;
    const m = data as { game: string; round: number; t: string };
    if (!Number.isSafeInteger(m?.round) || this.ended.has(m.round)) return;
    if (room.hosting) return this.active?.receive(room, peer, data);
    if (m.t === 'end') {
      this.ended.add(m.round);
      if (this.arrival?.round === m.round) this.cancel();
    }
    if (m.t !== 'come' || this.active?.match) {
      this.active?.receive(room, peer, data);
      if (this.active?.current && this.arrival?.round === m.round) this.cancel();
      return;
    }
    const gate = GATES.find((g) => g.game === m.game);
    if (!gate?.load || !invited(data) || this.arrival?.round === m.round) return;
    if (this.arrival) this.ended.add(this.arrival.round);
    this.cancel();
    const decline = () => room.gate('', { t: 'decline', game: gate.game, round: m.round });
    const pending = this.arrival = { round: m.round, timer: window.setTimeout(() => {
      if (this.page.room() !== room || this.arrival !== pending) return;
      this.ended.add(m.round);
      this.cancel();
      if (this.active?.match) this.active.end();
      else decline();
      this.page.stage.plaza?.slop.say('Couldn’t join this round.');
    }, 45000) };
    void this.prepare(gate).then(() => {
      if (this.page.room() === room && !this.page.island() && this.arrival === pending) this.open(gate).receive(room, peer, data);
    }).catch(() => {
      if (this.page.room() !== room || this.arrival !== pending) return;
      this.ended.add(m.round);
      this.cancel();
      decline();
      this.page.stage.plaza?.slop.say('Try again in a moment!');
    });
  }
}
