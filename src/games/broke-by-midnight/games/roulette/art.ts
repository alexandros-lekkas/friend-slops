import { paint } from '../../party/kit';
import { DISPLAY } from '../../render/art';
import { words } from '../../render/prints';
import { CELLS, LONG, WIDE, nameOf } from './layout';
import { BLACK, COLUMN, RED, REDS, WHEEL } from './rules';

/** The turning part of the wheel from its middle outwards, in metres. */
export const ROTOR = { cone: 0.41, pocket: 0.575, edge: 0.7 };

/** The turning part from above: number i lies at angle i * step, clockwise. */
export const wheelFace = () => paint(1280, 1280, (g, w) => {
  const step = (Math.PI * 2) / 37, m = w / 2 / ROTOR.edge;
  g.translate(w / 2, w / 2);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `${0.064 * m}px ${DISPLAY}`;
  WHEEL.forEach((n, i) => {
    const wedge = (r: number, color: string) => { g.fillStyle = color; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * m, (i - 0.505) * step, (i + 0.505) * step); g.fill(); };
    wedge(ROTOR.edge * 1.01, n === 0 ? '#12804a' : REDS.has(n) ? '#b3202e' : '#1b171d');
    wedge(ROTOR.pocket, n === 0 ? '#0c5c36' : REDS.has(n) ? '#8e1622' : '#120f14');
    g.save(); g.rotate(i * step); g.translate(0.641 * m, 0); g.rotate(Math.PI / 2);
    g.fillStyle = '#fff3d8'; g.fillText(String(n), 0, 4);
    g.font = `${0.026 * m}px ${DISPLAY}`; g.fillText(n === 0 ? '−' : REDS.has(n) ? '◆' : '●', 0, 0.043 * m);
    g.font = `${0.064 * m}px ${DISPLAY}`; g.restore();
  });
  g.strokeStyle = '#d9b066'; g.lineWidth = 5;
  for (let i = 0; i < 37; i++) { const a = (i + 0.5) * step; g.beginPath(); g.moveTo(Math.cos(a) * ROTOR.pocket * m, Math.sin(a) * ROTOR.pocket * m); g.lineTo(Math.cos(a) * w, Math.sin(a) * w); g.stroke(); }
  // Turned walnut in the middle, with one inlaid ring.
  g.fillStyle = '#4a2416'; g.beginPath(); g.arc(0, 0, ROTOR.cone * m, 0, 7); g.fill();
  for (let r = 6; r < ROTOR.cone * m; r += 5) { g.strokeStyle = `rgba(20, 6, 2, ${0.1 + 0.14 * Math.abs(Math.sin(r * 1.7))})`; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  g.strokeStyle = '#d9b066'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 0.29 * m, 0, 7); g.stroke();
});
/** The size of the bets on the felt, in metres. */
export const LAYOUT = { w: 2.32, d: 1.2 };
/** Standing up, for a phone held upright: the same boxes, with every word turned to be read from the far end. */
export const felt = (g: CanvasRenderingContext2D, tall: boolean, reverse = false) => {
  const a = LAYOUT.w / LONG, b = LAYOUT.d / WIDE, red = '#800714', black = '#1b171d';
  CELLS.forEach((c, pick) => {
    const x = (c.u - LONG / 2) * a, y = (c.v - WIDE / 2) * b, w = c.w * a, h = c.h * b;
    const color = pick === 0 ? '#12804a' : pick === RED || (pick <= 36 && REDS.has(pick)) ? red : pick === BLACK || pick <= 36 ? black : undefined;
    if (color) { g.fillStyle = color; g.fillRect(x, y, w, h); }
    g.strokeStyle = '#d9b066'; g.lineWidth = 0.011;
    g.strokeRect(x, y, w, h);
    const label = pick >= COLUMN && pick < COLUMN + 3 ? '3×' : nameOf(pick).toUpperCase();
    g.fillStyle = '#fff3d8';
    g.save(); g.translate(x + w / 2, y + h / 2);
    if (tall) g.rotate(-Math.PI / 2);
    else if (reverse) g.rotate(Math.PI);
    if (pick > 0 && pick <= 36) {
      g.font = `36px ${DISPLAY}`;
      words(g, REDS.has(pick) ? '◆' : '●', (tall ? h : w) * 0.3, (tall ? w : h) * -0.3, 0.036);
    }
    const size = label.length < 3 ? 0.113 : tall ? 0.072 : 0.084;
    // Give the longer outside bets the full height of the cell without crossing a rule.
    g.font = `${size * 1000}px ${DISPLAY}`;
    const fit = ((tall ? h : w) - 0.016) * 1000 / g.measureText(label).width;
    if (fit < 1) g.scale(fit, 1);
    words(g, label, 0, 0, size);
    g.restore();
  });
};
