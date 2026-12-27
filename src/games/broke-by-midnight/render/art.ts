/** Every picture in the casino, drawn in code. */
import { PLAIN } from '../../../render/quality';
import * as THREE from 'three';
import { SEAT_ANGLES } from '../sim/room';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from '../party/kit';

export const DISPLAY = '"Arial Black", Nunito, sans-serif';
export const BODY = 'Nunito, sans-serif';
const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** Broken threads and patches of worn pile, from the size of one thread to a whole armful. */
export function nap(g: CanvasRenderingContext2D, strength: number): void {
  const tile = document.createElement('canvas'), ink = tile.getContext('2d')!;
  const w = g.canvas.width, h = g.canvas.height;
  let seed = 193;
  g.save();
  g.globalCompositeOperation = 'overlay';
  for (const [size, power] of [[16, 0.18], [82, 0.13], [w, 0.45]]) {
    tile.width = tile.height = size;
    const d = ink.createImageData(size, size);
    for (let i = 0; i < d.data.length; i += 4) {
      seed = Math.imul(seed, 1664525) + 1013904223 | 0;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = seed >>> 24;
      d.data[i + 3] = 255;
    }
    ink.putImageData(d, 0, 0);
    g.globalAlpha = power * strength;
    g.drawImage(tile, 0, 0, w, h);
  }
  g.restore();
}

/** A spade with a gold thread running down one side. */
function spade(g: CanvasRenderingContext2D, x: number, y: number) {
  g.save(); g.translate(x, y);
  g.lineWidth = 3; g.strokeStyle = '#ececec'; g.fillStyle = '#969696';
  g.beginPath(); g.moveTo(0, -36);
  for (let i = 0; i < 2; i++) {
    g.bezierCurveTo(10, -20, 32, -8, 32, 7);
    g.bezierCurveTo(32, 24, 11, 25, 4, 12);
    g.lineTo(12, 31); g.lineTo(0, 31);
    g.fill(); g.stroke(); g.scale(-1, 1); g.beginPath(); g.moveTo(0, -36);
  }
  g.restore();
}

/** The weave: wide overlapping fans, in greys that the floor plan colours. Mid grey leaves a colour as it is. */
function weave(): THREE.Texture {
  const t = paint(1024, 1024, (g, w) => {
    g.fillStyle = '#bcbcbc';
    g.fillRect(0, 0, w, w);
    const r = w / 4;
    for (let row = -1; row <= 9; row++) for (let col = -1; col <= 3; col++) {
      const x = col * r * 2 + (row % 2 ? r : 0), y = row * r * 0.5 + r * 0.5;
      for (const [size, color] of [[1, '#dedede'], [0.98, '#bebebe'], [0.72, '#d0d0d0'], [0.707, '#b9b9b9'], [0.42, '#d0d0d0'], [0.407, '#b4b4b4']] as const) {
        g.fillStyle = color;
        g.beginPath();
        g.arc(x, y, r * size, Math.PI, 0);
        g.fill();
      }
    }
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      const x = 128 + col * 256, y = 128 + row * 256;
      if ((col + row) % 2) spade(g, x, y);
      else {
        g.fillStyle = '#ededed';
        g.beginPath(); g.moveTo(x, y - 22); g.lineTo(x + 13, y); g.lineTo(x, y + 22); g.lineTo(x - 13, y); g.fill();
      }
    }
    nap(g, 1.55);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** The whole floor: plum carpet, brass-edged runners round the tables, a border, and a clock at midnight in the middle.
 *  The plan is worked out for every pixel, so its lines stay sharp at any distance. `half` is half the room. */
export function carpet(half: THREE.Vector2): THREE.MeshStandardMaterial {
  const map = weave();
  map.repeat.set(half.x / 2.6, half.y / 2.6);
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.95, envMapIntensity: 0.35 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.extent = { value: half };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 spot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nspot = vec2(position.x, -position.y);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 spot;
      uniform vec2 extent;
      float slab(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
      // How much of a line of this half-width covers the pixel, thinning out far away instead of flickering.
      float thread(float d, float w) { float a = max(fwidth(d), .0005); return (1. - smoothstep(w - a * .5, w + a, abs(d))) * min(1., w * 2.5 / a); }
      float inside(float d) { float a = max(fwidth(d), .0005); return 1. - smoothstep(-a, a, d); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      {
        const vec3 plum = vec3(.036, .0036, .0118), ink = vec3(.0048, .0175, .0165), wine = vec3(.07, .0055, .017), baize = vec3(.007, .031, .0195), brass = vec3(.21, .125, .044);
        vec2 mid = spot - vec2(0., 5.88);
        float disc = length(mid);
        // Runners: a loop round the pit, branching from the doors and leading up to the salon.
        float way = abs(slab(spot - vec2(0., -.4), vec2(9.27, 6.35), 2.1)) - .81;
        way = min(way, slab(spot - vec2(0., 10.), vec2(1.6, 5.), 0.));
        way = min(way, slab(spot - vec2(0., 4.25), vec2(1.6, 3.5), 0.));
        way = min(way, slab(spot - vec2(0., -9.1), vec2(1.7, 2.7), 0.));
        way = min(way, disc - 2.3);
        way = min(way, slab(spot - vec2(-7.3, 5.97), vec2(5.1, .8), .75));
        float rim = abs(slab(spot, extent, 0.) + .98) - .3;
        float path = min(way, rim);
        float grey = dot(diffuseColor.rgb, vec3(.3333)) * 2.02;
        // The sunken pit has its own green, so its edge shows from the door.
        float pit = slab(spot - vec2(0., -.475), vec2(8.35, 5.125), 0.);
        vec3 floorColor = mix(mix(plum, baize, inside(pit)), ink, inside(path)) * mix(grey, mix(1., grey, .78), inside(path));
        float gold = max(thread(path + .05, .017), thread(path + .125, .006) * .7);
        // The clock: twelve rays, twelve ticks, both hands at the top.
        float turn = atan(mid.x, -mid.y), hour = abs(fract(turn / 6.28318 * 12. + .5) - .5) / 12. * 6.28318 * disc;
        float ray = max(hour - .3 * (1. - disc / 1.55), .5 - disc);
        float face = inside(disc - 1.98);
        floorColor = mix(floorColor, wine * grey, face * inside(ray) * .85);
        gold = max(gold, max(thread(disc - 1.98, .013), thread(disc - .5, .012)));
        gold = max(gold, face * thread(ray, .008) * .8);
        gold = max(gold, inside(max(hour - .035, abs(disc - 1.78) - .1)));
        gold = max(gold, inside(max(abs(mid.x) - .035 * (1.2 + mid.y / 1.5), max(mid.y, -mid.y - 1.5))));
        gold = max(gold, inside(disc - .09));
        // Diamond stitches outside the medallion. Pick out every sixth one in a heavier thread.
        float stitch = abs(fract(turn * 11.459156 + .5) - .5) * .214;
        float diamond = (stitch + abs(disc - 2.42) * .7);
        gold = max(gold, inside(diamond - mix(.036, .084, inside(hour - .09))) * .91);
        gold = max(gold, thread(disc - 2.31, .008) * .88);
        gold = max(gold, thread(disc - 2.34, .005) * .5);
        // Two pairs of spades worked in the carpet between the tables.
        vec2 suit = vec2(abs(mid.x), abs(mid.y)) - vec2(2.42, 1.77);
        suit.x = abs(suit.x);
        float leaf = min(length(suit - vec2(.076, .023)) - .087, max(.87 * suit.x - suit.y - .173, suit.y - .004));
        leaf = min(leaf, max(suit.x - .02 - .23 * suit.y, abs(suit.y - .11) - .075));
        gold = max(gold, (inside(leaf) * .52 + thread(leaf, .01) * .39));
        diffuseColor.rgb = mix(floorColor, brass * (.18 + .82 * grey), gold * .8);
      }`);
  };
  return mat;
}

/** Emerald paper with small lanterns, two to a square. */
export function wallpaper(): THREE.Texture {
  const t = paint(512, 512, (g, w) => {
    g.fillStyle = '#0d352d';
    g.fillRect(0, 0, w, w);
    const motif = (x: number, y: number) => {
      g.save();
      g.translate(x, y);
      g.scale(0.78, 0.78);
      g.strokeStyle = '#2c6050';
      g.lineWidth = 5;
      for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.moveTo(0, 100 - i * 14);
        g.bezierCurveTo(side * (30 + i * 24), 70 - i * 20, side * (30 + i * 22), -30 - i * 12, 0, -96 + i * 10);
        g.stroke();
      }
      g.fillStyle = '#a8803c';
      g.beginPath();
      g.arc(0, -104, 8, 0, 7);
      g.arc(0, 106, 6, 0, 7);
      g.fill();
      g.restore();
    };
    for (const [x, y] of [[128, 128], [384, 384], [128, 640], [384, -128]]) motif(x, y);
    g.strokeStyle = '#8a713f66'; g.lineWidth = 3;
    for (const x of [-128, 128, 384, 640]) for (const side of [-1, 1]) {
      g.beginPath(); g.moveTo(x, 0);
      g.bezierCurveTo(x + side * 72, 94, x + side * 116, 100, x + side * 128, 256);
      g.bezierCurveTo(x + side * 142, 412, x + side * 184, 418, x + side * 256, 512);
      g.stroke();
    }
    nap(g, 0.55);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** One ceiling coffer: dim emerald, lit from the lamp in its middle, inside a brass line. */
export function coffer(): THREE.Texture {
  const t = paint(512, 512, (g, w) => {
    const c = w / 2, glow = g.createRadialGradient(c, c, 8, c, c, c * 1.3);
    glow.addColorStop(0, '#1c5145'); glow.addColorStop(0.35, '#0f332c'); glow.addColorStop(1, '#081d1a');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, w);
    g.strokeStyle = '#6e5630';
    for (const [r, width] of [[156, 3], [148, 1], [41, 5], [28, 2]]) { g.lineWidth = width; g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); }
    g.save(); g.translate(c, c);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = '#69522db0';
      for (let f = -3; f <= 3; f++) {
        g.save(); g.rotate(f * 0.197);
        const reach = 136 - Math.abs(f) * 6;
        g.beginPath(); g.moveTo(-2, -48); g.lineTo(-10, -reach); g.lineTo(10, -reach); g.lineTo(2, -48); g.fill();
        g.restore();
      }
      g.beginPath(); g.moveTo(-26, -194); g.lineTo(0, -163); g.lineTo(26, -194); g.fill();
      g.rotate(Math.PI / 2);
    }
    g.restore();
    nap(g, 0.38);
    // The moulding: brass, then a step into shade.
    g.strokeStyle = '#071a18'; g.lineWidth = 66; g.strokeRect(0, 0, w, w);
    g.strokeStyle = '#8f6b34'; g.lineWidth = 6; g.strokeRect(38, 38, w - 76, w - 76);
    g.strokeStyle = '#4a371d'; g.lineWidth = 3; g.strokeRect(52, 52, w - 104, w - 104);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Three pictures without words, side by side: a skyline under the moon, a drink against the sun, a fin at night. */
export const posters = () => paint(1152, 512, (g) => {
  const night = '#0e2f38', cream = '#ecd9ae', gold = '#c8963f', red = '#7c1a30', ink = '#0a1a20';
  const shape = (color: string, points: [number, number][]) => { g.fillStyle = color; g.beginPath(); points.forEach(([x, y]) => g.lineTo(x, y)); g.fill(); };
  const dot = (color: string, x: number, y: number, r: number) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const rays = (color: string, x: number, y: number, n: number) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = a + Math.PI / n; shape(color, [[x, y], [x + Math.cos(a) * 700, y + Math.sin(a) * 700], [x + Math.cos(b) * 700, y + Math.sin(b) * 700]]); } };
  const sheet = (at: number, draw: () => void) => { g.save(); g.translate(at * 384, 0); g.beginPath(); g.rect(0, 0, 384, 512); g.clip(); draw(); g.strokeStyle = gold; g.lineWidth = 5; g.strokeRect(17, 17, 350, 478); g.restore(); };
  sheet(0, () => {
    g.fillStyle = night; g.fillRect(0, 0, 384, 512);
    rays('#123b45', 192, 190, 14);
    dot(gold, 192, 190, 98); dot(cream, 192, 190, 88);
    for (const [x, w, top, color] of [[40, 70, 300, '#17505a'], [112, 60, 230, '#17505a'], [216, 74, 250, '#17505a'], [292, 60, 320, '#17505a'], [150, 84, 160, ink], [66, 62, 350, ink], [252, 66, 340, ink]] as const) {
      shape(color, [[x, 512], [x, top + 40], [x + w * 0.2, top + 40], [x + w * 0.2, top + 16], [x + w * 0.38, top + 16], [x + w * 0.5, top - 34], [x + w * 0.62, top + 16], [x + w * 0.8, top + 16], [x + w * 0.8, top + 40], [x + w, top + 40], [x + w, 512]]);
      g.fillStyle = gold;
      for (let y = top + 62; y < 480; y += 30) for (const k of [0.26, 0.5, 0.74]) if ((y * 7 + x + k * 50) % 3 > 0.9) g.fillRect(x + w * k - 3, y, 6, 14);
    }
  });
  sheet(1, () => {
    g.fillStyle = red; g.fillRect(0, 0, 384, 512);
    rays('#8f2a38', 192, 250, 16);
    dot(gold, 192, 200, 118); dot('#e3b765', 192, 200, 102);
    shape(cream, [[78, 150], [306, 150], [196, 292], [196, 428], [264, 446], [120, 446], [188, 428], [188, 292]]);
    shape('#1f6a5c', [[108, 178], [276, 178], [192, 282]]);
    g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); g.moveTo(300, 92); g.lineTo(180, 226); g.stroke();
    dot('#9fae3c', 214, 188, 21); dot(red, 207, 194, 7);
  });
  sheet(2, () => {
    g.fillStyle = '#14414a'; g.fillRect(0, 0, 384, 512);
    dot('#1b525b', 270, 130, 120); dot('#246069', 270, 130, 92); dot(cream, 270, 130, 62);
    shape(ink, [[120, 350], [168, 262], [236, 196], [222, 262], [246, 350]]);
    for (const [y, color] of [[340, '#1f6a70'], [386, '#17535c'], [432, '#0e3a44']] as const) {
      g.fillStyle = color; g.beginPath(); g.moveTo(0, 512);
      for (let x = 0; x <= 384; x += 4) g.lineTo(x, y - Math.abs(Math.sin((x + y) / 41)) * 24);
      g.lineTo(384, 512); g.fill();
    }
  });
});

/** A soft round pool of light. */
export const pool = () => paint(128, 128, (g) => {
  const ink = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of [[0, 1], [0.25, 0.72], [0.5, 0.34], [0.75, 0.09], [1, 0]]) ink.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = ink;
  g.fillRect(0, 0, 128, 128);
});

/** The neon names occupy one strip of glass, one line per machine. */
export interface Sign { text: string; color: number; tall: number; x: number; y: number; z: number; ry: number }
export function neon(signs: Sign[]): THREE.Mesh {
  const g0 = document.createElement('canvas').getContext('2d')!;
  g0.font = `120px ${DISPLAY}`;
  const widths = signs.map(({ text }) => Math.ceil(g0.measureText(text).width) + 120);
  const width = Math.max(...widths), height = 220;
  const map = paint(width, height * signs.length, (g) => {
    g.font = `120px ${DISPLAY}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    signs.forEach(({ text, color }, i) => {
      const x = width / 2, y = height * (i + 0.5) + 6;
      g.shadowColor = g.strokeStyle = css(color);
      // A bent tube round each letter. Its middle stays dark, so the word reads through the glow.
      // Weak machines have no glow pass, so there the glow is painted.
      if (PLAIN) { g.shadowBlur = 46; g.lineWidth = 12; g.strokeText(text, x, y); }
      g.shadowBlur = 16;
      g.lineWidth = 9;
      g.strokeText(text, x, y);
      g.shadowBlur = 0;
      g.fillStyle = '#000';
      g.strokeStyle = PLAIN ? '#fffffff0' : '#ffffff99';
      g.lineWidth = PLAIN ? 4.5 : 3;
      g.strokeText(text, x, y);
    });
  });
  const panels = signs.map(({ tall, x, y, z, ry }, i) => {
    const panel = new THREE.PlaneGeometry(tall * widths[i] / height, tall);
    const uv = panel.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, 0.5 + (uv.getX(j) - 0.5) * widths[i] / width, 1 - (i + 1 - uv.getY(j)) / signs.length);
    return panel.rotateY(ry).translate(x, y, z);
  });
  const mat = new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  mat.color.setScalar(0.8);
  return new THREE.Mesh(mergeGeometries(panels), mat);
}

// --- Cards -----------------------------------------------------------------------
export const SUITS = ['♠', '♥', '♣', '♦'];
export const FACES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const cards = () => paint(13 * 120, 5 * 168, (g) => {
  for (let c = 0; c < 53; c++) {
    const x = (c % 13) * 120, y = Math.floor(c / 13) * 168;
    g.fillStyle = c === 52 ? '#7a1526' : '#fdf9ef';
    g.fillRect(x, y, 120, 168);
    if (c === 52) {
      g.strokeStyle = '#d9a94e'; g.lineWidth = 5; g.strokeRect(x + 9, y + 9, 102, 150);
      g.lineWidth = 2; for (let i = -9; i < 12; i++) { g.save(); g.beginPath(); g.rect(x + 12, y + 12, 96, 144); g.clip(); g.beginPath(); g.moveTo(x + i * 16, y); g.lineTo(x + i * 16 + 168, y + 168); g.moveTo(x + i * 16 + 168, y); g.lineTo(x + i * 16, y + 168); g.stroke(); g.restore(); }
      continue;
    }
    const suit = Math.floor(c / 13);
    g.fillStyle = suit % 2 ? '#c4172f' : '#17151c';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `56px ${DISPLAY}`; g.fillText(FACES[c % 13], x + 60, y + 48);
    g.font = '84px serif'; g.fillText(SUITS[suit], x + 60, y + 118);
  }
});

export const cardFelt = (text: string, color: string) => paint(1024, 640, (g, w, h) => {
  g.fillStyle = color; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e8c878'; g.lineWidth = 5;
  const arc = (r: number) => {
    g.beginPath(); g.ellipse(w / 2, 0, r, r * 1.25, 0, 0.08, Math.PI - 0.08); g.stroke();
  };
  arc(265); arc(166);
  g.scale(1, 1.25);
  g.font = `43px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffe09a';
  const letters = [...text];
  letters.forEach((ch, i) => {
    const a = (i - (letters.length - 1) / 2) * 0.196;
    g.save(); g.translate(w / 2 + Math.sin(a) * 219, Math.cos(a) * 219);
    g.rotate(-a); g.fillText(ch, 0, 0); g.restore();
  });
  for (const deg of SEAT_ANGLES) {
    const a = deg * Math.PI / 180;
    g.beginPath(); g.arc(w / 2 + Math.sin(a) * 300, Math.cos(a) * 300, 23, 0, 7); g.stroke();
  }
});

export const plate = (text: string, back: string, ink = '#fff', w = 128, h = 128) => paint(w, h, (g) => {
  g.fillStyle = back; g.fillRect(0, 0, w, h); g.fillStyle = ink; g.font = `${h * 0.56}px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 3);
});

export const easeOut = (t: number, p = 3) => 1 - (1 - Math.min(1, Math.max(0, t))) ** p;
