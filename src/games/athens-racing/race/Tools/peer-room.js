// The room itself is Friend Slops' own (../../room.ts). This is what the game still asks about one.
export const nickname=name=>String(name||'').replace(/[^\p{L}\p{N} ._-]/gu,'').trim().slice(0,16)||'Driver';
export const FLAG={horn:1,ghost:2,paused:4};
export const REACTIONS=4;
