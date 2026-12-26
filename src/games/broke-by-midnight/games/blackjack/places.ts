/** Where the sign of each hand goes in the room and how many of its cards lie face up by now, by `player:pick` and 'dealer'. The scene fills it in, the panel reads it. */
export const places = new Map<string, { at: [x: number, y: number, z: number]; seen: number }>();
