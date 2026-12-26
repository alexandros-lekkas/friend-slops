/** Keep the island's grain, moss, relief and leaf lighting. In the park a moving
 * canopy breaks up the sun, and the distant hills fade into blue air. */
import * as THREE from 'three';
import { rimmed } from '../render/surface';

function lit(land: boolean) {
  const daylight = rimmed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: land ? 1 : 0.92, side: THREE.DoubleSide }), land ? 0.03 : 0.12, {
    color: '#ffd59b',
    land,
  });
  const island = daylight.onBeforeCompile;
  daylight.customProgramCacheKey = () => 'clearing' + land;
  daylight.onBeforeCompile = function (shader, renderer) {
    island.call(this, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('loose * gust *', 'loose * (gust + .65) *');
    shader.fragmentShader = shader.fragmentShader.replace('pow(fogColor, vec3(2.2))','0.025 * pow(fogColor, vec3(2.2))').replace('#include <common>', '#include <common>\nuniform float wind;').replace(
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
    pool = mix(pool,1.,.71*openSky);
    float clearing = smoothstep(5.,12.,garden.y);
    float shade = mix( .56+.78*pool,1.,clearing);
    float close = length(garden.xz-vec2(-12.1,-13.7));
    float root = mix(.56,1.,smoothstep(1.7,7.9,close));
    shade *= mix(root,1.,smoothstep(1.5,4.,garden.y));
    vec3 sun = mix(vec3(.68,.86,1.11),vec3(1.17,1.015,.82),pool);
    outgoingLight *= mix(sun * shade,vec3(1.),shine);
    #ifdef LAND
      // Warm grass and dust in the clearing. Short dry blades catch the sky.
      outgoingLight *= vec3(1.29,1.31,1.02);
      outgoingLight += vec3(.044,.033,.007)*pool*openSky + vec3(.005,.007,.002)*pool;
    #else
      outgoingLight += diffuseColor.rgb*leafy*vec3(.14,.117,.037);
    #endif
    // Reflected velvet and amber on the threshold alone. The shared light on people stays neutral.
    float club = length((garden.xz-vec2(-10.64,-11.23))*vec2(.93,1.02));
    outgoingLight += vec3(.22,.067,.006)*exp(-.19*club*club)*smoothstep(6.,1.4,garden.y);
    // Let each distant ridge fade closer to the sky.
    float air = 1.-exp(-.00028 * pow(max(0.,length(vFogWay)-16.),2.));
    outgoingLight = mix(outgoingLight,vec3(.32,.44,.49),air*.76);
    #include <opaque_fragment>
  `
    );
  };

  return daylight;
}
export const daylight = lit(false),
  earth = lit(true);
