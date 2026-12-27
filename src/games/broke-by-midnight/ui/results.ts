import { money } from '../money';
import { due, type Stand, type World } from '../sim/world';
import { $, el, icon } from './dom';
import { face } from './ranks';

/** A receipt for the night. The order and amounts come from the same ledger as the crown. */
export class Results {
  private key = '';

  hide() {
    if (!this.key) return;
    this.key = '';
    $('receipt').hidden = true;
  }

  frame(w: World, me: number, host: boolean, all: Stand[]) {
    const over = w.phase === 'over', box = $('receipt'), p = w.players[me];
    const next = $('next') as HTMLButtonElement;
    const left = Math.max(0, Math.ceil(w.until - w.clock));
    const countdown = `Night ${w.day + 1} in ${left}s`;
    if (!over && $('soon').textContent !== countdown) $('soon').textContent = countdown;
    const key = JSON.stringify([w.phase, w.day, me, host, all, w.players.map((q) => [q.ready, q.short])]);
    if (key === this.key) return;
    this.key = key;
    const entering = box.hidden;
    box.hidden = false;
    const [a, b] = all;
    const winner = a && a.worth !== b?.worth;
    $('outcome').textContent = over
      ? !winner ? 'Tie for first' : a.p === me ? 'You win!' : `${a.name} wins!`
      : winner ? `Night ${w.day}` : `Night ${w.day} · Tie for first`;
    $('totals').classList.toggle('many', all.length > 4);
    $('totals').style.setProperty('--rows', String(Math.ceil(all.length / 2)));
    let rank = 0;
    $('totals').replaceChildren(...all.map((s, i) => {
      const row = el('li', s.p === me ? 'me' : '');
      const portrait = face(s.look);
      if (i === 0 && winner) {
        portrait.append(icon('crown'));
        row.classList.add('winner');
      }
      const person = el('span', '', s.name);
      const total = el('b', s.worth < 0 ? 'loss' : '', money(s.worth));
      const mark = !over && w.players[s.p]?.ready ? icon('ready') : el('i');
      if (i === 0 || s.worth !== all[i - 1].worth) rank = i + 1;
      row.append(el('em', '', String(rank)), portrait, person, mark, total);
      return row;
    }));
    const paid = `Paid ${money(due(w))}`;
    $('settled').textContent = p?.owes ? `${p.short ? '' : paid + ' · '}Still owe ${money(p.owes)}` : paid;
    $('settled').classList.toggle('loss', Boolean(p?.owes));
    $('soon').hidden = over && host;
    if (over && !host) $('soon').textContent = 'Back to plaza soon';
    next.hidden = over && !host;
    next.disabled = !over && !!p?.ready;
    next.textContent = over ? 'Plaza' : p?.ready ? 'Ready' : 'Next night';
    if (entering && !next.hidden) next.focus({ preventScroll: true });
  }
}
