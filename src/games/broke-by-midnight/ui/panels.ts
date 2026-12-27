import { screen } from '../screen';
import type { Sound } from '../audio';
import { money } from '../money';
import { PLACES, type Kind } from '../sim/room';
import { limit, most, type Act, type Bet, type Player, type Table, type World } from '../sim/world';
import * as panels from '../games/panels';
import { $, button, el, icon } from './dom';
import { chips } from './stakes';


export interface Panel {
  key?(w: World, p: Player, t: Table): unknown;
  clear?(): void;
  pad?(button: number): boolean;
  service?: boolean;
  build(context: {
    ui: Panels; w: World; p: Player; t: Table; mine: Bet[]; bet?: Bet;
    body: HTMLElement[]; canBet: boolean; open: boolean;
    big(text: string, cls: string, does: () => void): HTMLButtonElement;
    place1(word: string): HTMLButtonElement;
    /** Seconds until the round starts, beside the name of the table. */
    wait(): void;
    /** What stands beside the name of the table. */
    head: HTMLElement[];
    /** One line for my money, in every phase: the chips while I choose, what I have on the table, what came of it. */
    line(choosing?: boolean): HTMLElement;
  }): void;
}

export class Panels {
  private views: Partial<Record<Kind, Panel>> = {};
  private current?: Panel;
  private key = '';
  private stake = 25;
  private seatAt = -1;
  all = false;
  private latest!: World;
  private me = 0;
  live: ((w: World) => void)[] = [];
  main?: () => void;
  constructor(readonly act: (a: Act) => void, readonly sound: () => Sound | undefined) {
    // A chip I clicked must not keep the keyboard: Space is for the round, not for the same chip again.
    $('panel').addEventListener('click', (e) => { if (e.detail && screen.activeElement instanceof HTMLElement) screen.activeElement.blur(); });
  }

  /** Space, while you sit. */
  press(): void {
    const focused = screen.activeElement;
    if (focused instanceof HTMLElement && focused.matches('#panel :is(button:enabled, summary)') && focused.checkVisibility({ visibilityProperty: true })) focused.click();
    else this.main?.();
  }

  pad(button: number): boolean { return this.current?.pad?.(button) ?? false; }

  tab(reverse: boolean): void {
    const controls = [...screen.querySelectorAll<HTMLElement>('#panel :is(button:not(:disabled), summary)')].filter(b => b.offsetWidth && b.checkVisibility({ visibilityProperty: true }));
    if (!controls.length) return;
    const index = controls.findIndex((control) => control === screen.activeElement);
    const next = index < 0 ? (reverse ? controls.length - 1 : 0) : (index + (reverse ? -1 : 1) + controls.length) % controls.length;
    controls[next].focus();
    controls[next].scrollIntoView({ block: 'nearest' });
  }

  stakes(w: World): HTMLElement {
    const row = el('div', 'stakes');
    const can = this.can(), { row: some, stake } = chips(can, this.stake), top = limit(w);
    const pick = (what: () => void) => () => { what(); this.current?.clear?.(); this.key = ''; };
    for (const n of some) row.append(button(money(n), `chip${!this.all && n === stake ? ' on' : ''}`, pick(() => { this.stake = n; this.all = false; })));
    // The last chip is everything, or as much as this table takes tonight.
    const less = top < w.players[this.me].cash;
    if (can > 0) row.append(button(less ? `Max ${money(can)}` : 'All in', `chip all${this.all ? ' on' : ''}`, pick(() => { this.all = !this.all; })));
    else if (less) row.append(el('span', 'limit', `Limit ${money(top)}`));
    for (const chip of row.querySelectorAll('button')) chip.ariaPressed = String(chip.classList.contains('on'));
    return row;
  }
  /** What I can still put on this table. */
  private can(): number { const { at } = this.latest.players[this.me]; return at < 0 ? 0 : most(this.latest, at, this.me); }
  /** Exactly what the lit chip says. */
  amount(): number { const can = this.can(); return this.all ? can : chips(can, this.stake).stake; }

  frame(w: World, me: number): void {
    this.latest = w;
    this.me = me;
    const p = w.players[me];
    const box = $('panel');
    const place = p && PLACES[p.at];
    const seatAt = p?.at ?? -1;
    if (this.seatAt !== seatAt) {
      this.seatAt = seatAt;
      this.all = false;
      this.current?.clear?.();
    }
    if (!place) {
      if (this.key !== 'none') { this.key = 'none'; box.hidden = true; box.replaceChildren(); this.live = []; this.main = undefined; }
      return;
    }
    const t = w.tables[p.at];
    const mine = t.bets.filter((b) => b.p === me);
    const bet = mine[0];
    const panel = this.current = this.views[place.kind] ??= panels[place.kind]();
    const can = p ? most(w, p.at, me) : 0;
    const key = JSON.stringify([p.at, t.phase, t.since, w.phase, mine, chips(can, this.stake), this.all && can, limit(w) < p.cash && can, this.stake, this.all, panel.key?.(w, p, t),
      p.cash > 0, bet ? p.cash >= bet.amt : false,
      t.phase === 'done' || t.phase === 'deal' ? t.result : 0]);
    if (key === this.key) { for (const f of this.live) f(w); return; }
    const active = screen.activeElement;
    const focus = active instanceof HTMLElement && active.matches('#panel :is(button, summary)')
      ? active.getAttribute('aria-label') ?? active.textContent : null;
    this.key = key;
    this.live = [];
    this.main = undefined;
    box.hidden = false;
    box.dataset.kind = place.kind;
    const body: HTMLElement[] = [], head: HTMLElement[] = [];
    const canBet = (w.phase === 'day' || w.phase === 'lobby') && p.cash > 0;
    const open = canBet && (t.phase === 'open' || t.phase === 'count');
    const big = (text: string, cls: string, does: () => void) => { const b = button(text, `big ${cls}`, does); this.main = () => b.click(); return b; };
    const place1 = (word: string) => {
      const b = big(word, 'go only', () => this.act({ k: 'bet', amt: this.amount(), pick: 0 }));
      b.disabled = !open || !this.amount();
      return b;
    };
    const line = (choosing = open && !bet) => {
      const row = el('div', 'line');
      if (choosing) row.append(this.stakes(w));
      else if (bet) {
        const staked = mine.reduce((n, b) => n + b.amt, 0), net = mine.reduce((n, b) => n + (b.pay ?? 0), 0) - staked, over = mine.every((b) => b.pay !== undefined);
        row.append(el('span', `money${over && net ? net > 0 ? ' win' : ' lose' : ''}`, over ? `${net > 0 ? '+' : ''}${money(net)}` : money(staked)));
      } else if (w.phase === 'last') row.append(el('span', 'closed', 'Closed'));
      return row;
    };
    const wait = () => { const e = el('div', 'wait'); head.push(e); this.live.push((n) => { const q = n.tables[p.at]; e.textContent = q.phase === 'count' ? String(Math.max(0, Math.ceil(q.until - n.clock))) : ''; }); };
    panel.build({ ui: this, w, p, t, mine, bet, body, canBet, open, big, place1, wait, head, line });
    if (!open && !bet && w.phase === 'last' && !panel.service && !body.some((e) => e.matches('.line'))) body.push(el('div', 'sum small', 'Closed'));
    const top = el('header');
    const close = button('', 'close', () => this.onLeave?.());
    close.append(icon('close'));
    close.setAttribute('aria-label', 'Leave table');
    top.append(el('h2', '', place.name), ...head, close);
    const rulesWereOpen = box.querySelector('details')?.open;
    box.replaceChildren(top, ...body);
    if (rulesWereOpen) box.querySelector('details')?.setAttribute('open', '');
    if (focus !== null) {
      [...box.querySelectorAll<HTMLElement>('button:not(:disabled), summary')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === focus)?.focus({ preventScroll: true });
    }
    for (const f of this.live) f(w);
  }
  onLeave?: () => void;
}
