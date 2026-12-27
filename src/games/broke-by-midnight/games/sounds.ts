import { press } from './pusher/sound';
import type { Sound } from '../audio';
import type { Kind } from '../sim/room';
import { reels } from './slots/sound';

export const onBet: Partial<Record<Kind, (sound: Sound, volume: number) => void>> = { slots: reels, pusher: press };
export { rocketEngine as tableLoop } from './rocket/sound';
export { roll } from './craps/sound';
export { flip } from './hilo/sound';
export { safe } from './mines/sound';
export { toast } from './bar/sound';
export { plate } from './sink/sound';
export { buy } from './shop/sound';
export { dragged, nolimit, paid, pick, prowl, spill } from './purse';
