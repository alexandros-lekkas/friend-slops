/** A short reach from this seat. The bet, card, dice and lever still work without an avatar. */
import * as THREE from 'three';
import { ACTIONS, ActionHands, type HandName } from '../../../render/hands';
import { CRAPS, ground, PLACES } from '../sim/room';
import type { Scene } from '../render/tables';
import { attach } from './roundtable';
import { lever } from './slots/lever';
import { cloth, spotOf } from './roulette/board';

const { smoothstep } = THREE.MathUtils;

/** Match a fingertip to a world point without changing the table camera or the hit target. */
function reach(hand: ActionHands, camera: THREE.PerspectiveCamera, target: THREE.Vector3, slot: 'grip' | 'pinch', weight: number) {
  camera.updateWorldMatrix(true, false);
  const contact = hand.contact(slot, new THREE.Vector3());
  const point = target.clone();
  point.y += ground(point.x, point.z);
  point.applyMatrix4(camera.matrixWorldInverse);
  if (point.z >= -camera.near) return;
  point.multiplyScalar(contact.z / point.z).sub(contact).multiplyScalar(weight);
  hand.position.copy(point);
}

export const tableHands: NonNullable<Scene['held']> = (_, wardrobe) => {
  const mount = attach((body) => new ActionHands(body));
  let hand: ActionHands | undefined, action: HandName | undefined, start = 0;
  let previous = -1, cards = 0, stood = 0, roll = -1, pick = -1;
  const stakes = new Map<number, number>();
  return {
    cancel() {
      hand?.cancel();
      action = undefined;
      previous = -1;
      stakes.clear();
    },
    frame(camera, _dt, w, id) {
      const me = w.players[id], t = w.tables[me.at], kind = PLACES[me.at].kind;
      const mine = t.bets.filter((b) => b.p === id);
      const total = mine.reduce((n, b) => n + b.amt, 0);
      const dealt = mine.reduce((n, b) => n + (b.cards?.length ?? 0), 0);
      const done = mine.filter((b) => b.stood).length;
      const throwing = kind === 'craps' && t.phase === 'run' && t.shooter === id;
      const grip = kind === 'slots' && lever.held;
      const play = (name: HandName, since = w.clock) => { action = name; start = since; };
      // The first snapshot belongs to the chair. Never replay a previous occupant's action.
      if (previous >= 0) {
        if (throwing && roll !== t.since) play('throw', t.since);
        else if (grip) play('pull', w.clock - 0.125);
        else if (total > previous) {
          if (kind === 'slots') { if (!lever.hand) play('pull', t.since); }
          else if (kind === 'horses' || kind === 'wheel') play('push');
          else {
            pick = mine.find((b) => b.amt > (stakes.get(b.pick) ?? 0))?.pick ?? -1;
            play('chips');
          }
        } else if (kind === 'blackjack' && cards > 0) {
          if (dealt > cards) play('cards');
          else if (done > stood) play('put');
        } else if (kind === 'roulette' && total < previous && t.phase === 'count') play('take');
      }
      previous = total;
      cards = dealt;
      stood = done;
      roll = throwing ? t.since : -1;
      stakes.clear();
      for (const b of mine) stakes.set(b.pick, b.amt);
      if (!action) return;
      const age = w.clock - start;
      const time = action === 'pull' ? grip ? 0.25 + 0.29 * lever.pull : 2 * age
        : action === 'chips' ? age * 2.3 : action === 'throw' ? age * 1.65 : age;
      hand = mount(camera, me.look, wardrobe);
      if (!hand) return;
      hand.position.set(0, 0, 0);
      if (!hand.sample(camera, ACTIONS[action], time)) { action = undefined; return; }
      if (action === 'pull') {
        reach(hand, camera, lever.knob, 'grip', smoothstep(time, 0, 0.23) - smoothstep(time, 0.54, 0.78));
      } else if (action === 'throw') {
        const side = Math.sign(PLACES[me.at].seats[me.seat].z - (CRAPS.z - 0.4));
        reach(hand, camera, new THREE.Vector3(CRAPS.x + side * 0.29, 1.31, CRAPS.z - 0.4 + side * 0.4), 'grip',
          smoothstep(time, 0, 0.24) - smoothstep(time, 0.29, 0.49));
      } else if (action === 'chips' && kind === 'roulette' && pick >= 0) {
        const [x, z] = spotOf(pick);
        reach(hand, camera, new THREE.Vector3(x, cloth.y + 0.04, z), 'pinch', smoothstep(time, 0, 0.35) - smoothstep(time, 0.4, 0.68));
      }
    },
  };
};
