/** Sit hints stay within five metres and only name a place this player may use now. */
import { queued } from './games/sink/rules';
import type { Body } from '../party/types';
import { mayPlay } from './sim/evening';
import { PLACES } from './sim/room';
import type { Player, World } from './sim/world';

export const SIT_HINT = 5;

export function sitHint(w: World, p: Player, me: Body, people: Player[]): { seat: number; guide: string } {
  const guide = w.phase === 'day' && (!p.sat || p.out === 'alley');
  let best = -1, score = 2.1, nearest = Infinity, hint = '';
  PLACES.forEach((place, s) => place.seats.forEach((seat, i) => {
    if (!mayPlay(w, p, place) || w.tables[s].poker?.hands.some((h) => h.seat === i && h.p < 0 && !h.out && h.won === undefined)) return;
    if (people.some((q) => q.here && q.at === s && q.seat === i)) return;
    const far = Math.hypot(seat.x - me.x, seat.z - me.z);
    if (far > SIT_HINT) return;
    const dx = place.x - me.x, dz = place.z - me.z;
    const facing = (dx * Math.sin(me.yaw) + dz * Math.cos(me.yaw)) / (Math.hypot(dx, dz) || 1);
    if (guide) {
      if (far < nearest) {
        nearest = far;
        const angle = Math.atan2(seat.x - me.x, seat.z - me.z) - me.yaw;
        const arrow = '↑↖←↙↓↘→↗'[(Math.round(angle * 4 / Math.PI) + 80) % 8];
        hint = `Sit · ${place.name}${far > 2.1 ? ' ' + arrow + ' ' + Math.ceil(far) + 'm' : ''}`;
        if (far <= 2.1) [best, score] = [s, far];
      }
      return;
    }
    if (facing < 0.45) return;
    const value = far + (1 - facing) * 0.7;
    if (value < score) [best, score] = [s, value];
  }));
  if (best < 0 && queued(w, p)) hint = p.plateAt ? 'Washing…' : 'Wash a plate';
  return { seat: best, guide: hint };
}
