/** Looks shared by the island and the other games. */
import { look, Shape } from './particles';

export const DUST = look(Shape.puff, '#9d8f80', { alpha: 0.46, life: [0.6, 1.15], size: [0.12, 0.21], grow: 3.3, drag: 3.2, gravity: -0.3 });
export const LEAF = look(Shape.leaf, '#4c6829', { life: [0.9, 1.7], size: [0.08, 0.14], gravity: 3.6, drag: 2.4, spin: 4 });
export const DROP = look(Shape.drop, '#a9d4e6', { alpha: 0.9, life: [0.45, 0.8], size: [0.01, 0.026], gravity: 14, drag: 0.35, stretch: 0.5, lit: 0.75 });
export const FOAM = look(Shape.puff, '#d3e6ee', { alpha: 0.55, life: [0.35, 0.62], size: [0.09, 0.17], grow: 2, drag: 1.2, gravity: 9, lit: 0.85 });
export const SPARK = look(Shape.line, '#ffc65c', { bright: 1.3, life: [0.2, 0.36], size: [0.016, 0.028], drag: 4.5, gravity: 4, stretch: 0.75, glow: 1, lit: 0 });
