/** Scenery is made in batches between frames. The garden never mutates a match's island. */
import * as THREE from 'three';
import type { DecorKind } from '../sim/island';
import { surface } from '../render/kit';
import { shapeOf } from '../render/land';
import { SCENERY, makeTotem, type Totem } from '../render/models';
import { PLAIN } from '../render/surface';
import { draws, shades, slim, whole } from '../render/thrift';
import { breathe } from '../render/warm';
import { GATES, OAK, PAD, RADIUS, SWINGS, TERRACE, along, padOf, swingAngle, type Gate } from './layout';
import { lawn, paths, meadow, outskirts } from './lawns';
import { tree, seats, clubhouse, swing } from './oak';
import { ducks, spring, stream } from './brook';
import { jungle, midnight } from './gates';
import { clouds, harbour, skylands } from './sky';

type Spot = [x: number, z: number, scale: number, turn: number];

export function heaven(): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 way; void main() { way = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 way; void main() {
      float y = normalize(way).y;
      vec3 c = mix(vec3(0.42, 0.80, 0.95), vec3(0.028, 0.31, 0.92), smoothstep(-0.02, 0.62, y));
      c = mix(c, vec3(0.62, 0.89, 0.97), smoothstep(0.06, -0.35, y));
      gl_FragColor = vec4(c * 0.78, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

/** All of one kind from a game's own scenery, drawn in one go. */
function crowd(kind: DecorKind, list: Spot[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(shapeOf(kind, false), SCENERY[kind].material ?? surface, list.length);
  const m = new THREE.Object3D();
  list.forEach(([x, z, scale, turn], i) => {
    m.position.set(x, TERRACE * 2 - 0.04, z);
    m.rotation.y = turn;
    m.scale.setScalar(scale);
    m.updateMatrix();
    mesh.setMatrixAt(i, m.matrix);
  });
  mesh.frustumCulled = false;
  mesh.receiveShadow = mesh.castShadow = true;
  const g = mesh.geometry;
  slim(g);
  mesh.onBeforeRender = () => draws(g, 3);
  mesh.onAfterRender = mesh.onAfterShadow = () => whole(g);
  mesh.onBeforeShadow = () => shades(g);
  const { index, userData: { shade } } = g;
  if (shade) {
    mesh.onBeforeShadow = () => g.setDrawRange(shade[0], shade[1]);
    mesh.onAfterShadow = () => g.setDrawRange(0, index!.count - shade[1]);
  }
  return mesh;
}

const picture = (url: string) => new Promise<THREE.Texture | undefined>((done) => new THREE.TextureLoader().load(url, (t) => {
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  done(t);
}, undefined, () => done(undefined)));

/** A ring on the ground before a gate. It fills while everybody stands on it. */
export interface Pad { gate: Gate; ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; fill: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial> }
function pad(gate: Gate): { root: THREE.Group; pad: Pad } {
  const root = new THREE.Group(), [x, z] = padOf(gate);
  root.position.set(x, TERRACE * 2, z);
  const light = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(PAD - 0.36, PAD - 0.12, 48).rotateX(-Math.PI / 2), light('#ffffff', 0.9));
  const fill = new THREE.Mesh(new THREE.CircleGeometry(PAD - 0.42, 40).rotateX(-Math.PI / 2), light('#fff3a8', 0.7));
  ring.position.y = 0.125;
  fill.position.y = 0.122;
  ring.renderOrder = fill.renderOrder = 6;
  root.add(ring, fill);
  return { root, pad: { gate, ring, fill } };
}

export interface Built {
  root: THREE.Group;
  totem: Totem;
  pads: Pad[];
  fires: { x: number; y: number; z: number; size: number }[];
  update(time: number): void;
}

export async function build(): Promise<Built> {
  const root = new THREE.Group(), sky = clouds(), flock = ducks();
  const sign = picture('/art/logo.webp');
  const swings = SWINGS.map((x) => {
    const mesh = swing();
    mesh.position.set(x,6.31,OAK+2.18);
    return mesh;
  });
  root.add(sky,flock.mesh,...swings);
  for(const make of [lawn, paths, tree, clubhouse, stream, spring, seats, outskirts, harbour, skylands]) {
    await breathe();
    root.add(make());
  }
  for(let i=0;i<4;i++) {
    await breathe();
    root.add(meadow(i));
  }
  const [hungry,closed] = GATES, spot = pad(hungry), totem = makeTotem();
  const temple = new THREE.Group(), [x,z] = along(hungry.turn,RADIUS+2.6);
  temple.position.set(x,2*TERRACE,z);
  temple.rotation.y = -hungry.turn;
  totem.root.scale.setScalar(7);
  totem.root.position.y = -1.7;
  temple.add(jungle(),totem.root);
  root.add(temple,spot.root);
  const fires = [-3.5,3.5].map((s) => {
    const [x,z] = along(hungry.turn,RADIUS-3,s);
    return {x,z,y:2*TERRACE+2.1,size:0.91};
  });
  root.add(crowd('torch',fires.map(({x,z})=>[x,z,1.25,0])));
  const near = (list: [number,number,number][]): Spot[] => list.map(([far,aside,k],i)=>[...along(hungry.turn,RADIUS+far,aside),k,i*1.79]);
  root.add(crowd('palm',near([[4,-5.6,1.05],[6.5,-3.4,1.25],[4.6,5.7,1.1],[7,3.2,1.2],[-1,-5.8,0.85],[-2,5.7,0.75]])));
  if(!PLAIN)root.add(crowd('fern',near([[-1,-4.2,1.4],[-3,4,1.25],[-4.5,-5.4,1.2],[-4,5.8,1.2]])));
  const logo = await sign;
  if(logo){
    const board = new THREE.Mesh(new THREE.PlaneGeometry(8.4,3.64),new THREE.MeshBasicMaterial({map:logo,alphaTest:0.5,side:THREE.DoubleSide,fog:false}));
    board.position.set(0,8.85,1.6);
    board.name='logo';
    temple.add(board);
  }
  await breathe();
  const [u,v]=along(closed.turn,RADIUS+1.8);
  const mesh=midnight();
  mesh.position.set(u,2*TERRACE,v);
  mesh.rotation.y=-closed.turn;
  root.add(mesh);
  return {root,totem,pads:[spot.pad],fires,update(time){
    flock.update(time);
    sky.rotation.y=time*0.005;
    swings.forEach((s,i)=>s.rotation.x=swingAngle(i,time));
  }};
}
