/** The sea stays level, so in here it is the sea that leans. */
import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';

const { sin, cos, max, min, abs, hypot } = Math;
const SWELL = [[0.27, 0.12, 1.25, 0.85], [-0.16, 0.36, 1.7, 0.5], [0.55, -0.41, 2.3, 0.2], [0.9, 1.1, 3.1, 0.09]] as const;
const SIDE = 72;
export function sea() {
  const group = new Group(), geo = new PlaneGeometry(2, 2, SIDE, SIDE).rotateX(-Math.PI / 2), at = geo.attributes.position, up = geo.attributes.normal;
  const far = (u: number) => u * 14 + u ** 5 * 130;
  const colors = new BufferAttribute(new Float32Array(at.count * 3), 3), deep = new Color('#062b38'), mid = new Color('#1d7d78'), foam = new Color('#d9efe6'), c = new Color();
  geo.setAttribute('color', colors);
  for (let i = 0; i < at.count; i++) at.setXYZ(i, far(at.getX(i)), 0, far(at.getZ(i)));
  const water = new Mesh(geo, new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  water.frustumCulled = false;
  group.add(water);
  const drops = 220, streaks = new Float32Array(drops * 6);
  for (let i = 0; i < drops; i++) {
    const x = sin(i * 12.9) * 15, y = (i * 1.618) % 9, z = -6.4 - (i * 0.73) % 13;
    streaks.set([x, y, z, x + 0.1, y + 0.42, z], i * 6);
  }
  const rain = [0, 9].map((up) => { const l = new LineSegments(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(streaks, 3)), new LineBasicMaterial({ color: '#dcebea', transparent: true, opacity: 0.4 })); l.userData.up = up; l.frustumCulled = false; group.add(l); return l; });
  return Object.assign(group, {
    frame(time: number, heel: number, wild: number) {
      group.rotation.z = heel;
      group.position.y = -1.15 + sin(time * 1.1) * 0.3 * wild + max(0, wild - 1.1) * 0.9;
      for (let i = 0; i < at.count; i++) {
        const x = at.getX(i), z = at.getZ(i), r = hypot(x, z), rise = 0.75 + min(1.5, r / 40);
        let y = 0, dx = 0, dz = 0;
        for (const [kx, kz, w, a] of SWELL) {
          const p = x * kx + z * kz + time * w, k = a * rise * wild;
          y += sin(p) * k; dx += cos(p) * kx * k; dz += cos(p) * kz * k;
        }
        // No water in the hull.
        const hull = abs(x) < 6.6 && abs(z) < 6.4;
        at.setY(i, hull ? -7 : y);
        up.setXYZ(i, -dx * 1.6, 1, -dz * 1.6);
        const crest = max(0, min(1, (y / (rise * wild) - 0.78 + sin(x * 1.9 + z * 2.6 + time * 0.8) * 0.2 + sin(x * 4.3 - z * 1.7) * 0.12) * 4));
        c.copy(deep).lerp(mid, max(0, min(1, y * 0.45 + 0.4))).lerp(foam, crest);
        colors.setXYZ(i, c.r, c.g, c.b);
      }
      at.needsUpdate = up.needsUpdate = colors.needsUpdate = true;
      for (const l of rain) l.position.y = 9 - (time * 11 + l.userData.up) % 18 + 0.5;
    },
  });
}
