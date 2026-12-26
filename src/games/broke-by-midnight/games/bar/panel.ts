import type { Panel } from '../../ui/panels';

export const panel = (): Panel => ({ service: true, key: () => [], build() { /* A drink asks for nothing. */ } });
