import { bounced } from './bounce';
import { STOREY } from './townLooks';
import { MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking } from 'three';
import { DUSK, GRAIN, world } from './materials';
import { NIGHT_TONE, cityNow, type Shader } from './surfaces';
import { DETAIL } from './textures';
import { TALLEST } from './town';

/** What the ordinary buildings look like: homes, shops, flats, offices and halls, each with its own walls, windows and roof. */

/** The real buildings come up out of the ground, the middle of town first. */
export const comeUp = (shader: Pick<Shader, 'uniforms' | 'vertexShader'>) => {
  Object.assign(shader.uniforms, { uRise: cityNow.rise, uHeart: cityNow.heart, uReach: cityNow.reach });
  shader.vertexShader = `attribute vec4 kind;uniform float uRise;uniform vec2 uHeart;uniform float uReach;\n${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float late = clamp(uRise * 2. - distance(position.xz, uHeart) / uReach, 0., 1.) - 1.;
    transformed.y -= (1. - (1. + 2.4 * late * late * late + 1.4 * late * late)) * kind.x * ${TALLEST.toFixed(1)};`)}`;
};

/** Lit panes, frames and signs, in the terms of one storey and one bay. */
const FRONTS = `
// These lines are thin, and white next to dark: they fade early, or they flicker.
float softOf(vec2 g){return clamp((fwidth(g.x) + fwidth(g.y)) * 1.5 - .32, 0., 1.);}
struct Front { vec3 tone; vec3 glow; vec2 slope; float shine; };
float within(float at, float from, float to){return step(from, at) * step(at, to);}
// Each pane at its own moment, in some houses earlier than in others; from afar all of them together.
float litAt(float pane, float own, float b){return mix(lampAt(fract(pane * 7.13) * .65 + own * .35), uDusk, b);}
// The colours of signs and awnings, eight of them.
vec3 signTone(float pick){float k = floor(pick * 7.99);
  return k < 1. ? vec3(.62, .06, .05) : k < 2. ? vec3(.03, .16, .36) : k < 3. ? vec3(.8, .42, .05) : k < 4. ? vec3(.04, .3, .2) : k < 5. ? vec3(.82, .8, .74) : k < 6. ? vec3(.55, .05, .2) : k < 7. ? vec3(.03, .3, .36) : vec3(.86, .6, .1);}
vec3 paneTone(float chance, float high){return mix(vec3(.05, .08, .11), vec3(.2, .29, .36), chance) * (1.15 - .5 * high);}
// Sash windows with a frame, a sill, and in some places shutters; a door here and there.
Front homes(vec3 wall, vec3 trim, vec2 at, float own, float salt, vec4 habits){
  vec2 grid = at / vec2(.03 + .008 * fract(own * 5.1), .027); vec2 c = fract(grid); vec2 cell = floor(grid); float b = softOf(grid);
  float chance = hash21(cell + own * 91. + salt);
  float isGround = 1. - step(1., grid.y); float isDoor = isGround * step(.74, hash21(vec2(cell.x, own * 7. + salt)));
  float low = mix(.3, .02, isDoor);
  float pane = within(c.x, .29, .71) * within(c.y, low, .8);
  float frame = within(c.x, .23, .77) * within(c.y, low - .07, .87) - pane;
  float bar = pane * max(step(abs(c.x - .5), .035), step(abs(c.y - .56), .03));
  float shutter = habits.x * step(.35, fract(own * 9.7)) * (within(c.x, .06, .22) + within(c.x, .78, .94)) * within(c.y, .28, .82) * (1. - isDoor);
  // Timber fronts below, plaster above.
  float lattice = habits.y * isGround * step(.45, fract(own * 3.3)); float slats = .55 + .45 * step(.4, fract(at.x / .0042));
  wall = mix(wall, vec3(.2, .115, .07) * mix(slats, .8, softOf(at / .0042)), lattice);
  vec3 tone = mix(wall, vec3(.86, .83, .76), frame * (1. - lattice) * .85);
  tone = mix(tone, trim * .62, shutter);
  vec3 inner = mix(paneTone(chance, c.y), mix(vec3(.24, .1, .06), trim * .4, step(.5, chance)), isDoor);
  tone = mix(tone, mix(inner, vec3(.8, .78, .72), bar * (1. - isDoor)), pane);
  vec3 far = mix(wall, vec3(.2, .22, .25), .26);
  Front f; f.tone = mix(tone, far, b); f.shine = pane * (1. - isDoor) * (1. - b);
  f.slope = vec2(within(c.x, .23, .29) - within(c.x, .71, .77), within(c.y, .8, .87) - within(c.y, low - .07, low)) * -.5 * (1. - b);
  f.glow = uWindow * mix(pane * (1. - isDoor) * step(.5, chance) * (.55 + .8 * chance), .15, b) * litAt(chance, own, b);
  return f;
}
// Balconies in rows: a parapet, the dark behind it, washing on the line, a unit for the cooling.
Front flats(vec3 wall, vec3 trim, vec2 at, float own, float salt){
  vec2 grid = at / vec2(.042 + .01 * fract(own * 3.7), .0275); vec2 c = fract(grid); vec2 cell = floor(grid); float b = softOf(grid);
  float chance = hash21(cell + own * 57. + salt); float isPlain = step(.62, fract(own * 11.3 + salt * .37));
  float open = within(c.x, .06, .94) * within(c.y, .36, .93) * (1. - isPlain); float wall2 = within(c.x, .03, .97) * step(c.y, .36) * (1. - isPlain);
  float window = isPlain * within(c.x, .22, .78) * within(c.y, .3, .82);
  float inside = open * within(c.x, .16, .84) * step(c.y, .84);
  float line = open * within(c.y, .42, .7) * step(.72, hash21(cell + 3.)) * step(.35, hash21(vec2(floor(at.x / .0052), cell.y)));
  float unit = open * within(c.x, .07, .2) * within(c.y, .38, .58) * step(.4, hash21(cell + 8.));
  vec3 rail = mix(mix(wall * 1.12, vec3(.8), .25), trim * .9, step(.55, fract(own * 17.1)) * .7);
  vec3 tone = mix(wall, rail, wall2); tone *= 1. - .3 * wall2 * step(.32, c.y);
  tone = mix(tone, wall * .4, open); tone = mix(tone, paneTone(chance, c.y), max(inside, window));
  tone = mix(tone, mix(vec3(.8, .8, .78), signTone(hash21(vec2(floor(at.x / .0052), cell.y + 4.))) * 1.2 + .1, .6), line);
  tone = mix(tone, vec3(.75, .76, .75), unit);
  Front f; f.tone = mix(tone, mix(wall * .86, vec3(.2, .22, .25), .3), b); f.shine = max(inside, window) * (1. - line) * (1. - b);
  f.slope = vec2(0., (within(c.y, .93, 1.) - within(c.y, .34, .4)) * (1. - isPlain) * .8) * (1. - b);
  // Warm light in one flat, cold in the next.
  f.glow = mix(uWindow, vec3(.75, .84, .95), step(.7, hash21(cell + 21.)) * .7) * mix(max(inside, window) * step(.46, chance) * (.5 + .8 * chance), .22, b) * litAt(chance, own, b);
  return f;
}
// A shop front with its sign over it.
Front shops(vec3 wall, vec2 at, float own, float salt, vec4 habits){
  float bay = at.x / (.05 + .02 * own) + own * 3.; float c = fract(bay); float mine = hash21(vec2(floor(bay), own * 13. + salt)); float b = softOf(vec2(bay * 3., at.y / .02));
  vec3 sign = signTone(mine);
  float glass = within(c, .07, .93) * within(at.y, .003, .021); float bars = step(.5, abs(fract(c * 4.) - .5) * 2. + .08);
  float board = within(c, .03, .97) * within(at.y, .0225, .0315);
  // Writing on the sign, as strokes that can't be read.
  float ink = board * within(c, .16, .84) * within(at.y, .0245, .0295) * step(.42, hash21(floor(vec2(at.x / .0019, at.y / .0017)) + mine * 50.));
  vec3 goods = mix(vec3(.5, .36, .22), signTone(fract(mine * 7.)) + .2, hash21(floor(at / vec2(.006, .005)) + 2.));
  vec3 tone = mix(wall * .8, mix(vec3(.12, .13, .14), goods * .62, .62) * (.7 + .3 * bars), glass);
  tone = mix(tone, sign, board); tone = mix(tone, mix(vec3(.95), vec3(.1), step(.55, sign.r) * step(.55, sign.g)), ink * .9);
  Front f; f.tone = mix(tone, mix(wall * .7, sign, .4), b); f.shine = glass * .6 * (1. - b); f.slope = vec2(0., within(at.y, .031, .034) * -.8) * (1. - b);
  f.glow = mix((uWindow * 1.2 * goods * 1.7) * glass + (sign * 1.6 + ink * .8) * board * habits.z, uWindow * .5 + sign * habits.z * .5, b) * 1.25 * litAt(mine, own * .3, b);
  return f;
}
Front offices(vec3 wall, vec2 at, float own, float salt, float isGlass){
  vec2 grid = at / vec2(.036, .04); vec2 c = fract(grid); vec2 cell = floor(grid); float b = softOf(grid); float chance = hash21(cell + salt * 3. + own * 40.); float look = fract(own * 13.7);
  float pane = isGlass > .5 ? step(.07, c.x) * step(.12, c.y) : look < .4 ? within(c.x, .2, .8) * within(c.y, .24, .8) : look < .72 ? within(c.y, .3, .84) * step(.06, c.x) : within(c.x, .22, .82) * step(.1, c.y);
  vec3 glass = mix(vec3(.08, .13, .18), vec3(.3, .4, .48), chance);
  Front f; f.tone = mix(wall, glass, mix(pane, .4, b) * mix(.82, .55, isGlass)); f.shine = mix(pane, .4, b) * mix(.8, 1.4, isGlass);
  f.slope = (vec2(chance, hash21(cell + 9.)) - .5) * .06 * isGlass * (1. - b) + vec2(within(c.x, .2, .26) - within(c.x, .76, .83), within(c.y, .8, .87) - within(c.y, .18, .26)) * -.4 * (1. - b) * (1. - isGlass);
  f.glow = mix(uWindow, vec3(.8, .88, .95), .35) * mix(pane * step(.46, chance) * (.5 + .8 * chance), .26, b) * litAt(chance, own, b);
  return f;
}
Front halls(vec3 wall, vec2 at, float own){
  float rib = sin(at.x / .0065 * 6.2832); float b = softOf(at / .0065); float bay = at.x / .13; float c = fract(bay); float isDoor = step(.45, hash21(vec2(floor(bay), own * 9.))) * within(c, .22, .78) * step(at.y, .034);
  float slats = .8 + .2 * step(.3, fract(at.y / .0034)); float light = within(c, .1, .9) * within(at.y, .044, .052);
  Front f; f.tone = mix(wall * (1. + .1 * rib * (1. - b)), vec3(.4, .46, .5) * slats, isDoor); f.tone = mix(f.tone, vec3(.16, .22, .27), light); f.shine = light; f.slope = vec2(-cos(at.x / .0065 * 6.2832) * .4 * (1. - b), 0.); f.glow = uWindow * light * .7 * lampAt(own); return f;
}
`;

/** On the small boards of far places and on the checklist's plots they simply stand there. */
/** The fronts were drawn for storeys of .027: they grow with the houses. */
const GROWN = (STOREY / 0.027).toFixed(3);
export const townMaterial = (comesUp: boolean) => {
  const material = new MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  material.customProgramCacheKey = () => `town ${comesUp}`;
  material.onBeforeCompile = (shader) => {
    if (comesUp) comeUp(shader);
    else shader.vertexShader = `attribute vec4 kind;\n${shader.vertexShader}`;
    Object.assign(shader.uniforms, { uNight: world.night, uDusk: world.dusk, uWindow: world.window, uWalls: cityNow.walls, uRoofs: cityNow.roofs, uHabits: cityNow.habits, uDetail: world.detail });
    shader.vertexShader = `varying vec3 vPlace;varying vec3 vFacing;varying vec4 vKind;\n${shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vPlace = position;
      vFacing = normal;
      vKind = kind;`)}`;
    shader.fragmentShader = `uniform float uNight;uniform vec3 uWindow;uniform vec3 uWalls[8];uniform vec3 uRoofs[6];uniform vec4 uHabits;varying vec3 vPlace;varying vec3 vFacing;varying vec4 vKind;\n${GRAIN}\n${DUSK}\n${DETAIL}\n${FRONTS}\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      float own = vKind.y; float tall = vKind.x * ${TALLEST.toFixed(1)}; float use = floor(vKind.z * 255. + .5);
      vec3 facing = normalize(vFacing);
      vec3 wall = uWalls[int(own * 7.99)] * (.9 + .2 * fract(own * 7.3)); vec3 trim = uRoofs[int(fract(own * 3.9) * 5.99)];
      vec3 tone; float rough = .88; vec2 slope = vec2(0.); vec3 glow = vec3(0.); vec2 across = vec2(0.); float mirror = 1.;
      if (facing.y > .985) {
        across = vPlace.xz;
        if (vKind.w > .998) { // the low wall round a roof, and what stands on it
          tone = mix(wall, vec3(.84, .81, .76), .55);
        } else if (use > 4.5) {
          // The map often has a whole block as one building: its top is many roofs side by side, some pitched, some flat.
          float lie = (own - .5) * .24; mat2 turned = mat2(cos(lie), sin(lie), -sin(lie), cos(lie));
          across = turned * vPlace.xz;
          vec2 g = across / vec2(.13, .108); g.x += hash21(vec2(floor(g.y), own)) * .7;
          vec2 c = fract(g); float b = fadeOf(g); float chance = hash21(floor(g) + own * 31.);
          // Neighbours were built together: most have the same roof, a little lighter or darker.
          vec3 other = uRoofs[int(fract(chance * 7.7) * 5.99)];
          vec3 tiled = mix(trim, other, step(.72, fract(chance * 3.7)) * .6) * (.88 + .26 * fract(chance * 23.));
          vec3 level = mix(vec3(.5, .49, .47), vec3(.64, .62, .58), fract(chance * 13.));
          float isTiled = step(chance, mix(.25, .85, step(.4, fract(own * 6.1)))); float halfway = step(.5, c.y) * 2. - 1.;
          float gap = max(step(c.x, .06), step(c.y, .07));
          float box = within(c.x, .3, .55) * within(c.y, .35, .68) * step(.4, fract(chance * 5.));
          float edge = (1. - isTiled) * (1. - within(c.x, .14, .92) * within(c.y, .16, .9));
          float ribs = sin(across.x / .0088 * 6.2832) * (1. - fadeOf(across / .0088));
          vec3 each = mix(level * (1. - .3 * box) * (1. + .2 * edge), tiled * (1. + .18 * ribs) * (1. + .1 * halfway) * (1. - .3 * step(abs(c.y - .5), .04)), isTiled) * (1. - .62 * gap);
          tone = mix(each, mix(level, tiled, .55) * .88, b);
          slope = vec2(0., halfway * isTiled * -.6) * (1. - b) * (1. - gap);
          rough = .8;
        } else {
          // Felt, gravel, tiles or a painted deck, with its joints, its stains, and pools after rain.
          float look = fract(own * 29.7);
          vec3 deck = look < .5 ? mix(vec3(.5, .49, .47), vec3(.68, .66, .62), fract(own * 41.)) : look < .72 ? vec3(.36, .37, .39) : look < .9 ? mix(trim, vec3(.6), .3) : vec3(.56, .4, .32);
          vec2 g = across / .021; float b = fadeOf(g); float joint = max(step(.93, fract(g.x)), step(.93, fract(g.y)));
          float stain = noise3(vec3(across * 26., own * 40.));
          tone = deck * (1. - .16 * joint * (1. - b)) * (.82 + .32 * stain);
          rough = mix(.9, .3, smoothstep(.72, .86, stain));
        }
      } else if (facing.y > .25) { // tiles: ribs down the slope, courses across it
        across = vec2(dot(vPlace.xz, vec2(facing.z, -facing.x)), vPlace.y);
        bool isMetal = use > 3.5;
        vec2 g = across / (isMetal ? vec2(.016, .5) : vec2(.0098, .0068)); float b = fadeOf(g); vec2 c = fract(g);
        tone = isMetal ? mix(vec3(.58, .64, .68), trim, .4) : trim * (.88 + .3 * fract(own * 17.3));
        float rib = sin(c.x * 6.2832);
        tone *= mix(1. + (isMetal ? .1 : .24) * rib - .24 * step(.8, c.y) + .2 * (hash21(floor(g)) - .5), 1., b);
        tone *= .86 + .3 * noise3(vec3(across * vec2(34., 9.), own * 30.));
        slope = vec2(-cos(c.x * 6.2832) * .5, step(.8, c.y) * .3) * (1. - b);
        rough = isMetal ? .42 : .62;
      } else {
        across = vec2(dot(vPlace.xz, vec2(-facing.z, facing.x)), vPlace.y);
        // Counted from the pavement.
        float up = (vKind.w * tall - .05) / ${GROWN}; float under = (1. - vKind.w) * tall; float salt = floor(facing.x * 2.4) + floor(facing.z * 2.4) * 3.;
        vec2 at = vec2(across.x / ${GROWN}, up);
        float isGlass = step(.42, fract(own * 5.7)) * smoothstep(.62, 1.1, tall);
        Front f; f.tone = wall; f.glow = vec3(0.); f.slope = vec2(0.); f.shine = 0.;
        if (vKind.w > .985 || up < 0.) { f.tone = wall * .96; } // gables, and what is under the ground
        else if (use > 3.5 && use < 4.5) f = halls(mix(wall, vec3(.7, .74, .76), .5), at, own);
        else if (up < .036 && (use > .5 && use < 1.5 || use > 1.5 && own > .55)) f = shops(wall, at, own, salt, uHabits);
        else if (use > 1.5 && use < 2.5) f = flats(wall, trim, at, own, salt);
        else if (use > 2.5 && use < 3.5) f = offices(mix(wall, mix(vec3(.2, .3, .38), vec3(.36, .42, .46), fract(own * 3.1)), isGlass), at, own, salt, isGlass);
        else f = homes(wall, trim, at, own, salt, uHabits);
        float isInside = step(.004, under);
        tone = f.tone; glow = f.glow * isInside; slope = f.slope * isInside;
        rough = mix(.88, .16, min(1., f.shine) * isInside); mirror = 1. + f.shine * .8;
        // A cornice at the top, the shade of the eaves, and dirt at the foot.
        tone *= 1. - .2 * within(under, .004, .009) + .1 * step(under, .004);
        tone *= .7 + .3 * smoothstep(-.004, .03, up);
      }
      // Plaster, render and roofing felt, weathered.
      vec4 worn = detail(facing.y > .25 ? vPlace.xz * 1.6 : across * vec2(1.3, 1.1) + own, CONCRETE);
      tone *= .78 + .46 * worn.z;
      slope += leaning(worn) * .2;
      diffuseColor.rgb = diffuse * min(tone, vec3(.78)) * mix(vec3(.9), ${NIGHT_TONE}, uNight);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = lean(normal, -vViewPosition, across, slope);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // From far away the panes run together; without this whole walls would shine.
      totalEmissiveRadiance += glow * mix(1.15, .56, smoothstep(7., 24., length(vViewPosition)));`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.indirectSpecular *= mirror;`)}`;
  };
  return bounced(material);
};
export const townShadow = () => {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  material.onBeforeCompile = comeUp;
  return material;
};
