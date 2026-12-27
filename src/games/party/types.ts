/** What the party code needs to know about a game. */
export interface Input { mx: number; mz: number; yaw: number; pitch: number; jump: boolean; sprint: boolean }
export const idleInput = (yaw = 0): Input => ({ mx: 0, mz: 0, yaw, pitch: 0, jump: false, sprint: false });
export interface Body { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; pitch: number; jumpHeld?: boolean; buffer?: number }
export interface Person extends Body { id: number; here: boolean; /** Seated somewhere, or -1. */ at?: number; /** On the floor until this moment. */ down?: number }
export interface PartyWorld { clock: number; players: Person[] }

/** The rules, run by the host only. */
export interface Sim<W extends PartyWorld, A, E> {
  world: W;
  events: E[];
  join(name: string, look: number, slot?: number): number;
  back(id: number): boolean;
  leave(id: number): void;
  drive(id: number, input: Input): void;
  act(id: number, a: A): void;
  step(): void;
}
export interface Rules<W extends PartyWorld, A, E> {
  /** A game can start as soon as the invited players have acknowledged their seats. */
  start?(game: Sim<W, A, E>): void;
  over(world: W): boolean;
  /** How high the ground is there for this seat, for drawing. Whoever moves the bodies uses the same. */
  floor?(world: W, x: number, z: number, seat: number): number;
  /** Seats a new friend may take now. Without an answer, every one nobody sits in. */
  open?(world: W): number[] | undefined;
  /** Seconds to show the results before returning automatically. Omit to wait for the host. */
  returnAfter?: number;
  /** Reject malformed network acts before handing them to the simulation. */
  valid?(act: A): boolean;
  /** A replacement for a world field private to a seat, evaluated each snapshot.
   * `players` also filters movement packets; preserve seat order and redact hidden bodies. */
  visible?(world: W, key: string, seat: number): unknown;
  create(world?: W): Sim<W, A, E>;
  /** The host leaves and a friend's browser runs the round from there. What the rules know beside the world, as plain JSON:
   *  whatever is planned, hidden or on its way. It is sealed until the next host opens it. Without it the world is all there is. */
  save?(game: Sim<W, A, E>): unknown;
  /** The round goes on from this world. `more` is what `save` gave. `undefined`: the host vanished and nobody has the whole, so
   *  this is what one guest was shown, and whatever hangs on a hidden part has to be called off fairly. Without it, `create(world)`. */
  load?(world: W, more: unknown): Sim<W, A, E>;
  /** Moves my own body at once, before the host has answered. Must do what the host does. */
  predict(body: Body, me: W['players'][number], input: Input, clock: number, world: W): void;
}
