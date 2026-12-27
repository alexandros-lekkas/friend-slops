import { TorusGeometry } from 'three';
import { box, shape, solid, surface, tube } from '../../render/kit';
import { STONE, WOOD_X } from '../../render/patterns';
export default () => solid([
  ...[-1, 1].flatMap(s => [shape(box(1.25, 5.2, 1.5), '#8b7965', STONE, { at: [s * 2.8, 2.6, 0] }), shape(box(1.6, 0.3, 1.8), '#c9b698', STONE, { at: [s * 2.8, 5.1, 0] })]),
  shape(box(6.9, 1.1, 1.5), '#665c50', STONE, { at: [0, 4.9, 0] }),
  shape(tube(1.1, 1.1, 0.2, 48), '#e7dbb8', undefined, { at: [0, 5.1, 0.9], turn: [Math.PI / 2, 0, 0] }),
  shape(new TorusGeometry(1.1, 0.12, 8, 48), '#ad8040', undefined, { at: [0, 5.1, 1.02] }),
  ...Array.from({ length: 12 }, (_, i) => shape(box(0.06, 0.19, 0.06), '#3c4b49', WOOD_X, { at: [Math.sin(i * Math.PI / 6) * 0.88, 5.1 + Math.cos(i * Math.PI / 6) * 0.88, 1.05], turn: [0, 0, -i * Math.PI / 6] })),
  shape(box(0.07, 0.7, 0.08), '#2c403f', undefined, { at: [0, 5.4, 1.1] }),
  shape(box(0.6, 0.07, 0.08), '#2c403f', undefined, { at: [0.26, 5.1, 1.1] }),
], surface);
