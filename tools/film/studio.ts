import * as THREE from 'three';
import '@fontsource/nunito/latin-1000.css';
import '../../src/render/shade';
import { Actor, Place } from '../../src/render/stage';
import { wearing } from '../../src/render/cast';
import { makeBoat, makePier } from '../../src/render/landmarks';
import { thingsReady } from '../../src/render/things';
import { makeSky } from '../../src/render/sky';
import { shapeOf } from '../../src/render/land';
import { surface } from '../../src/render/kit';
import { Fires } from '../../src/render/effects';
import { GATES, padOf } from '../../src/plaza/layout';
import { build, heaven } from '../../src/plaza/place';
import { Slop } from '../../src/plaza/slop';
import { direct, type Shot } from './shots';

function light(scene: THREE.Scene, night: boolean, rough: boolean) {
  scene.add(night ? new THREE.HemisphereLight('#a5bfff', '#dc8a65', 1.25) : new THREE.HemisphereLight('#d8efff', '#b7d59a', 1.1));
  const key = new THREE.DirectionalLight(night ? '#c6dcff' : '#fff3dc', night ? 2 : 3.1);
  key.position.set(-9, 14, 14);
  key.target.position.z = 7;
  key.castShadow = true;
  key.shadow.mapSize.setScalar(rough ? 512 : 4096);
  key.shadow.normalBias = 0.018;
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 48 });
  scene.add(key, key.target);
}

function jetty(scene: THREE.Scene) {
  const sky = makeSky(),
    pier = makePier(24),
    boat = makeBoat();
  scene.fog = new THREE.FogExp2('#394580', 0.035);
  sky.material.uniforms.haze.value.copy(scene.fog.color);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#17476b', roughness: 0.36 }));
  water.position.y = -1.2;
  boat.position.set(3.65, -0.58, 21);
  const mast = new THREE.PointLight('#ffb85c', 26, 8);
  mast.position.set(3.65, 1.65, 21.8);
  const beach = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12), new THREE.MeshStandardMaterial({ color: '#916b53' }));
  beach.position.set(0, -1.4, -7);
  beach.scale.set(28, 1.65, 8);
  scene.add(mast, beach);
  scene.add(pier, boat, sky, water);
  for (const x of [-10, -5, 5, 10]) {
    const tree = new THREE.Mesh(shapeOf('palm', false), surface);
    tree.position.set(x, -0.12, -4);
    tree.rotation.y = x;
    scene.add(tree);
  }
  for (const z of [4.5, 11.7, 18.9]) {
    const lamp = new THREE.PointLight('#ff9a3a', 14, 8);
    lamp.position.set(1.68, 1.68, z);
    scene.add(lamp);
  }
  return (time: number) => {
    sky.material.uniforms.time.value = time;
    boat.rotation.z = 0.05 * Math.sin(time * 2);
    boat.position.y = -0.58 + 0.09 * Math.sin(time * 2.2);
  };
}

export async function studio(rough: boolean) {
  const canvas = document.querySelector('canvas')!,
    ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const w = (canvas.width = innerWidth),
    h = (canvas.height = innerHeight),
    tall = w < h;
  const r = new THREE.WebGLRenderer({ antialias: !rough, preserveDrawingBuffer: true });
  r.setSize(w, h);
  r.toneMapping = THREE.CustomToneMapping;
  r.shadowMap.enabled = !rough;
  r.toneMappingExposure = 1.36;
  const gl = r.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const device = ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
  if (!rough && /swiftshader|llvmpipe/i.test(device)) throw Error('Final shoot needs hardware acceleration');
  const camera = new THREE.PerspectiveCamera(40, w / h, 0.055, 165);
  const plaza = new THREE.Scene(),
    night = new THREE.Scene(),
    place = new Place(0, 0, 0);
  light(plaza, false, rough);
  light(night, true, rough);
  await Promise.all([thingsReady, document.fonts.load('1000 60px Nunito')]);
  const built = await build(),
    gate = GATES.find((g) => g.game === 'hungry-totem')!;
  // Same switch as the plaza title screen. Keep the two wordmarks apart.
  const sign = built.root.getObjectByName('logo');
  if (sign) sign.visible = false;
  const fires = new Fires(built.fires);
  const park = new THREE.Group();
  park.add(built.root, fires.mesh);
  park.rotation.y = gate.turn;
  park.position.z = Math.hypot(...padOf(gate));
  const slop = new Slop();
  plaza.add(park, heaven(), slop.root, ...slop.loose);
  const tide = jetty(night);
  function company(scene: THREE.Scene, island: boolean) {
    const keys = [0, 3, 1, 4].map((i) => wearing(island ? 'island' : 'plaza', i));
    if (island) keys.push('clown');
    return keys.map((key, i) => {
      const a = new Actor(place, key, [0, 0], 0, false, i + 0.2);
      scene.add(a.person.root);
      return a;
    });
  }
  const friends = company(plaza, false),
    chase = company(night, true);
  for (let i = 0; [...friends, ...chase].some((a) => !a.ready); i++) {
    if (i > 1000) throw Error('Missing cast');
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  function title(words: string) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.font = '1000 100px Nunito, sans-serif';
    const size = (w * (tall ? 0.86 : 0.585)) / ctx.measureText(words).width;
    ctx.translate(w / 2, h * (tall ? 0.157 : 0.134));
    ctx.scale(size, size);
    ctx.lineWidth = 19;
    ctx.strokeStyle = '#253558';
    ctx.strokeText(words, 0, 4);
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#fffdf1';
    ctx.strokeText(words, 0, 0);
    ctx.fillStyle = words === 'Friend Slops' ? '#bb490e' : '#152e50';
    ctx.fillText(words, 0, 0);
    ctx.restore();
  }

  let tick = 0;
  function frame(shot: Shot, i: number, fps: number) {
    const island = ['boat', 'mask', 'late'].includes(shot.id);
    if (!i) tick = shot.id === 'together' ? 0 : -60;
    for (; tick <= Math.round((i * 60) / fps); tick++) {
      const t = tick / 60,
        time = t + shot.at + 2;
      direct(shot, t, camera, island ? chase : friends);
      if (island) tide(time);
      else {
        const { x, z } = friends[0].p;
        slop.update(1 / 60, time, { x, z, yaw: 0, title: true, tall, camera }, place.out.bind(place));
        const last = shot.id === 'together';
        const jump = last ? t - (tall ? 1.28 : 1.72) : -1;
        const float = last ? 0 : 0.09 * Math.sin(time * 4);
        slop.root.position.set(x - (tall ? 0.14 : 0.56), (tall ? 2.66 : 2.19) + float + Math.max(0, jump * (6.8 - 9.19 * jump)), z + 0.05);
        if (jump > 0) slop.root.position.x += (tall ? 0.52 : -0.74) * Math.sin(Math.PI * THREE.MathUtils.smoothstep(jump, 0, 0.74));
        fires.mesh.material.uniforms.time.value = time;
        built.totem.update({ belly: 14, talk: 0, bloodMoon: false, gaze: { x: 0, y: -0.35 }, maw: shot.id === 'gate' ? 1 : 0.35 }, 1 / 60, time);
      }
    }
    r.render(island ? night : plaza, camera);
    ctx.drawImage(r.domElement, 0, 0);
    if (shot.id === 'jump' && i / fps < shot.seconds - 0.26) title('Browser party games');
    if (shot.id === 'together') title('Friend Slops');
    const { calls, triangles } = r.info.render;
    return { data: rough ? canvas.toDataURL('image/jpeg', 0.94) : canvas.toDataURL(), stats: { calls, triangles } };
  }
  return { frame, device };
}
