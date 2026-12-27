/** Two light maps for a still room. The floor is flat, the air records six directions at every grid point.
 * People walk into the pools of light, just like the furniture under them. */
import * as THREE from 'three';
import { PLAIN } from './quality';

export interface Bake {
  air: string; floor: string;
  grid: { x: number; y: number; z: number; w: number; h: number; d: number; nx: number; ny: number; nz: number };
  most: number;
  /** Diffuse strength, lamp strength and limits of reflections. */
  levels: [number, number, number, number];
}

const pixels = async (url: string, signal?: AbortSignal) => {
  const picture = await createImageBitmap(await (await fetch(url, { signal })).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  if (signal?.aborted) { picture.close(); signal.throwIfAborted(); }
  const g = Object.assign(document.createElement('canvas'), { width: picture.width, height: picture.height }).getContext('2d', { willReadFrequently: true })!;
  g.drawImage(picture, 0, 0);
  picture.close();
  return g.getImageData(0, 0, g.canvas.width, g.canvas.height);
};

/** The material hooks exist only while this room is on screen, even for materials shared with another scene. */
export function bakedLight({ air, floor, grid: GRID, most: MOST, levels }: Bake, signal?: AbortSignal) {
  const { nx, ny, nz } = GRID;
  const dim = () => new Uint8Array(4).fill(90);
  const airLight = new THREE.Data3DTexture(dim(), 1, 1, 1), floorLight = new THREE.DataTexture(dim(), 1, 1);
  for (const t of [airLight, floorLight]) { t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; }
  const roomLevels = { value: new THREE.Vector4(...levels) };
  const vec = (...n: number[]) => `vec3( ${n.map((v) => v.toFixed(4)).join(', ')} )`;
  const READ = `
uniform highp sampler3D airLight;
uniform sampler2D floorLight;
uniform vec4 roomLevels;
vec3 airFrom( vec3 q, float way ) {
	vec3 c = texture( airLight, vec3( q.x, q.z, ( way * ${ny}. + clamp( q.y * ${ny}., .5, ${ny}. - .5 ) ) / ${ny * 6}. ) ).rgb;
	return c * c;
}
/** Light arriving at p on a surface facing n, and how bright the spot is on the whole. */
vec3 roomLight( vec3 p, vec3 n, out float pool ) {
	const vec3 from = ${vec(GRID.x, GRID.y, GRID.z)}, size = ${vec(GRID.w, GRID.h, GRID.d)};
	const vec3 grey = vec3( .3, .55, .15 ) * ${MOST.toFixed(1)};
	if ( p.y < .06 && n.y > .7 ) {
		vec3 c = texture2D( floorLight, ( p.xz - from.xz ) / size.xz ).rgb;
		c *= c;
		pool = dot( c, grey ) * 1.3;
${PLAIN ? '\t\t// No soft roll-off follows on weak machines: a strong lamp may not bleach the carpet.\n\t\tc /= 1. + 2.2 * max( c.r, max( c.g, c.b ) );\n' : ''}		return c * ${(MOST * 1.15).toFixed(1)};
	}
	// A little off the surface, or it would read what is known inside the furniture.
	vec3 q = ( p + n * .22 - from ) / size, s = n * n;
	vec3 up = airFrom( q, 2. );
	pool = dot( up, grey );
	return ( airFrom( q, n.x < 0. ? 1. : 0. ) * s.x + ( n.y < 0. ? airFrom( q, 3. ) : up ) * s.y + airFrom( q, n.z < 0. ? 5. : 4. ) * s.z ) * ${MOST.toFixed(1)};
}
`;

  const chunks: Record<string, string> = {};
  for (const name of ['lights_pars_begin', 'lights_fragment_begin', 'lights_fragment_maps', 'lights_fragment_end'] as const) chunks[name] = THREE.ShaderChunk[name];
  const change = (name: string, from: string, to: string) => {
    if (!chunks[name].includes(from)) throw Error(`three.js changed ${name}`);
    chunks[name] = chunks[name].replace(from, to);
  };
  change('lights_pars_begin', 'uniform bool receiveShadow;', `uniform bool receiveShadow;\n${READ}`);
  change('lights_fragment_begin', 'vec3 geometryNormal = normal;', `vec3 geometryNormal = normal;
	float roomPool;
	vec3 roomIrradiance = roomLight( ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz, ( vec4( normal, 0.0 ) * viewMatrix ).xyz, roomPool ) * roomLevels.x;`);
  change('lights_fragment_begin', 'getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= min( roomPool * roomLevels.y, 1.15 );');
  change('lights_fragment_begin', 'getAmbientLightIrradiance( ambientLightColor );', 'getAmbientLightIrradiance( ambientLightColor ) + roomIrradiance;');
  // A shadow takes some of the baked light away too, or nobody would seem to stand on the floor.
  change('lights_fragment_begin', 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directional', 'float roomShade = ( directLight.visible && receiveShadow ) ? getShadow( directional');
  change('lights_fragment_begin', 'vDirectionalShadowCoord[ i ] ) : 1.0;', 'vDirectionalShadowCoord[ i ] ) : 1.0;\n\t\tdirectLight.color *= roomShade;\n\t\troomIrradiance *= mix( .5, 1., roomShade );');
  // The hall that brass mirrors is no lamp: it adds no plain light, and in dark corners there is less to mirror.
  change('lights_fragment_maps', 'irradiance += getIBLIrradiance( geometryNormal );', '');
  change('lights_fragment_maps', 'radiance += iblRadiance;', 'radiance += iblRadiance * clamp( roomPool * 2.6, roomLevels.z, roomLevels.w );');
  // The short sums of weak machines mirror a share of all light, meant for moonlight. Under baked lamps that veils a dark carpet.
  chunks.lights_fragment_end = chunks.lights_fragment_end.replace('reflectedLight.indirectSpecular += irradiance * mirrored;', 'reflectedLight.indirectSpecular += irradiance * mirrored * .04;');
  // Lit things stop below the threshold of the glow (Mood.glow): white print on a cloth and the edge of a brass rail stay sharp. Only what shines by itself blooms.
  chunks.lights_fragment_end += `
	float litPeak = max3( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular );
	float litMost = .19;
	#ifdef STANDARD
		// Polished metal keeps a brighter streak.
		litMost += .16 * metalnessFactor;
	#endif
	float litScale = litPeak > .27 ? ( .27 + litMost * ( 1. - exp( ( .27 - litPeak ) / litMost ) ) ) / litPeak : 1.;
	reflectedLight.directDiffuse *= litScale; reflectedLight.indirectDiffuse *= litScale; reflectedLight.directSpecular *= litScale; reflectedLight.indirectSpecular *= litScale;
`;

  void pixels(floor, signal).then(({ data, width, height }) => {
    floorLight.dispose();
    floorLight.image = { data: new Uint8Array(data.buffer), width, height };
    floorLight.needsUpdate = true;
  }).catch(() => undefined);
  void pixels(air, signal).then(({ data, width }) => {
    // Heights lie side by side in the picture, and on top of each other in the texture.
    const to = new Uint8Array(nx * nz * ny * 6 * 4);
    for (let way = 0; way < 6; way++) for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) {
      const at = ((way * nz + z) * width + y * nx) * 4;
      to.set(data.subarray(at, at + nx * 4), ((way * ny + y) * nz + z) * nx * 4);
    }
    airLight.dispose();
    airLight.image = { data: to, width: nx, height: nz, depth: ny * 6 };
    airLight.needsUpdate = true;
  }).catch(() => undefined);

  const id = `:bake:${airLight.id}`;
  const coated = new Set<THREE.Material>();
  const bake = (m: THREE.Material) => {
    if (coated.has(m) || !(m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshLambertMaterial || m instanceof THREE.MeshPhongMaterial)) return;
    const { onBeforeCompile, customProgramCacheKey } = m, key = m.customProgramCacheKey();
    const undo = () => {
      m.removeEventListener('dispose', undo);
      coated.delete(m);
      Object.assign(m, { onBeforeCompile, customProgramCacheKey, needsUpdate: true });
    };
    m.addEventListener('dispose', undo);
    coated.add(m);
    m.customProgramCacheKey = () => key + id;
    m.onBeforeCompile = (shader, renderer) => {
      onBeforeCompile.call(m, shader, renderer);
      Object.assign(shader.uniforms, { airLight: { value: airLight }, floorLight: { value: floorLight }, roomLevels });
      for (const [name, source] of Object.entries(chunks)) shader.fragmentShader = shader.fragmentShader.replace(`#include <${name}>`, source);
    };
    m.needsUpdate = true;
  };
  return {
    /** `but`: these are on the screen somewhere else. */
    apply(scene: THREE.Scene, but?: Set<THREE.Material>) {
      const coat = (m: THREE.Material) => { if (!but?.has(m)) bake(m); };
      const all = (o: THREE.Object3D) => { if (o instanceof THREE.Mesh) Array.isArray(o.material) ? o.material.forEach(coat) : coat(o.material); };
      if (but) scene.traverse(all);
      else scene.traverseVisible(all);
    },
    leave() {
      // A shared finish can outlive the room. Three caches every program it used, including the room's light maps.
      // Disposing drops those bindings and invokes undo. The next place compiles the original finish again.
      for (const m of coated) m.dispose();
      airLight.dispose();
      floorLight.dispose();
    },
  };
}
