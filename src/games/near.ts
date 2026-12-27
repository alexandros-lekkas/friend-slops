/** A game's file, asked for as somebody comes near its gate. That happens at every picture while they stand there. */
export class Near<T> {
  /** It is there. */
  got?: T;
  private asked?: Promise<T>;
  private refused = -Infinity;

  constructor(private load: () => Promise<T>) {}

  get(): Promise<T> {
    return this.asked ??= this.load().then((it) => this.got = it).catch((err) => {
      this.asked = undefined;
      this.refused = performance.now();
      throw err;
    });
  }

  /** Asks once. When the file does not come, `sorry` once, and a rest before the next try. */
  ahead(sorry: () => void, rest = 4000): void {
    if (this.asked || performance.now() - this.refused < rest) return;
    this.get().catch(sorry);
  }
}
