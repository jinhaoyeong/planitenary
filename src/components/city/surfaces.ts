import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Matrix4, MeshDepthMaterial, MeshStandardMaterial, Points, RGBADepthPacking, ShaderMaterial, Vector2, Vector3, Vector4,
  type Texture,
} from 'three';
import { TALLEST } from './land';
import { GRAIN, world } from './materials';
import { REGIONS, type Region } from './models/regions';

/** What the land, the water and the ordinary buildings are made of. The landmarks' own materials are in materials.ts. */

/** What the land's shader needs to know. */
export interface Ground {
  picture: { value: Texture | null };
  side: { value: number };
  /** A sharper picture of the patch that is looked at: its middle, its width, and whether it is there. */
  close: { value: Texture | null };
  patch: { value: Vector4 };
}
type Shader = { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string };

/** What the shaders need to know of the city on show. */
export const cityNow = {
  ground: { picture: { value: null }, side: { value: 20 }, close: { value: null }, patch: { value: new Vector4(0.5, 0.5, 1, 0) } } as Ground,
  rise: { value: 1 },
  heart: { value: new Vector2() },
  reach: { value: 30 },
  walls: { value: Array.from({ length: 6 }, () => new Color('#efe7da')) },
  roofs: { value: Array.from({ length: 4 }, () => new Color('#8a7f78')) },
  /** The picture the water reflects, how to find a spot in it, and how much of it there is. */
  mirror: { value: null as Texture | null },
  mirrorSpot: { value: new Matrix4() },
  mirrored: { value: 0 },
};

/** Paints ordinary buildings the way they are in that part of the world. */
export const wearRegion = (region: Region) => {
  const { houses } = REGIONS[region];
  const modern = ['#ece4d8', '#d9cfc6', '#cfd2d4'];
  cityNow.walls.value.forEach((colour, i) => colour.set(i < 3 ? houses[i % houses.length].wall : modern[i - 3]).lerp(new Color('#f1e8de'), 0.18));
  cityNow.roofs.value.forEach((colour, i) => colour.set(houses[i % houses.length].roof));
};
/** How many small houses there have a pitched roof. */
export const pitchedIn = (region: Region) => {
  const { houses } = REGIONS[region];
  return houses.filter(({ gable }) => gable !== 'flat').length / houses.length;
};

/** Where a point is in the world, for patterns that don't care which piece they are on. */
const withPlace = (shader: Shader, before = '') => {
  shader.vertexShader = `varying vec3 vWorld;varying vec3 vFacing;\n${shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    vWorld = (modelMatrix * vec4(transformed, 1.)).xyz;
    vFacing = mat3(modelMatrix) * normal;${before}`)}`;
};
const NIGHT_TONE = 'vec3(.58, .55, .64)';

const LAND = { uSoil: { value: new Color('#cdbdae') }, uPark: { value: new Color('#7f8b5f') }, uWild: { value: new Color('#566b4a') }, uRoad: { value: new Color('#868288') }, uLine: { value: new Color('#fbf7f0') }, uCliff: { value: new Color('#a58f7f') } };
/** The land, with its roads and parks painted on and the water cut out of it. */
export const groundMaterial = ({ picture, side, close, patch }: Ground) => {
  const material = new MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { ...LAND, uPicture: picture, uSide: side, uClose: close, uPatch: patch, uNight: world.night, uWindow: world.window });
    withPlace(shader, '\n    vMap = position.xz / uSide * .5 + .5;');
    shader.vertexShader = `uniform float uSide;varying vec2 vMap;\n${shader.vertexShader}`;
    shader.fragmentShader = `uniform sampler2D uPicture;uniform sampler2D uClose;uniform vec4 uPatch;uniform vec3 uSoil;uniform vec3 uPark;uniform vec3 uWild;uniform vec3 uRoad;uniform vec3 uLine;uniform vec3 uCliff;uniform vec3 uWindow;uniform float uNight;
      varying vec2 vMap;varying vec3 vWorld;varying vec3 vFacing;\n${GRAIN}\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 near = (vMap - uPatch.xy) / uPatch.z + .5;
      vec2 fromEdge = abs(near - .5);
      vec3 paint = mix(texture2D(uPicture, vMap).rgb, texture2D(uClose, near).rgb, uPatch.w * (1. - smoothstep(.45, .49, max(fromEdge.x, fromEdge.y))));
      if (paint.b > .5) discard;
      float isPark = smoothstep(.42, .8, paint.g);
      float isRoad = smoothstep(.1, .62, paint.r);
      float broad = grain(vWorld * 1.3); float fine = grain(vWorld * 13.);
      vec3 soil = uSoil * (.88 + .24 * broad) * (.94 + .12 * fine);
      // Steep ground is bare rock, or scrub.
      float steep = smoothstep(.95, .74, normalize(vFacing).y);
      soil = mix(soil, mix(uCliff, uWild, smoothstep(.4, .6, broad)) * (.76 + .46 * fine), steep * .75);
      vec3 grass = mix(uPark, uWild, smoothstep(.38, .72, broad) * .8) * (.74 + .5 * fine);
      soil *= 1. - .26 * smoothstep(.0, .24, paint.g) * (1. - isPark);
      vec3 tone = mix(soil, grass, isPark);
      tone = mix(tone, uRoad * (.93 + .14 * fine) * (1. - .26 * smoothstep(.95, .99, paint.r)), isRoad);
      tone = mix(tone, uLine, smoothstep(.14, .27, paint.b) * isRoad * .8);
      diffuseColor.rgb = diffuse * tone * mix(vec3(1.), ${NIGHT_TONE}, uNight);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float rough = (1. - isRoad) * (.25 + .75 * isPark) * (1. - fadeOf(vWorld.xz * 13.));
      normal = lean(normal, -vViewPosition, vMap, (vec2(noise3(vWorld * 26.), noise3(vWorld * 26. + 7.)) - .5) * 1.1 * rough);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float beads = mix(.12 + 1.5 * smoothstep(.5, .85, noise3(vWorld * 14.)), .42, fadeOf(vWorld.xz * 14.));
      totalEmissiveRadiance += uWindow * pow(isRoad * paint.r, 2.) * beads * uNight * .22;`)}`;
  };
  return material;
};

/** The real buildings come up out of the ground, the middle of town first. */
export const comeUp = (shader: Pick<Shader, 'uniforms' | 'vertexShader'>) => {
  Object.assign(shader.uniforms, { uRise: cityNow.rise, uHeart: cityNow.heart, uReach: cityNow.reach });
  shader.vertexShader = `attribute vec4 kind;uniform float uRise;uniform vec2 uHeart;uniform float uReach;\n${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float late = clamp(uRise * 2. - distance(position.xz, uHeart) / uReach, 0., 1.) - 1.;
    transformed.y -= (1. - (1. + 2.4 * late * late * late + 1.4 * late * late)) * kind.x * ${TALLEST.toFixed(1)};`)}`;
};
/** Ordinary buildings: walls, windows and roofs of their own, going by a number each one has. On the small boards they simply stand there. */
export const townMaterial = (comesUp: boolean) => {
  const material = new MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  material.customProgramCacheKey = () => `town ${comesUp}`;
  material.onBeforeCompile = (shader) => {
    if (comesUp) comeUp(shader);
    else shader.vertexShader = `attribute vec4 kind;\n${shader.vertexShader}`;
    Object.assign(shader.uniforms, { uNight: world.night, uWindow: world.window, uWalls: cityNow.walls, uRoofs: cityNow.roofs });
    shader.vertexShader = `varying vec3 vPlace;varying vec3 vFacing;varying vec4 vKind;\n${shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vPlace = position;
      vFacing = normal;
      vKind = kind;`)}`;
    shader.fragmentShader = `uniform float uNight;uniform vec3 uWindow;uniform vec3 uWalls[6];uniform vec3 uRoofs[4];varying vec3 vPlace;varying vec3 vFacing;varying vec4 vKind;\n${GRAIN}\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      float own = vKind.y; float tall = vKind.x * ${TALLEST.toFixed(1)};
      vec3 facing = normalize(vFacing);
      vec3 tone; float rough = .88; vec2 slope = vec2(0.); vec3 glow = vec3(0.); vec2 across = vec2(0.); float mirror = 1.;
      if (facing.y > .25) {
        if (facing.y > .985) {
          // The map often has a whole block as one building: its top is many roofs side by side, some pitched, some flat.
          float lie = (own - .5) * .24; mat2 turned = mat2(cos(lie), sin(lie), -sin(lie), cos(lie));
          across = turned * vPlace.xz;
          float big = 1. + smoothstep(.5, 1., tall) * 1.2;
          vec2 g = across / (vec2(.092, .076) * big); g.x += hash21(vec2(floor(g.y), own)) * .7;
          vec2 c = fract(g); float b = fadeOf(g); float chance = hash21(floor(g) + own * 31.);
          vec3 tiled = uRoofs[int(fract(chance * 7.7) * 3.99)] * (.8 + .5 * fract(chance * 23.));
          tiled = mix(tiled, vec3(.3, .16, .12), step(.88, fract(chance * 41.)) * .7);
          vec3 level = mix(vec3(.37, .345, .325), vec3(.52, .48, .44), fract(chance * 13.));
          float isTiled = step(chance, mix(.62, .0, smoothstep(.45, .8, tall)));
          float halfway = step(.5, c.y) * 2. - 1.;
          float gap = max(step(c.x, .07), step(c.y, .08));
          float box = step(.3, c.x) * step(c.x, .55) * step(.35, c.y) * step(c.y, .68) * step(.5, fract(chance * 5.));
          vec3 each = mix(level * (1. - .38 * box), tiled * (1. - .3 * step(abs(c.y - .5), .05)), isTiled) * (1. - .55 * gap);
          tone = mix(each, mix(level, tiled, .55) * .86, b);
          slope = vec2(0., halfway * isTiled * -.55) * (1. - b) * (1. - gap);
          rough = .8;
        } else {
          tone = uRoofs[int(own * 3.99)] * (.82 + .36 * fract(own * 17.3));
          across = vec2(dot(vPlace.xz, vec2(facing.z, -facing.x)), vPlace.y);
          float b = fadeOf(across / .012);
          tone *= mix(1. + .22 * sin(across.x / .012 * 6.2832), 1., b);
          rough = .6;
        }
      } else {
        // Towers of glass among the walls, more of them the taller they are.
        float isGlass = step(.42, fract(own * 5.7)) * smoothstep(.7, 1.3, tall);
        tone = mix(uWalls[int(own * 5.99)] * (.88 + .24 * fract(own * 7.3)), mix(vec3(.2, .3, .38), vec3(.36, .42, .46), fract(own * 3.1)), isGlass);
        across = vec2(dot(vPlace.xz, vec2(-facing.z, facing.x)), vPlace.y);
        vec2 grid = across / vec2(.055, .062); vec2 cell = fract(grid); float b = fadeOf(grid);
        float wide = step(.25, cell.x) * step(cell.x, .78); float high = step(.26, cell.y) * step(cell.y, .78);
        float look = fract(own * 13.7);
        float pane = isGlass > .5 ? step(.08, cell.x) * step(.12, cell.y) : look < .5 ? wide * high : look < .76 ? high * step(.07, cell.x) : wide * step(.1, cell.y);
        float chance = hash21(floor(grid) + floor(facing.xz * 3.));
        float isInside = step(.05, (1. - vKind.w) * tall);
        vec3 glass = mix(vec3(.1, .15, .2), vec3(.3, .4, .48), chance);
        tone = mix(tone, glass, mix(pane, .36, b) * isInside * mix(.72, .5, isGlass));
        slope = vec2(step(.2, cell.x) * step(cell.x, .27) - step(.76, cell.x) * step(cell.x, .83), step(.78, cell.y) * step(cell.y, .86) - step(.18, cell.y) * step(cell.y, .26)) * -.4 * (1. - b) * isInside;
        rough = mix(.86, .2, mix(pane, .4, b) * isInside * mix(.7, 1., isGlass)); mirror = 1. + isGlass * .7;
        glow = uWindow * mix(pane * step(.46, chance) * (.5 + .8 * chance), .26, b) * isInside * (.75 + .25 * vKind.z);
        // A cornice at the top, and dusk towards the street.
        tone *= 1. - .16 * step((1. - vKind.w) * tall, .016);
        tone *= .72 + .28 * smoothstep(0., .34, vKind.w * tall);
      }
      tone *= .92 + .16 * grain(vPlace * 11.);
      diffuseColor.rgb = diffuse * tone * mix(vec3(1.), ${NIGHT_TONE}, uNight);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = lean(normal, -vViewPosition, across, slope);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += glow * uNight * 1.15;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.indirectSpecular *= mirror;`)}`;
  };
  return material;
};
export const townShadow = () => {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  material.onBeforeCompile = comeUp;
  return material;
};

/** Rivers, lakes and the sea: ripples, depth, and what stands on the bank upside down in it. */
export const waterMaterial = () => {
  const material = new MeshStandardMaterial({ roughness: 0.12, metalness: 0, side: DoubleSide });
  const [shallow, deep] = [{ value: new Color('#5e8c8a') }, { value: new Color('#2f5f6c') }];
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uShallow: shallow, uDeep: deep, uTime: world.time, uNight: world.night, uMirror: cityNow.mirror, uMirrorSpot: cityNow.mirrorSpot, uMirrored: cityNow.mirrored });
    withPlace(shader, '\n    vMirror = uMirrorSpot * vec4(vWorld, 1.);');
    shader.vertexShader = `uniform mat4 uMirrorSpot;varying vec4 vMirror;\n${shader.vertexShader}`;
    shader.fragmentShader = `uniform vec3 uShallow;uniform vec3 uDeep;uniform float uTime;uniform float uNight;uniform sampler2D uMirror;uniform float uMirrored;varying vec4 vMirror;varying vec3 vWorld;varying vec3 vFacing;\n${GRAIN}\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 flow = vWorld.xz * 5.5; float beat = uTime * .32; float calm = 1. - smoothstep(.02, .3, max(fwidth(flow.x), fwidth(flow.y)));
      vec2 ripple = vec2(noise3(vec3(flow + vec2(beat, 0.), beat)), noise3(vec3(flow.yx + vec2(4., beat), beat + 5.))) - .5;
      ripple += (vec2(noise3(vec3(flow * 2.7 - beat, beat * 1.7)), noise3(vec3(flow.yx * 2.7 + beat, beat * 1.7 + 3.))) - .5) * .6;
      ripple *= calm;
      vec3 tone = mix(uShallow, uDeep, smoothstep(.25, .75, grain(vec3(vWorld.xz * .4, 1.))));
      diffuseColor.rgb = diffuse * tone * mix(vec3(1.), vec3(.34, .38, .46), uNight);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(mat3(viewMatrix) * normalize(vec3(ripple.x * .3, 1., ripple.y * .3)));`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      float graze = 1. - saturate(dot(normal, normalize(vViewPosition)));
      // What it mirrors is drawn out up and down, the way still water does it.
      vec2 spot = vMirror.xy / vMirror.w + ripple * vec2(.006, .02) * mix(1., .6, uNight);
      vec4 other = vec4(0.);
      for (int i = 0; i < 5; i++) other += texture2D(uMirror, clamp(spot + vec2(0., float(i) - 2.) * .0055, 0., 1.)) * .2;
      reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular * 2.4, other.rgb * (mix(.24, .55, uNight) + .7 * pow(graze, 2.)), other.a * uMirrored);
      // At night the water keeps the blue of the sky and catches a little of the city's light, also where nothing is mirrored.
      float glint = smoothstep(.66, .86, noise3(vec3(vWorld.x * 7., vWorld.z * 7., beat * 2.2))) * smoothstep(.45, .7, noise3(vec3(vWorld.xz * 1.3, 9.)));
      reflectedLight.indirectDiffuse += uNight * (vec3(.014, .04, .085) * (1. + ripple.x + ripple.y) * (.8 + .6 * graze) + vec3(.3, .17, .07) * glint * .45);`)}`;
  };
  return material;
};

/** The board's sides and the banks of the water: layers of earth, or quay walls near the top. */
export const earthMaterial = () => {
  const material = new MeshStandardMaterial({ roughness: 0.96, metalness: 0, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uNight: world.night });
    withPlace(shader);
    shader.fragmentShader = `uniform float uNight;varying vec3 vWorld;varying vec3 vFacing;\n${GRAIN}\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      float wave = noise3(vec3(vWorld.xz * .7, 3.)) * .3 + noise3(vec3(vWorld.xz * 3., 9.)) * .06;
      float layer = (vWorld.y + wave) * 4.6; float own = hash21(vec2(floor(layer), 4.));
      vec3 tone = mix(vec3(.43, .3, .245), vec3(.62, .48, .385), own);
      tone = mix(tone, vec3(.36, .25, .22), smoothstep(.86, 1., fract(layer)) * .6);
      tone *= .74 + .5 * grain(vWorld * vec3(9., 22., 9.));
      // Pebbles here and there.
      tone = mix(tone, vec3(.7, .62, .55), step(.8, noise3(vWorld * 15.)) * .55);
      diffuseColor.rgb = diffuse * tone * mix(vec3(1.), ${NIGHT_TONE}, uNight);`)}`;
  };
  return material;
};
/** Bridges, railways, posts. */
export const deckMaterial = () => {
  const material = new MeshStandardMaterial({ roughness: 0.85, metalness: 0, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uNight: world.night, uWindow: world.window });
    withPlace(shader);
    shader.fragmentShader = `uniform float uNight;uniform vec3 uWindow;varying vec3 vWorld;varying vec3 vFacing;\n${GRAIN}\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 tone = mix(vec3(.66, .61, .57), vec3(.42, .39, .41), step(.8, normalize(vFacing).y)) * (.84 + .32 * grain(vWorld * 16.));
      diffuseColor.rgb = diffuse * tone * mix(vec3(1.), ${NIGHT_TONE}, uNight);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += uWindow * step(.8, normalize(vFacing).y) * uNight * (.05 + .22 * smoothstep(.55, .85, noise3(vWorld * 14.)));`)}`;
  };
  return material;
};

/* ---------- Not there yet: ideas, and what a budget could grow to ---------- */

/** Between these heights only; everything else is folded away. */
export interface Slice { low: { value: number }; high: { value: number } }
const SLICE = 'float cut = clamp(position.y, uLow, uHigh);vec3 at = vec3(position.x, cut, position.z);';
/** Pink glass: clearest where it faces you, with a bright rim, so its shape can be read. Drawn over its own depth, or the far side would show through. */
export const ghostMaterials = ({ low, high }: Slice = { low: { value: -99 }, high: { value: 999 } }) => {
  const uniforms = { uLow: low, uHigh: high, uPink: world.pink, uSun: world.sun, uNight: world.night };
  const front = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float uLow;uniform float uHigh;varying vec3 vTo;varying vec3 vOut;varying float vUp;void main(){${SLICE}
      vec4 seen = modelViewMatrix * vec4(at, 1.);vTo = -seen.xyz;vOut = normalMatrix * normal;vUp = at.y;gl_Position = projectionMatrix * seen;}`,
    fragmentShader: `uniform float uLow;uniform vec3 uPink;uniform vec3 uSun;uniform float uNight;varying vec3 vTo;varying vec3 vOut;varying float vUp;void main(){
      if (vUp < uLow + .006) discard; // what is folded away at the foot
      vec3 out1 = normalize(vOut);
      float rim = pow(1. - abs(dot(normalize(vTo), out1)), 2.);
      float lit = .5 + .5 * dot(out1, uSun);
      float line = .8 + .2 * smoothstep(.1, .4, abs(fract(vUp * 9.) - .5));
      vec3 tone = mix(uPink * .55, mix(uPink, vec3(1., .62, .74), .62), smoothstep(.15, .95, lit)) + vec3(1., .7, .82) * rim * .3;
      gl_FragColor = vec4(tone * mix(1., .8, uNight), (.56 + .34 * rim) * line);}`,
  });
  const depth = new ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: `uniform float uLow;uniform float uHigh;void main(){${SLICE}
      vec4 seen = modelViewMatrix * vec4(at, 1.);gl_Position = projectionMatrix * seen;}`,
    fragmentShader: 'void main(){gl_FragColor = vec4(0.);}',
  });
  depth.colorWrite = false;
  // A hair further off, so that the glass itself is never hidden by it.
  Object.assign(depth, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
  return { front, depth };
};

/** The glowing ring on the ground round a building that is in the plan. `uv.x` runs from its inner edge outwards. */
export const ringMaterial = (on: { value: number }) => new ShaderMaterial({
  uniforms: { uOn: on, uPink: world.pink, uNight: world.night },
  transparent: true,
  depthWrite: false,
  vertexShader: 'varying float vOut;void main(){vOut=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform float uOn;uniform vec3 uPink;uniform float uNight;varying float vOut;void main(){
    float line = smoothstep(.05,.12,vOut) * (1. - smoothstep(.26,.34,vOut));
    float halo = (1. - vOut) * (1. - vOut) * .5;
    gl_FragColor = vec4(uPink * mix(1.05, 2., uNight), max(line, halo) * uOn);}`,
});

/* ---------- In the air ---------- */

/** Petals or leaves by day, fireflies by night, in a box of air round what is looked at. */
export const makeDrift = (count: number) => {
  const shape = new BufferGeometry();
  const places = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    places.set([(i * 0.618034) % 1, (i * 0.754878) % 1, (i * 0.569840) % 1], i * 3);
    seeds[i] = (i * 0.381966) % 1;
  }
  shape.setAttribute('position', new BufferAttribute(places, 3));
  shape.setAttribute('seed', new BufferAttribute(seeds, 1));
  const uniforms = { uTime: world.time, uNight: world.night, uMiddle: { value: new Vector3() }, uSpan: { value: 20 }, uDot: { value: 1 }, uTone: { value: new Color('#f59fba') } };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute float seed;uniform float uTime;uniform float uNight;uniform vec3 uMiddle;uniform float uSpan;uniform float uDot;varying float vShare;varying float vSeed;varying float vTurn;
      void main(){
        float t = uTime * mix(1., .35, uNight);
        vec3 p = position;
        p.x += t * .012 * (1. + seed) + .02 * sin(t * .7 + seed * 40.);
        p.y -= t * mix(.02 + .014 * seed, .004, uNight);
        p.z += t * .008 * (1. - seed) + .02 * cos(t * .6 + seed * 31.);
        p = fract(p) - .5;
        vec3 edge = smoothstep(.5, .36, abs(p));
        vShare = edge.x * edge.y * edge.z * mix(1., .5 + .5 * sin(uTime * (1. + seed) + seed * 50.), uNight);
        vSeed = seed; vTurn = uTime * (.6 + seed) + seed * 40.;
        vec3 at = uMiddle + p * uSpan * vec3(1., .42, 1.) + vec3(0., uSpan * .2, 0.);
        vec4 seen = modelViewMatrix * vec4(at, 1.);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = uDot * (.8 + 1.1 * seed) * uSpan / -seen.z * mix(1., .75, uNight);}`,
    fragmentShader: `uniform vec3 uTone;uniform float uNight;varying float vShare;varying float vSeed;varying float vTurn;
      void main(){
        vec2 at = gl_PointCoord - .5;
        float c = cos(vTurn); float s = sin(vTurn);
        vec2 petal = vec2(at.x * c - at.y * s, (at.x * s + at.y * c) * (1.7 + sin(vTurn * 1.3)));
        float shape = 1. - smoothstep(.3, .42, length(petal));
        float glow = pow(max(0., 1. - length(at) * 2.), 2.2);
        gl_FragColor = vec4(mix(uTone * (1.1 + .5 * vSeed), vec3(2.4, 1.7, .8), uNight), vShare * mix(shape * .85, glow, uNight));}`,
  });
  const points = new Points(shape, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  return { points, uniforms };
};
