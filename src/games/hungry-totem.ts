import { View } from '../render/view';
import { Hud } from '../hud';
import { Quiet } from '../quiet';
import { Door } from '../reel/door';
import { Opening } from '../opening/film';
import { Aiming } from '../render/aiming';
import { Interact } from '../render/interact';
import { Hunter } from '../render/hunter';
import { Reactions } from '../react';
import { Portrait } from '../render/portrait';
import { Tutorial } from '../tutorial';
import { Bargain } from '../render/weight';
import type { Drawing } from '../render/drawing';
import type { Controls } from '../input';
import type { Voice } from '../voice';
import type { Sound } from '../audio';
import { thingsReady } from '../render/things';
/** For the island that stands ready behind the room. */
export { Game } from '../sim/game';

export function setUp(display: Drawing, sound: Sound, voice: Voice, controls: Controls) {
  void thingsReady();
  const view = new View(display.element, display);
  const hud = new Hud();
  const quiet = new Quiet();
  hud.see = (x, y, z) => view.spot(x, y, z);
  const reel = new Door(view, sound, document.getElementById('again')!);
  const opening = new Opening(view);
  reel.voices = (from, to) => voice.keep.spoken(from, to);
  reel.agrees = (seat) => voice.agrees(seat);
  // Somebody took their yes back: every film with a voice in it goes.
  voice.keep.follow(() => reel.reel?.forgetVoices());

  const aiming = new Aiming();
  const interact = new Interact(view, matchMedia('(hover: none) and (pointer: coarse)').matches, (what) => sound.sign(what));
  const hunter = new Hunter(view, matchMedia('(hover: none) and (pointer: coarse)').matches);
  /** Faces that pop up at big moments. */
  const reactions = new Reactions();
  const portrait = new Portrait(view.tools, document.getElementById('hud')!);
  sound.ears((i, run) => hunter.trod(i, run));
  controls.lead = view.eye.lead;
  const tutorial = new Tutorial(view, controls.touch, (key) => { controls.press(key); setTimeout(() => controls.lift(key), 80); });
  /** What the totem asks of you, and what you owe it. */
  const bargain = new Bargain(controls.touch, (key) => { controls.press(key); setTimeout(() => controls.lift(key), 80); });
  return { view, hud, quiet, reel, opening, aiming, interact, hunter, reactions, portrait, tutorial, bargain };
}
