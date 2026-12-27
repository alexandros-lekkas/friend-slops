import { settings, swaying } from '../../settings';

/** The same settings follow you from the plaza. */
export const options = {
  get wide() { return settings.fov / 72; },
  get shake() { return swaying(); },
};
