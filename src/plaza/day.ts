/** Keep the island's grain and relief. A canopy breaks up the sun above the clearing. */
import * as THREE from 'three';
import { rimmed } from '../render/surface';

/** The coordinates of the clearing in the renderer's world, away from the camp and all islands. */
export const [X, Z] = [3000, 1500];

function lit(land: boolean) {
  const material = rimmed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: land ? 1 : 0.92, side: land ? THREE.FrontSide : THREE.DoubleSide }), land ? 0.03 : 0.12, { color: '#ffd59b', land });
  const island = material.onBeforeCompile;
  material.customProgramCacheKey = () => 'clearing' + land;
  material.onBeforeCompile = function (shader, renderer) {
    island.call(this, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('loose * gust *', 'loose * (gust + .65) *');
    // The sunny side of these rocks dries out. Save heavy moss for the caps.
    shader.fragmentShader = shader.fragmentShader.replace('max(worn - 6.0, 0.0) / 0.44', 'max(worn - 6.0, 0.0) / 0.76')
      .replace('#include <common>', '#include <common>\nuniform float wind;').replace('#include <opaque_fragment>', `
      #ifdef USE_FOG
        vec3 garden = cameraPosition + vFogWay - vec3(${X}.0,0.,${Z}.0);
        vec2 under = garden.xz - garden.y*vec2(-.8,.65) + .09*sin(wind*1.6 + garden.zx*.89);
        float dap = noise3(vec3(under*.44,2.4)) + .48*noise3(vec3(under*1.04,3.8))
                  + .29*noise3(vec3(under*3.1,8.35));
        float openSky = 1.-smoothstep(4.,12.,length(garden.xz));
        float pool = mix(smoothstep(.69,1.01,dap),1.,.71*openSky);
        float shade = mix(.68+.73*pool,1.,smoothstep(5.,12.,garden.y));
        vec3 sun = mix(vec3(.81,.91,1.04),vec3(1.17,1.08,.94),pool);
        outgoingLight *= mix(sun * shade,vec3(1.),shine);
        #ifdef LAND
          float speck = noise3(vRest * 17.) + .5 * noise3(vRest * 36.);
          outgoingLight *= (.75 + speck * .34) * mix(vec3(1.),vec3(1.68,1.36,1.18),vSoil.x);
          outgoingLight += vec3(.039,.032,.009)*pool*openSky;
        #endif
        float air = 1.-exp(-.00021 * pow(max(0.,length(vFogWay)-28.),2.));
        outgoingLight = mix(outgoingLight,vec3(.29,.42,.49),air*.68);
      #endif
      #include <opaque_fragment>
    `);
  };
  return material;
}

export const daylight = lit(false);
export const earth = lit(true);
