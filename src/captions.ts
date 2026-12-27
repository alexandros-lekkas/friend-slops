/** The same short sound signs in every game. Only sounds the local listener could hear belong here. */
import { follow, settings } from './settings';

const SIGNS: Record<string, string> = {
  slam: 'Slam', wail: 'Wail', pickup: 'Picked up', found: 'Found', install: 'Installed', ripped: 'Torn away',
  stunned: 'Stunned', throw: 'Thrown', grab: 'Grab', crate: 'Crate', keg: 'Keg', clang: 'Clang', knock: 'Knock',
  cough: 'Cough', unlock: 'Unlocked', bell: 'Bell', latch: 'Latch', gate: 'Gate opening', gatefall: 'Gate falling',
  bars: 'Bars', wreck: 'Crash', crack: 'Crack', foghorn: 'Foghorn', honk: 'Honk', bite: 'Bite', boo: 'Shout',
  search: 'Searching', growl: 'Growl', snore: 'Snoring', yell: 'Yell', catch: 'Caught', stall: 'Engine stalled',
  horn: 'Horn', creak: 'Creak', groan: 'Groan', chain: 'Chain', shriek: 'Shriek', loosed: 'Released', hurt: 'Hurt', revive: 'Revived',
  'casino-boom': 'Boom', 'casino-shark-up': 'Shark approaching', 'casino-shark-grab': 'Shark grabbed',
  'casino-shark-door': 'Door', 'casino-midnight': 'Midnight', 'casino-last-hour': 'Last hour',
  'casino-open': 'Open', 'casino-safe': 'Safe', 'casino-out': 'Out', 'casino-knock': 'Knock',
};

/** No names, roles or exact positions: this describes the sound, never its source. */
export function soundSign(name: string, pan = 0, ahead = 1): string | undefined {
  const words = SIGNS[name];
  if (!words) return undefined;
  return `${words}${ahead < -0.4 ? ' · Behind' : pan < -0.3 ? ' · Left' : pan > 0.3 ? ' · Right' : ''}`;
}

let box: HTMLElement | undefined;
const shown = new Map<string, { row: HTMLElement; timer: ReturnType<typeof setTimeout> }>();
function clear(): void {
  for (const { row, timer } of shown.values()) { clearTimeout(timer); row.remove(); }
  shown.clear();
}
follow(() => { if (!settings.captions) clear(); });

export function caption(name: string, pan = 0, ahead = 1): void {
  const words = soundSign(name, pan, ahead);
  if (!settings.captions || !words || typeof document === 'undefined' || document.hidden) return;
  // Repeated sounds extend one sign instead of filling the screen or repeating a live announcement.
  const old = shown.get(words);
  if (old) { clearTimeout(old.timer); old.timer = setTimeout(() => remove(words), 2600); return; }
  if (!box) {
    box = document.createElement('div'); box.id = 'sound-signs';
    box.setAttribute('role', 'log'); box.setAttribute('aria-live', 'polite'); box.setAttribute('aria-label', 'Sounds');
    document.body.append(box);
  }
  if (shown.size >= 3) remove(shown.keys().next().value!);
  const row = document.createElement('span'); row.textContent = words; box.append(row);
  shown.set(words, { row, timer: setTimeout(() => remove(words), 2600) });
}
function remove(words: string): void {
  const old = shown.get(words);
  if (old) { clearTimeout(old.timer); old.row.remove(); shown.delete(words); }
}
