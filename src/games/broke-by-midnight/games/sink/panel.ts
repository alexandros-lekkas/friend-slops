import type { Panel } from '../../ui/panels';
import { el } from '../../ui/dom';
import { money } from '../../money';
import { scrub } from './sound';
import { SCRUBS, plateWorth } from '../../sim/world';

export const panel = (): Panel => ({
  service: true,
  key: (w) => [w.pile > 0],
  build({ ui, w, p, body, big }) {
    const left = w.pile;
    const b = big('Scrub', 'go', () => {
      ui.act({ k: 'scrub' });
      const sound = ui.sound();
      if (sound) scrub(sound);
    });
    b.disabled = w.phase !== 'day' || left < 1;
    const plate = el('div', 'plate');
    plate.ariaHidden = 'true';
    ui.live.push((n) => plate.style.setProperty('--grime', String(left ? 1 - (n.players[p.id]?.scrub ?? 0) / SCRUBS : 0)));
    body.push(plate, el('div', 'sum small', left ? `${money(plateWorth(w.day))} a plate` : 'All clean'), b);
  },
});
