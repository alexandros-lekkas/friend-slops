import { Box3, BufferGeometry, CanvasTexture, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Mesh, MeshBasicMaterial, RingGeometry, Vector3, type Scene } from 'three';
import { COOLDOWN, EDGE, FUSE, SIDE, SIZE, xOf, zOf } from './rules';

const count = SIDE * SIDE, half = SIZE / 2 - 0.045;
const rim = [[-1,-1], [-0.32,-1], [0.49,-1], [1,-1], [1,0.24], [1,1], [0.22,1], [-0.7,1], [-1,1], [-1,-0.18]];
const faces = count * rim.length;
const random = (n: number) => (Math.sin(n * 72.13 + 0.1) * 2423 % 1 + 1) % 1;
function reflection() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#92b7c1';
  ctx.fillRect(0, 0, 128, 128);
  const light = ctx.createLinearGradient(0, 0, 128, 80);
  for (const [t, alpha] of [[0,0.02], [0.22,0.1], [0.225,0.7], [0.29,0.6], [0.3,0.09], [0.37,0.08], [0.38,0.35], [0.41,0.3], [0.415,0.01], [1,0.06]]) light.addColorStop(t, 'rgba(255,255,255,' + alpha + ')');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 190; i++) {
    ctx.fillStyle = 'rgba(58,96,85,0.13)';
    ctx.fillRect(random(i) * 128, random(i + 999) * 128, 0.6, random(i + 450) * 4 + 1);
  }
  return new CanvasTexture(canvas);
}
export function glazing(scene: Scene) {
  const glass = new BufferGeometry(), fissures = new BufferGeometry();
  const position = new Float32BufferAttribute(new Float32Array(faces * 9), 3).setUsage(DynamicDrawUsage);
  const tint = new Float32BufferAttribute(new Float32Array(faces * 9), 3).setUsage(DynamicDrawUsage);
  const uv = new Float32BufferAttribute(new Float32Array(faces * 6), 2);
  const bounds = new Box3(new Vector3(-EDGE - 2, -12, -EDGE - 2), new Vector3(EDGE + 2, 0.2, EDGE + 2));
  glass.boundingBox = fissures.boundingBox = bounds;
  const cracks = new Float32BufferAttribute(new Float32Array(faces * 27), 3).setUsage(DynamicDrawUsage);
  glass.setAttribute('position', position).setAttribute('color', tint).setAttribute('uv', uv);
  fissures.setAttribute('position', cracks);
  const skin = new Mesh(glass, new MeshBasicMaterial({ map: reflection(), vertexColors: true, side: DoubleSide, transparent: true, opacity: 0.63, depthWrite: false }));
  skin.material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 paneWorld;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npaneWorld = (modelMatrix * vec4(position, 1.)).xyz;');
    shader.fragmentShader = 'varying vec3 paneWorld;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 ray = normalize(paneWorld - cameraPosition);
      float angle = pow(1.0 - abs(ray.y), 2.0);
      vec3 sky = mix(vec3(0.36, 0.65, 0.78), vec3(1., 0.78, 0.48), smoothstep(0.15, 0.98, ray.x));
      outgoingLight = mix(outgoingLight, sky, 0.53 * angle);
      diffuseColor.a += angle * 0.19;
      #include <opaque_fragment>`);
  };
  const lines = new Mesh(fissures, new MeshBasicMaterial({ color: '#fff4cb', side: DoubleSide }));
  skin.frustumCulled = lines.frustumCulled = false;
  skin.renderOrder = 1;
  scene.add(skin, lines);
  const calm = new Color('#bef0ec'), amber = new Color('#efa05a'), color = new Color();
  const shards = Array.from({ length: faces }, (_, j) => {
    const i = Math.floor(j / rim.length), k = j % rim.length;
    const a = rim[k], b = rim[(k + 1) % rim.length];
    const points = [[random(i) * 0.7 - 0.35, random(i + 327) * 0.7 - 0.35], a, b];
    const cx = (points[0][0] + a[0] + b[0]) * half / 3, cz = (points[0][1] + a[1] + b[1]) * half / 3;
    points.forEach(([x,z], v) => {
      uv.setXY(j * 3 + v, (1 + x) / 2, (1 + z) / 2);
    });
    return { points, cx, cz, spin: random(j + 20) * 8 - 4, shade: 0.85 + random(i) * 0.25, noise: random(j) };
  });
  const ring = new RingGeometry(0.91, 1, 40);
  const pulses = Array.from({ length: 8 }, () => {
    const pulse = new Mesh(ring, new MeshBasicMaterial({ color: '#fff0ad', transparent: true, depthWrite: false }));
    pulse.rotation.x = -Math.PI / 2;
    pulse.visible = false;
    pulse.renderOrder = 3;
    scene.add(pulse);
    return pulse;
  });
  const settled = new Int8Array(faces).fill(-1);
  let lastTick = -1;
  return (tick: number, breaks: number[], stomp: number[], aim: number[], below: boolean) => {
    skin.material.opacity = below ? 0.21 : 0.61;
    lines.visible = true;
    if (tick === lastTick) return;
    lastTick = tick;
    pulses.forEach((pulse, id) => {
      const age = (tick - stomp[id] + COOLDOWN) / 25;
      pulse.visible = !!stomp[id] && age >= 0 && age < 1;
      if (!pulse.visible) return;
      pulse.position.set(xOf(aim[id]), 0.065, zOf(aim[id]));
      pulse.scale.setScalar(0.2 + age * SIZE * 0.75);
      pulse.material.opacity = 1 - age;
    });
    let line = 0;
    for (let j = 0; j < faces; j++) {
      const i = Math.floor(j / rim.length), at = breaks[i], t = at ? Math.min(1.2, (tick - at) / 60) : -2;
      const mode = !at ? 0 : t >= 1.2 ? 2 : 1;
      if (mode !== 1 && settled[j] === mode) continue;
      settled[j] = mode;
      const broken = t >= 0, age = Math.max(0, 1 + t * 60 / FUSE);
      const { points, cx, cz, spin, shade, noise } = shards[j];
      const angle = broken ? t * spin : 0, c = Math.cos(angle), s = Math.sin(angle);
      const x = xOf(i), z = zOf(i), y = broken ? -12 * t * t : 0;
      color.copy(calm).lerp(amber, Math.min(1, age) * 0.94).multiplyScalar(shade);
      if (broken) color.copy(calm).multiplyScalar(1.15 + 0.65 * s);
      for (let v = 0; v < 3; v++) {
        const [u,w] = points[v];
        const dx = u * half - cx;
        position.setXYZ(j * 3 + v, x + cx + dx * c + (broken ? cx * t : 0), Math.max(-10,y) + dx * s, z + w * half + (broken ? Math.min(1,t) * cz : 0));
        tint.setXYZ(j * 3 + v, color.r, color.g, color.b);
      }
      const stage = age < 0.34 ? 1 : age < 0.67 ? 2 : 3;
      if (at && !broken && noise < stage * 0.34) {
        const [p,a] = points, f = [0, 0.35, 0.73, 1][stage];
        const u = x + p[0] * half, w = z + p[1] * half;
        const dx = (a[0] - p[0]) * half * f, dz = (a[1] - p[1]) * half * f;
        const bend = (noise - 0.5) * 0.35, midX = u + dx * 0.52 - dz * bend, midZ = w + dz * 0.52 + dx * bend;
        const wide = 0.016 + stage * 0.004;
        for (const [px,pz] of [[u,w], [midX - dz * wide,midZ + dx * wide], [midX + dz * wide,midZ - dx * wide], [midX - dz * wide,midZ + dx * wide], [u+dx,w+dz], [midX + dz * wide,midZ - dx * wide]]) cracks.setXYZ(line++, px, 0.025, pz);
        if (stage >= 2) {
          const k = stage === 3 ? 0.42 : 0.22;
          cracks.setXYZ(line++, midX, 0.026, midZ);
          cracks.setXYZ(line++, midX + dx * k - dz * k * 0.65, 0.026, midZ + dz * k + dx * k * 0.65);
          cracks.setXYZ(line++, midX + dx * 0.055, 0.026, midZ + dz * 0.055);
        }
      }
    }
    position.needsUpdate = tint.needsUpdate = cracks.needsUpdate = true;
    fissures.setDrawRange(0, line);
  };
}
