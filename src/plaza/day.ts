/** Keep the island's grain, moss, relief and leaf lighting. In the park a moving
 * canopy breaks up the sun, and the distant hills fade into blue air. */
import * as THREE from 'three';
import { rimmed } from '../render/surface';

function lit(land: boolean) {
  const daylight = rimmed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.91, side: THREE.DoubleSide }), 0.13, {
    color: '#ffd59b',
    land,
  });
  const island = daylight.onBeforeCompile;
  daylight.customProgramCacheKey = () => 'clearing' + land;
  daylight.onBeforeCompile = function (shader, renderer) {
    island.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace(
      '#include <opaque_fragment>',
      `
    // Late morning through gaps in the branches. A broad patch of shade,
    // small warm flecks on top, and clear sky on the high crowns.
    vec3 garden = cameraPosition + vFogWay - vec3(3000.,0.,1500.);
    vec2 under = garden.xz - garden.y*vec2(.67,-.39) + .09*sin(wind*1.6 + garden.zx*.89);
    float dap = noise3(vec3(under*.44,2.4)) + .48*noise3(vec3(under*1.04,3.8))
              + .29*noise3(vec3(under*3.1,8.35));
    float pool = smoothstep(.69,1.01,dap);
    float openSky = 1.-smoothstep(4.,12.,length(garden.xz));
    pool = mix(pool,1.,.51*openSky);
    float clearing = smoothstep(5.,12.,garden.y);
    float shade = mix( .49+.69*pool,1.,clearing);
    float close = length(garden.xz-vec2(-12.1,-13.7));
    float root = mix(.46,1.,smoothstep(1.7,7.9,close));
    shade *= mix(root,1.,smoothstep(1.5,4.,garden.y));
    vec3 sun = mix(vec3(.89,.94,1.03),vec3(1.17,1.015,.82),pool);
    outgoingLight *= mix(sun * shade,vec3(1.),shine);
    #ifdef LAND
      // Warm grass and dust in the clearing. Short dry blades catch the sky.
      outgoingLight *= vec3(1.06,1.18,1.03);
      outgoingLight += vec3(.013,.019,.005)*pool;
    #else
      outgoingLight += diffuseColor.rgb*leafy*vec3(.22,.2,.04);
    #endif
    // Warm sky beyond the garden. Unlike the low mist on the island this
    // rises between silhouettes, even where an island hangs high in the air.
    float air = 1.-exp(-.00047 * pow(max(0.,length(vFogWay)-16.),2.));
    outgoingLight = mix(outgoingLight,vec3(.30,.49,.59),air*.76);
    #include <opaque_fragment>
  `
    );
  };

  return daylight;
}
export const daylight = lit(false),
  earth = lit(true);
