import { screen } from '../../screen';
import type { Panel } from '../../ui/panels';
import { el } from '../../ui/dom';
import { money } from '../../money';
import { scrub } from './sound';
import { inAlley, platePay } from '../../sim/evening';
import { SCRUBS } from '../../sim/world';

export const panel = (): Panel => ({
  service: true,
  key: (w) => [w.pile > 0, w.day],
  build({ ui, w, p, body, big }) {
    const plate = el('div', 'plate'), count = el('b');
    const left = inAlley(p);
    let held = false, last = -1, progress = -1;
    const wash = () => {
      ui.act({ k: 'scrub' });
      const sound = ui.sound();
      if (sound) scrub(sound);
    };
    const b = big('Hold to scrub', 'go', wash);
    b.disabled = w.phase !== 'day' || !left;
    b.onpointerdown = (e) => {
      if (e.button || !e.isPrimary || b.disabled) return;
      b.setPointerCapture(e.pointerId);
      held = true;
      last = -1;
    };
    // A long press ends with a click too. Never start the next plate with it.
    b.addEventListener('click', (e) => {
      if (e.detail && last >= 0) e.stopImmediatePropagation();
      last = -1;
    }, true);
    b.onlostpointercapture = () => { held = false; };
    b.onpointercancel = b.onpointerup = () => { held = false; };
    plate.append(count);
    ui.live.push((n) => {
      const current = n.players[p.id].scrub;
      if (current < progress || !screen.getElementById('pause')?.hidden || document.hidden) held = false;
      if (progress !== current) {
        plate.classList.toggle('clean', current < progress);
        progress = current;
        plate.style.setProperty('--grime', String(left ? 1 - current / SCRUBS : 0));
        count.textContent = left ? `${current}/${SCRUBS}` : '';
      }
      if (held && n.clock - last >= 0.17) {
        last = n.clock;
        wash();
      }
    });
    body.push(plate, el('div', 'sum small', left ? `${money(platePay(w.day))} a plate` : 'All clean'), b);
  },
});
