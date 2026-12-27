/** The pawnbroker's watch. The one out on the square is stopped at five to twelve. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const turn = Math.PI * 2;

function enamel() {
  const page = document.createElement('canvas');
  page.width = page.height = 512;
  const g = page.getContext('2d')!;
  g.translate(256, 256);
  const c = g.createRadialGradient(-52, -70, 5, 0, 0, 256);
  for (const [t, ink] of [[0, '#fff8d9'], [0.78, '#ffe4ad'], [0.95, '#f4bc67'], [1, '#955321']] as const) c.addColorStop(t, ink);
  g.fillStyle = c;
  g.fillRect(-256, -256, 512, 512);
  // Flyspecks in the lacquer, more towards the rim.
  g.fillStyle = '#79341334';
  for (let i = 0; i < 2600; i++) {
    const d = 246 * Math.sqrt((i * 43 % 2599) / 2599);
    g.fillRect(Math.sin(i * 3.78) * d, Math.cos(i * 3.78) * d, 1 + (i % 3), 1.8);
  }
  g.strokeStyle = '#85451c';
  g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, 232, 0, turn); g.stroke();
  g.lineWidth = 1.5;
  g.beginPath(); g.arc(0, 0, 131, 0, turn); g.stroke();
  g.font = 'bold 68px Georgia, serif';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  for (let i = 0; i < 60; i++) {
    const a = i * turn / 60;
    g.save();
    g.rotate(a);
    g.fillStyle = i % 5 ? '#85451c' : '#422316';
    if (i % 5) g.fillRect(-2, -224, 4, 9);
    else { g.beginPath(); g.arc(0, -219, 6, 0, turn); g.fill(); }
    g.restore();
    if (!(i % 5)) {
      g.fillStyle = i ? '#351d16' : '#872021';
      g.fillText(String(i / 5 || 12), 173 * Math.sin(a), -173 * Math.cos(a) + 4);
    }
  }
  return page;
}

/** One texture for both sides. A one-second tick also works when the match clock skips ahead. */
export function watch(outside = false) {
  const root = new THREE.Group();
  const dial = enamel();
  const canvas = dial.cloneNode() as HTMLCanvasElement;
  const g = canvas.getContext('2d')!;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const front = new THREE.CircleGeometry(0.9, 56).translate(0, 0, 0.125);
  const face = new THREE.Mesh(mergeGeometries([front, front.clone().rotateY(Math.PI)]), new THREE.MeshBasicMaterial({ map, color: new THREE.Color().setScalar(outside ? 0.88 : 1.12) }));
  root.add(face);

  const turned = (profile: number[][], n = 40) => new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), n);
  const brass = mergeGeometries([
    turned([[0.89, -0.116], [0.908, -0.16], [0.95, -0.17], [0.998, -0.12], [1.01, -0.04], [1, 0.02], [1.01, 0.06], [0.98, 0.128], [0.938, 0.164], [0.902, 0.155], [0.887, 0.11]], 56).rotateX(Math.PI / 2),
    turned([[0.075, 0.98], [0.12, 1.035], [0.088, 1.076], [0.14, 1.09], [0.15, 1.15], [0.115, 1.196], [0, 1.196]], 16),
    new THREE.TorusGeometry(0.2, 0.038, 7, 24).scale(1.05, 0.84, 1).translate(0, 1.25, 0),
    ...[-1, 1].map((s) => new THREE.CylinderGeometry(0.066, 0.066, 0.065, 9).rotateZ(Math.PI / 2).translate(s, 0, 0)),
  ]);
  const rim = new THREE.Mesh(brass, new THREE.MeshStandardMaterial({ color: 0xe7a342, metalness: outside ? 0.25 : 0.76, roughness: 0.32 }));
  rim.castShadow = outside;
  root.add(rim);

  const hand = (angle: number, length: number, w: number, ink: string) => {
    g.save(); g.rotate(angle);
    g.fillStyle = ink;
    g.beginPath();
    for (const [x, y] of [[-w, 27], [-w * 0.6, -length * 0.64], [-1.6 * w, -length * 0.69], [0, -length], [1.6 * w, -length * 0.69], [w * 0.6, -length * 0.64], [w, 27]]) g.lineTo(x, y);
    g.fill();
    g.restore();
  };
  let last = -1, shown = -1;
  function tick(seconds: number, now: number) {
    const second = Math.floor(now);
    if (second === last && shown === seconds) return;
    shown = seconds;
    last = second;
    g.drawImage(dial, 0, 0);
    g.save();
    g.translate(256, 256);
    g.shadowColor = '#4517008c'; g.shadowOffsetY = 4; g.shadowBlur = 5;
    hand(-seconds * turn / 43200, 126, 14, '#391d16');
    hand(-seconds * turn / 3600, 217, 8, '#201618');
    if (!outside) hand(second * turn / 60, 184, 3, '#ae1d25');
    g.fillStyle = '#ab6320'; g.beginPath(); g.arc(0, 0, 17, 0, turn); g.fill();
    g.fillStyle = '#ffdb88'; g.beginPath(); g.arc(-2, -3, 10, 0, turn); g.fill();
    g.restore();
    map.needsUpdate = true;
  }
  tick(300, 0);
  return { root, tick };
}
