import { GATES, type Gate } from '../games/load';
import type { Lobby } from '../net/lobby';
import { facePicture } from '../screens';
import { choices } from './patches';

const SURPRISE = 'surprise';
const VOTE_TIME = 8000;
const ARRIVAL_TIME = 6000;
const WALK_TIME = 30000;

type Vote = [peer: string, game: string];
type State = { t: 'vote'; round: string; votes: Vote[]; left: number }
  | { t: 'go'; round: string; game: string; waiting: boolean };
type Packet = State | { t: 'pick'; round: string; game: string }
  | { t: 'here'; round: string } | { t: 'clear' };

const known = (game: string) => GATES.find((gate) => gate.game === game);
const pickable = (game: string) => game === SURPRISE || !!known(game);

/** Ties follow the gate list, with Surprise last. Surprise draws once, in the host's browser. */
export function destination(votes: readonly Vote[], peers: readonly string[], from: string, random = Math.random): Gate {
  const names = [...GATES.map(({ game }) => game), SURPRISE];
  const counts = names.map((game) => votes.filter(([peer, choice]) => choice === game && peers.includes(peer)).length);
  const winner = names[counts.indexOf(Math.max(...counts))];
  if (winner !== SURPRISE) return known(winner)!;
  const others = GATES.filter(({ game }) => game !== from);
  return others[Math.floor(random() * others.length)] ?? GATES[0];
}

type Page = {
  room(): Lobby | undefined;
  result(): string | undefined;
  leaveResults(gate: Gate): void;
  walk(gate: Gate): boolean;
};

/** The host owns the vote and the arrival window. A destination remains valid until the next round. */
export class NextGame {
  readonly dialog = document.createElement('dialog');
  private board = document.createElement('div');
  private clock = document.createElement('progress');
  private buttons = new Map<string, { button: HTMLButtonElement; faces: HTMLElement }>();
  private state?: State;
  private invitation = false;
  private deadline = 0;
  private entered = new Set<string>();
  private walking = false;
  private arrived = false;
  private grace = 0;

  constructor(private page: Page) {
    const { dialog, board, clock } = this;
    dialog.id = 'next-game';
    dialog.setAttribute('aria-labelledby', 'next-game-title');
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        return dialog.close();
      }
      const way = /^Arrow(Right|Down)$/.test(event.key) ? 1 : /^Arrow(Left|Up)$/.test(event.key) ? -1 : 0;
      if (!way) return;
      const buttons = [...dialog.querySelectorAll('button')];
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(at + way + buttons.length) % buttons.length].focus();
      event.preventDefault();
      event.stopPropagation();
    });
    const title = document.createElement('h2');
    title.id = 'next-game-title';
    title.textContent = 'Next game';
    clock.max = VOTE_TIME;
    clock.hidden = true;
    clock.setAttribute('aria-label', 'Time left to vote');
    const row = document.createElement('div');
    row.className = 'next-gates';
    for (const { gate, name, picture } of choices(false, GATES).filter((choice) => choice.gate).concat({
      id: SURPRISE, name: 'Surprise us', says: 'Surprise us', skin: 'yellow',
    })) {
      const game = gate?.game ?? SURPRISE;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'next-choice';
      button.setAttribute('aria-label', name);
      button.setAttribute('aria-pressed', 'false');
      const art = document.createElement('span');
      art.className = 'next-art';
      if (picture) art.style.backgroundImage = `url(${picture})`;
      else art.textContent = gate ? name[0] : '★';
      const label = document.createElement('b');
      label.textContent = name;
      const faces = document.createElement('span');
      faces.className = 'next-faces';
      button.append(art, label, faces);
      button.onclick = () => this.pick(game);
      this.buttons.set(game, { button, faces });
      row.append(button);
    }
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'btn';
    back.dataset.back = '';
    back.textContent = 'Back';
    back.onclick = () => dialog.close();
    board.append(title, row, clock, back);
    dialog.append(board);
    document.body.append(dialog);
  }

  open(): void {
    if (!this.page.result() || this.dialog.open || this.state?.t === 'go') return;
    this.paint();
    this.dialog.showModal();
  }

  get departing(): boolean { return this.state?.t === 'go' && !this.arrived; }

  get holding(): boolean { return this.state?.t === 'vote' || (this.state?.t === 'go' && this.state.waiting); }

  /** Both games call this when a different round starts. */
  clear(): void {
    if (this.state && this.page.room()?.hosting) this.send({ t: 'clear' });
    this.reset();
  }

  reset(): void {
    this.state = undefined;
    this.invitation = false;
    this.walking = this.arrived = false;
    this.entered.clear();
    this.grace = 0;
    if (this.dialog.open) this.dialog.close();
  }

  leave(): void {
    if (this.state?.t !== 'go') this.clear();
  }

  members(): void {
    if (this.state && this.page.room()?.hosting) this.share();
    this.paint();
  }

  receive(peer: string, data: unknown): void {
    const room = this.page.room(), message = data as Partial<Packet> | null;
    if (!room || !message || typeof message !== 'object') return;
    if (room.hosting) {
      if (message.t === 'pick' && typeof message.game === 'string' && pickable(message.game) && message.round === this.page.result()) {
        this.vote(peer, message.round!, message.game);
      } else if (message.t === 'here' && this.state?.t === 'go' && message.round === this.state.round) this.entered.add(peer);
      return;
    }
    if (message.t === 'clear') return this.clear();
    if (!('round' in message) || typeof message.round !== 'string') return;
    if (message.t === 'vote' && Array.isArray(message.votes) && typeof message.left === 'number') {
      const fresh = this.state?.t !== 'vote' || this.state.round !== message.round;
      this.state = message as State;
      this.deadline = performance.now() + message.left;
      if (fresh) this.invitation = true;
      this.paint();
    } else if (message.t === 'go' && typeof message.game === 'string' && known(message.game)) {
      this.state = message as State;
    }
  }

  private send(message: Packet): void {
    const room = this.page.room();
    for (const { peer } of room?.who ?? []) if (peer) room?.nextGame(peer, message);
  }

  private share(): void {
    const s = this.state;
    if (s) this.send(s.t === 'vote' ? { ...s, left: Math.max(0, this.deadline - performance.now()) } : s);
  }

  private pick(game: string): void {
    const room = this.page.room(), round = this.page.result();
    if (!room || !round) return;
    if (room.hosting) this.vote('', round, game);
    else room.nextGame('', { t: 'pick', round, game });
  }

  private vote(peer: string, round: string, game: string): void {
    const room = this.page.room();
    if (!room?.who.some((member) => member.peer === peer) || this.state?.t === 'go') return;
    const fresh = !this.state;
    if (!this.state) {
      this.deadline = performance.now() + VOTE_TIME;
      this.state = { t: 'vote', round, votes: [], left: VOTE_TIME };
    }
    if (this.state.round !== round) return;
    this.state.votes = this.state.votes.filter(([voter]) => voter !== peer);
    this.state.votes.push([peer, game]);
    this.share();
    if (fresh) this.open();
    this.paint();
  }

  frame(now: number): void {
    const room = this.page.room(), s = this.state;
    if (!room || !s) return;
    if (s.t === 'vote') {
      if (this.invitation && this.page.result() === s.round) {
        this.invitation = false;
        this.open();
      }
      this.clock.value = Math.max(0, this.deadline - now);
      if (!room.hosting) return;
      if (this.page.result() !== s.round) return this.clear();
      const peers = room.who.map(({ peer }) => peer);
      if (now < this.deadline && peers.some((peer) => !s.votes.some(([voter]) => voter === peer))) return;
      const gate = destination(s.votes, peers, s.round.split(':')[0]);
      this.state = { t: 'go', round: s.round, game: gate.game, waiting: true };
      this.deadline = now + WALK_TIME;
      this.share();
      return;
    }
    if (!this.walking) {
      this.walking = true;
      if (this.dialog.open) this.dialog.close();
      this.page.leaveResults(known(s.game)!);
    }
    if (!this.arrived && this.page.walk(known(s.game)!)) {
      this.arrived = true;
      if (room.hosting) {
        this.entered.add('');
        this.grace = now + ARRIVAL_TIME;
      } else room.nextGame('', { t: 'here', round: s.round });
    }
    if (room.hosting && s.waiting && (now >= this.deadline || (this.grace && (now >= this.grace || room.who.every(({ peer }) => this.entered.has(peer)))))) {
      s.waiting = false;
      this.share();
    }
  }

  private paint(): void {
    const room = this.page.room(), s = this.state;
    this.clock.hidden = s?.t !== 'vote';
    if (!room) return;
    const myPeer = room.hosting ? '' : room.who[room.me]?.peer;
    for (const [game, { button, faces }] of this.buttons) {
      const votes = s?.t === 'vote' ? s.votes.filter(([, choice]) => choice === game).map(([peer]) => peer) : [];
      const voters = room.who.filter((member, i) => votes.includes(i ? member.peer : ''));
      button.setAttribute('aria-pressed', String(myPeer !== undefined && votes.includes(myPeer)));
      if (voters.length) button.setAttribute('aria-description', voters.map(({ name }) => name).join(', '));
      else button.removeAttribute('aria-description');
      faces.replaceChildren(...voters.map((member) => Object.assign(facePicture(member.look), { alt: '', title: member.name })));
    }
  }
}
