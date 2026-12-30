import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Matrix4, MeshDepthMaterial, MeshStandardMaterial, Points, RGBADepthPacking, ShaderMaterial, Vector2, Vector3, Vector4,
  type Texture,
} from 'three';
import { TALLEST } from './land';
import { GRAIN, world } from './materials';
import { REGIONS, type Region } from './models/regions';
import { DETAIL } from './textures';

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
  /** Its bare earth, how much of that is sand, and its grass: in the shade, in the light, and at the tips. */
  soil: { value: new Color('#bfae9b') },
  sand: { value: 0 },
  grass: { value: [new Color('#34502a'), new Color('#6c8f42'), new Color('#b3bf6c')] },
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
  const [soil, sand, ...grass] = LANDS[region] ?? LANDS.other;
  cityNow.soil.value.set(soil);
  cityNow.sand.value = sand;
  cityNow.grass.value.forEach((colour, i) => colour.set(grass[i]));
};
type Look = [soil: string, sand: number, shade: string, light: string, tips: string];
/** The earth and the grass there. */
const LANDS: Partial<Record<Region, Look>> & { other: Look } = {
  other: ['#bfae9b', 0.1, '#47583a', '#748659', '#a9b080'],
  tropics: ['#bd9f82', 0.15, '#385a3b', '#5f8a56', '#a0b67a'],
  pacific: ['#c4ad90', 0.4, '#3b5c3d', '#658b59', '#a5b77d'],
  india: ['#c2a080', 0.25, '#50593a', '#828a58', '#b5ad7e'],
  desert: ['#d6bd92', 0.95, '#5f6044', '#908c64', '#bfb28a'],
  africa: ['#c99f76', 0.6, '#5e603e', '#928f5c', '#c0ae7e'],
  south: ['#ccb798', 0.3, '#535c3c', '#828a5c', '#b6b084'],
  latin: ['#c6a686', 0.3, '#435a39', '#6f8a58', '#abb47c'],
  snow: ['#b5aea6', 0.05, '#47594b', '#6d8568', '#a4ae93'],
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
/** Moonlight takes a little of the red out of everything, but leaves it light enough to see. */
const NIGHT_TONE = 'vec3(.84, .92, .88)';

const LAND = { uRoad: { value: new Color('#7d7a80') }, uPave: { value: new Color('#cfc4b6') }, uLine: { value: new Color('#fbf7f0') }, uCliff: { value: new Color('#a38c7a') } };
/** The land, with its roads and parks painted on and the water cut out of it. */
export const groundMaterial = ({ picture, side, close, patch }: Ground) => {
  const material = new MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { ...LAND, uSoil: cityNow.soil, uSand: cityNow.sand, uGrass: cityNow.grass, uDetail: world.detail, uPicture: picture, uSide: side, uClose: close, uPatch: patch, uNight: world.night, uWindow: world.window });
    withPlace(shader, '\n    vMap = position.xz / uSide * .5 + .5;');
    shader.vertexShader = `uniform float uSide;varying vec2 vMap;\n${shader.vertexShader}`;
    shader.fragmentShader = `uniform float uSide;uniform sampler2D uPicture;uniform sampler2D uClose;uniform vec4 uPatch;uniform vec3 uSoil;uniform float uSand;uniform vec3 uGrass[3];uniform vec3 uPave;uniform vec3 uRoad;uniform vec3 uLine;uniform vec3 uCliff;uniform vec3 uWindow;uniform float uNight;
      varying vec2 vMap;varying vec3 vWorld;varying vec3 vFacing;\n${GRAIN}\n${DETAIL}\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 near = (vMap - uPatch.xy) / uPatch.z + .5;
      vec2 fromEdge = abs(near - .5);
      vec3 paint = mix(texture2D(uPicture, vMap).rgb, texture2D(uClose, near).rgb, uPatch.w * (1. - smoothstep(.45, .49, max(fromEdge.x, fromEdge.y))));
      if (paint.b > .5) discard;
      vec3 upward = normalize(vFacing);
      vec2 at = vWorld.xz; vec2 turned = mat2(.8, .6, -.6, .8) * at;
      vec4 lumps = detail(turned * .37, SOIL); vec4 blades = detail(at * 1.25, GRASS); vec4 blades2 = detail(turned * .57, GRASS);
      // Grass does not end in a ruled line: its edge is as uneven as it is.
      vec2 stray = (vec2(blades.z, blades2.z) - .5) * .05 + (lumps.xy - .5) * .05;
      float lawn = mix(texture2D(uPicture, vMap + stray / uSide * .5).g, texture2D(uClose, near + stray / uSide * .5 / uPatch.z).g, uPatch.w * (1. - smoothstep(.45, .49, max(fromEdge.x, fromEdge.y))));
      float isPark = smoothstep(.42, .8, lawn);
      float isRoad = smoothstep(.34, .6, paint.r);
      float isPaved = smoothstep(.07, .17, paint.r) * (1. - isRoad);
      float broad = noise3(vec3(at * .5, 2.)) * .6 + noise3(vec3(at * 2.1, 5.)) * .4;
      vec4 trees = detail(turned * .62, WOODS);
      vec4 earth = detail(at * 1.05, SOIL); vec4 dunes = detail(turned * .9, SAND); vec4 slabs = detail(at * 1.9, PAVING); vec4 tar = detail(at * 1.7, ASPHALT);
      vec4 stone = beside(vWorld, upward, .8, ROCK);
      float steep = smoothstep(.93, .72, upward.y);
      // Grass: dark between the blades, light at their tips, dry in some places, with a few flowers. Mown lawns, and thickets where it grows wild.
      float light = blades.z * .62 + blades2.z * .4 + (lumps.z - .5) * .35 + (broad - .5) * .5 + .02;
      vec3 grass = mix(mix(uGrass[0], uGrass[1], smoothstep(.12, .52, light)), uGrass[2], smoothstep(.48, .9, light) * .9);
      grass = mix(grass, grass * vec3(1.22, 1.06, .72), smoothstep(.55, .8, broad) * .6 * blades.a);
      float isWild = smoothstep(.47, .6, broad + steep * .35 + (lumps.z - .5) * .3);
      vec3 thicket = mix(uGrass[0] * .62, uGrass[1] * mix(vec3(.82, .92, .8), vec3(1.08, 1., .66), trees.a), smoothstep(.12, .85, trees.z));
      grass = mix(grass, thicket, isWild);
      vec3 petal = mix(vec3(1., .93, .84), mix(vec3(1., .74, .2), vec3(.95, .4, .6), step(.5, fract(broad * 13.))), step(.35, fract(broad * 7.)));
      grass = mix(grass, petal, smoothstep(.9, .97, blades.a) * (1. - isWild));
      // Bare earth with pebbles, tufts of grass here and there, sand by the water and in dry places; paved close to buildings.
      vec3 soil = uSoil * mix(vec3(.6, .56, .53), vec3(1.16, 1.13, 1.1), smoothstep(.16, .86, earth.z)) * (.86 + .28 * broad);
      soil = mix(soil, uSoil * vec3(1.1, 1.05, .96) * (.62 + .72 * dunes.z), clamp(uSand + smoothstep(.62, .9, broad) * .2, 0., 1.));
      float tuft = smoothstep(.5, .74, broad * .7 + lumps.z * .3 + (blades.z - .4) * .3) * (1. - uSand * .7) * .75;
      soil = mix(soil, grass * vec3(1.06, 1., .9), tuft);
      float isYard = smoothstep(.0, .22, paint.g) * (1. - isPark);
      soil = mix(soil, uPave * (.5 + .78 * slabs.z), isYard * .85) * (1. - .2 * isYard);
      // Steep ground is bare rock with moss on it.
      vec3 cliff = uCliff * (.42 + 1.12 * stone.z); cliff = mix(cliff, uGrass[1] * (.45 + .8 * stone.z), stone.a * .8);
      soil = mix(soil, cliff, steep * .85); grass = mix(grass, cliff, steep * smoothstep(.45, .62, broad) * .7);
      // By moonlight bare ground sinks back, so that parks, water and lit roads stand out.
      soil *= mix(vec3(1.), vec3(.66, .7, .78), uNight);
      vec3 tone = mix(soil, grass, isPark);
      tone = mix(tone, uPave * (.62 + .66 * slabs.z), isPaved);
      tone = mix(tone, uRoad * (.6 + .8 * tar.z) * (1. - .26 * smoothstep(.95, .99, paint.r)), isRoad);
      float isLine = smoothstep(.14, .27, paint.b) * isRoad;
      tone = mix(tone, uLine * (.78 + .3 * tar.z), isLine * .86);
      // How it leans up close.
      vec2 relief = mix(mix(leaning(earth), leaning(slabs), isYard) * .8, mix(leaning(blades) * 1.05, leaning(trees) * 1.5, isWild), isPark);
      relief = mix(relief, leaning(tar) * .3, isRoad); relief = mix(relief, leaning(slabs) * .6, isPaved);
      relief = mix(relief, leaning(stone), steep * (1. - isRoad));
      diffuseColor.rgb = diffuse * tone * mix(vec3(1.), ${NIGHT_TONE}, uNight);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.96, .62 + .3 * tar.z, isRoad);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(normal + mat3(viewMatrix) * vec3(relief.x, 0., relief.y) * .75);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // At night street lamps light the roads, the larger ones more, and a little of what lies along them.
      float beads = .62 + .5 * smoothstep(.4, .8, noise3(vec3(at * 3.2, 7.)));
      totalEmissiveRadiance += uWindow * tone * uNight * (isRoad * (.62 + .85 * smoothstep(.75, .9, paint.r)) * beads + (isPaved + isYard * .5) * .4 + isLine * .5);`)}`;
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
    Object.assign(shader.uniforms, { uNight: world.night, uWindow: world.window, uWalls: cityNow.walls, uRoofs: cityNow.roofs, uDetail: world.detail });
    shader.vertexShader = `varying vec3 vPlace;varying vec3 vFacing;varying vec4 vKind;\n${shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vPlace = position;
      vFacing = normal;
      vKind = kind;`)}`;
    shader.fragmentShader = `uniform float uNight;uniform vec3 uWindow;uniform vec3 uWalls[6];uniform vec3 uRoofs[4];varying vec3 vPlace;varying vec3 vFacing;varying vec4 vKind;\n${GRAIN}\n${DETAIL}\n${shader.fragmentShader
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
      // Plaster, render and roofing felt, weathered.
      vec4 worn = detail(facing.y > .25 ? vPlace.xz * 1.6 : across * vec2(1.3, 1.1) + own, CONCRETE);
      tone *= .72 + .54 * worn.z;
      slope += leaning(worn) * .22;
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

/** Rivers, lakes and the sea: waves, shallows, foam along the bank, and what stands there upside down in it. */
export const waterMaterial = () => {
  const material = new MeshStandardMaterial({ roughness: 0.12, metalness: 0, side: DoubleSide });
  const [shallow, deep] = [{ value: new Color('#69a19a') }, { value: new Color('#2a5f70') }];
  const { ground } = cityNow;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uShallow: shallow, uDeep: deep, uTime: world.time, uNight: world.night, uDetail: world.detail, uPicture: ground.picture, uSide: ground.side, uMirror: cityNow.mirror, uMirrorSpot: cityNow.mirrorSpot, uMirrored: cityNow.mirrored });
    withPlace(shader, '\n    vMirror = uMirrorSpot * vec4(vWorld, 1.);');
    shader.vertexShader = `uniform mat4 uMirrorSpot;varying vec4 vMirror;\n${shader.vertexShader}`;
    shader.fragmentShader = `uniform vec3 uShallow;uniform vec3 uDeep;uniform float uTime;uniform float uNight;uniform float uSide;uniform sampler2D uPicture;uniform sampler2D uMirror;uniform float uMirrored;varying vec4 vMirror;varying vec3 vWorld;varying vec3 vFacing;\n${GRAIN}\n${DETAIL}\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 at = vWorld.xz; float beat = uTime * .02;
      vec4 one = detail(at * .55 + vec2(beat, beat * .4), RIPPLE); vec4 two = detail(at.yx * 1.37 + vec2(-beat * 1.3, beat), RIPPLE); vec4 swell = detail(at * .13 - beat * .3, RIPPLE);
      vec2 ripple = leaning(one) * .5 + leaning(two).yx * .4 + leaning(swell) * .35;
      // The picture of the land, blurred, says how far off the bank is.
      vec2 spotOn = at / uSide * .5 + .5; float isBoard = step(max(abs(spotOn.x - .5), abs(spotOn.y - .5)), .5);
      float open = mix(1., smoothstep(.5, .99, textureLod(uPicture, spotOn, 4.5).b), isBoard);
      float bank = mix(1., smoothstep(.5, .95, textureLod(uPicture, spotOn, 2.6).b), isBoard);
      vec3 tone = mix(uShallow * 1.12, uDeep, clamp(open * .85 + (swell.z - .5) * .4, 0., 1.)) * (.84 + .3 * one.z);
      float foam = (1. - bank) * smoothstep(.42, .7, one.z * .6 + two.z * .5 + .12 * sin(uTime * .8 + at.x * 5. + at.y * 4.));
      foam = max(foam * .7, smoothstep(.86, 1., one.z * .62 + two.z * .5) * .32 * (1. - fadeOf(at * 9.)));
      tone = mix(tone, vec3(.86, .92, .92), foam);
      diffuseColor.rgb = diffuse * tone * mix(vec3(1.), vec3(.3, .42, .5), uNight);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .1 + .6 * foam;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(mat3(viewMatrix) * normalize(vec3(ripple.x * .34, 1., ripple.y * .34)));`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      float graze = 1. - saturate(dot(normal, normalize(vViewPosition)));
      // What it mirrors is drawn out up and down, the way still water does it.
      vec2 spot = vMirror.xy / vMirror.w + ripple * vec2(.007, .022) * mix(1., .7, uNight);
      vec4 other = vec4(0.);
      for (int i = 0; i < 5; i++) other += texture2D(uMirror, clamp(spot + vec2(0., float(i) - 2.) * .0055, 0., 1.)) * .2;
      reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular * 2.4, other.rgb * (mix(.24, .55, uNight) + .7 * pow(graze, 2.)), other.a * uMirrored);
      // At night the water keeps the blue of the sky, and the moon and the city glitter on its waves.
      float glint = smoothstep(.62, .92, one.z * .55 + two.z * .55);
      reflectedLight.indirectDiffuse += uNight * (vec3(.01, .032, .052) * (.8 + .7 * graze) + (vec3(.1, .14, .19) + vec3(.34, .18, .05) * (1. - open)) * glint * .36);`)}`;
  };
  return material;
};

/** The board's sides and the banks of the water: layers of earth with stones in them, damp at the foot. */
export const earthMaterial = () => {
  const material = new MeshStandardMaterial({ roughness: 0.96, metalness: 0, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uNight: world.night, uDetail: world.detail });
    withPlace(shader);
    shader.fragmentShader = `uniform float uNight;varying vec3 vWorld;varying vec3 vFacing;\n${GRAIN}\n${DETAIL}\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      float wave = noise3(vec3(vWorld.xz * .7, 3.)) * .3 + noise3(vec3(vWorld.xz * 3., 9.)) * .06;
      float layer = (vWorld.y + wave) * 4.6; float own = hash21(vec2(floor(layer), 4.));
      vec3 facing = normalize(vFacing);
      vec4 stone = beside(vWorld, facing, .7, ROCK); vec4 grit = beside(vWorld, facing, 1.3, SOIL);
      vec3 tone = mix(vec3(.43, .3, .245), vec3(.64, .5, .4), own);
      tone = mix(tone, vec3(.36, .25, .22), smoothstep(.86, 1., fract(layer)) * .6);
      tone *= .3 + .9 * mix(stone.z, grit.z, step(.5, own)) + .28 * grit.z;
      tone = mix(tone, vec3(.72, .64, .57) * (.5 + .7 * grit.z), grit.a * .55);
      tone = mix(tone, vec3(.4, .46, .26) * (.5 + stone.z), stone.a * .5 * smoothstep(-.6, .3, vWorld.y));
      vec2 relief = mix(leaning(stone), leaning(grit), step(.5, own));
      diffuseColor.rgb = diffuse * tone * mix(vec3(1.), ${NIGHT_TONE}, uNight);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(normal + mat3(viewMatrix) * (abs(facing.x) > abs(facing.z) ? vec3(0., relief.y, relief.x) : vec3(relief.x, relief.y, 0.)) * .6);`)}`;
  };
  return material;
};
/**
 * Bridges, ramps, tunnel mouths and railways. `way` says how far across and
 * along a spot is, what it is, and for a road its kind and half its width in
 * one number.
 */
export const deckMaterial = () => {
  const material = new MeshStandardMaterial({ roughness: 0.85, metalness: 0, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uNight: world.night, uWindow: world.window, uDetail: world.detail, uRoad: LAND.uRoad, uLine: LAND.uLine, uGrass: cityNow.grass });
    withPlace(shader, '\n    vWay = way;');
    shader.vertexShader = `attribute vec4 way;varying vec4 vWay;\n${shader.vertexShader}`;
    shader.fragmentShader = `uniform float uNight;uniform vec3 uWindow;uniform vec3 uRoad;uniform vec3 uLine;uniform vec3 uGrass[3];varying vec3 vWorld;varying vec3 vFacing;varying vec4 vWay;\n${GRAIN}\n${DETAIL}
      // A painted line, as wide as it is or as much of it as a dot can show.
      float line(float off, float wide){float dot1 = fwidth(off) + 1e-5; return (1. - smoothstep(wide * .5, wide * .5 + dot1, abs(off))) * min(1., wide / dot1 * 1.4);}
      float dash(float along, float on, float gap){float whole = on + gap; float blur = clamp(fwidth(along) / whole * 1.6 - .3, 0., 1.); return mix(step(fract(along / whole), on / whole), on / whole, blur);}
      ${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      float stuff = floor(vWay.z + .5); vec3 facing = normalize(vFacing);
      vec3 tone; vec3 glow = vec3(0.); float rough = .88; vec2 relief = vec2(0.);
      if (stuff < .5) { // the road, with the same lines as on the ground
        vec4 tar = detail(vWorld.xz * 1.7, ASPHALT); tone = uRoad * (.6 + .8 * tar.z); rough = .62 + .3 * tar.z; relief = leaning(tar) * .3;
        float mark = 0.;
        if (vWay.w >= 0.) {
          float kind = floor(vWay.w); float wide = fract(vWay.w); float x = vWay.x; float y = vWay.y; float thin = .0075;
          if (kind < .5) mark = max(line(x, thin * 1.5), max(line(abs(x) - .5 * wide, thin) * dash(y, .07, .07), line(abs(x) - .88 * wide, thin * .8)));
          else if (kind < 1.5) mark = max(line(abs(x) - .05 * wide - .002, thin * .8), line(abs(x) - .9 * wide, thin * .7));
          else if (kind < 2.5) mark = line(x, thin) * dash(y, .075, .055);
          else if (kind < 3.5) mark = line(x, thin * .8) * dash(y, .05, .055);
        }
        tone = mix(tone, uLine * (.78 + .3 * tar.z), mark * .86);
        glow = uWindow * tone * (.95 + .5 * mark) * (.62 + .5 * smoothstep(.4, .8, noise3(vec3(vWorld.xz * 3.2, 7.))));
      } else if (stuff < 1.5) { // concrete
        vec4 slab = facing.y > .7 || facing.y < -.7 ? detail(vWorld.xz * 1.4, CONCRETE) : beside(vWorld, facing, 1.4, CONCRETE);
        tone = vec3(.68, .64, .6) * (.5 + .92 * slab.z); relief = leaning(slab) * .4;
        // Rain leaves streaks below the edge.
        tone *= .9 + .16 * noise3(vec3(vWorld.x * 22., vWorld.y * 2., vWorld.z * 22.));
        glow = uWindow * tone * .1;
      } else if (stuff < 2.5) { // the inside of a tunnel, lit by its lamps at night
        tone = vec3(.035, .03, .035); glow = uWindow * .1;
      } else if (stuff > 3.5) { // turf over a tunnel, the same as on the ground
        vec4 blades = detail(vWorld.xz * 1.15, GRASS); vec4 finer = detail(vWorld.zx * 2.7, GRASS); float light = blades.z * .62 + finer.z * .38;
        tone = mix(mix(uGrass[0], uGrass[1], smoothstep(.12, .52, light)), uGrass[2], smoothstep(.48, .9, light) * .9); relief = leaning(blades) * .5; rough = .95;
        facing = vec3(0., 1., 0.);
      } else { // a railway: ballast, sleepers and two rails
        vec4 stones = detail(vWorld.xz * 2.6, GRAVEL); tone = vec3(.5, .46, .43) * (.45 + .95 * stones.z); relief = leaning(stones) * .7;
        float x = vWay.x; float blur = clamp(fwidth(vWay.y) / .024 * 1.4 - .3, 0., 1.);
        float sleeper = mix(step(fract(vWay.y / .024), .42), .42, blur) * step(abs(x), .6);
        tone = mix(tone, vec3(.33, .26, .22), sleeper * .85);
        float rail = max(line(x - .36, .1), line(x + .36, .1)); tone = mix(tone, vec3(.72, .72, .75), rail); rough = mix(rough, .3, rail);
        glow = uWindow * tone * .22;
      }
      diffuseColor.rgb = diffuse * tone * mix(vec3(1.), ${NIGHT_TONE}, uNight);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(normal + mat3(viewMatrix) * (facing.y > .7 ? vec3(relief.x, 0., relief.y) : vec3(relief.x, relief.y, 0.)) * .7);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += glow * uNight;`)}`;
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
