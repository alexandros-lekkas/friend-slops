/** The plaza cast at night. Keep the table poses, deals and reactions local to this game. */
import * as THREE from 'three';
import { LOOK_IDS } from '../../../people';
import { makeBody, type Body, type Wardrobe } from '../../../render/bodies';
import { filesOf, wearing } from '../../../render/cast';
import { Face } from '../../../render/faces';
import { EYE } from '../../../render/person';
import { skinned } from '../../../render/skin';
import { roomFor, thrifty } from '../../../render/thrift';
import { finished } from '../../../render/weights';
import { HAND, HEAD } from '../people/bones';
import { Feeling, type FeelingName } from '../people/feelings';
import type { Act } from '../people/acts';
import { Arrive } from '../people/arrive';
import { manner } from '../people/manners';
import { Motion, STILL, type Stance } from '../people/motion';
import { Gestures } from '../people/gestures';
import type { Friend } from '../../../render/company';
import { Rig } from '../people/rig';
import { JACK, LIARS, POKER } from '../sim/room';
import { Prop, Puff } from './props';

export interface Style { key: string; own: number }
const style = (wear: 'casino' | 'guest' | 'staff', look: number): Style => ({ key: wearing(wear, look), own: (look * 0.618 + 0.17) % 1 });
export const LOOKS = LOOK_IDS.map(i => style('casino', i));
export const GUESTS = LOOK_IDS.map(i => style('guest', i));
export const DEALER = style('staff', 3), DEALER2 = style('staff', 6);
export const BARMAN = style('staff', 1), PAWN = style('staff', 4), BOSS = style('staff', 5);

// The room adds its own lighting to materials. Keep those changes out of the plaza and island.
const NIGHT = EYE.clone();
NIGHT.onBeforeCompile = EYE.onBeforeCompile;
NIGHT.emissiveIntensity = 0.25;

// The red carpet throws warm light up under the chin. Cool fill from the long mirrors keeps
// skin tones distinct even under a hat. The same light must reach the moving eyelids.
/** Lit felts: x, z and how far the cloth reaches. */
const FELTS = [POKER, LIARS].map(({ x, z }) => new THREE.Vector3(x, z, 1.3)).concat(new THREE.Vector3(JACK.x, JACK.z, 1.5));
const lit = new WeakSet<THREE.MeshStandardMaterial>();
function mirrors(material: THREE.MeshStandardMaterial, cut = ''): THREE.MeshStandardMaterial {
  if (lit.has(material)) return material;
  lit.add(material);
  if (['casinogold', 'casinojade'].includes(cut)) material.defines = { ...material.defines, SEQUINS: 1 };
  if (cut === 'casinogold') material.defines = { ...material.defines, GOLD: 1 };
  if (['casinoboa', 'guestplume'].includes(cut)) material.defines = { ...material.defines, PLUMES: 1 };
  // Satin catches the lamps. Wool, denim and velvet do not.
  if (cut === 'casinocoral' || cut === 'casinovarsity') material.defines = { ...material.defines, SATIN: 1 };
  if (['casinowrap', 'casinotux', 'casinocopper'].includes(cut)) material.defines = { ...material.defines, VELVET: 1 };
  if (cut !== 'staffshark') material.defines = { ...material.defines, WARM_LAMP: 1 };
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-mirrors';
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.felts = { value: FELTS };
    shader.fragmentShader = `uniform vec3 felts[${FELTS.length}];\n${shader.fragmentShader}`;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n if (hair) roughnessFactor = 0.79;')
      .replace('#include <opaque_fragment>', `
      float windowLight = smoothstep(-0.65, 0.9, dot(normal, vec3(-0.74, 0.4, 0.54))) * open;
      if (hair) {
        outgoingLight -= min(outgoingLight * 0.32, min(glint, vec3(0.34)) * 0.54);
        outgoingLight += base * 0.09 * open;
      }
      #ifdef SEQUINS
        // Light rolls across overlapping discs as the shoulders turn. Fade before
        // their pitch is smaller than a pixel, leaving the colour of the woven backing.
        if (cloth && vRest.y < 1.0 && vRest.y > 0.32 && max(base.r, base.g) > 0.09 && base.b < max(base.r, base.g)) {
          vec2 row = vec2((vRest.x + 0.5 * abs(vRest.z)) / 0.048, vRest.y / 0.037);
          float seen = 1.0 - smoothstep(0.6, 1.25, length(fwidth(row)));
          row.x += 0.5 * mod(floor(row.y), 2.0);
          float tile = fract(dot(floor(row), vec2(0.38197, 0.719)));
          float lamp = dot(normal, normalize(vec3(0.38 - tile, 0.54, 1.0)));
          float fleck = 1.0 - smoothstep(0.3, 0.53, length(fract(row) - 0.5));
          #ifdef GOLD
            // Flat discs. Red lamps make them brighter but never turn yellow gold to copper.
            const vec3 WEIGHT = vec3(0.3, 0.55, 0.15);
            outgoingLight = mix(outgoingLight, base * vec3(1.26, 0.92, 0.64) * dot(outgoingLight, WEIGHT) / dot(base, WEIGHT), 0.85) * (1.0 + seen * (tile - 0.4) * 0.3);
          #else
            outgoingLight *= 1.0 + seen * (fleck * (0.32 + tile * 0.52) - 0.34);
          #endif
          outgoingLight += (0.035 + base) * smoothstep(0.92, 0.998, lamp) * seen * fleck * open * 0.88;
        }
      #endif
      if (cloth || hair || hide) {
        outgoingLight += base * vec3(0.19, 0.18, 0.14) * windowLight;
        outgoingLight += base * 0.3 * smoothstep(6.0, 16.0, vViewPosition.z) * open;
        #ifdef PLUMES
          // Down glows through at its tips.
          outgoingLight += base * (0.12 + 0.5 * edge) * open;
        #else
          outgoingLight += vec3(0.065, 0.094, 0.135) * edge * edge * windowLight;
        #endif
      }
      #ifdef WARM_LAMP
        bool matt = cloth;
        #ifdef SATIN
          matt = cloth && vRest.y < 0.5 && max(base.r, base.g) < 0.2;
        #endif
        if (matt) {
          outgoingLight -= min(outgoingLight * 0.8, min(glint, vec3(0.34)) * 0.45 + reflected * grazing * 0.4 + vec3(0.05, 0.07, 0.1) * edge * edge * windowLight);
          outgoingLight *= 0.92 + 0.16 * fract(52.982 * fract(dot(floor(vRest * 260.0), vec3(0.0671, 0.00583, 0.0311))));
        }
      #endif
      #ifdef VELVET
        if (cloth) {
          float nap = fract(52.982 * fract(dot(vRest, vec3(9.86, 2.26, 7.59))));
          if (base.g < 0.15) {
            outgoingLight = outgoingLight * (0.72 + 0.17 * nap);
            outgoingLight += vec3(0.105, 0.013, 0.033) * edge * edge * open;
          } else {
            outgoingLight *= 0.85 + 0.24 * nap;
          }
        }
      #endif
      // Everybody keeps the colours they have on the plaza: a lamp decides how bright, never which colour, and nobody reaches the
      // glow. A warm key from above and before them, a cool fill in the shade and a small highlight keep every head round.
      if (!glow) {
        vec3 over = viewMatrix[1].xyz, eyeward = normalize(vViewPosition), pigment = paint * paint;
        float key = smoothstep(-0.35, 1.0, dot(normal, normalize(over * 0.85 + eyeward * 0.45 + vec3(-0.35, 0.0, 0.0))));
        float deep = max(max3(pigment), 0.02), level = max(max3(outgoingLight), 1e-4) / deep;
        if (flesh) {
          float lamp = 1.0 - exp(-level * 2.2);
          float fair = smoothstep(0.5, 0.78, deep);
          outgoingLight = pigment * mix(mix(vec3(1.0, 0.8, 0.72), vec3(1.0, 0.7, 0.54), fair), mix(vec3(1.0, 0.95, 0.84), vec3(1.12, 0.96, 0.68), fair), key);
          outgoingLight *= mix(0.74, 0.72, smoothstep(0.2, 0.8, deep)) * mix(0.55, 1.0, lamp) * mix(0.42, 1.08, key) * mix(0.62, 1.0, open);
          outgoingLight += vec3(0.2, 0.085, 0.03) * fair * edge * edge * smoothstep(0.1, 0.8, key) * open;
          outgoingLight *= min(1.0, 0.46 / max3(outgoingLight));
          outgoingLight += vec3(0.012, 0.015, 0.022) * deep * (1.0 - key);
          float shine = max(dot(normal, normalize(over * 0.8 + eyeward + vec3(-0.35, 0.0, 0.0))), 0.0);
          shine *= shine; shine *= shine; shine *= shine; shine *= shine;
          outgoingLight += vec3(0.08, 0.065, 0.05) * shine * lamp * open;
        } else {
          #ifdef SEQUINS
            float most = 1.0;
          #else
            float most = mix(0.75, 0.45, smoothstep(0.1, 0.8, deep));
          #endif
          outgoingLight *= most * (1.0 - exp(-level / most)) / level * mix(0.5, 1.1, key);
          if (hair) {
            // Fine strands fall from the crown. They fade before they get smaller than a pixel. A soft band of light crosses them.
            vec3 from = vRest - vec3(0.0, 1.2, -0.02);
            float lane = atan(from.x, from.z) * 52.0 + 2.2 * sin(from.y * 13.0 + from.x * 8.0), crown = smoothstep(0.02, 0.12, length(from.xz));
            float strand = sin(lane) * 0.35 + sin(lane * 0.43 + 0.7) * 0.3 + sin(lane * 2.37 + 1.3) * 0.35;
            strand *= crown * (1.0 - smoothstep(0.9, 2.4, length(vec2(dFdx(from.x), dFdy(from.y))) * 52.0 / max(length(from.xz), 0.1)));
            float band = max(dot(normal, normalize(over + eyeward * 0.7)), 0.0);
            band *= band; band *= band;
            outgoingLight *= 1.3 * (1.0 + 0.17 * strand);
            outgoingLight += (pigment * 0.32 + vec3(0.024, 0.017, 0.011)) * band * (0.75 + 0.4 * strand) * mix(0.5, 1.0, 1.0 - exp(-level * 2.2)) * open;
          }
          outgoingLight *= min(1.0, 0.42 / max(max3(outgoingLight), 1e-4));
        }
        // A lit table throws warm light up at whoever sits round it: on hands, chest and chin, and on nothing behind them.
        vec3 here = ((vec4(-vViewPosition, 1.0) - viewMatrix[3]) * viewMatrix).xyz, facing = (vec4(normal, 0.0) * viewMatrix).xyz;
        for (int i = 0; i < ${FELTS.length}; i++) {
          vec2 to = felts[i].xy - here.xz;
          float far = length(to);
          if (far > felts[i].z + 1.1) continue;
          float warm = (1.0 - smoothstep(felts[i].z, felts[i].z + 1.1, far)) * saturate(0.35 + 0.65 * dot(facing, normalize(vec3(to.x, -0.45 * far, to.y))));
          warm *= mix(1.0, 0.45, smoothstep(0.75, 1.1, vRest.y)) * open * (flesh ? smoothstep(0.3, 0.6, deep) : 1.0);
          outgoingLight += (pigment + 0.035) * vec3(1.0, 0.6, 0.27) * 0.42 * warm;
        }
      }
      #include <opaque_fragment>`);
  };
  return material;
}
const LIDS = mirrors(skinned(new THREE.MeshStandardMaterial({ vertexColors: true })));
const AT = new THREE.Vector3();

export class Human {
  readonly root = new THREE.Group();
  private body: Body;
  private rig: Rig;
  private motion: Motion;
  private arrive = new Arrive();
  private prop = new Prop();
  private puff?: Puff;
  private feeling: Feeling;
  private face?: Face;
  mood: FeelingName = 'calm';
  loud = 0;
  readonly gaze = new THREE.Vector3();
  gazes = false;

  constructor(readonly s: Style, private weak = false, wardrobe?: Wardrobe) {
    this.root.rotation.order = 'YXZ';
    // The proprietor alone towers over the players, even behind the loan desk.
    this.body = wardrobe ? wardrobe.body(s.key) : makeBody(s.key);
    this.rig = new Rig(this.root, finished(this.body.outfit));
    if (s === BOSS) {
      this.root.scale.set(2.94, 2, 2.12);
      this.head.scale.set(0.49, 0.7, 0.66);
      this.head.position.z += 0.027;
      this.head.position.y -= 0.039;
      for (const i of [HAND, HAND + 1]) this.rig.bones[i].scale.set(1.45, 1.03, 1.47);
      this.head.add((this.puff = new Puff()));
    }
    this.motion = new Motion(this.rig, s.own, manner(s.key), this.body.outfit.hemDepth);
    this.feeling = new Feeling(s.own * 23);
  }

  get head(): THREE.Object3D { return this.rig.bones[HEAD]; }

  private dress(): void {
    const { geometry, material, outfit } = this.body;
    this.rig.fitHands(geometry, this.s === BOSS);
    const mesh = new THREE.SkinnedMesh(geometry, mirrors(material, filesOf(this.s.key)?.clothes));
    mesh.castShadow = mesh.receiveShadow = !this.weak;
    roomFor(mesh, 0.88, 1.48);
    thrifty(mesh, 0.18);
    this.root.add(mesh);
    mesh.bind(this.rig.skeleton, new THREE.Matrix4());
    const neck = this.rig.frame.neck;
    this.face = new Face(this.body, NIGHT, (outfit.eyes.y - outfit.frame.neck) * outfit.build!.head, neck, false);
    this.head.add(this.face.eyes);
    this.face.ahead(LIDS);
  }

  get emote(): number { return this.motion.gestures?.emote ?? 0; }

  play(n: number): void {
    (this.motion.gestures ??= new Gestures(this.rig.frame, this.s.key)).play(n);
  }

  live(dt: number, stance: Partial<Stance>, id = 0, company?: Friend[]): void {
    if (this.motion.gestures) {
      const p = company?.find((q) => q.id === id) ?? { ...this.root.position, id, yaw: stance.yaw ?? 0, aim: stance.yaw ?? 0, tilt: 0, status: 'up', hiding: -1, speed: 0, emote: this.emote };
      const at = this.motion.gestures.place(p, company ?? [], dt);
      this.root.position.set(at.x, at.y, at.z);
      stance.yaw = at.yaw;
    }
    if (!this.face && this.body.ready) this.dress();
    const { position } = this.root, now = this.arrive.step(dt, position.x, position.z, { ...STILL, ...stance });
    if (now.at === 'bar' && !now.hold && (now.climb ?? 1) > 0.95) now.hold = 'drink';
    position.x = this.arrive.x; position.z = this.arrive.z;
    this.motion.update(dt, this.root, now);
    this.root.rotation.y = this.motion.heading;
    if (!this.face) return;
    this.prop.frame(this.root, this.rig, now.down > 0 ? undefined : now.hold, now.now, this.s.own, this.motion);
    this.puff?.rise(now.now, this.body.outfit.build!.head);
    if (now.at === 'poker') {
      this.gazes = !!now.look;
      if (now.look) this.gaze.copy(now.look);
    }
    this.look(dt, now.now);
  }

  does(act: Act, delay = 0): void { this.motion.does(act, delay); }
  feel(name: FeelingName, seconds: number): void { this.feeling.feel(name, seconds); }

  private look(dt: number, time: number): void {
    let gaze: { x: number; y: number } | undefined;
    if (this.gazes) {
      this.head.worldToLocal(AT.copy(this.gaze));
      AT.y -= 0.235;
      const far = Math.hypot(AT.x, AT.z), turn = Math.atan2(AT.x, AT.z);
      if (Math.abs(turn) < 1.7) gaze = { x: Math.max(-1, Math.min(1, turn / 0.7)), y: Math.max(-1, Math.min(1, Math.atan2(AT.y, far) / 0.5)) };
    }
    const l = this.feeling.update(dt, time, { mood: this.motion.gestures?.feeling ?? this.mood, loud: this.loud, gaze });
    this.face!.express(l, time);
  }

  dispose(): void {
    this.face?.dispose();
    this.puff?.dispose();
    this.prop.dispose();
    this.rig.skeleton.dispose();
  }
}
