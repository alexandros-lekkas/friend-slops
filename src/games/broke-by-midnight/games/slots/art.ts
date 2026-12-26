import * as THREE from 'three';
import { paint } from '../../party/kit';
import { DISPLAY } from '../../render/art';
import { SYMBOLS } from './rules';

function symbol(g: CanvasRenderingContext2D, name: (typeof SYMBOLS)[number]): void {
  g.lineWidth = 7;
  g.strokeStyle = '#20131a';
  g.lineJoin = 'round';
  const blob = (color: string, path: () => void) => {
    g.beginPath(); path(); g.fillStyle = color; g.fill();
    const sheen = g.createLinearGradient(-18, -58, 12, 60);
    sheen.addColorStop(0, '#fffde970'); sheen.addColorStop(0.46, '#ffffff00'); sheen.addColorStop(1, '#3e170d52');
    g.fillStyle = sheen; g.fill(); g.stroke();
  };
  if (name === 'skull') {
    blob('#f1ead8', () => { g.arc(0, -12, 56, Math.PI * 0.82, Math.PI * 0.18); g.lineTo(32, 58); g.lineTo(-32, 58); g.closePath(); });
    g.fillStyle = '#20131a';
    for (const x of [-22, 22]) { g.beginPath(); g.arc(x, -8, 15, 0, 7); g.fill(); }
    for (const x of [-14, 0, 14]) g.fillRect(x - 3, 38, 6, 20);
    g.beginPath(); g.moveTo(0, 10); g.lineTo(-8, 24); g.lineTo(8, 24); g.fill();
  } else if (name === 'cherry') {
    g.beginPath(); g.moveTo(-28, 22); g.quadraticCurveTo(-10, -30, 26, -58); g.quadraticCurveTo(24, -10, 32, 20); g.strokeStyle = '#3f7a35'; g.stroke();
    g.strokeStyle = '#20131a';
    for (const [x, y] of [[-28, 30], [30, 34]]) { blob('#d8213b', () => g.arc(x, y, 29, 0, 7)); g.fillStyle = '#ffffffaa'; g.beginPath(); g.arc(x - 9, y - 10, 6, 0, 7); g.fill(); }
  } else if (name === 'lemon') {
    g.rotate(-0.4);
    blob('#f6cf2f', () => { g.ellipse(0, 0, 60, 41, 0, 0, 7); });
    blob('#f6cf2f', () => { g.ellipse(61, 0, 12, 10, 0, 0, 7); });
    g.fillStyle = '#ffffff99'; g.beginPath(); g.ellipse(-18, -16, 18, 8, -0.4, 0, 7); g.fill();
  } else if (name === 'bell') {
    blob('#b8761b', () => g.arc(0, 48, 14, 0, 7));
    blob('#f3b02c', () => { g.moveTo(-56, 42); g.quadraticCurveTo(-38, 24, -36, -8); g.quadraticCurveTo(-32, -58, 0, -58); g.quadraticCurveTo(32, -58, 36, -8); g.quadraticCurveTo(38, 24, 56, 42); g.closePath(); });
  } else if (name === 'bar') {
    for (const y of [-40, 0, 40]) {
      blob('#1c1c26', () => g.roundRect(-60, y - 17, 120, 34, 6));
      g.fillStyle = '#ffd778'; g.font = `31px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BAR', 0, y + 2);
    }
  } else {
    g.font = `150px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14;
    g.strokeText('7', 0, 8); g.fillStyle = '#e8283f'; g.fillText('7', 0, 8);
    g.lineWidth = 3; g.strokeStyle = '#ffd778'; g.strokeText('7', 0, 8);
  }
}
/** The strip round a reel. A symbol has the shape it has in the window, so nothing is stretched. */
export function reelStrip(): THREE.CanvasTexture {
  const n = SYMBOLS.length, size = 1.6, tall = 191;
  const t = paint(256, Math.round(tall * size) * n, (g, _, h) => {
    const shade = g.createLinearGradient(0, 0, 256, 0);
    shade.addColorStop(0, '#b9a684'); shade.addColorStop(0.14, '#efdfbf'); shade.addColorStop(0.5, '#f8ecd2'); shade.addColorStop(0.86, '#efdfbf'); shade.addColorStop(1, '#b9a684');
    g.fillStyle = shade;
    g.fillRect(0, 0, 256, h);
    SYMBOLS.forEach((name, i) => { g.save(); g.scale(size, size); g.translate(80, tall * (i + 0.5)); symbol(g, name); g.restore(); });
  });
  t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** For the panel at the bottom of the screen. */
export const symbolPicture = (i: number) => (paint(160, 160, (g) => { g.translate(80, 80); symbol(g, SYMBOLS[i]); }).image as HTMLCanvasElement).toDataURL();
