import type { Sound } from '../audio';
import { money } from '../money';
import type { Session } from '../../party/session';
import { buyIn, lightCap, night } from '../sim/evening';
import { BOOST, DAY, GOLDEN, ITEMS, price, due, share, type Act, type Event, type World } from '../sim/world';
import { $, el, icon } from './dom';
import { PLACES } from '../sim/room';
import { Panels } from './panels';
import { Ranks } from './ranks';

type S = Session<World, Act, Event>;
/** What a table in the light pays, in words. */
const LIT = BOOST === 1 ? 'pays double' : `pays ${Math.round(BOOST * 100)}% more`;
/** Only one message can occupy the rail. A personal result takes precedence over room news. */
type Counts = (w: World) => boolean;
/** Tables that show their own results on the felt. */
const FELT = ['liars', 'blackjack', 'poker', 'roulette', 'craps', 'wheel', 'slots', 'horses'];
export class Line {
  private waiting: { e: HTMLElement; at: number; personal: boolean }[] = [];
  /** News that came up at a table, kept for as long as it still counts. */
  private kept: { e: HTMLElement; personal: boolean; counts: Counts }[] = [];
  private quiet = false;
  private since = -99;
  private personal = false;

  /** Nobody reads news at a table. What still counts afterwards is shown once, the rest is dropped. */
  hush(quiet: boolean, w: World): void {
    if (quiet && !this.quiet) this.clear();
    if (!quiet && this.quiet) {
      this.quiet = false;
      for (const { e, personal, counts } of this.kept.splice(0)) if (counts(w)) this.say(e, personal);
    }
    this.quiet = quiet;
  }

  say(e: HTMLElement, personal = false, counts?: Counts, own = false): void {
    if (this.quiet && !own) {
      if (counts) this.kept = [...this.kept.slice(-2), { e, personal, counts }];
      return;
    }
    const now = performance.now() / 1000;
    if (personal && !this.personal) this.clear();
    this.waiting.push({ e, at: now, personal });
    if (this.waiting.length > 3) this.waiting.splice(Math.max(0, this.waiting.findIndex((m) => !m.personal)), 1);
    this.frame();
  }

  frame(): void {
    const box = $('flash'), now = performance.now() / 1000, on = now - this.since;
    if (this.waiting.length && (on > 1.15 || !box.firstChild)) {
      this.waiting = this.waiting.filter((x) => now - x.at < 4);
      const next = this.waiting.splice(Math.max(0, this.waiting.findIndex((m) => m.personal)), 1)[0];
      if (next) {
        box.replaceChildren(next.e);
        this.personal = next.personal;
        this.since = now;
        return;
      }
    }
    if (box.firstChild && on > (this.personal ? 1.9 : 3)) this.clear();
  }

  /** A new night: nothing from the last one counts. */
  forget(): void { this.kept.length = 0; this.clear(); }

  clear(): void { this.waiting.length = 0; $('flash').replaceChildren(); this.personal = false; }
}

function label(id: string, value: string) {
  const box = $(id);
  if (box.textContent !== value) box.textContent = value;
}

export class Hud {
  readonly panels: Panels;
  private ranks: Ranks;
  private news = new Line();
  private hunted = false;
  private purchase?: string;

  constructor(act: (a: Act) => void, sound: () => Sound | undefined, private touch: boolean, invite: () => void) {
    this.panels = new Panels(act, sound);
    this.ranks = new Ranks(touch, invite);
    $('due').prepend(icon('shark'));
    $('golden').textContent = `House games · ${LIT}`;
  }

  /** A new room starts with an empty board. */
  reset(): void {
    this.news.forget();
    this.hunted = false;
    this.purchase = undefined;
  }

  private felt = false;
  frame(s: S, hint: string, _dt: number, talking: { has(id: number): boolean }): void {
    const w = s.world, p = w.players[s.me];
    const playing = w.phase === 'day' || w.phase === 'last';
    if (p) {
      label('cash', money(p.cash));
      const want = playing ? due(w) : 0, state = !want ? '' : p.paid ? 'paid' : p.cash >= want ? 'enough' : 'short';
      $('due').hidden = !want;
      const hunted = w.phase === 'day' && w.shark?.to === s.me;
      if (hunted && !this.hunted) this.flash('Shark on your tail!', 'lose', '', (now) => now.phase === 'day' && now.shark?.to === s.me);
      this.hunted = hunted;
      const debt = $('due');
      if (debt.className !== state) debt.className = state;
      $('bar').classList.toggle('hunted', hunted);
      const pose = s.poses[s.me];
      if (hunted && w.shark && p.at < 0 && pose) {
        const to = Math.atan2(w.shark.x - pose.x, w.shark.z - pose.z);
        debt.style.setProperty('--bearing', `${pose.yaw - to}rad`);
      }
      label('owed', p.out === 'alley' ? `${money(buyIn(w))} to return` : p.out ? 'House · F Throw' :
        p.paid ? `✓ ${money(want)} paid` : p.cash >= want ? `✓ ${money(want)} safe` : `${money(want)} by midnight`);
    }
    const left = Math.max(0, w.until - w.clock);
    // The day runs from eight in the evening to midnight.
    const mins = w.phase === 'last' ? 240 : Math.min(239, Math.floor((1 - left / DAY) * 240));
    label('clock', playing ? `${((8 + Math.floor(mins / 60) - 1) % 12) + 1}:${String(mins % 60).padStart(2, '0')}` : '');
    $('clock').classList.toggle('late', w.phase === 'last' || (w.phase === 'day' && left < 30));
    label('day', playing ? `Night ${w.day}${p?.out ? ' · ' + money(due(w)) : ''}` : w.phase === 'lobby' ? 'Practice' : '');
    $('golden').hidden = !(playing && w.clock < w.golden && !p?.out && (p?.lit ?? 0) < lightCap(w.day));
    if (!$('golden').hidden) $('golden').style.setProperty('--left', String((w.golden - w.clock) / GOLDEN));

    const bag = $('bag');
    const things = p ? (['shoe', 'glove', 'rope'] as const).map((k) => [k, p[k]] as const).filter(([, n]) => n > 0) : [];
    const bagKey = JSON.stringify([things, p?.coffee]);
    if (bag.dataset.key !== bagKey) {
      bag.dataset.key = bagKey;
      bag.replaceChildren(...things.map(([k, n]) => { const e = el('span'); e.append(icon(k), String(n)); return e; }), ...(p?.coffee ? [icon('coffee')] : []));
    }
    label('hint', p && p.at < 0 ? hint : '');
    $('cross').hidden = !p || p.at >= 0;
    this.ranks.frame(w, s.me, talking);
    this.news.hush(!!p && p.at >= 0, w);
    this.felt = !!p && FELT.includes(PLACES[p.at]?.kind);
    this.news.frame();
    this.panels.frame(w, s.me);
    if (this.purchase) {
      $('panel').querySelector(`[data-item="${this.purchase}"]`)?.classList.add('bought');
      this.purchase = undefined;
    }
  }

  event(e: Event, w: World, me: number): void {
    const my = 'p' in e && e.p === me, much = share(w.day, 0.1);
    const place = 's' in e ? PLACES[e.s].name : '';
    if (e.k === 'net') {
      const net = e.pay - e.stake;
      if (my) this.gain(net, place, net ? '' : 'Money back');
      else if (Math.abs(net) >= much) this.say(e.p, w, `${net > 0 ? 'won' : 'lost'} ${money(Math.abs(net))}`, place, net > 0 ? 'win' : 'lose');
    }
    if (e.k === 'welcome' && my) this.flash(`Welcome +${money(e.amt)}`, 'win', '', undefined, true);
    if (e.k === 'tip') { if (my) this.gain(e.amt, 'Envelope'); else this.say(e.p, w, `got ${money(e.amt)}`, 'Envelope', 'win'); }
    if (e.k === 'buy' && my) {
      this.purchase = e.item;
      this.flash(ITEMS[e.item].name, '', money(-price(e.item, w.day)), undefined, true);
    }
    if (e.k === 'plate' && my) this.gain(e.amt, 'Clean plate');
    // A phone has a button with a picture for it.
    if (e.k === 'shove' && e.p < 0) { if (!this.touch) this.flash('Click to shove', ''); }
    else if ((e.k === 'shove' || e.k === 'throw') && e.hit === me) this.say(e.p, w, e.k === 'shove' ? 'shoved you' : 'hit you with a shoe');
    if (e.k === 'bounce') { if (e.hit === me) this.say(e.p, w, 'has a rope: you bounced'); else if (my) this.say(e.hit, w, 'bounced off you'); }
    if (e.k === 'spill' && my) this.gain(-e.amt, 'Dropped');
    if (e.k === 'pick') {
      if (my) this.gain(e.amt, e.of === me ? 'Your own again' : e.of < 0 ? 'Off the floor' : `Was ${w.players[e.of].name}’s`);
      else if (e.of === me) this.say(e.p, w, `has ${money(e.amt)} of yours`, '', 'lose');
    }
    if (e.k === 'paid') { if (my) this.gain(-e.amt, 'The shark is paid'); else if (!w.dragging) this.say(e.p, w, 'paid the shark'); }
    if (e.k === 'dragged') {
      if (my) {
        this.news.clear();
        this.flash('Dragged off', 'lose', e.amt ? `The shark took ${money(e.amt)}` : '');
      } else this.say(e.p, w, 'could not pay', '', 'lose');
    }
    if (e.k === 'take' && my) this.note('Bring it to the shark');
    if (e.k === 'parcel') this.note('An envelope for the shark');
    if (e.k === 'spot') {
      const p = w.players[me], left = lightCap(w.day) - (p?.lit ?? 0);
      if (p && !p.out && left > 0) this.note(`${PLACES[e.s].name} ${LIT}`, (now) => now.tonight.spot === e.s && now.clock < now.tonight.spotUntil, ` · +${money(left)} max`);
    }
    if (e.k === 'prowl' && w.shark?.to !== me) this.note('The shark is up');
    if (e.k === 'nolimit') this.flash('No limit', 'win');
    if (e.k === 'bell' || e.k === 'morning' || e.k === 'night' || e.k === 'over') this.news.forget();
    if (e.k === 'bell') this.flash('Midnight', 'lose');
    const from = w.clock;
    if (e.k === 'morning') this.flash(w.players[me]?.out === 'alley' ? `Earn ${money(buyIn(w))} to return` : w.players[me]?.out ? 'House duty · Throw shoes' : `${money(due(w))} by midnight`, '', night(w.day).opens, (now) => now.phase === 'day' && now.day === w.day && now.clock < from + 20);
  }
  private gain(amt: number, what: string, none = ''): void {
    this.flash(none || `${amt > 0 ? '+' : ''}${money(amt)}`, amt > 0 ? 'win' : amt < 0 ? 'lose' : '', what, undefined, !this.felt);
  }
  private flash(text: string, cls: string, what = '', counts?: Counts, own = false): void {
    const e = el('div', cls, text);
    if (what) e.append(el('small', '', what));
    e.classList.add('personal');
    this.news.say(e, true, counts, own);
  }
  /** News without a person. */
  note(text: string, counts?: Counts, more = ''): void {
    const line = el('div', '', text);
    if (more) line.append(el('span', 'more', more));
    this.news.say(line, false, counts);
  }
  private say(p: number, w: World, text: string, place = '', cls = ''): void {
    const line = el('div', cls), who = el('b', '', w.players[p]?.name ?? '');
    line.append(who, ` ${text}`);
    if (place) line.append(el('small', '', place));
    this.news.say(line);
  }
}
