import { Box3, BufferGeometry, CanvasTexture, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Mesh, MeshBasicMaterial, RepeatWrapping, RingGeometry, Vector3, type Scene } from 'three';
import { aimed, COOLDOWN, EDGE, FLIGHT, FUSE, ready, SIDE, SIZE, SMASH, xOf, zOf, type World } from './rules';

const count = SIDE * SIDE, half = SIZE / 2 - 0.05;
const rim = [[-1,-1], [-0.32,-1], [0.49,-1], [1,-1], [1,0.24], [1,1], [0.22,1], [-0.7,1], [-1,1], [-1,-0.18]];
const faces = count * rim.length;
const random = (n: number) => (Math.sin(n * 72.13 + 0.1) * 2423 % 1 + 1) % 1;

/** Soft clouds for the mirror, joined at the edges. */
function clouds() {
  const canvas = document.createElement('canvas'), n = canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, n, n);
  for (let i = 0; i < 110; i++) {
    const heap = i % 9, x = random(heap) * n + (random(i + 40) - 0.5) * 110, y = random(heap + 60) * n + (random(i + 90) - 0.5) * 34, r = 10 + random(i + 7) * 25;
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      const puff = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      puff.addColorStop(0, 'rgba(255,255,255,.34)');
      puff.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = puff;
      ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  const map = new CanvasTexture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  return map;
}

/** A roof of old panes. Each lies a little askew, so each mirrors its own bit of the evening. */
export function glazing(scene: Scene, sun: Vector3) {
  const glass = new BufferGeometry(), fissures = new BufferGeometry();
  const position = new Float32BufferAttribute(new Float32Array(faces * 9), 3).setUsage(DynamicDrawUsage);
  // Red: how far gone. Green: loose. Blue: smashed on purpose.
  const state = new Float32BufferAttribute(new Float32Array(faces * 9), 3).setUsage(DynamicDrawUsage);
  const uv = new Float32BufferAttribute(new Float32Array(faces * 6), 2);
  const cracks = new Float32BufferAttribute(new Float32Array(faces * 27), 3).setUsage(DynamicDrawUsage);
  glass.boundingBox = fissures.boundingBox = new Box3(new Vector3(-EDGE - 2, -12, -EDGE - 2), new Vector3(EDGE + 2, 0.2, EDGE + 2));
  glass.setAttribute('position', position).setAttribute('color', state).setAttribute('uv', uv);
  fissures.setAttribute('position', cracks);
  const below = { value: 0 };
  const skin = new Mesh(glass, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, transparent: true, depthWrite: false }));
  skin.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { clouds: { value: clouds() }, sunWay: { value: sun }, below });
    shader.vertexShader = 'varying vec3 paneWorld; varying vec2 paneUv;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npaneWorld = position; paneUv = uv;');
    shader.fragmentShader = 'varying vec3 paneWorld; varying vec2 paneUv; uniform sampler2D clouds; uniform vec3 sunWay; uniform float below;\nfloat roll(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 4375.5); }\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 id = floor((paneWorld.xz + ${EDGE.toFixed(2)}) / ${SIZE.toFixed(1)});
      vec3 n = normalize(vec3((roll(id) - .5) * .075 + (paneUv.x - .5) * .02, 1., (roll(id + 7.) - .5) * .075));
      if (vColor.g > 0.) n = normalize(vec3(sin(vColor.g * 41.), 1.4, cos(vColor.g * 67.)));
      vec3 ray = normalize(paneWorld - cameraPosition), r = reflect(ray, n);
      r.y = abs(r.y);
      float c = abs(dot(ray, n)), f = .05 + .9 * pow(1. - c, 2.6);
      float heap = texture2D(clouds, r.xz / (r.y + .3) * .33 + .2).r;
      vec3 sky = mix(vec3(1., .74, .47), vec3(.25, .5, .66), smoothstep(.02, .62, r.y));
      sky = mix(sky, vec3(1., .9, .75), smoothstep(.12, .8, heap) * .8);
      float glint = pow(max(dot(r, sunWay), 0.), 260.);
      // Moss and dust in the corners of every pane.
      vec2 e = abs(paneUv - .5);
      float dirt = smoothstep(.36, .5, max(e.x, e.y)) * (.35 + .65 * roll(floor(paneUv * 23.) + id * 5.));
      vec3 warm = mix(vec3(1., .43, .06), vec3(1., .1, .05), max(vColor.b, smoothstep(.55, 1., vColor.r)));
      float heat = vColor.r > 0. ? .3 + .42 * vColor.r : 0.;
      vec3 top = mix(sky, vec3(.32, .4, .2), dirt * .55);
      float cover = max(f * .82, dirt * .33) + .06;
      vec3 under = mix(vec3(.75, .95, .88), vec3(.4, .5, .25), dirt * .7);
      outgoingLight = mix(mix(top, under, below), warm, heat) + glint * vec3(7., 4.6, 2.4) * (1. - below) + step(.1, vColor.g) * vec3(.22, .32, .31);
      diffuseColor.a = clamp(mix(cover, .07 + dirt * .3, below) + heat * .75 + glint + step(.1, vColor.g) * .28, 0., .96);
      #include <opaque_fragment>`);
  };
  const lines = new Mesh(fissures, new MeshBasicMaterial({ color: '#fffbea', side: DoubleSide }));
  skin.frustumCulled = lines.frustumCulled = false;
  skin.renderOrder = 1;
  lines.renderOrder = 2;
  scene.add(skin, lines);
  const shards = Array.from({ length: faces }, (_, j) => {
    const i = Math.floor(j / rim.length), k = j % rim.length;
    const a = rim[k], b = rim[(k + 1) % rim.length];
    const points = [[random(i) * 0.7 - 0.35, random(i + 327) * 0.7 - 0.35], a, b];
    const cx = (points[0][0] + a[0] + b[0]) * half / 3, cz = (points[0][1] + a[1] + b[1]) * half / 3;
    points.forEach(([x,z], v) => uv.setXY(j * 3 + v, (1 + x) / 2, (1 + z) / 2));
    return { points, cx, cz, spin: random(j + 20) * 8 - 4, noise: random(j) };
  });
  const flat = (inner: number, color: string, opacity = 1) => {
    const mesh = new Mesh(new RingGeometry(inner, 1, 40).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: DoubleSide }));
    mesh.visible = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    return mesh;
  };
  const pulses = Array.from({ length: 8 }, () => flat(0.88, '#fff0ad')), mark = flat(0.8, '#ffd45e'), warnings = Array.from({ length: 8 }, () => flat(0.72, '#ff3b22'));
  const settled = new Int8Array(faces).fill(-1);
  let lastTick = -1;
  return (w: World, me: number, seconds: number, eye: number) => {
    const { tick, breaks, owners, stomp, aim, end, thrown, target: thrownAt } = w.state;
    below.value = eye < 0 ? 1 : 0;
    // What your button would hit.
    const target = w.players[me] && ready(w, me) ? aimed(w, me) : -1;
    mark.visible = target >= 0 && !end;
    if (mark.visible) {
      const at = { x: xOf(target), z: zOf(target) }, near = mark.userData.at === undefined ? 1 : 0.3;
      mark.userData.at = target;
      mark.position.set(mark.position.x + (at.x - mark.position.x) * near, eye < 0 ? -0.09 : 0.05, mark.position.z + (at.z - mark.position.z) * near);
      mark.scale.setScalar(0.95 + 0.07 * Math.sin(seconds * 7));
    } else mark.userData.at = undefined;
    if (tick === lastTick) return;
    lastTick = tick;
    pulses.forEach((pulse, id) => {
      const age = (tick - stomp[id] + COOLDOWN) / SMASH;
      pulse.visible = !!stomp[id] && age >= 0 && age < 1;
      if (!pulse.visible) return;
      pulse.position.set(xOf(aim[id]), 0.065, zOf(aim[id]));
      pulse.scale.setScalar(SIZE * (0.75 - age * 0.55));
      pulse.material.opacity = 1 - age * 0.5;
    });
    // A tomato is on its way to here. Step aside.
    warnings.forEach((ring, id) => {
      const age = (tick - thrown[id]) / FLIGHT;
      ring.visible = !!thrown[id] && age >= 0 && age < 1;
      ring.position.set(xOf(thrownAt[id]), 0.06, zOf(thrownAt[id]));
      ring.scale.setScalar(SIZE * (0.8 - 0.35 * age));
    });
    let line = 0;
    for (let j = 0; j < faces; j++) {
      const i = Math.floor(j / rim.length), at = breaks[i], t = at ? Math.min(1.2, (tick - at) / 60) : -2;
      const mode = !at ? 0 : t >= 1.2 ? 2 : 1;
      if (mode !== 1 && settled[j] === mode) continue;
      settled[j] = mode;
      const broken = t >= 0, age = Math.max(0, Math.min(1, 1 + t * 60 / FUSE));
      const { points, cx, cz, spin, noise } = shards[j];
      const angle = broken ? t * spin : 0, c = Math.cos(angle), s = Math.sin(angle);
      const x = xOf(i), z = zOf(i), y = broken ? -12 * t * t : age > 0.7 ? -0.02 * noise * (tick % 4) : 0;
      for (let v = 0; v < 3; v++) {
        const [u,q] = points[v], dx = u * half - cx;
        position.setXYZ(j * 3 + v, x + cx + dx * c + (broken ? cx * t : 0), Math.max(-10, y) + dx * s, z + q * half + (broken ? Math.min(1,t) * cz : 0));
        state.setXYZ(j * 3 + v, at && !broken ? age : 0, broken ? 0.4 + noise * 0.6 : 0, at && owners[i] >= 0 ? 1 : 0);
      }
      const stage = age < 0.34 ? 1 : age < 0.67 ? 2 : 3;
      if (!at || broken || noise >= stage * 0.34) continue;
      const [p,a] = points, f = [0, 0.4, 0.75, 1][stage];
      const u = x + p[0] * half, q = z + p[1] * half;
      const dx = (a[0] - p[0]) * half * f, dz = (a[1] - p[1]) * half * f;
      const bend = (noise - 0.5) * 0.35, midX = u + dx * 0.52 - dz * bend, midZ = q + dz * 0.52 + dx * bend;
      const wide = 0.012 + stage * 0.005;
      for (const [px,pz] of [[u,q], [midX - dz * wide,midZ + dx * wide], [midX + dz * wide,midZ - dx * wide], [midX - dz * wide,midZ + dx * wide], [u+dx,q+dz], [midX + dz * wide,midZ - dx * wide]]) cracks.setXYZ(line++, px, 0.025, pz);
      if (stage < 2) continue;
      const k = stage === 3 ? 0.42 : 0.22;
      cracks.setXYZ(line++, midX, 0.026, midZ);
      cracks.setXYZ(line++, midX + dx * k - dz * k * 0.65, 0.026, midZ + dz * k + dx * k * 0.65);
      cracks.setXYZ(line++, midX + dx * 0.055, 0.026, midZ + dz * 0.055);
    }
    position.needsUpdate = state.needsUpdate = cracks.needsUpdate = true;
    fissures.setDrawRange(0, line);
  };
}
