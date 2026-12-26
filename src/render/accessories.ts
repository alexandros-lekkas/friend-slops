/** A personal piece travels with its owner. Hats follow the head and straps sit over either outfit. */
import { tube } from './cardroom';
import { peak, straw, type Part } from './dress';
import { above, both, brick, drum, egg, join, limb, melt, mirror, put, ring, type Shape } from './sculpt';
import { shades } from './tailor';

const hide = '#82492b', edge = '#502d22', brass = '#da9c46', canvas = '#f7d9a3';
const worn = (color: string, shape: Shape, stuff: Part['stuff'] = 'leather', fine = 0.58): Part => ({ color, shape, fine, stuff, on: 'chest' });
const stud = (x: number, y: number, z: number) => egg([x, y, z], [0.008, 0.008, 0.005]);
/** A webbing strap. Its centre stands proud of the pocket on a hoodie and clears the collar on a shirt. */
const straps = (end: number) => mirror(tube([[0.124, 0.89, -0.126, 0.022], [0.124, 0.97, -0.067, 0.024], [0.126, 0.99, 0.032, 0.026], [0.115, 0.947, 0.098, 0.022], [0.098, 0.875, 0.126, 0.021], [end, 0.764, end < 0.1 ? 0.163 : 0.108, 0.021]]));
const buckles = () => worn(brass, mirror(brick([0.104, 0.894, 0.139], [0.026, 0.017, 0.006], 0.005)), 'metal', 0.4);

const hat = (color: Part['color'], shape: Shape, fine = 0.62): Part => ({ on: 'head', stuff: 'cloth', color, shape, fine });
const ivory = '#fff2d6', ink = '#29243b';
export const GEAR = {
  daypack: () => [
    worn(hide, melt(0.012, straps(0.127), mirror(tube([[0.127, 0.765, 0.108, 0.021], [0.154, 0.703, 0.081, 0.02], [0.167, 0.69, -0.012, 0.018], [0.13, 0.692, -0.155, 0.02]])))),
    buckles(),
    worn('#865135', brick([0, 0.788, -0.205], [0.157, 0.175, 0.086], 0.061)),
    worn(edge, join(brick([0, 0.738, -0.282], [0.118, 0.085, 0.041], 0.029), mirror(brick([0.084, 0.887, -0.279], [0.018, 0.074, 0.012], 0.008)))),
    worn('#b87745', brick([0, 0.786, -0.312], [0.119, 0.034, 0.017], 0.014)),
    worn(brass, mirror(stud(0.08, 0.773, -0.329)), 'metal', 0.36),
  ],
  satchel: () => {
    const bag = (g: Shape) => put(g, [-0.078, 0.67, 0.171], [0, -0.27, -0.11]);
    return [
      worn(canvas, tube([
        [-0.154, 0.701, 0.127, 0.018], [-0.175, 0.683, 0.058, 0.017], [-0.178, 0.69, -0.023, 0.017],
        [-0.139, 0.71, -0.1, 0.018], [-0.054, 0.747, -0.145, 0.019], [0.044, 0.805, -0.144, 0.021],
        [0.105, 0.88, -0.114, 0.022], [0.134, 0.974, -0.041, 0.023], [0.121, 0.979, 0.073, 0.022], [0.082, 0.918, 0.125, 0.02], [0.028, 0.835, 0.164, 0.021], [-0.054, 0.744, 0.175, 0.022]])),
      worn(edge, bag(brick([0, 0, 0], [0.105, 0.091, 0.049], 0.029))),
      worn('#e4b979', bag(brick([0, 0, 0.011], [0.102, 0.087, 0.049], 0.029)), 'cloth'),
      worn(canvas, bag(brick([0, 0.041, 0.053], [0.104, 0.052, 0.02], 0.019)), 'cloth'),
      worn(hide, bag(brick([0, -0.009, 0.071], [0.018, 0.036, 0.01], 0.009))),
      worn(brass, bag(stud(0, -0.018, 0.081)), 'metal', 0.36),
    ];
  },
  band: () => [
    hat('#aec73c', drum([0, 1.377, 0], 0.042, 0.266, 0.277, 0.92, 0.013)),
    hat(ivory, drum([0, 1.381, 0], 0.012, 0.273, 0.276, 0.93, 0.006), 0.46),
  ],
  sunglasses: () => shades(1.462, 0.227, -0.32, 0.97),
  sunhat: () => {
    const cap = straw(1.395, 0.272, 0.184, 0.395, (a, r) => (r - 0.25) * (0.18 * Math.sin(a * 2 + 0.3) - 0.32));
    const petal = Array.from({ length: 5 }, (_, i) => put(egg([0, 0.035, 0], [0.031, 0.042, 0.016]), [0, 0, 0], [0, 0, i * Math.PI * 0.4]));
    return [
      hat('#edbc70', (x, y, z) => cap(x, y, z) + 0.0017 * Math.cos((y > 1.416 ? y : Math.hypot(x, z)) * 314)),
      hat('#8f52a5', drum([0, 1.453, -0.005], 0.028, 0.273, 0.248, 0.97, 0.006)),
      hat('#f28cbd', put(melt(0.005, ...petal), [0.196, 1.466, 0.178], [-0.3, 0.78, 0])),
      hat('#ffbc28', egg([0.209, 1.475, 0.191], [0.022, 0.022, 0.022])),
    ];
  },
  visor: () => [
    hat(ivory, join(drum([0, 1.381, 0], 0.04, 0.245, 0.237, 1, 0.013), peak(1.392, 0.192, 0.148, 0.258))),
    hat('#499489', mirror(put(brick([0, 0, 0], [0.014, 0.039, 0.011], 0.006), [0.188, 1.38, 0.155], [0, 0.88, 0.14]))),
    worn('#483424', mirror(tube([[0.101, 0.991, 0.072, 0.008], [0.083, 0.936, 0.117, 0.008], [0.042, 0.864, 0.161, 0.008], [0, 0.813, 0.17, 0.008]])), 'leather', 0.41),
    worn('#efd7a0', join(limb([-0.025, 0.801, 0.178], [0.025, 0.801, 0.178], 0.024), brick([0, 0.771, 0.183], [0.019, 0.033, 0.013], 0.009)), 'metal'),
    worn(ink, brick([0, 0.803, 0.201], [0.015, 0.006, 0.004], 0.003), 'plain', 0.4),
  ],
  camera: () => {
    const lens = (z: number, r: number, deep: number) => put(drum([0, 0, 0], deep, r, r, 1, 0.006), [0, 0.74, z], [Math.PI / 2, 0, 0]);
    return [
      worn(hide, straps(0.081)), buckles(),
      worn('#d3c8b3', join(brick([0, 0.745, 0.18], [0.119, 0.081, 0.046], 0.013), brick([0, 0.823, 0.183], [0.041, 0.021, 0.032], 0.011)), 'metal'),
      worn('#332927', join(brick([0, 0.739, 0.183], [0.12, 0.056, 0.046], 0.009), brick([0.081, 0.828, 0.179], [0.02, 0.011, 0.02], 0.006), lens(0.241, 0.058, 0.024))),
      worn('#f1dcae', lens(0.262, 0.049, 0.008), 'metal', 0.43),
      worn('#1c2b42', join(lens(0.267, 0.039, 0.008), brick([0, 0.82, 0.216], [0.02, 0.01, 0.004], 0.003)), 'gloss', 0.42),
      worn('#94ccdc', stud(-0.013, 0.756, 0.275), 'gloss', 0.4),
    ];
  },
  beanie: () => {
    const rib = (g: Shape, n: number): Shape => (x, y, z) => g(x, y, z) + 0.004 * Math.cos(n * Math.atan2(x, z));
    return [
      hat('#253968', rib(above(egg([0, 1.335, -0.02], [0.262, 0.242, 0.255]), 1.333), 32)),
      hat('#304a84', rib(drum([0, 1.382, -0.012], 0.051, 0.27, 0.27, 0.98, 0.02), 52), 0.55),
      hat('#293c6a', egg([0, 1.57, -0.048], [0.042, 0.036, 0.042])),
      hat('#e5b574', put(brick([0, 0, 0], [0.027, 0.024, 0.008], 0.005), [0.159, 1.374, 0.201], [0, 0.63, 0]), 0.45),
    ];
  },
  cap: () => {
    const red = '#b42738';
    const bowl = above(egg([0, 1.348, -0.019], [0.276, 0.221, 0.274]), 1.345);
    return [
      hat(red, join(bowl, peak(1.386, 0.209, 0.178, 0.265), egg([0, 1.568, -0.02], [0.027, 0.016, 0.027]))),
      hat(ivory, both(above(egg([0, 1.348, -0.012], [0.279, 0.223, 0.28]), 1.359), (x, _y, z) => Math.abs(x) - z * 0.81)),
      worn(red, melt(0.012, ring([0, 0.993, 0.012], 0.129, 0.039, 0.89),
        mirror(tube([[0.107, 0.987, 0.081, 0.038], [0.064, 0.962, 0.128, 0.034], [0.004, 0.931, 0.155, 0.033]])),
        egg([0, 0.919, 0.162], [0.038, 0.03, 0.026]),
        mirror(limb([0.008, 0.921, 0.16], [0.049, 0.824, 0.178], 0.025, 0.009))), 'cloth'),
      worn('#f58f82', mirror(tube([[0.107, 0.979, 0.117, 0.005], [0.063, 0.947, 0.156, 0.005], [0.026, 0.929, 0.184, 0.005]])), 'cloth', 0.37),
    ];
  },
  headphones: () => {
    const cup = (y: number, r: number, h: number) => mirror(put(drum([0, y, 0], h, r, r, 1, 0.009), [0.1, 0.945, 0.137], [1.32, 0.52, -0.18]));
    return [
      worn('#302436', join(tube([[-0.117, 0.944, 0.115, 0.021], [-0.154, 0.978, -0.035, 0.025], [0, 0.977, -0.151, 0.03], [0.154, 0.978, -0.035, 0.025], [0.117, 0.944, 0.115, 0.021]]), cup(0, 0.074, 0.029))),
      worn('#ffdaa1', cup(0.037, 0.068, 0.015), 'metal'),
      worn('#303142', cup(0.055, 0.057, 0.018), 'gloss'),
      worn(brass, cup(0.074, 0.027, 0.008), 'metal', 0.45),
    ];
  },
} satisfies Record<string, () => Part[]>;
export type Accessory = keyof typeof GEAR;
