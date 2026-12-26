/**
 * How people take light. One material for all of it, like matt clay: soft light that creeps round skin and turns warm where
 * it ends, cloth with a pale fuzz at its edges, highlights only on leather, metal and glass, and the shade kept in every point (stuff.ts)
 * for under chins, sleeves and hems.
 */
import * as THREE from 'three';

/**
 * With smoothed edges a pixel may be worked out just outside its triangle, and beside a thin one the colour there is stretched
 * to anything at all. `centroid` stays inside, and what a part is made of (`vKind`) is never blended.
 */
const inside = (chunk: string) => chunk.replace(/varying/g, 'centroid varying');

const LIGHT = `
  // Filled in before any light is added up.
  vec3 creep = vec3(0.0);
  float fuzz = 0.0, open = 1.0, gleam = 1.0, shy = 0.3;
  void RE_Direct_Person(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
    float facing = dot(geometryNormal, directLight.direction);
    vec3 bent = saturate((facing + creep) / (1.0 + creep));
    vec3 light = directLight.color * (shy + (1.0 - shy) * open);
    reflectedLight.directDiffuse += light * bent * BRDF_Lambert(material.diffuseContribution);
    if (facing > 0.0) reflectedLight.directSpecular += light * open * facing * gleam * min(BRDF_GGX(directLight.direction, geometryViewDir, geometryNormal, material), vec3(4.0));
    reflectedLight.directSpecular += light * bent * fuzz * (0.05 + 0.5 * material.diffuseContribution) * RECIPROCAL_PI;
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Person`;

/** For meshes whose points carry colour and stuff as mould.ts writes them. */
export function skinned(material: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nflat varying float vKind;')
      .replace('#include <color_pars_vertex>', inside(THREE.ShaderChunk.color_pars_vertex))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = floor(color.a * 0.5 + 0.02);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nflat varying float vKind;')
      .replace('#include <color_pars_fragment>', inside(THREE.ShaderChunk.color_pars_fragment))
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>${LIGHT}`)
      .replace('#include <color_fragment>', `
        float kind = vKind;
        vec3 paint = saturate(vColor.rgb);
        bool flesh = kind == 1.0, cloth = kind == 2.0, hide = kind == 3.0, metal = kind == 4.0, glow = kind == 5.0, hair = kind == 6.0, gloss = kind == 7.0, white = kind == 8.0;
        if (kind > 0.5 && !glow) {
          diffuseColor.rgb *= paint * paint;
          open = saturate((vColor.a * 0.5 - kind) / 0.9375);
        } else diffuseColor.rgb *= paint;
        creep = flesh ? vec3(0.5, 0.36, 0.3) : cloth || hair ? vec3(0.16) : vec3(0.1);
        gleam = flesh || cloth || hair ? 0.5 : 1.0;
        shy = flesh ? 0.3 : 0.12;
        // Where skin meets skin the light that gets out has been through it, and is red.
        if (flesh) diffuseColor.rgb *= mix(vec3(1.04, 0.92, 0.86), vec3(1.0), smoothstep(0.1, 0.85, open));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = flesh ? 0.72 : cloth ? 0.95 : hide ? 0.5 : metal ? 0.36 : hair ? 0.8 : gloss ? 0.22 : 0.85;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal ? 0.7 : 0.0;')
      .replace('#include <lights_physical_fragment>', `
        float edge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        // Round limbs: the sides that turn away are deeper, and on skin redder, whatever light there is. The pale rim comes on top.
        diffuseColor.rgb *= mix(vec3(1.0), flesh ? vec3(0.9, 0.82, 0.78) : cloth || hair ? vec3(0.68, 0.66, 0.66) : vec3(1.0), smoothstep(0.2, 0.95, edge));
        #include <lights_physical_fragment>
        fuzz = cloth || hair ? edge * edge * edge : flesh ? 1.2 * edge * edge * edge : 0.0;`)
      .replace('#include <aomap_fragment>', `
        // In a fold of skin light bounces about and comes out redder.
        vec3 shut = flesh ? pow(vec3(open), vec3(0.7, 0.85, 0.95)) : vec3(pow(open, 1.9));
        reflectedLight.indirectDiffuse *= shut;
        reflectedLight.indirectSpecular *= flesh ? open * 0.7 : open;`)
      .replace('#include <opaque_fragment>', `
        vec3 base = max(diffuseColor.rgb, vec3(0.012));
        // Never quite black in the shade, with a warm line from the room all round.
        float up = 0.5 + 0.5 * dot(normal, viewMatrix[1].xyz);
        outgoingLight += base * vec3(0.10, 0.075, 0.08) * shut + vec3(0.2, 0.12, 0.09) * edge * edge * edge * (0.25 + 0.75 * base) * up * open;
        // The lamps are very warm. People are seen a little whiter than the room, or skin turns orange and dark suits black.
        outgoingLight *= metal ? vec3(1.35) : vec3(1.06, 1.22, 1.38);
        // Never burnt out under a lamp.
        float lum = dot(outgoingLight, vec3(0.3, 0.55, 0.15)) / dot(base, vec3(0.3, 0.55, 0.15));
        outgoingLight *= lum > 0.5 ? (0.5 + (lum - 0.5) / (1.0 + (lum - 0.5) * 1.1)) / lum : 1.0;
        if (glow) outgoingLight = paint * 1.7;
        // Eyes keep some light of their own.
        if (white) outgoingLight += paint * 0.16;
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'person';
  return material;
}
