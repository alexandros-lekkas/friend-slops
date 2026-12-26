/**
 * The light of the still room, worked out beforehand by tools/broke-by-midnight/light.mjs. Two pictures: how much falls on the floor, and how much
 * passes through the air in six directions at 72 by 14 by 52 points. Everything that is lit reads them by where it is, so
 * people grow warm under a table's lamp and dark in a corner, like the furniture. It costs three lookups instead of a dozen lamps.
 */
import * as THREE from 'three';
import air from './baked/air.webp?url';
import floor from './baked/floor.webp?url';
import { GRID, MOST } from './lamps';

const { nx, ny, nz } = GRID;
/** Until the pictures are here: a plain dim room. */
const DIM = 90;

// Materials copy what their shaders read. These stay one and the same for all.
class SharedAir extends THREE.Data3DTexture { override clone(): this { return this; } }
class SharedFloor extends THREE.DataTexture { override clone(): this { return this; } }
class SharedLevels extends THREE.Vector4 { override clone(): this { return this; } }

const airLight = new SharedAir(new Uint8Array(4).fill(DIM), 1, 1, 1), floorLight = new SharedFloor(new Uint8Array(4).fill(DIM), 1, 1);
for (const t of [airLight, floorLight]) { t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; }
/** How strong the baked light is, how it scales the shadow-throwing lamp, and the least and the most that brass mirrors. */
export const LEVELS = new SharedLevels(2.9 * Math.PI, 1.7, 0.3, 1.4);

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
		return c * ${(MOST * 1.15).toFixed(1)};
	}
	// A little off the surface, or it would read what is known inside the furniture.
	vec3 q = ( p + n * .22 - from ) / size, s = n * n;
	vec3 up = airFrom( q, 2. );
	pool = dot( up, grey );
	return ( airFrom( q, n.x < 0. ? 1. : 0. ) * s.x + ( n.y < 0. ? airFrom( q, 3. ) : up ) * s.y + airFrom( q, n.z < 0. ? 5. : 4. ) * s.z ) * ${MOST.toFixed(1)};
}
`;

// The island also changes how lamps work. Keep this hall's changes on its own materials.
const chunks: Record<string, string> = {};
const lit = new WeakSet<THREE.Material>();
function bake(material: THREE.Material): void {
  if (lit.has(material)) return;
  lit.add(material);
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    if (!shader.fragmentShader.includes('#include <lights_pars_begin>')) return;
    Object.assign(shader.uniforms, { airLight: { value: airLight }, floorLight: { value: floorLight }, roomLevels: { value: LEVELS } });
    for (const [name, source] of Object.entries(chunks)) shader.fragmentShader = shader.fragmentShader.replace(`#include <${name}>`, source);
  };
}
export function lightRoom(scene: THREE.Scene): void {
  scene.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (Array.isArray(o.material)) o.material.forEach(bake);
    else bake(o.material);
  });
}

export function bakedLight(): void {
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
  // Lit things stop short of glowing: white print on a cloth and the edge of a brass rail stay sharp. Only what shines by itself blooms.
  chunks.lights_fragment_end += `
	float litPeak = max3( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular );
	float litScale = litPeak > .65 ? ( .65 + .6 * ( 1. - exp( ( .65 - litPeak ) / .6 ) ) ) / litPeak : 1.;
	reflectedLight.directDiffuse *= litScale; reflectedLight.indirectDiffuse *= litScale; reflectedLight.directSpecular *= litScale; reflectedLight.indirectSpecular *= litScale;
`;

  const pixels = async (url: string) => {
    const picture = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const g = Object.assign(document.createElement('canvas'), { width: picture.width, height: picture.height }).getContext('2d', { willReadFrequently: true })!;
    g.drawImage(picture, 0, 0);
    return g.getImageData(0, 0, picture.width, picture.height);
  };
  void pixels(floor).then(({ data, width, height }) => {
    floorLight.dispose();
    floorLight.image = { data: new Uint8Array(data.buffer), width, height };
    floorLight.needsUpdate = true;
  });
  void pixels(air).then(({ data, width }) => {
    // Heights lie side by side in the picture, and on top of each other in the texture.
    const to = new Uint8Array(nx * nz * ny * 6 * 4);
    for (let way = 0; way < 6; way++) for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) {
      const at = ((way * nz + z) * width + y * nx) * 4;
      to.set(data.subarray(at, at + nx * 4), ((way * ny + y) * nz + z) * nx * 4);
    }
    airLight.dispose();
    airLight.image = { data: to, width: nx, height: nz, depth: ny * 6 };
    airLight.needsUpdate = true;
  });
}
