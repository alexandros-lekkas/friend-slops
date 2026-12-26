/** Who wears what. The people themselves are in players.ts and staff.ts, dressed from wardrobe.ts. */
import type { Outfit } from './dress';
import { countess, gambler, runner, singer, strongman, veteran } from './players';
import { boss, croupier, dealer, pawnbroker } from './staff';

export const KEYS = ['0', '1', '2', '3', '4', '5', 'dealer', 'dealer2', 'pawn', 'boss'] as const;
export type Key = (typeof KEYS)[number];

export const OUTFITS: Record<Key, () => Outfit> = { 0: strongman, 1: singer, 2: veteran, 3: gambler, 4: countess, 5: runner, dealer, dealer2: croupier, pawn: pawnbroker, boss };
