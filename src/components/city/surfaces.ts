import { bounced } from './bounce';
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Matrix4, MeshStandardMaterial, Points, ShaderMaterial, Vector2, Vector3, Vector4,
  type Texture,
} from 'three';
import { DUSK, GRAIN, world } from './materials';
import type { Region } from './models/regions';
import { TWO_LANES } from './streets';
import { DETAIL } from './textures';
import type { TownLook } from './townLooks';
import { WIND, WIND_WAY } from './wind';

/** What the land, the water and the ordinary buildings are made of. The landmarks' own materials are in materials.ts. */

/** What the land's shader needs to know. */
export interface Ground {
  picture: { value: Texture | null };
  side: { value: number };
  /** A sharper picture of the patch that is looked at: its middle, its width, and whether it is there. */
  close: { value: Texture | null };
  patch: { value: Vector4 };
}
export type Shader = { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string };

/** What the shaders need to know of the city on show. */
export const cityNow = {
  ground: { picture: { value: null }, side: { value: 20 }, close: { value: null }, patch: { value: new Vector4(0.5, 0.5, 1, 0) } } as Ground,
  rise: { value: 1 },
  heart: { value: new Vector2() },
  reach: { value: 30 },
  walls: { value: Array.from({ length: 8 }, () => new Color('#efe7da')) },
  roofs: { value: Array.from({ length: 6 }, () => new Color('#8a7f78')) },
  /** Shutters by the windows, timber fronts, lit signs over the shops, and balconies. */
  habits: { value: new Vector4() },
  /** How many houses are of brick and how many of small tiles, and what colour that brick is. */
  brick: { value: new Vector2() },
  brickTone: { value: new Color('#a3614c') },
  /** Its bare earth, how much of that is sand, and its grass: in the shade, in the light, and at the tips. */
  soil: { value: new Color('#bfae9b') },
  sand: { value: 0 },
  grass: { value: [new Color('#34502a'), new Color('#6c8f42'), new Color('#b3bf6c')] },
  /** The picture the water reflects, how to find a spot in it, and how much of it there is. */
  mirror: { value: null as Texture | null },
  /** Where people live, from 0 to 1, and how much of the ground is built on. */
  cover: { value: null as Texture | null },
  /** How much of the open country is fields, how wet those are, and their colours. */
  fields: { value: new Vector2(0.8, 0) },
  crops: { value: Array.from({ length: 5 }, () => new Color('#8fa75a')) },
  mirrorSpot: { value: new Matrix4() },
  mirrored: { value: 0 },
  /** What the boats do to the water, as the camera sees it: which way it leans and where it foams. */
  wake: { value: null as Texture | null },
  /** One dot of the picture; and 1 while there are boats. */
  wakeDot: { value: new Vector3(1, 1, 0) },
};

/** Paints ordinary buildings the way they are in that part of the world. */
export const wearRegion = (region: Region, country: string | undefined, { walls, roofs, signs, slabs, shutters = 0, timber = 0, brick = [0, 0], brickTone = '#a3614c' }: TownLook) => {
  cityNow.walls.value.forEach((colour, i) => colour.set(walls[i % walls.length]));
  cityNow.roofs.value.forEach((colour, i) => colour.set(roofs[i % roofs.length]));
  cityNow.habits.value.set(shutters, timber, signs ? 1 : 0.35, slabs ? 1 : 0.6);
  cityNow.brick.value.set(...brick);
  cityNow.brickTone.value.set(brickTone);
  const [soil, sand, ...grass] = LANDS[region] ?? LANDS.other;
  cityNow.soil.value.set(soil);
  cityNow.sand.value = sand;
  cityNow.grass.value.forEach((colour, i) => colour.set(grass[i]));
  const { share, wet, crops } = FIELDS[region] ?? FIELDS.other;
  // Nobody farms where the whole country is a city: what is open there is grass.
  cityNow.fields.value.set(country && /^(SG|HK|MO|MC)$/.test(country) ? 0 : share, wet);
  cityNow.crops.value.forEach((colour, i) => colour.set(crops[i % crops.length]));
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
/** What grows in the country round the town: how much of it is fields, how many of those stand under water, and their colours. */
const FIELDS: Partial<Record<Region, { share: number; wet: number; crops: string[] }>> & { other: { share: number; wet: number; crops: string[] } } = {
  other: { share: 0.9, wet: 0, crops: ['#788b56', '#b2a36a', '#5b7048', '#989863', '#796350'] },
  japan: { share: 0.92, wet: 0.5, crops: ['#799056', '#92a261', '#5a734a', '#afa569', '#6d5e4d'] },
  china: { share: 0.92, wet: 0.35, crops: ['#798f56', '#b1a56a', '#5b724a', '#97a162', '#7a6653'] },
  korea: { share: 0.92, wet: 0.45, crops: ['#798f56', '#a7a166', '#5c734b', '#909c62', '#746252'] },
  tropics: { share: 0.9, wet: 0.5, crops: ['#69874f', '#8ba25e', '#4f6d45', '#a3a565', '#79634c'] },
  india: { share: 0.88, wet: 0.2, crops: ['#808a56', '#b5a26d', '#65764c', '#a19663', '#836953'] },
  desert: { share: 0.25, wet: 0, crops: ['#848b60', '#b2a079', '#717a56', '#ac9b7b', '#a28f6f'] },
  africa: { share: 0.7, wet: 0, crops: ['#8d8c5b', '#af9b6b', '#737950', '#9e8e62', '#8e6d53'] },
  south: { share: 0.92, wet: 0, crops: ['#848c5f', '#b8a776', '#68734e', '#9e9668', '#8b725b'] },
  snow: { share: 0.6, wet: 0, crops: ['#768562', '#9a9871', '#5b6d53', '#89906b', '#6f6256'] },
};

/** Where a point is in the world, for patterns that don't care which piece they are on. */
const withPlace = (shader: Shader, before = '') => {
  shader.vertexShader = `varying vec3 vWorld;varying vec3 vFacing;\n${shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    vWorld = (modelMatrix * vec4(transformed, 1.)).xyz;
    vFacing = mat3(modelMatrix) * normal;${before}`)}`;
};
/** Moonlight takes a little of the red out of everything, but leaves it light enough to see. */
export const NIGHT_TONE = 'vec3(.84, .92, .88)';

const LAND = { uRoad: { value: new Color('#7d7a80') }, uPave: { value: new Color('#cfc4b6') }, uLine: { value: new Color('#fbf7f0') }, uCliff: { value: new Color('#a38c7a') } };
/** The land, with its roads and parks painted on and the water cut out of it. */
export const groundMaterial = ({ picture, side, close, patch }: Ground, cover: { value: Texture | null } = cityNow.cover) => {
  const material = new MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { ...LAND, uSoil: cityNow.soil, uSand: cityNow.sand, uGrass: cityNow.grass, uDetail: world.detail, uPicture: picture, uSide: side, uClose: close, uPatch: patch, uNight: world.night, uDusk: world.dusk, uWindow: world.window, uCover: cover, uFields: cityNow.fields, uCrops: cityNow.crops });
    withPlace(shader, '\n    vMap = position.xz / uSide * .5 + .5;');
    shader.vertexShader = `uniform float uSide;varying vec2 vMap;\n${shader.vertexShader}`;
    shader.fragmentShader = `uniform float uSide;uniform sampler2D uPicture;uniform sampler2D uClose;uniform vec4 uPatch;uniform vec3 uSoil;uniform float uSand;uniform vec3 uGrass[3];uniform vec3 uPave;uniform vec3 uRoad;uniform vec3 uLine;uniform vec3 uCliff;uniform vec3 uWindow;uniform sampler2D uCover;uniform vec2 uFields;uniform vec3 uCrops[5];uniform float uNight;
      varying vec2 vMap;varying vec3 vWorld;varying vec3 vFacing;\n${GRAIN}\n${DUSK}\n${DETAIL}\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 near = (vMap - uPatch.xy) / uPatch.z + .5;
      vec2 fromEdge = abs(near - .5);
      vec3 paint = mix(texture2D(uPicture, vMap).rgb, texture2D(uClose, near).rgb, uPatch.w * (1. - smoothstep(.45, .49, max(fromEdge.x, fromEdge.y))));
      if (paint.b > .5) discard;
      vec3 upward = normalize(vFacing);
      vec2 at = vWorld.xz; vec2 turned = mat2(.8, .6, -.6, .8) * at;
      // Up close everything has a finer grain of its own, the size of real slabs and blades.
      float close1 = smoothstep(15., 5., length(vViewPosition));
      vec4 lumps = detail(turned * .37, SOIL); vec4 blades = mix(detail(at * 1.25, GRASS), detail(turned * 5.3, GRASS), close1 * .72); vec4 blades2 = detail(turned * .57, GRASS);
      // Grass does not end in a ruled line: its edge is as uneven as it is.
      vec2 stray = (vec2(blades.z, blades2.z) - .5) * .05 + (lumps.xy - .5) * .05;
      float lawn = mix(texture2D(uPicture, vMap + stray / uSide * .5).g, texture2D(uClose, near + stray / uSide * .5 / uPatch.z).g, uPatch.w * (1. - smoothstep(.45, .49, max(fromEdge.x, fromEdge.y))));
      float isPark = smoothstep(.42, .8, lawn);
      float isRoad = smoothstep(.34, .6, paint.r);
      float isPaved = smoothstep(.07, .17, paint.r) * (1. - isRoad);
      float broad = noise3(vec3(at * .5, 2.)) * .6 + noise3(vec3(at * 2.1, 5.)) * .4;
      vec4 trees = detail(turned * .62, WOODS);
      vec4 earth = detail(at * 1.05, SOIL); vec4 dunes = detail(turned * .9, SAND); vec4 slabs = detail(at * 5.6, PAVING); vec4 tar = mix(detail(at * 1.7, ASPHALT), detail(at * 6.1, ASPHALT), close1 * .7);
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
      vec4 cover = texture2D(uCover, vMap); float inTown = smoothstep(.12, .5, cover.r + (broad - .5) * .16);
      // Between the houses: paved yards, and planted beds with a kerb round them. dressing.ts knows where they are, for its shrubs.
      float plot = noise3(vec3(at * 4.3, 11.)) * .8 + noise3(vec3(at * 9., 3.)) * .2;
      vec3 garden = mix(uGrass[0] * .7, uGrass[1] * mix(vec3(.8, .92, .78), vec3(1.08, 1.02, .74), trees.a), smoothstep(.1, .8, trees.z));
      garden = mix(grass * 1.02, garden, smoothstep(.5, .62, noise3(vec3(turned * 7., 21.))));
      vec3 yard = mix(uPave * vec3(.86, .87, .88), uGrass[2], .16) * (.44 + .7 * slabs.z);
      float bed = plot - mix(.36, .5, smoothstep(.3, .9, cover.r)); float isPlanted = smoothstep(0., .012, bed);
      vec3 between1 = mix(yard, garden, isPlanted);
      between1 = mix(between1, uPave * 1.08, smoothstep(.02, .008, abs(bed - .012)) * close1 * .75);
      // Close to the walls there is a path all round.
      between1 = mix(between1, yard * 1.04, isYard * mix(.75, .35, isPlanted));
      // The open country: fields with their rows of crops, hedges between them, some under water.
      float farm = 0.; vec3 field = grass; float pool = 0.; vec2 furrow = vec2(0.); float hedge = 0.;
      if (inTown < .99 && isPark < .99) {
        float whole = floor(noise3(vec3(at * .16, 31.)) * 7.); float lie = whole * .55; mat2 way = mat2(cos(lie), sin(lie), -sin(lie), cos(lie));
        vec2 q = way * at + (vec2(noise3(vec3(at * 1.7, 41.)), noise3(vec3(at * 1.7, 47.))) - .5) * .16;
        float row = floor(q.y / .34); q.x += hash21(vec2(row, whole)) * .6; float size = .42 + .5 * hash21(vec2(row, whole + 5.));
        vec2 id = vec2(floor(q.x / size), row) + whole * 17.; vec2 off = vec2(abs(fract(q.x / size) - .5) * size, abs(fract(q.y / .34) - .5) * .34);
        float rim = min(size * .5 - off.x, .17 - off.y);
        // Neighbours often grow the same.
        float mine = mix(hash21(id), clamp(noise3(vec3(id * .31, 9.)) * 1.5 - .25, 0., .999), .55);
        float along = mix(q.x, q.y, step(.5, fract(mine * 13.))); float rows = along / .013; float b = fadeOf(vec2(rows, 0.));
        float crest = .5 + .5 * sin(rows * 6.2832);
        vec3 crop = mix(uCrops[int(mine * 4.99)], mix(uGrass[1], uGrass[2], .35), .5) * (.9 + .2 * hash21(id + 3.));
        crop *= .8 + .4 * noise3(vec3(at * 3.1, 13.));
        field = crop * mix(.72 + .5 * crest, .97, b) * (.74 + .5 * mix(blades.z, earth.z, step(.8, mine)));
        pool = step(hash21(id + 8.), uFields.y) * step(mine, .8) * (1. - steep);
        field = mix(field, mix(vec3(.42, .53, .55), crop, .5 + .4 * crest * (1. - b)), pool * .7);
        hedge = smoothstep(.02, .008, rim + (trees.z - .5) * .02); field = mix(field, garden * .82, hedge); field = mix(field, uSoil * .9, smoothstep(.004, .0, abs(rim - .019)) * .5);
        // Where it is too steep to plough, grass and woods go on; and here and there a field is left to them.
        farm = (1. - smoothstep(.02, .07, 1. - upward.y)) * step(hash21(id + 5.), uFields.x) * smoothstep(.72, .6, broad);
        furrow = way[0] * cos(rows * 6.2832) * .5 * (1. - b) * (1. - hedge) * (1. - pool);
      }
      vec3 open = mix(mix(soil, grass, 1. - uSand * .85), field, farm * (1. - uSand * .5));
      // Banks and beaches stay bare.
      float shore = smoothstep(.02, .3, textureLod(uPicture, vMap, 3.6).b);
      open = mix(open, soil, shore * .85);
      soil = mix(open, mix(between1, soil, shore * .6), inTown);
      // Steep ground is bare rock with moss on it.
      vec3 cliff = uCliff * (.42 + 1.12 * stone.z); cliff = mix(cliff, uGrass[1] * (.45 + .8 * stone.z), stone.a * .8);
      soil = mix(soil, cliff, steep * .85); grass = mix(grass, cliff, steep * smoothstep(.45, .62, broad) * .7);
      // By moonlight bare ground sinks back, so that parks, water and lit roads stand out.
      soil *= mix(vec3(1.), vec3(.74, .78, .86), uNight);
      vec3 tone = mix(soil, grass, isPark);
      tone = mix(tone, uPave * (.62 + .66 * slabs.z), isPaved);
      tone = mix(tone, uRoad * (.6 + .8 * tar.z) * (1. - .26 * smoothstep(.95, .99, paint.r)), isRoad);
      float isLine = smoothstep(.14, .27, paint.b) * isRoad;
      tone = mix(tone, uLine * (.78 + .3 * tar.z), isLine * .86);
      // How it leans up close.
      vec2 relief = mix(mix(mix(leaning(blades), leaning(earth) * .8, uSand) + furrow * farm, mix(leaning(slabs) * .7, mix(leaning(blades), leaning(trees) * 1.3, .5), isPlanted), inTown), mix(leaning(blades) * 1.05, leaning(trees) * 1.5, isWild), isPark);
      relief = mix(relief, leaning(tar) * .3, isRoad); relief = mix(relief, leaning(slabs) * .6, isPaved);
      relief = mix(relief, leaning(stone), steep * (1. - isRoad));
      diffuseColor.rgb = diffuse * tone * mix(vec3(1.), ${NIGHT_TONE}, uNight);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.96, .24, pool * farm * (1. - inTown) * (1. - isPark) * (1. - hedge)), .62 + .3 * tar.z, isRoad);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(normal + mat3(viewMatrix) * vec3(relief.x, 0., relief.y) * .75);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // At night street lamps light the roads, the larger ones more, and a little of what lies along them.
      float beads = .62 + .5 * smoothstep(.4, .8, noise3(vec3(at * 3.2, 7.)));
      // From near by the lamps do it themselves, one pool of light each: see dressing.ts.
      float afar = mix(.13, 1., smoothstep(6., 21., length(vViewPosition)));
      totalEmissiveRadiance += uWindow * tone * lampAt(streetAt(at)) * afar * (isRoad * (.5 + .7 * smoothstep(.75, .9, paint.r)) * beads + (isPaved + isYard * .5) * .34 + isLine * .5);`)}`;
  };
  return bounced(material);
};

/** Rivers, lakes and the sea: waves, shallows, foam along the bank, and what stands there upside down in it. */
export const waterMaterial = () => {
  const material = new MeshStandardMaterial({ roughness: 0.12, metalness: 0, side: DoubleSide });
  const [shallow, deep] = [{ value: new Color('#69a19a') }, { value: new Color('#2a5f70') }];
  const { ground } = cityNow;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uShallow: shallow, uDeep: deep, uTime: world.time, uNight: world.night, uDetail: world.detail, uPicture: ground.picture, uSide: ground.side, uMirror: cityNow.mirror, uMirrorSpot: cityNow.mirrorSpot, uMirrored: cityNow.mirrored, uWake: cityNow.wake, uWakeDot: cityNow.wakeDot });
    withPlace(shader);
    shader.fragmentShader = `uniform vec3 uShallow;uniform vec3 uDeep;uniform float uTime;uniform float uNight;uniform float uSide;uniform sampler2D uPicture;uniform sampler2D uMirror;uniform float uMirrored;uniform sampler2D uWake;uniform vec3 uWakeDot;uniform mat4 uMirrorSpot;varying vec3 vWorld;varying vec3 vFacing;\n${GRAIN}\n${DETAIL}\n${WIND}\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      // Waves of two sizes run with the wind; what boats do comes on top.
      vec2 at = vWorld.xz; float beat = uTime * .02;
      vec4 one = detail(at * .55 - WIND * beat, RIPPLE); vec4 two = detail(at.yx * 1.37 - (WIND * beat * 1.6).yx + vec2(beat * .3, 0.), RIPPLE); vec4 swell = detail(at * .13 - WIND * beat * .4, RIPPLE);
      vec3 wake = texture2D(uWake, gl_FragCoord.xy * uWakeDot.xy).xyz * uWakeDot.z;
      vec2 ripple = (leaning(one) * .36 + leaning(two).yx * .26 + leaning(swell) * .2) * (.7 + .6 * gustAt(at)) + wake.xy * (.9 + 2.6 * detail(at * 1.1 - WIND * beat, RIPPLE).z);
      // The picture of the land, blurred, says how far off the bank is.
      vec2 spotOn = at / uSide * .5 + .5; float isBoard = step(max(abs(spotOn.x - .5), abs(spotOn.y - .5)), .5);
      // Red over blue is a ramp that leads under ground.
      if (isBoard > .5 && texture2D(uPicture, spotOn).r > .5) discard;
      float open = mix(1., smoothstep(.5, .99, textureLod(uPicture, spotOn, 4.5).b), isBoard);
      float bank = mix(1., smoothstep(.5, .95, textureLod(uPicture, spotOn, 2.6).b), isBoard);
      vec3 tone = mix(uShallow * 1.12, uDeep, clamp(open * .85 + (swell.z - .5) * .4, 0., 1.)) * (.84 + .3 * one.z);
      float brink = mix(0., 1. - smoothstep(.52, .86, textureLod(uPicture, spotOn, 1.2).b), isBoard);
      float foam = max(brink * .62, (1. - bank) * .2) * smoothstep(.42, .7, one.z * .6 + two.z * .5 + .12 * sin(uTime * .8 + at.x * 5. + at.y * 4.));
      foam = max(foam, smoothstep(.88, 1.04, one.z * .62 + two.z * .5) * .13 * gustAt(at) * (1. - fadeOf(at * 9.)));
      // Break the wake into patches of spray instead of one unbroken crest.
      vec4 spray = detail(at * 6.4 - WIND * beat * 2., RIPPLE);
      float churned = smoothstep(.16, .91, wake.z * (.2 + 1.45 * spray.z)) * .88;
      ripple += wake.z * leaning(spray) * .8;
      foam = max(foam, churned);
      tone = mix(tone, vec3(.86, .92, .92), foam);
      diffuseColor.rgb = diffuse * tone * mix(vec3(1.), vec3(.3, .42, .5), uNight);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .1 + .6 * foam;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(mat3(viewMatrix) * normalize(vec3(ripple.x * .34, 1., ripple.y * .34)));`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      float graze = 1. - saturate(dot(normal, normalize(vViewPosition)));
      // What it mirrors is drawn out up and down, the way still water does it, and thrown about by the waves as one looks at them.
      vec2 lean2 = vec2(dot(ripple, vec2(viewMatrix[0].x, viewMatrix[2].x)), dot(ripple, normalize(vec2(viewMatrix[0].z, viewMatrix[2].z) + 1e-5)));
      float near = clamp(11. / length(vViewPosition), .32, 1.5);
      // A river falls a little on its way, and the mirror is level: so one looks along the ray to what stands near, and not at the water itself.
      vec4 mirrored = uMirrorSpot * vec4(vWorld + reflect(normalize(vWorld - cameraPosition), vec3(0., 1., 0.)) * .45, 1.);
      vec2 spot = mirrored.xy / mirrored.w + lean2 * vec2(.014, .034) * near;
      float drawn = .0045 * near * (1. + 2.2 * min(1., length(wake.xy)));
      vec4 other = vec4(0.);
      for (int i = 0; i < 5; i++) other += texture2D(uMirror, clamp(spot + vec2(0., float(i) - 2.) * drawn, 0., 1.)) * .2;
      // The flatter one looks at it, the more of it is mirror and the less is water.
      float held = other.a * uMirrored * (1. - foam) * clamp(mix(.32, .5, uNight) + .75 * graze * graze, 0., .85);
      reflectedLight.directDiffuse *= 1. - held * .8; reflectedLight.indirectDiffuse *= 1. - held * .8;
      reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular * mix(2.4, 1.15, uNight), other.rgb * mix(.84, 1.05, uNight), held);
      // At night the water keeps the blue of the sky, and the moon and the city glitter on its waves.
      float glint = smoothstep(.62, .92, one.z * .55 + two.z * .55);
      reflectedLight.indirectDiffuse += uNight * churned * vec3(.13, .16, .2);
      reflectedLight.indirectDiffuse += uNight * (vec3(.01, .032, .052) * (.8 + .7 * graze) + (vec3(.1, .14, .19) + vec3(.34, .18, .05) * (1. - open)) * glint * .36);`)}`;
  };
  return material;
};

/** The board's sides and the banks of the water: layers of earth with stones in them, quays of cut stone, grass that runs down to the water, and the plinth under it all. */
export const earthMaterial = () => {
  const material = new MeshStandardMaterial({ roughness: 0.96, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uNight: world.night, uDetail: world.detail, uGrass: cityNow.grass, uPave: LAND.uPave });
    withPlace(shader, '\n    vMade = made;');
    shader.vertexShader = `attribute vec2 made;varying vec2 vMade;\n${shader.vertexShader}`;
    shader.fragmentShader = `uniform float uNight;uniform vec3 uGrass[3];uniform vec3 uPave;varying vec3 vWorld;varying vec3 vFacing;varying vec2 vMade;\n${GRAIN}\n${DETAIL}\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 facing = normalize(vFacing); vec3 tone; vec2 relief = vec2(0.); float rough = .96;
      float made = floor(vMade.x + .5);
      if (made < .5) { // earth
        float wave = noise3(vec3(vWorld.xz * .7, 3.)) * .3 + noise3(vec3(vWorld.xz * 3., 9.)) * .06;
        float layer = (vWorld.y + wave) * 7.; float own = hash21(vec2(floor(layer), 4.));
        vec4 stone = beside(vWorld, facing, .7, ROCK); vec4 grit = beside(vWorld, facing, 1.3, SOIL);
        tone = mix(vec3(.43, .3, .245), vec3(.64, .5, .4), own);
        tone = mix(tone, vec3(.36, .25, .22), smoothstep(.86, 1., fract(layer)) * .6);
        tone *= .3 + .9 * mix(stone.z, grit.z, step(.5, own)) + .28 * grit.z;
        tone = mix(tone, vec3(.72, .64, .57) * (.5 + .7 * grit.z), grit.a * .55);
        tone = mix(tone, vec3(.4, .46, .26) * (.5 + stone.z), stone.a * .5 * smoothstep(-.6, .3, vWorld.y));
        relief = mix(leaning(stone), leaning(grit), step(.5, own));
      } else if (made < 1.5) { // a quay: courses of cut stone, green where the water reaches
        vec2 on = vec2(dot(vWorld.xz, vec2(-facing.z, facing.x)), vWorld.y); vec2 block = vec2(on.x / .052, on.y / .021); block.x += .5 * mod(floor(block.y), 2.);
        vec2 gap = min(fract(block), 1. - fract(block)); float blur = fadeOf(block); vec4 slab = beside(vWorld, facing, 1.6, CONCRETE);
        tone = vec3(.66, .62, .57) * (.6 + .72 * slab.z) * mix(.86 + .28 * hash21(floor(block)), 1., blur);
        tone *= mix(mix(.55, 1., smoothstep(.02, .1, min(gap.x * 2.4, gap.y))), .93, blur); relief = leaning(slab) * .5; rough = .85;
      } else if (made < 2.5) { // grass on a bank, mud and stones at its foot
        vec4 blades = detail(vWorld.xz * 1.25, GRASS); vec4 grit = detail(vWorld.xz * 1.5, SOIL); float light = blades.z * .7 + noise3(vec3(vWorld.xz * 2.1, 5.)) * .4;
        tone = mix(mix(uGrass[0], uGrass[1], smoothstep(.12, .52, light)), uGrass[2], smoothstep(.48, .9, light) * .8);
        tone = mix(vec3(.5, .42, .33) * (.5 + .8 * grit.z), tone, smoothstep(.18, .5, vMade.y + (grit.z - .5) * .4)); relief = leaning(blades) * .8;
      } else if (made < 3.5) { // the water, cut through at the edge of the board
        tone = mix(vec3(.1, .25, .3), vec3(.19, .42, .45), vMade.y * vMade.y) * (.9 + .2 * noise3(vec3(vWorld.xz * 3., vWorld.y * 20.))); rough = .3;
      } else { // dressed stone
        vec4 slab = facing.y > .7 ? detail(vWorld.xz * 1.1, CONCRETE) : beside(vWorld, facing, 1.1, CONCRETE);
        tone = mix(uPave, vec3(.86, .82, .77), .6) * (.74 + .4 * slab.z); relief = leaning(slab) * .25; rough = .7;
      }
      diffuseColor.rgb = diffuse * tone * mix(vec3(1.), ${NIGHT_TONE}, uNight);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(normal + mat3(viewMatrix) * (facing.y > .6 ? vec3(relief.x, 0., relief.y) : abs(facing.x) > abs(facing.z) ? vec3(0., relief.y, relief.x) : vec3(relief.x, relief.y, 0.)) * .6);`)}`;
  };
  return bounced(material);
};
/**
 * Bridges, ramps, tunnels and railways. `way` says how far across and
 * along a spot is, what it is, and for a road its kind and half its width in
 * one number.
 */
export const deckMaterial = () => {
  const material = new MeshStandardMaterial({ roughness: 0.85, metalness: 0, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uNight: world.night, uDusk: world.dusk, uWindow: world.window, uDetail: world.detail, uRoad: LAND.uRoad, uLine: LAND.uLine });
    withPlace(shader, '\n    vWay = way;');
    shader.vertexShader = `attribute vec4 way;varying vec4 vWay;\n${shader.vertexShader}`;
    shader.fragmentShader = `uniform float uNight;uniform vec3 uWindow;uniform vec3 uRoad;uniform vec3 uLine;varying vec3 vWorld;varying vec3 vFacing;varying vec4 vWay;\n${GRAIN}\n${DUSK}\n${DETAIL}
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
          if (kind < .5) mark = max(line(x, thin * 1.5), max(line(abs(x) - .5 * wide, thin) * dash(y, .07, .07) * step(${TWO_LANES}, wide), line(abs(x) - .88 * wide, thin * .8)));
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
      totalEmissiveRadiance += glow * lampAt(streetAt(vWorld.xz)) * mix(.2, 1., max(smoothstep(6., 21., length(vViewPosition)), step(1.5, stuff) * step(stuff, 2.5)));`)}`;
  };
  return bounced(material);
};

/* ---------- Not there yet: ideas, and what a budget could grow to ---------- */

/** Between these heights only; everything else is folded away. */
export interface Slice { low: { value: number }; high: { value: number } }
const SLICE = 'float cut = clamp(position.y, uLow, uHigh);vec3 at = vec3(position.x, cut, position.z);';
/** Pink glass: clearest where it faces you, with a bright rim, so its shape can be read. Drawn over its own depth, or the far side would show through. */
/** `clear` is how far up from its foot it stays thin, so that what stands inside can be seen. */
export const ghostMaterials = ({ low, high }: Slice = { low: { value: -99 }, high: { value: 999 } }, clear = 0) => {
  const uniforms = { uClear: { value: clear }, uLow: low, uHigh: high, uPink: world.pink, uSun: world.sun, uNight: world.night };
  const front = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float uLow;uniform float uHigh;varying vec3 vTo;varying vec3 vOut;varying float vUp;void main(){${SLICE}
      vec4 seen = modelViewMatrix * vec4(at, 1.);vTo = -seen.xyz;vOut = normalMatrix * normal;vUp = at.y;gl_Position = projectionMatrix * seen;}`,
    fragmentShader: `uniform float uLow;uniform float uClear;uniform vec3 uPink;uniform vec3 uSun;uniform float uNight;varying vec3 vTo;varying vec3 vOut;varying float vUp;void main(){
      if (vUp < uLow + .006) discard; // what is folded away at the foot
      vec3 out1 = normalize(vOut);
      float rim = pow(1. - abs(dot(normalize(vTo), out1)), 2.);
      float lit = .5 + .5 * dot(out1, uSun);
      float line = .8 + .2 * smoothstep(.1, .4, abs(fract(vUp * 9.) - .5));
      vec3 tone = mix(uPink * .55, mix(uPink, vec3(1., .62, .74), .62), smoothstep(.15, .95, lit)) + vec3(1., .7, .82) * rim * .3;
      gl_FragColor = vec4(tone * mix(1., .8, uNight), (.56 + .34 * rim) * line * (uClear > 0. ? mix(.36, .9, smoothstep(uClear * .9, uClear * 1.5, vUp - uLow)) : 1.));}`,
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
        p.xz += vec2(${WIND_WAY.join(',')}) * t * .017 * (.7 + .6 * seed);
        p.x += .02 * sin(t * .7 + seed * 40.);
        p.y -= t * mix(.02 + .014 * seed, .004, uNight);
        p.z += .02 * cos(t * .6 + seed * 31.);
        p = fract(p) - .5;
        vec3 edge = smoothstep(.5, .36, abs(p));
        vShare = edge.x * edge.y * edge.z * mix(1., .5 + .5 * sin(uTime * (1. + seed) + seed * 50.), uNight);
        vSeed = seed; vTurn = uTime * (.6 + seed) + seed * 40.;
        vec3 at = uMiddle + p * uSpan * vec3(1., .42, 1.) + vec3(0., uSpan * .2, 0.);
        vec4 seen = modelViewMatrix * vec4(at, 1.);
        gl_Position = projectionMatrix * seen;
        // One that flies right past the camera is no larger than the others.
        gl_PointSize = uDot * (.8 + 1.1 * seed) * min(uSpan / -seen.z, 1.) * mix(1., .75, uNight);}`,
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
