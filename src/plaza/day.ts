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
        float dap = noise3(vec3(under*.73,2.4)) + .66*noise3(vec3(under*2.35,3.8))
                  + .57*noise3(vec3(under*5.9,8.35));
        float openSky = 1.-smoothstep(4.,12.,length(garden.xz));
        float pool = mix(smoothstep(1.02,1.21,dap),1.,.31*openSky);
        float shade = mix(.64+1.06*pool,1.,smoothstep(5.,12.,garden.y));
        vec3 sun = mix(vec3(.94,.97,.99),vec3(1.18,1.08,.94),pool);
        outgoingLight *= mix(sun * shade,vec3(1.),shine);
        #ifdef LAND
          float speck = noise3(vRest * 17.) + .5 * noise3(vRest * 36.);
          outgoingLight *= .87 + .26 * smoothstep(.44,.8,speck);
          outgoingLight *= (.75 + speck * .34) * mix(vec3(1.),vec3(1.55,1.23,1.1),vSoil.x);
          outgoingLight += vec3(.056,.041,.013)*pool*openSky;
        #else
          if (worn > 12.95 && worn < 13.45) {
            float fleck = noise3(vRest * vec3(3.1,14.2,3.1));
            outgoingLight *= .69 - .57*smoothstep(.71,.81,fleck);
          }
          if (worn > 15.95 && worn < 16.8) {
            vec3 bark = vRest * vec3(13.,2.2,13.);
            float split = noise3(bark) + .36*noise3(bark*2.7);
            outgoingLight *= .58 + split*.72;
          }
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
