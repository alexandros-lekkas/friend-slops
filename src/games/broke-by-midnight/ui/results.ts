import { money } from '../money';
import { buyIn, chips, night, PERKS, perkCap, type Perk } from '../sim/evening';
import { shares } from '../sim/final';
import { MONEY_PRIZES, MONEY_WHEEL } from '../games/wheel/rules';
import { due, type Act, type Player, type Stand, type World } from '../sim/world';
import { $, button, el, icon } from './dom';
import { face } from './ranks';

/** A receipt for the night. The order and amounts come from the same ledger as the crown. */
export class Results {
  private key = '';
  constructor(private act: (a: Act) => void) {}

  hide() {
    if (!this.key) return;
    this.key = '';
    $('receipt').hidden = true;
  }

  frame(w: World, me: number, host: boolean, all: Stand[]) {
    const over = w.phase === 'over', final = w.phase === 'final', box = $('receipt'), p = w.players[me];
    const next = $('next') as HTMLButtonElement, result = w.final?.result;
    const left = Math.max(0, Math.ceil(w.until - w.clock));
    const countdown = final ? `${left}s` : `${night(w.day + 1).opens} · ${left}s`;
    if (!over && $('soon').textContent !== countdown) $('soon').textContent = countdown;
    const key = JSON.stringify([w.phase, w.day, me, host, all, w.players.map((q) => q.ready), p?.perk, p?.backing, p?.saved, result, w.final?.bets[me]]);
    if (key === this.key) return;
    this.key = key;
    const entering = box.hidden;
    box.hidden = false;
    const [a, b] = all;
    const tie = a && !a.out && !b?.out && a.worth === b?.worth;
    $('outcome').textContent = over
      ? !a || a.out ? 'The house wins' : shares(w, all, me) ? p.out || tie ? 'You share first!' : 'You win!' : tie ? 'Tie for first' : `${a.name} wins!`
      : final ? result === undefined ? 'Final spin' : `Final spin · ×${MONEY_PRIZES[MONEY_WHEEL[result]]}` : `Night ${w.day}`;
    $('totals').classList.toggle('many', all.length > 4);
    $('totals').style.setProperty('--rows', String(Math.ceil(all.length / 2)));
    let rank = 0;
    $('totals').replaceChildren(...all.map((s, i) => {
      const row = el('li', s.p === me ? 'me' : '');
      const portrait = face(s.look);
      const podium = shares(w, all, s.p);
      if (podium) portrait.append(icon('crown'));
      const person = el('span', '', s.name);
      const total = el('b', s.out ? 'loss' : '', s.out === 'alley' ? 'Alley' : s.out ? 'House' : money(s.worth));
      const mark = !over && w.players[s.p]?.ready ? icon('ready') : el('i');
      if (i === 0 || s.worth !== all[i - 1].worth) rank = i + 1;
      row.append(el('em', '', s.out ? '–' : String(rank)), portrait, person, mark, total);
      return row;
    }));
    const backed = all.find((q) => !q.out && q.p === p?.backing);
    $('settled').textContent = p?.out === 'alley' ? `Earn ${money(buyIn(w.day + 1))} to return`
      : p?.out ? backed ? `Backing ${backed.name}` : over ? 'House duty' : 'Back a friend'
      : p?.saved ? 'Saved by the bell'
      : final ? result === undefined ? 'Choose your stake' : 'Bets settled' : `Paid ${money(due(w))}`;
    $('settled').classList.toggle('loss', !!p?.out);
    $('soon').hidden = over && host;
    if (over && !host) $('soon').textContent = 'Back to plaza soon';
    next.hidden = final || (over && !host);
    next.disabled = !over && !!p?.ready;
    next.textContent = over ? 'Plaza' : p?.ready ? 'Ready' : 'Next night';
    this.choices(w, p, all);
    if (entering && !next.hidden) next.focus({ preventScroll: true });
  }

  private choices(w: World, p: Player, all: Stand[]) {
    const box = $('choices'), f = w.final;
    box.replaceChildren();
    if (w.phase === 'over' || !p) return;
    if (f) {
      const wheel = el('i', 'spin');
      if (f.result !== undefined) {
        wheel.style.animation = 'none';
        wheel.style.transform = `rotate(${-30 * f.result}deg)`;
      }
      box.append(wheel);
      if (f.result !== undefined) return;
    }
    if (p.out === 'house') {
      for (const q of all) if (!q.out) box.append(button(q.name, p.backing === q.p ? 'btn main' : 'btn', () => this.act({ k: 'support', p: q.p })));
    } else if (p.out === 'alley') {
      box.append('Sink or cups · One chance');
    } else if (f) {
      const bet = f.bets[p.id];
      const input = document.createElement('input');
      input.type = 'number';
      input.min = '0';
      input.max = String(p.cash);
      input.value = String(bet?.amt ?? 0);
      input.setAttribute('aria-label', 'Final stake');
      box.append(input);
      MONEY_PRIZES.forEach((value, pick) => box.append(button('×' + value, bet?.pick === pick ? 'btn main' : 'btn', () => {
        if (input.reportValidity()) this.act({ k: 'final', pick, amt: input.valueAsNumber });
      })));
      box.append(el('small', '', bet ? `${money(bet.amt)} on ×${MONEY_PRIZES[bet.pick]}` : 'Tap a multiplier to bet'));
    } else {
      for (const perk of Object.keys(PERKS) as Perk[]) {
        const amount = perk === 'chips' ? money(chips(w.day + 1)) : '≤' + money(perkCap(w.day + 1));
        const b = button(`${PERKS[perk]} ${amount}`, p.perk === perk ? 'btn main' : 'btn', () => this.act({ k: 'perk', perk }));
        b.disabled = !!p.perk && p.perk !== perk;
        box.append(b);
      }
    }
  }
}
