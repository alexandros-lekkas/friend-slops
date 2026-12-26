import { PLAIN } from '../../render/quality';
import type { Lobby } from '../../net/lobby';
import { View } from './render/view';
import { hall, screen } from './screen';
import { $ } from './ui/dom';
import { WORDMARK } from './ui/icons';
import style from './entrance.css?inline';

/** One table at the door. A second visit uses the same scenery and canvas. */
export class Casino {
  readonly view: View;

  constructor(back: () => void) {
    screen.innerHTML = `<style>${style}</style><canvas id="view"></canvas>
      <section id="door"><div id="title">${WORDMARK}</div>
        <button class="btn" id="back">Plaza</button><div id="front"></div>
      </section>`;
    document.body.append(hall);
    $('back').onclick = back;
    this.view = new View($('view') as HTMLCanvasElement, PLAIN);
  }

  get visible(): boolean { return !hall.hidden; }
  hide(): void { hall.hidden = true; }
  lobby(dt: number, room: Lobby): void {
    hall.hidden = false;
    this.view.frame(dt, undefined, new Set(), 0, 0, {
      rail: 0.7, choosing: false, crew: room.who.map(({ look }, id) => ({ look, id })),
    });
  }
}
