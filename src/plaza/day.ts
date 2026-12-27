/** Keep the island's grain and relief. A canopy breaks up the sun above the clearing. */
import * as THREE from 'three';
import { rimmed } from '../render/surface';

/** The coordinates of the clearing in the renderer's world, away from the camp and all islands. */
export const [X, Z] = [3000, 1500];

function lit(land: boolean, rest = false) {
  const material = rimmed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: land ? 1 : 0.92, side: land ? THREE.FrontSide : THREE.DoubleSide }), land ? 0.03 : 0.12, { color: '#ffd59b', land, rest });
  const island = material.onBeforeCompile;
  material.customProgramCacheKey = () => 'clearing' + land + rest;
  material.onBeforeCompile = function (shader, renderer) {
    island.call(this, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('loose * gust *', 'loose * (gust + .65) *');
    // The sunny side of these rocks dries out. Save heavy moss for the caps.
    shader.fragmentShader = shader.fragmentShader.replace('max(worn - 6.0, 0.0) / 0.44', 'max(worn - 6.0, 0.0) / 0.76')
      .replace('laid = max(worn - 16.0, 0.0) / 0.44;', 'laid = .74 * smoothstep(.5,.96,vUp);')
      .replace('0.68 * groove', '0.21 * groove')
      .replace('#include <common>', '#include <common>\nuniform float wind;').replace('#include <opaque_fragment>', `
      #ifdef USE_FOG
        vec3 garden = cameraPosition + vFogWay - vec3(${X}.0,0.,${Z}.0);
        vec2 under = garden.xz - garden.y*vec2(-1.18,.79) + .09*sin(wind*1.6 + garden.zx*.89);
        float dap = noise3(vec3(under*vec2(.51,.91),2.4)) + .66*noise3(vec3(under*vec2(1.91,3.3),3.8))
                  + .71*noise3(vec3(under*vec2(3.2,5.9),8.35));
        float openSky = 1.-smoothstep(4.,12.,length(garden.xz));
        float pool = mix(smoothstep(1.13,1.36,dap),1.,.31*openSky);
        pool = max(pool, .66 * (1.-smoothstep(.49,1.87,length(garden.xz-vec2(.36,11.44)))));
        float shade = mix(.61+1.19*pool,1.,smoothstep(2.1,6.1,garden.y));
        vec3 sun = mix(vec3(.89,.95,1.06),vec3(1.18,1.08,.94),pool);
        outgoingLight *= mix(sun * shade,vec3(1.),shine);
        #ifdef LAND
          float grit = noise3(vRest * 23.) + .55 * noise3(vRest * 43.);
          outgoingLight *= .84 + .21 * grit;
          outgoingLight *= mix(vec3(.94,1.,.98),vec3(1.53,1.15,.99),vSoil.x);
          outgoingLight += vec3(.034,.026,.008)*pool*openSky;
        #else
          if (vColor.a > 5.95 && vColor.a < 6.5) {
            float lichen = noise3(vRest*4.8) + .58*noise3(vRest*18.);
            outgoingLight *= (.63 + .48*lichen) * (.58+.42*smoothstep(.03,.52,garden.y));
          }
          if (vColor.a > 12.95 && vColor.a < 13.45) {
            float fleck = noise3(vRest * vec3(3.1,14.2,3.1));
            outgoingLight *= .69 - .57*smoothstep(.71,.81,fleck);
          }
          if (vColor.a > 15.95 && vColor.a < 16.8) {
            vec3 bark = vRest * vec3(24.,1.45,24.);
            float split = noise3(bark) + .36*noise3(bark*2.7);
            outgoingLight *= .57 + split*.66;
          }
        #endif
        float air = 1.-exp(-.00021 * pow(max(0.,length(vFogWay)-35.),2.));
        outgoingLight = mix(outgoingLight,vec3(.29,.42,.49),air*.68);
      #endif
      #include <opaque_fragment>
    `);
  };
  return material;
}

export const daylight = lit(false);
export const barkLight = lit(false, true);
export const earth = lit(true);
