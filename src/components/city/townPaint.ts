import { bounced } from './bounce';
import { STOREY } from './townLooks';
import { MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking } from 'three';
import { DUSK, GRAIN, world } from './materials';
import { PANES } from './panes';
import { NIGHT_TONE, cityNow, type Shader } from './surfaces';
import { DETAIL } from './textures';
import { LONG_WALL, TALLEST, TALL_WALL } from './town';

/** What the ordinary buildings look like: homes, shops, flats, offices and halls, each with its own walls, windows and roof. */

/** The real buildings come up out of the ground, the middle of town first. */
export const comeUp = (shader: Pick<Shader, 'uniforms' | 'vertexShader'>) => {
  Object.assign(shader.uniforms, { uRise: cityNow.rise, uHeart: cityNow.heart, uReach: cityNow.reach });
  shader.vertexShader = `attribute vec4 kind;uniform float uRise;uniform vec2 uHeart;uniform float uReach;\n${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float late = clamp(uRise * 2. - distance(position.xz, uHeart) / uReach, 0., 1.) - 1.;
    transformed.y -= (1. - (1. + 2.4 * late * late * late + 1.4 * late * late)) * kind.x * ${TALLEST.toFixed(1)};`)}`;
};

/**
 * Walls with their windows, balconies, doors and shop fronts, measured in
 * storeys. Every wall is parted into whole bays, so no window is cut by a
 * corner. An opening really lies behind the wall: as one passes by, its sides
 * come into view, then a frame, the glass, and a room with its furniture or
 * curtains. The parts that stand out from the wall are in homeDetails.ts, on
 * the same bays: what is worked out here is worked out there as well.
 */
const FRONTS = `
${PANES}
// 1 where the lowest storey stands on the ground, 0 over a shop.
float LOW;
void doorway(inout Front f, vec2 p, float mid, float high, vec3 wall, vec3 leaf, float chance, float lit){
  vec4 r = vec4(mid - .2, .0, mid + .2, high); float hole = box(p, r); if (hole <= 0.) return;
  vec2 q = p + LOOK * .12 * FINE; float on = box(q, r); vec2 u = (q - r.xy) / (r.zw - r.xy);
  float panel = within(abs(u.x - .5), .1, .4) * (within(u.y, .08, .36) + within(u.y, .44, .74)); float light = within(u.x, .1, .9) * within(u.y, .82, .95); float knob = step(length((q - vec2(r.z - .07, high * .42)) * vec2(1., 1.)), .022);
  vec3 tone = mix(leaf * (1. - .22 * panel), vec3(.8, .66, .3), knob); tone = mix(tone, vec3(.14, .18, .2), light); tone = mix(wall * (q.y > high ? .4 : .62), tone, on);
  f.tone = mix(f.tone, tone, hole); f.glow = mix(f.glow, uWindow * light * lit * on, hole); f.shine = mix(f.shine, light * .6, hole);
  float rim = box(p, vec4(r.x - .06, 0., r.z + .06, high + .06)) - hole; f.tone = mix(f.tone, vec3(.72, .68, .62), clamp(rim, 0., 1.) * .8);
}
// Homes: sash windows with a sill, in some places shutters or timber fronts; a door on every side that is wide enough.
Front homes(vec3 wall, vec3 trim, vec2 at, vec2 size, float own, float salt, vec4 habits){
  Front f = Front(wall, vec3(0.), vec2(0.), 0.);
  float n = floor(size.x / (1.15 + .35 * fract(own * 5.1)) + .5); float floors = max(1., floor(size.y + .3)); if (n < 1.) return f;
  vec2 cell = vec2(size.x / n, size.y / floors); vec2 id = min(floor(at / cell), vec2(n, floors) - 1.); vec2 p = at - id * cell; float b = farOf(cell);
  float chance = hash21(id + own * 91. + salt); float isGround = step(id.y, .5) * LOW; float isDoor = isGround * step(1.5, n) * step(abs(id.x - floor(n * fract(own * 7.7))), .5);
  float mid = cell.x * .5; float hw = min(.25 + .13 * fract(own * 8.3), cell.x * .34);
  vec4 r = vec4(mid - hw, .3 * cell.y, mid + hw, .8 * cell.y);
  // From afar the panes have run together, and there is nothing more to work out.
  if (b > .995) return Front(mix(wall, vec3(.3, .33, .37), .16), uWindow * glimmer(at, own * 40. + salt) * uDusk, vec2(0.), 0.);
  // Timber fronts below, plaster above.
  float timber = habits.y * isGround * step(.45, fract(own * 3.3)); vec3 under = wall;
  if (timber > 0.) { f.tone = vec3(.2, .115, .07) * (1.12 - .4 * lines(p.x, .13, .03, DOT.x)); under = f.tone; r.xz = vec2(mid - cell.x * .4, mid + cell.x * .4); r.y = .22 * cell.y; }
  float lit = step(.58, chance) * (.45 + .75 * fract(chance * 19.)) * litAt(chance, own, b); vec3 lamp = lampTone(fract(chance * 37.));
  vec3 frame = mix(vec3(.84, .81, .75), trim * .55, step(.6, fract(own * 6.7)));
  if (isDoor > .5) doorway(f, p, mid, .78 * cell.y, under, mix(vec3(.26, .11, .06), trim * .4, step(.5, fract(own * 2.9))), chance, litAt(chance, own, b));
  else {
    if (timber < .5) {
      // A surround in some houses, a plain ledge in others.
      if (fract(own * 4.7) > .5 && DOT.y < .2) f.tone = mix(f.tone, vec3(.82, .78, .7), box(p, vec4(r.x - .06, r.y - .05, r.z + .06, r.w + .07)) * .75);
      ledge(f, vec4(r.x - .07, r.y - .07, r.z + .07, r.y), p, vec3(.78, .74, .67));
      float shut = habits.x * step(.35, fract(own * 9.7)); if (shut > .5) {
        float wide = min(hw * .95, mid - hw - .03); float leaf = box(p, vec4(r.x - wide, r.y, r.x - .015, r.w)) + box(p, vec4(r.z + .015, r.y, r.z + wide, r.w));
        f.tone = mix(f.tone, trim * .62 * (1. - .3 * lines(p.y, .062, .022, DOT.y)), leaf); }
    }
    window(f, p, r, cell, under, frame, .11, hw > .3 ? 3. : 2., timber > .5 ? .5 : .62, chance, lamp * lit);
  }
  // A string course between the storeys of the better houses.
  f.tone = mix(f.tone, mix(wall, vec3(.82, .78, .72), .5), step(.72, fract(own * 12.1)) * step(.5, id.y) * box(p, vec4(-1., -.02, cell.x + 1., .055)) * (1. - timber));
  f.tone = mix(f.tone, mix(wall, vec3(.3, .33, .37), .16), b); if (b > 0.) f.glow = mix(f.glow, uWindow * glimmer(at, own * 40. + salt) * litAt(chance, own, b), b); f.shine *= 1. - b;
  return f;
}
// Flats, of three kinds: deep balconies with a parapet, rows of windows with a ledge for the cooling, or tall windows with a rail in front.
Front flats(vec3 wall, vec3 trim, vec2 at, vec2 size, float own, float salt){
  Front f = Front(wall, vec3(0.), vec2(0.), 0.);
  float n = floor(size.x / (1.45 + .4 * fract(own * 3.7)) + .5); float floors = max(1., floor(size.y + .3)); if (n < 1.) return f;
  vec2 cell = vec2(size.x / n, size.y / floors); vec2 id = min(floor(at / cell), vec2(n, floors) - 1.); vec2 p = at - id * cell; float b = farOf(cell);
  float chance = hash21(id + own * 57. + salt); float isGround = step(id.y, .5) * LOW; float isDoor = isGround * step(1.5, n) * step(abs(id.x - floor(n * fract(own * 7.7))), .5);
  float kind = fract(own * 11.3); float mid = cell.x * .5;
  if (b > .995) return Front(mix(wall * .97, vec3(.3, .33, .37), .2), mix(uWindow, vec3(.75, .84, .95), .2) * glimmer(at, own * 40. + salt) * uDusk, vec2(0.), 0.);
  // Two windows side by side are often one home.
  float home = hash21(vec2(floor(id.x * .5), id.y) + own * 23. + salt); float lit = step(.55, home) * step(.18, chance) * (.4 + .8 * fract(home * 19.)) * litAt(chance, own, b); vec3 lamp = lampTone(fract(home * 37.));
  vec3 frame = mix(vec3(.8, .8, .78), vec3(.22, .24, .26), step(.5, fract(own * 6.7))); vec3 light = mix(wall, vec3(.84, .82, .78), .5);
  // The floors show in the wall, and in some houses each bay has a pier.
  f.tone *= 1. - .16 * box(p, vec4(-1., -.012, cell.x + 1., .018));
  if (isDoor < .5 && kind < .5 && isGround < .5) {
    vec4 r = vec4(.07, .06, cell.x - .07, .9 * cell.y); float hole = box(p, r);
    if (hole > 0.) {
      // Behind the opening the wall of the flat, with a window down to the floor.
      vec2 q = p + LOOK * .34 * FINE; float back = box(q, r); vec3 shade = wall * (q.y > r.w ? .6 : q.y < r.y ? .74 : .62);
      Front g = Front(wall * .8, vec3(0.), vec2(0.), 0.);
      window(g, q, vec4(.2, .06, cell.x - .32, .82 * cell.y), cell, wall * .74, frame, .04, 2., 0., chance, lamp * lit);
      g.tone *= .8 + .2 * smoothstep(0., .5, r.w - q.y);
      f.tone = mix(f.tone, mix(shade, g.tone, back), hole); f.glow = mix(f.glow, mix(vec3(0.), g.glow, back) + lamp * lit * .05, hole); f.shine = g.shine * back * hole;
      // Washing on its line.
      if (FINE > 0.) { vec2 wash = p + LOOK * .08 * FINE; float item = floor(wash.x / .17); float mine = hash21(vec2(item, id.y * 7. + id.x) + own * 9.);
      float cloth = step(.82, hash21(id + own * 5. + 3.)) * step(.3, mine) * box(wash, vec4(item * .17 + .02, .74 - .2 - .14 * mine, item * .17 + .15, .74)) * hole;
      f.tone = mix(f.tone, mix(clothTone(mine), signTone(fract(mine * 5.)) + .12, .45), cloth); f.glow *= 1. - .8 * cloth; f.shine *= 1. - cloth; }
      // The parapet: rendered, of glass, or bars.
      float style = fract(own * 17.1); float front = box(p, vec4(.02, 0., cell.x - .02, .36));
      float bars = style < .42 ? 1. : style < .7 ? .5 : max(lines(p.x, .075, .022, DOT.x), box(p, vec4(0., .32, 9., .36)) + box(p, vec4(0., 0., 9., .05)));
      vec3 rail = style < .42 ? mix(light, trim * .8, step(.24, style)) : style < .7 ? vec3(.46, .58, .6) : vec3(.24, .25, .27);
      f.tone = mix(f.tone, rail * (1. - .22 * box(p, vec4(0., .3, 9., .33))), front * bars); f.glow *= 1. - front * bars * .85; f.shine = mix(f.shine, style > .42 && style < .7 ? .7 : 0., front * bars);
    }
  } else {
    bool isTall = isDoor < .5 && kind > .78 && isGround < .5;
    float hw = min(.42, cell.x * .3); vec4 r = vec4(mid - hw - .1, .3 * cell.y, mid + hw - .1, .82 * cell.y);
    float deep = .1; float panes = 2. + step(.38, hw); float bar = .7; vec3 inside = lamp * lit;
    // The way in: two glazed leaves under a canopy.
    if (isDoor > .5) { r = vec4(mid - .34, 0., mid + .34, .78 * cell.y); frame = vec3(.24, .25, .27); deep = .2; panes = 2.; bar = .82; inside = uWindow * .8 * litAt(chance, own, b); }
    // A pair of tall windows with a coloured panel between them.
    else if (isTall) { r = vec4(mid - cell.x * .36, .1 * cell.y, mid + cell.x * .36, .84 * cell.y); deep = .12; panes = 3.; bar = 0.; }
    else ledge(f, vec4(r.x - .05, r.y - .055, r.z + .05, r.y), p, light);
    window(f, p, r, cell, wall, frame, deep, panes, bar, chance, inside);
    if (isDoor < .5 && isGround > .5) f.tone = mix(f.tone, vec3(.3, .31, .33), box(p, r + vec4(-.02, -.02, .02, .02)) * lines(p.x, .1, .02, DOT.x) * .9); // bars on the ground floor
    if (isTall) {
      float third = (r.z - r.x) / 3.; f.tone = mix(f.tone, trim * .72, box(p, vec4(r.x + third, r.y, r.x + third * 2., r.w)) * step(.5, fract(own * 21.)));
      f.tone = mix(f.tone, vec3(.22, .23, .25), max(box(p, vec4(r.x, .36, r.z, .4)), box(p, vec4(r.x, .0, r.z, .38)) * lines(p.x, .085, .02, DOT.x)));
    }
  }
  f.tone = mix(f.tone, mix(wall * .97, vec3(.3, .33, .37), .2), b); if (b > 0.) f.glow = mix(f.glow, mix(uWindow, vec3(.75, .84, .95), .2) * glimmer(at, own * 40. + salt) * litAt(chance, own, b), b); f.shine *= 1. - b;
  return f;
}
// A shop front under its sign, with goods in the window.
Front shops(vec3 wall, vec2 at, vec2 size, float high, float own, float salt, vec4 habits){
  Front f = Front(wall * .8, vec3(0.), vec2(0.), 0.);
  float n = max(1., floor(size.x / (1.9 + .7 * fract(own * 2.3)) + .5)); if (size.x < .7) { f.tone = wall; return f; }
  vec2 cell = vec2(size.x / n, high); float id = min(floor(at.x / cell.x), n - 1.); vec2 p = vec2(at.x - id * cell.x, at.y); float b = farOf(vec2(cell.x * .5, .5));
  float mine = hash21(vec2(id, own * 13. + salt)); vec3 sign = signTone(mine); float lit = litAt(mine, own * .3, b);
  vec4 r = vec4(.09, .1, cell.x - .09, high - .36); float doorAt = r.x + (r.z - r.x) * (fract(mine * 5.) < .5 ? .14 : .86); float hole = box(p, r) ;
  f.tone = mix(vec3(.42, .39, .36), sign * .5, step(.5, fract(mine * 11.)));
  if (hole > 0.) {
    vec2 q = p + LOOK * .07 * FINE; float on = box(q, r); vec2 far = q + LOOK * .4 * FINE;
    // Shelves with goods on them, and a lit ceiling.
    vec2 shelf = vec2(floor(far.x / .13), floor(far.y / .2)); float thing = hash21(shelf + mine * 40.); vec2 inShelf = vec2(fract(far.x / .13), fract(far.y / .2));
    vec3 goods = mix(vec3(.62, .5, .36), signTone(thing) + .22, .62); float full = step(inShelf.y, .3 + .5 * thing) * within(inShelf.x, .12, .88);
    vec3 inner = mix(vec3(.44, .36, .28), goods, mix(.6, full, FINE)); inner = mix(inner, vec3(.95, .9, .8), step(r.w + .02, far.y) * FINE);
    float glass = box(q, r + vec4(.04, .04, -.04, -.04)) * (1. - lines(q.x - r.x, (r.z - r.x) / 3., .04, DOT.x));
    float door = box(q, vec4(doorAt - .19, .0, doorAt + .19, r.w)); vec3 frame = mix(vec3(.16, .15, .15), vec3(.7, .66, .6), step(.6, fract(mine * 23.)));
    f.tone = mix(f.tone, mix(vec3(.3), mix(frame, inner * .55, glass), on), hole); f.tone = mix(f.tone, f.tone * .72, door * hole * .6);
    f.glow = uWindow * inner * 1.5 * glass * on * hole * lit; f.shine = glass * on * hole * .55;
  }
  // The sign: a board, its writing as strokes that can't be read.
  vec4 plate = vec4(.05, high - .31, cell.x - .05, high - .04); float board = box(p, plate);
  float ink = box(p, vec4(cell.x * .2, plate.y + .06, cell.x * .8, plate.w - .06)) * step(.4, hash21(floor(p / vec2(.055, .045)) + mine * 50.)) * (1. - smoothstep(.02, .06, DOT.y));
  f.tone = mix(f.tone, sign, board); f.tone = mix(f.tone, mix(vec3(.95), vec3(.1), step(.55, sign.r) * step(.55, sign.g)), ink * .9);
  f.glow += (sign * 1.25 + ink * .8) * board * habits.z * lit; f.tone *= 1. - .35 * box(p, vec4(0., plate.y - .05, cell.x, plate.y));
  f.tone = mix(f.tone, mix(wall * .7, sign, .4), b); f.glow = mix(f.glow, (uWindow * .4 + sign * habits.z * .4) * lit, b); f.shine *= 1. - b;
  return f;
}
// Offices: glass from floor to floor between thin posts, bands of windows, or single ones in stone.
Front offices(vec3 wall, vec2 at, vec2 size, float own, float salt, float isGlass){
  Front f = Front(wall, vec3(0.), vec2(0.), 0.);
  float n = floor(size.x / 1.05 + .5); float floors = max(1., floor(size.y / 1.12 + .3)); if (n < 1.) return f;
  vec2 cell = vec2(size.x / n, size.y / floors); vec2 id = min(floor(at / cell), vec2(n, floors) - 1.); vec2 p = at - id * cell; float b = farOf(cell); float look = fract(own * 13.7);
  float chance = hash21(id + salt * 3. + own * 40.); float hall = hash21(vec2(floor(id.x / 3.), id.y) + own * 17. + salt); float lit = step(.58, hall) * step(.16, chance) * (.5 + .6 * fract(hall * 19.)) * litAt(hall, own, b);
  vec4 r = isGlass > .5 ? vec4(.025, .0, cell.x - .025, cell.y - .16) : look < .4 ? vec4(cell.x * .18, .24, cell.x * .82, cell.y * .82) : look < .72 ? vec4(-.1, .3, cell.x + .1, cell.y * .86) : vec4(cell.x * .2, .06, cell.x * .84, cell.y * .92);
  vec3 lamp = mix(vec3(.86, .9, .92), uWindow, step(.55, fract(hall * 7.)));
  // Glass takes a colour of its own from the sky.
  vec3 tint = mix(vec3(.1, .16, .2), vec3(.24, .34, .4), fract(own * 3.1)); float hole = box(p, r);
  if (hole > 0.) {
    float deep = isGlass > .5 ? .02 : .1; vec2 q = p + LOOK * deep * FINE; float on = isGlass > .5 ? 1. : box(q, r); vec3 seen = tint * (.75 + .5 * chance); vec3 light = lamp * lit * .6;
    if (FINE > 0.) { // a floor of desks: rows of lamps under the ceiling, dark below
      vec2 far = q + LOOK * .9; float up = clamp(far.y / cell.y, 0., 1.); float rows = step(.86, up + (fract(q.y) - .5) * .02) * step(.3, fract(far.x * 1.6)); float desk = step(up, .3) * step(.25, fract(far.x * 1.1 + chance)); float post = step(.93, fract(far.x / 2.7));
      vec3 inner = mix(vec3(.5, .52, .52), vec3(.24, .2, .17), desk) * (1. - .4 * post); seen = mix(seen, inner * .26 + tint * .7, FINE); light = mix(light, lamp * lit * (inner * .75 + rows * 1.1), FINE);
      float blind = step(.72, chance) * step(cell.y * (.35 + .5 * fract(chance * 9.)), q.y); seen = mix(seen, vec3(.5, .5, .48) * (.8 + .2 * step(.4, fract(q.y * 18.))), blind * .8 * FINE); light *= 1. - .55 * blind * FINE;
    }
    float bars = isGlass > .5 ? 0. : lines(q.x - r.x, (r.z - r.x) / 2., .03, DOT.x);
    vec3 tone = mix(mix(seen, vec3(.3, .32, .34), bars), wall * .5, 1. - on); f.tone = mix(f.tone, tone, hole); f.glow = light * hole * on * (1. - bars); f.shine = hole * on * mix(.85, 1.4, isGlass);
  }
  if (isGlass > .5) { // thin posts, and a dull pane before every floor
    float post = lines(p.x, cell.x, .05, DOT.x); f.tone = mix(f.tone, mix(vec3(.5, .54, .57), vec3(.16, .18, .2), step(.5, fract(own * 9.3))), post); f.glow *= 1. - post; f.shine = mix(f.shine, .3, post);
    f.tone = mix(f.tone, tint * .8, (1. - hole) * (1. - post)); f.slope = (vec2(chance, hash21(id + 9.)) - .5) * .05 * (1. - b); f.shine = max(f.shine, .9 * (1. - post));
  }
  f.tone = mix(f.tone, mix(wall, tint * 1.3, .4), b); if (b > 0.) f.glow = mix(f.glow, mix(lamp, vec3(.8, .86, .92), .3) * glimmer(at, own * 40. + salt) * litAt(chance, own, b), b); f.shine = mix(f.shine, mix(.35, 1., isGlass), b);
  return f;
}
Front halls(vec3 wall, vec2 at, vec2 size, float own){
  Front f = Front(wall, vec3(0.), vec2(0.), 0.);
  float n = max(1., floor(size.x / 4.4 + .5)); float wide = size.x / n; float id = min(floor(at.x / wide), n - 1.); vec2 p = vec2(at.x - id * wide, at.y);
  float rib = sin(at.x / .24 * 6.2832); float b = softOf(vec2(at.x / .24)); f.tone = wall * (1. + .1 * rib * (1. - b)); f.slope = vec2(-cos(at.x / .24 * 6.2832) * .4 * (1. - b), 0.);
  if (size.x < 1.6) return f;
  float isDoor = step(.45, hash21(vec2(id, own * 9.))); vec4 r = vec4(wide * .24, 0., wide * .76, min(1.25, size.y * .62)); float hole = box(p, r) * isDoor;
  f.tone = mix(f.tone, vec3(.4, .46, .5) * (1. - .28 * lines(p.y, .125, .035, DOT.y)) * (.72 + .28 * smoothstep(0., .1, r.w - p.y)), hole);
  f.tone = mix(f.tone, vec3(.86, .66, .16), (box(p, r + vec4(-.07, 0., .07, .07)) * isDoor - hole) * .8);
  float light = box(p, vec4(wide * .08, r.w + .3, wide * .92, r.w + .58)) * step(r.w + .7, size.y) * (1. - lines(p.x, .42, .04, DOT.x)); f.tone = mix(f.tone, vec3(.16, .22, .27), light); f.shine = light; f.glow = uWindow * light * .5 * lampAt(own);
  return f;
}
// Brick, small tiles or plain render, up close.
vec3 walling(vec3 wall, vec2 at, float kind, inout vec2 slope){
  if (kind < .5) return wall;
  vec2 unit = kind < 1.5 ? vec2(.24, .085) : vec2(.13, .13); vec2 g = at / unit; if (kind < 1.5) g.x += .5 * mod(floor(g.y), 2.);
  float fade = smoothstep(.55, .16, max(DOT.x / unit.x * 1.6, DOT.y / unit.y)); if (fade <= 0.) return wall;
  float joint = max(lines(g.x * unit.x, unit.x, .02, DOT.x), lines(g.y * unit.y, unit.y, .02, DOT.y)); float mine = hash21(floor(g));
  slope.y += (fract(g.y) - .5) * .3 * fade * (1. - joint);
  return wall * mix(1., kind < 1.5 ? mix(.78 + .36 * mine, 1.16, joint) : mix(.92 + .14 * mine, .8, joint), fade);
}
`;

/** On the small boards of far places and on the checklist's plots they simply stand there. */
export const townMaterial = (comesUp: boolean) => {
  const material = new MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  material.customProgramCacheKey = () => `town ${comesUp}`;
  material.onBeforeCompile = (shader) => {
    if (comesUp) comeUp(shader);
    else shader.vertexShader = `attribute vec4 kind;\n${shader.vertexShader}`;
    Object.assign(shader.uniforms, { uNight: world.night, uDusk: world.dusk, uWindow: world.window, uWalls: cityNow.walls, uRoofs: cityNow.roofs, uHabits: cityNow.habits, uBrick: cityNow.brick, uBrickTone: cityNow.brickTone, uDetail: world.detail });
    shader.vertexShader = `attribute vec4 side;varying vec4 vSide;varying vec3 vPlace;varying vec3 vFacing;varying vec4 vKind;\n${shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vPlace = position;
      vFacing = normal;
      vKind = kind;
      vSide = side * vec4(${LONG_WALL}., ${LONG_WALL}., ${TALL_WALL}., ${TALL_WALL}.) - vec4(0., 0., .5, 0.);`)}`;
    shader.fragmentShader = `uniform float uNight;uniform vec3 uWindow;uniform vec3 uWalls[8];uniform vec3 uRoofs[6];uniform vec4 uHabits;uniform vec2 uBrick;uniform vec3 uBrickTone;varying vec4 vSide;varying vec3 vPlace;varying vec3 vFacing;varying vec4 vKind;\n${GRAIN}\n${DUSK}\n${DETAIL}\n${FRONTS}\n${shader.fragmentShader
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
        // Along the wall and up from the pavement, in storeys.
        vec2 at = vec2(vSide.x, vSide.z) / ${STOREY.toFixed(4)}; vec2 size = vec2(vSide.y, vSide.w) / ${STOREY.toFixed(4)}; float up = at.y; float under = size.y - up;
        across = vec2(vSide.x, vPlace.y); float salt = floor(facing.x * 2.4) + floor(facing.z * 2.4) * 3. + 40.;
        vec3 seen = normalize(vViewPosition); vec3 right = (viewMatrix * vec4(-facing.z, 0., facing.x, 0.)).xyz; vec3 high = (viewMatrix * vec4(0., 1., 0., 0.)).xyz;
        LOOK = clamp(-vec2(dot(seen, right), dot(seen, high)) / max(.1, dot(seen, normalize(vNormal))), -6., 6.); DOT = max(fwidth(at) * 1.1, 1e-4); FINE = smoothstep(.13, .05, max(DOT.x, DOT.y));
        float isGlass = step(.42, fract(own * 5.7)) * step(18., size.y); float shop = 1.25;
        Front f = Front(wall, vec3(0.), vec2(0.), 0.);
        float isPlain = step(.985, vKind.w) + step(up, -.02) + step(size.x, .05);
        float brick = use > 2.5 ? 0. : fract(own * 23.3) < uBrick.x ? 1. : fract(own * 23.3) > 1. - uBrick.y ? 2. : 0.;
        wall = brick > .5 && brick < 1.5 ? mix(wall, uBrickTone * (.8 + .4 * fract(own * 31.7)), .72) : wall;
        vec2 rough2 = vec2(0.); vec3 laid = isPlain > .5 && up < 0. ? wall : walling(wall, at, brick, rough2);
        if (isPlain > .5) f.tone = laid * .96; // gables, and what is under the ground
        else if (use > 3.5 && use < 4.5) f = halls(mix(wall, vec3(.7, .74, .76), .5), at, size, own);
        else {
          bool isShop = use > .5 && use < 1.5 || use > 1.5 && use < 3.5 && own > .55; float base = isShop && size.y > 1.7 ? shop : 0.;
          if (isShop && up < max(base, size.y < 1.7 ? size.y - .1 : 0.)) f = shops(laid, at, size, base > 0. ? base : size.y - .1, own, salt, uHabits);
          else {
            at.y -= base; size.y -= base; LOW = step(base, .1);
            if (use > 1.5 && use < 2.5) f = flats(laid, trim, at, size, own, salt);
            else if (use > 2.5 && use < 3.5) f = offices(mix(laid, mix(vec3(.2, .3, .38), vec3(.36, .42, .46), fract(own * 3.1)), isGlass), at, size, own, salt, isGlass);
            else f = homes(laid, trim, at, size, own, salt, uHabits);
            // A downpipe, with its shade.
            if (use < 2.5 && size.x > 1.6 && isGlass < .5 && DOT.x < .2) { float pipe = lines(at.x - .07, 99., .045, DOT.x); f.tone *= 1. - .3 * lines(at.x - .115, 99., .05, DOT.x) * (1. - f.shine); f.tone = mix(f.tone, mix(wall * .7, vec3(.3, .31, .33), .5), pipe); f.glow *= 1. - pipe; f.shine *= 1. - pipe; }
            // A stone foot, or the ledge over the shops.
            f.tone = mix(f.tone, mix(vec3(.52, .49, .46), wall * .6, .3), base > 0. ? 0. : box(vec2(0., up), vec4(-9., -.1, 9., .1)) * .85 * (1. - f.shine));
            if (base > 0.) f.tone = mix(f.tone, vec3(.8, .77, .71), box(vec2(0., at.y), vec4(-9., -.02, 9., .06)));
          }
        }
        slope = f.slope + rough2 * (1. - f.shine);
        tone = f.tone; glow = f.glow; rough = mix(.88, .14, min(1., f.shine)); mirror = 1. + f.shine * .8;
        // A cornice at the top with its shade, darker inner edges, and dirt at the foot.
        if (isPlain < .5) {
          tone = mix(tone, mix(wall, vec3(.84, .81, .76), .55), box(vec2(0., under), vec4(-9., -.1, 9., .12))); tone *= 1. - .26 * box(vec2(0., under), vec4(-9., .12, 9., .2)); glow *= step(.12, under);
        }
        if (up < .5) tone *= .8 + .2 * smoothstep(-.1, .5, up + .12 * noise3(vec3(vSide.x * 40., vPlace.y * 12., own * 9.)));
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
      totalEmissiveRadiance += glow * mix(1.1, .78, smoothstep(9., 30., length(vViewPosition)));`)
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
