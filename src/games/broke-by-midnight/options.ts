import { settings } from '../../settings';

/** The same settings follow you from the plaza. */
export const options = {
  get wide() { return settings.fov / 72; },
  get shake() { return settings.sway ?? !matchMedia('(prefers-reduced-motion: reduce)').matches; },
  get bright() { return 1 + settings.light * 0.4; },
};
