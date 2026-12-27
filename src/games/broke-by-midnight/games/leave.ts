import { boxes as craps } from './craps/boxes';
import { boxes as hilo } from './hilo/boxes';
import { clearBoard } from './mines/touch';
import { unwatch } from './pins';
import { aim } from './roulette/board';
import { lever } from './slots/lever';

/** The panels and their 3D tables share these handles for one visit. */
export function leaveTables(): void {
  craps.dispose();
  hilo.dispose();
  clearBoard();
  unwatch();
  aim.pick = -1;
  aim.covers = [];
  lever.go = undefined;
  lever.ready = -Infinity;
  lever.s = -1;
  lever.pull = 0;
  lever.held = lever.hand = false;
}
