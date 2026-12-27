/**
 * The app on an iPhone's home screen has a memory of its own, apart from Safari's. Cookies are the one thing iOS copies into it
 * when it is added (since iOS 17.2). So the guide in whole.ts leaves a note there: who you are, how you look, what you chose.
 * The app reads it once and throws it away. Import this right after `kept`, before anything looks at what is remembered.
 */
import { PERSON } from './safe';

/** The most important first: what does not fit stays behind. */
export const KEYS = ['name', PERSON, 'look', 'dealt', 'practised', 'taught', 'school', 'nights', 'settings', 'voice', 'silenced', 'quality2', 'learned', 'signs', 'filmed', 'met', 'news', 'deck', 'house', 'listed', 'slop'];
/** What else is remembered and stays behind, because it only matters to this page. A new thing to remember goes into one of the two lists. */
export const STAYS = ['evenings', 'held room', 'told', 'took', 'told-', 'lock', 'ended', 'wholeShut', 'wholeLast', 'soft'];
const NOTE = 'carried';
/** Browsers drop a cookie over 4096 bytes. */
const ROOM = 3600;
type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function pack(store: Store): string {
  const kept: Record<string, string> = {};
  let note = '';
  for (const key of KEYS) {
    const value = store.getItem(key);
    if (value === null) continue;
    const next = encodeURIComponent(JSON.stringify({ ...kept, [key]: value }));
    if (next.length > ROOM) continue;
    kept[key] = value;
    note = next;
  }
  return note;
}
/** True when there was something to read. Somebody who already has a name here keeps their own. */
export function unpack(cookies: string, store: Store): boolean {
  const note = new RegExp(`(?:^|; )${NOTE}=([^;]+)`).exec(cookies)?.[1];
  if (!note) return false;
  if (store.getItem('name') !== null) return true;
  try {
    const kept = JSON.parse(decodeURIComponent(note)) as Record<string, unknown>;
    for (const key of KEYS) if (typeof kept[key] === 'string') store.setItem(key, kept[key]);
  } catch { /* A broken note says nothing. */ }
  return true;
}

const cookie = (value: string, days: number) => (document.cookie = `${NOTE}=${value}; max-age=${days * 86400}; path=/; samesite=strict${location.protocol === 'https:' ? '; secure' : ''}`);
/** Seven days are the most Safari allows a page. */
export function leaveNote(): void {
  try { cookie(pack(localStorage), 7); } catch { /* Cookies are off: the app starts fresh. */ }
}

/** Opened from the home screen, on Apple's phones and tablets. */
export const HOME = typeof navigator !== 'undefined' && (navigator as Navigator & { standalone?: boolean }).standalone === true;
if (HOME && typeof window !== 'undefined' && window === window.top) {
  try { if (unpack(document.cookie, localStorage)) cookie('', 0); } catch { /* As above. */ }
}

/** A direct, opt-in copy between the two game origins. Room proofs, visits and other local state stay put. */
const COPY = new Set([...KEYS, 'friend-slops person', 'evenings']);
export function profile(store: Store, fromTotem = false): Record<string, string> {
  const data: Record<string, string> = {};
  for (const key of COPY) {
    const value = store.getItem(key);
    if (value !== null) data[key] = value;
  }
  if (fromTotem) {
    // The old tab still needs its own look. Send the new slot to the other origin only.
    const chosen = data['friend-slops person'];
    if (chosen !== undefined) data.look = chosen;
    else if (/^[0-7]$/.test(data.look)) data.look = String([0, 1, 2, 3, 4, 7, 6, 5][Number(data.look)]);
    if (data.look !== undefined) data['friend-slops person'] = data.look;
  }
  return data;
}

/** Fill gaps only. An existing album keeps all its pictures and the original remains available at its address. */
export function receiveProfile(store: Store & Pick<Storage, 'removeItem'>, data: Record<string, unknown>): string[] {
  const copied: string[] = [];
  const dealt = !!store.getItem('dealt'), own = !dealt && (store.getItem('look') !== null || store.getItem('friend-slops person') !== null);
  for (const key of COPY) {
    const value = data[key];
    if (typeof value !== 'string' || (key === 'name' && !value)) continue;
    const existing = store.getItem(key);
    if (['look', 'friend-slops person', 'dealt'].includes(key) ? own : existing !== null && (key !== 'name' || existing)) continue;
    store.setItem(key, value);
    copied.push(key);
  }
  if (!own && copied.includes('look')) {
    if (!data.dealt) store.removeItem('dealt');
  }
  return copied;
}
