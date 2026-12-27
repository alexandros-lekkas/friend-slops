/**
 * Eyes: width and height against the drawing, upper and lower lid from 0 open to 1 shut, slant (above 0 sad, below 0
 * angry), arch of the line they shut in, and where the ovals slide to. Mouth, in units of half the way between the eyes:
 * half its width, how far it opens up and down, and its corners (above 0 up).
 */
export const NAMES = ['wide', 'tall', 'lid', 'low', 'slant', 'arch', 'dx', 'dy', 'mouth', 'up', 'down', 'smile', 'teeth'] as const;
type Name = (typeof NAMES)[number];
export type Look = Record<Name, number>;
export const REST: Look = { wide: 1, tall: 1, lid: 0, low: 0, slant: 0, arch: 0, dx: 0, dy: 0, mouth: 0, up: 0, down: 0, smile: 0, teeth: 0 };
