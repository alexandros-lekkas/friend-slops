import type { Sound } from '../audio';
import { money } from '../money';
import type { Session } from '../party/session';
import { BOOST, DAY, GOLDEN, due, share, type Act, type Event, type World } from '../sim/world';
import { $, COLORS, el, icon } from './dom';
import { PLACES } from '../sim/room';
import { Panels } from './panels';
import { Ranks } from './ranks';

type S = Session<World, Act, Event>;
/** What a table in the light pays, in words. */
const LIT = BOOST === 1 ? 'pays double' : `pays ${Math.round(BOOST * 100)}% more`;
/** One thing said at a time: how long each stays when others wait, how long alone, and when it is no longer news. */
const SHORT = 1.3, LONG = 4, OLD = 5;

/** A place on the screen that shows one message after another. */
class Line {
  private waiting: { e: HTMLElement; at: number }[] = [];
  private since = -99;
  constructor(private box: HTMLElement, private stays: number, private most: number) {}
  say(e: HTMLElement): void {
    this.waiting.push({ e, at: performance.now() / 1000 });
    if (this.waiting.length > this.most) this.waiting.shift();
    this.frame();
  }
  frame(): void {
    const now = performance.now() / 1000, on = now - this.since;
    this.waiting = this.waiting.filter((x) => now - x.at < OLD);
    if (this.waiting.length && (on > SHORT || !this.box.firstChild)) {
      this.box.replaceChildren(this.waiting.shift()!.e);
      this.since = now;
    } else if (on > this.stays) this.box.replaceChildren();
  }
  clear(): void { this.waiting = []; this.box.replaceChildren(); }
}

export class Hud {
  readonly panels: Panels;
  private ranks: Ranks;
  private news = new Line($('feed'), LONG, 3);
  private mine = new Line($('flash'), 1.7, 3);
  private shown = 0;
  private fresh = true;

  constructor(act: (a: Act) => void, sound: () => Sound | undefined, touch: boolean, invite: () => void) {
    this.panels = new Panels(act, sound);
    this.ranks = new Ranks(touch, invite);
    $('due').prepend(icon('shark'));
    $('golden').textContent = `Every table ${LIT}`;
  }

  /** A new room starts with an empty board. */
  reset(): void {
    this.fresh = true;
    this.news.clear();
    this.mine.clear();
  }

  frame(s: S, hint: string, dt: number, talking: { has(id: number): boolean }): void {
    const w = s.world, p = w.players[s.me];
    const playing = w.phase === 'day' || w.phase === 'last';
    if (p) {
      this.shown = this.fresh || p.at >= 0 ? p.cash : this.shown + (p.cash - this.shown) * (1 - Math.exp(-12 * dt));
      if (Math.abs(this.shown - p.cash) < 1) this.shown = p.cash;
      this.fresh = false;
      $('cash').textContent = money(Math.round(this.shown));
      const want = playing ? due(w) : 0, state = !want ? '' : p.paid ? 'paid' : p.cash >= want ? 'enough' : 'short';
      $('due').hidden = !want;
      $('due').className = state;
      $('owed').textContent = p.paid ? 'Paid' : `${money(want)} due`;
    }
    const left = Math.max(0, w.until - w.clock);
    // The day runs from eight in the evening to midnight.
    const mins = w.phase === 'last' ? 240 : Math.min(239, Math.floor((1 - left / DAY) * 240));
    $('clock').textContent = playing ? `${((8 + Math.floor(mins / 60) - 1) % 12) + 1}:${String(mins % 60).padStart(2, '0')}` : '';
    $('clock').classList.toggle('late', w.phase === 'last' || (w.phase === 'day' && left < 30));
    $('day').textContent = playing ? `Night ${w.day}` : w.phase === 'lobby' ? 'Practice' : '';
    $('golden').hidden = !(playing && w.clock < w.golden);
    $('golden').style.setProperty('--left', String((w.golden - w.clock) / GOLDEN));

    const bag = $('bag');
    const things = p ? (['shoe', 'glove', 'rope'] as const).map((k) => [k, p[k]] as const).filter(([, n]) => n > 0) : [];
    const bagKey = JSON.stringify([things, p?.coffee]);
    if (bag.dataset.key !== bagKey) {
      bag.dataset.key = bagKey;
      bag.replaceChildren(...things.map(([k, n]) => { const e = el('span'); e.append(icon(k), String(n)); return e; }), ...(p?.coffee ? [icon('coffee')] : []));
    }
    $('hint').textContent = p && p.at < 0 ? hint : '';
    $('cross').hidden = !p || p.at >= 0;
    this.ranks.frame(w, s.me, talking);
    if (w.phase === 'night' || w.phase === 'over') this.mine.clear();
    this.news.frame();
    this.mine.frame();
    this.panels.frame(w, s.me);
  }

  /** What concerns me stands in the middle, with what it was for. What others do passes by at the side. */
  event(e: Event, w: World, me: number): void {
    const my = 'p' in e && e.p === me, much = share(w.day, 0.1);
    const place = 's' in e ? PLACES[e.s].name : '';
    if (e.k === 'net') {
      const net = e.pay - e.stake;
      if (my) this.gain(net, place, net ? '' : 'Money back');
      else if (Math.abs(net) >= much) this.say(e.p, w, `${net > 0 ? 'won' : 'lost'} ${money(Math.abs(net))}`, place, net > 0 ? 'win' : 'lose');
    }
    if (e.k === 'tip') { if (my) this.gain(e.amt, 'Envelope'); else this.say(e.p, w, `got ${money(e.amt)}`, 'Envelope', 'win'); }
    if (e.k === 'plate' && my) this.gain(e.amt, 'Clean plate');
    if ((e.k === 'shove' || e.k === 'throw') && e.hit === me) this.say(e.p, w, e.k === 'shove' ? 'shoved you' : 'hit you with a shoe');
    if (e.k === 'bounce') { if (e.hit === me) this.say(e.p, w, 'has a rope: you bounced'); else if (my) this.say(e.hit, w, 'bounced off you'); }
    if (e.k === 'spill' && my) this.gain(-e.amt, 'Dropped');
    if (e.k === 'pick') {
      if (my) this.gain(e.amt, e.of === me ? 'Your own again' : e.of < 0 ? 'Off the floor' : `Was ${w.players[e.of].name}’s`);
      else if (e.of === me) this.say(e.p, w, `has ${money(e.amt)} of yours`, '', 'lose');
    }
    if (e.k === 'paid') { if (my) this.gain(-e.amt, 'The shark is paid'); else this.say(e.p, w, 'paid the shark'); }
    if (e.k === 'dragged') { if (my) this.flash('Dragged off', 'lose', e.amt ? `The shark takes your ${money(e.amt)}` : ''); else this.say(e.p, w, 'could not pay', '', 'lose'); }
    if (e.k === 'take' && my) this.note('Bring it to the shark');
    if (e.k === 'parcel') this.note('An envelope for the shark');
    if (e.k === 'spot') this.note(`${PLACES[e.s].name} ${LIT}`);
    if (e.k === 'prowl') this.note('The shark is up');
    if (e.k === 'nolimit') this.flash('No limit', 'win');
    if (e.k === 'bell') this.flash('Midnight', 'lose');
    if (e.k === 'morning') this.flash(`Night ${w.day}`, '', `Have ${money(due(w))} at midnight`);
  }
  private gain(amt: number, what: string, none = ''): void {
    this.flash(none || `${amt > 0 ? '+' : ''}${money(amt)}`, amt > 0 ? 'win' : amt < 0 ? 'lose' : '', what);
  }
  private flash(text: string, cls: string, what = ''): void {
    const e = el('div', cls, text);
    if (what) e.append(el('small', '', what));
    this.mine.say(e);
  }
  /** News without a person. */
  note(text: string): void { this.news.say(el('div', '', text)); }
  private say(p: number, w: World, text: string, place = '', cls = ''): void {
    const line = el('div', cls), who = el('b', '', w.players[p]?.name ?? '');
    who.style.color = COLORS[w.players[p]?.look ?? 0];
    line.append(who, ` ${text}`);
    if (place) line.append(el('small', '', place));
    this.news.say(line);
  }
}
