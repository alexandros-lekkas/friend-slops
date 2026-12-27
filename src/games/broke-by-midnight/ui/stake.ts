/** The last stake: how much, on which prize. The wheel itself says the rest. */
import { moneyWheelPay, MONEY_COLORS, MONEY_PRIZES, MONEY_WHEEL } from '../games/wheel/rules';
import { money } from '../money';
import { least, shares, stands, taken, turning } from '../sim/final';
import type { Act, Stand, World } from '../sim/world';
import { nudge } from '../../../padmenu';
import { screen } from '../screen';
import { $, button, el } from './dom';

export class Stake {
  private key = '';
  private amt = 0;
  private fresh = true;
  private before = new Map<number, number>();
  private tags = new Map<number, HTMLElement>();
  private range = $('much') as HTMLInputElement;

  constructor(private act: (a: Act) => void) {
    this.range.oninput = () => { this.amt = this.range.valueAsNumber; this.say(); };
    this.range.onchange = () => { if (this.pick !== undefined) this.act({ k: 'final', pick: this.pick, amt: this.amt }); };
  }

  private held = -1;
  private again = 0;
  private slid = false;
  private pressed = true;
  /** Up is the slider, down the prizes, left and right move along either, by the cross or the stick. The bottom button takes a prize. */
  gamepad(pad: Gamepad | undefined, now: number): void {
    const [x = 0, y = 0] = pad?.axes ?? [], on = (n: number) => !!pad?.buttons[n]?.pressed;
    const way = on(12) || y < -0.6 ? 12 : on(13) || y > 0.6 ? 13 : on(14) || x < -0.6 ? 14 : on(15) || x > 0.6 ? 15 : -1;
    const press = on(0) && !this.pressed, fresh = way !== this.held;
    this.pressed = on(0);
    if (fresh) {
      this.again = now + 380;
      // The host hears of it once, when the slider is let go.
      if (this.slid) { this.slid = false; this.range.dispatchEvent(new Event('change')); }
    }
    this.held = way;
    if ($('stake').hidden || $('put').hidden || (!press && (way < 0 || (!fresh && now < this.again)))) return;
    if (!fresh) this.again = now + 90;
    const row = [...$('prizes').querySelectorAll<HTMLButtonElement>('button:not(:disabled)')], slides = !$('amount').hidden, active = screen.activeElement;
    const at = row.findIndex((b) => b === active), chosen = row.find((b) => b.classList.contains('on')) ?? row[0];
    const go = (e?: HTMLElement) => e?.focus({ focusVisible: true } as FocusOptions);
    if (press) return at >= 0 ? row[at].click() : go(chosen);
    if (way === 12 && slides) return go(this.range);
    if (way === 13) return go(at >= 0 ? row[at] : chosen);
    if (way < 14) return;
    const step = way === 14 ? -1 : 1;
    if (at >= 0) return go(row[at + step]);
    if (!slides) return go(chosen);
    go(this.range);
    nudge(this.range, step);
    this.slid = true;
  }
  private pick?: number;
  private say(): void {
    $('sum').textContent = money(this.amt);
    this.range.style.setProperty('--at', `${100 * (this.amt - +this.range.min) / Math.max(1, +this.range.max - +this.range.min)}%`);
  }

  hide(): void {
    if ($('stake').hidden) return;
    $('stake').hidden = true;
    this.key = '';
    this.fresh = true;
  }

  /** How much of the height is free above the buttons. */
  get free(): number { return $('put').hidden ? 1 : $('put').getBoundingClientRect().top / innerHeight; }

  frame(w: World, me: number, all: Stand[]): void {
    const f = w.final!, p = w.players[me], since = turning(w), done = stands(w);
    $('stake').hidden = false;
    if (this.fresh) { this.fresh = false; this.pick = undefined; this.before.clear(); this.amt = least(p?.cash ?? 0); }
    // The purse is settled the moment the wheel is let go. What it holds is told when the wheel stands.
    if (f.result === undefined) for (const s of all) this.before.set(s.p, s.worth);
    const left = Math.ceil(-since), count = since < 0 ? String(left) : '';
    if ($('count').textContent !== count) { $('count').textContent = count; $('count').classList.toggle('soon', left <= 5); }

    $('tags').hidden = since >= 0 && !done;
    const inn = all.filter((s) => !s.out);
    for (const [id, tag] of this.tags) if (!inn.some((s) => s.p === id)) { tag.remove(); this.tags.delete(id); }
    for (const s of inn) {
      let tag = this.tags.get(s.p);
      if (!tag) { this.tags.set(s.p, (tag = el('span', s.p === me ? 'me' : ''))); tag.append(el('b'), el('i')); $('tags').append(tag); }
      const bet = f.bets[s.p], won = done && bet?.amt ? moneyWheelPay(bet.pick, f.result!) > 0 : undefined, was = this.before.get(s.p);
      const text = done || f.result === undefined ? money(s.worth) : was === undefined ? '' : money(was);
      const [b, i] = tag.children as unknown as HTMLElement[];
      if (b.textContent !== text) b.textContent = text;
      const prize = bet?.amt ? '×' + MONEY_PRIZES[bet.pick] : '';
      if (i.textContent !== prize) { i.textContent = prize; if (bet) i.style.background = hex(bet.pick); }
      // Upright there is room for one purse, the one that won.
      tag.classList.toggle('rest', done && !shares(w, all, s.p));
      tag.classList.toggle('won', won === true);
      tag.classList.toggle('lost', won === false);
    }

    const gone = taken(w, me);
    const key = JSON.stringify([since < 0, gone, p?.out, p?.backing, p?.cash, f.bets[me], p?.out && inn.map((s) => s.p)]);
    if (key === this.key) return;
    this.key = key;
    const put = $('put'), row = $('prizes'), choosing = since < 0 && !!p;
    put.hidden = !choosing || (!p.out && p.cash < 1);
    if (put.hidden) return;
    $('amount').hidden = !!p.out;
    if (p.out) {
      row.replaceChildren(...inn.map((s) => button(s.name, p.backing === s.p ? 'btn on' : 'btn', () => this.act({ k: 'support', p: s.p }))));
      return;
    }
    this.pick = f.bets[me]?.pick ?? this.pick;
    if (this.pick !== undefined && gone.includes(this.pick)) this.pick = undefined;
    this.range.min = String(least(p.cash));
    this.range.max = String(p.cash);
    this.amt = Math.max(least(p.cash), Math.min(this.amt, p.cash));
    this.range.value = String(this.amt);
    this.say();
    const focus = [...row.children].indexOf(screen.activeElement!);
    row.replaceChildren(...MONEY_PRIZES.map((value, pick) => {
      const on = this.pick === pick, b = button('×' + value, on ? 'btn on' : 'btn', () => { this.pick = pick; this.act({ k: 'final', pick, amt: this.amt }); });
      b.style.setProperty('--face', `linear-gradient(${hex(pick, 1.35)}, ${hex(pick)} 55%, ${hex(pick, 0.7)})`);
      b.setAttribute('aria-pressed', String(on));
      b.disabled = gone.includes(pick);
      // As many bars as there are wedges.
      const n = MONEY_WHEEL.filter((v) => v === pick).length, odds = el('small');
      odds.append(...Array.from({ length: n }, () => el('u')));
      b.append(odds);
      return b;
    }));
    (row.children[focus] as HTMLElement | undefined)?.focus({ preventScroll: true });
  }

  /** Where the wheel and its people are on the screen. */
  sign = (id: number, x: number, y: number, far: number): void => {
    const it = id === -99 ? $('count') : this.tags.get(id >= 200 ? 199 - id : id);
    if (!it) return;
    it.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, ${id === -99 ? -50 : -100}%)`;
    if (id !== -99) it.style.zIndex = String(99 - Math.round(far * 5));
  };
}
const hex = (pick: number, light = 1) => {
  const c = MONEY_COLORS[pick], part = (at: number) => Math.min(255, Math.round((c >> at & 255) * light));
  return `rgb(${part(16)} ${part(8)} ${part(0)})`;
};
