/**
 * Windows for any wall: an opening that really lies behind it, with its sides,
 * a frame, a ledge, the glass, and a room with furniture, curtains or blinds.
 * Measured in storeys. Goes after GRAIN and DUSK, and needs `uWindow`. Set
 * LOOK, DOT and FINE first.
 */
export const PANES = `
struct Front { vec3 tone; vec3 glow; vec2 slope; float shine; };
// How far a line of sight moves sideways and up for each step into the wall; the size of one dot; and whether it is near enough for rooms.
vec2 LOOK; vec2 DOT; float FINE;
float within(float at, float from, float to){return step(from, at) * step(at, to);}
float softOf(vec2 g){return clamp((fwidth(g.x) + fwidth(g.y)) * 1.5 - .32, 0., 1.);}
// How much of a dot lies in a box: left, bottom, right, top.
float box(vec2 p, vec4 r){vec2 a = max(min(r.zw, p + .5 * DOT) - max(r.xy, p - .5 * DOT), 0.) / DOT; return a.x * a.y;}
// How much of it lies on lines this far apart and this thick.
float lines(float at, float apart, float thick, float dot1){float off = abs(fract(at / apart + .5) - .5) * apart; return clamp((thick * .5 - off) / dot1 + .5, 0., 1.) * min(1., thick / dot1);}
float farOf(vec2 cell){return smoothstep(.4, 1., max(DOT.x / cell.x, DOT.y / cell.y));}
// Each pane at its own moment, in some houses earlier than in others; from afar all of them together.
float litAt(float pane, float own, float b){return mix(lampAt(fract(pane * 7.13) * .65 + own * .35), uDusk, b);}
// From afar one pane is smaller than a dot. Then groups of them shine and others stay dark, as a city does at night; the further off, the larger the groups.
float glimmer(vec2 at, float mine){
  if (uDusk <= 0.) return 0.;
  float size = max(0., log2(max(DOT.x, DOT.y) * 1.7)); float group = exp2(floor(size));
  float one = hash21(floor(at / group) + mine); float two = hash21(floor(at / group * .5) + mine + 7.);
  return .05 + mix(step(.7, one) * (.5 + .6 * fract(one * 31.)), step(.7, two) * (.5 + .6 * fract(two * 31.)), smoothstep(.35, .75, fract(size)));
}
// Lamps of different strength and warmth, and here and there the blue of a screen.
vec3 lampTone(float pick){return pick < .62 ? uWindow : pick < .8 ? uWindow * vec3(1., 1.12, 1.35) : pick < .93 ? vec3(.86, .9, .92) : vec3(.42, .56, .95);}
// The colours of signs and awnings, eight of them.
vec3 signTone(float pick){float k = floor(pick * 7.99);
  return k < 1. ? vec3(.62, .06, .05) : k < 2. ? vec3(.03, .16, .36) : k < 3. ? vec3(.8, .42, .05) : k < 4. ? vec3(.04, .3, .2) : k < 5. ? vec3(.82, .8, .74) : k < 6. ? vec3(.55, .05, .2) : k < 7. ? vec3(.03, .3, .36) : vec3(.86, .6, .1);}
vec3 clothTone(float pick){float k = floor(pick * 6.99);
  return k < 1. ? vec3(.8, .74, .62) : k < 2. ? vec3(.7, .7, .68) : k < 3. ? vec3(.72, .46, .44) : k < 4. ? vec3(.36, .5, .52) : k < 5. ? vec3(.78, .62, .38) : k < 6. ? vec3(.5, .56, .42) : vec3(.84, .8, .74);}
vec3 paneTone(float chance, float high){return mix(vec3(.05, .08, .11), vec3(.17, .25, .31), chance) * (1.15 - .5 * high);}

// A room seen through its window from a spot on the pane: what is there, and how much of its lamp falls on it.
vec4 room(vec2 q, vec2 size, float chance){
  float deep = 1.25;
  vec2 out1 = vec2(LOOK.x > 0. ? (size.x - q.x) / max(LOOK.x, 1e-4) : -q.x / min(LOOK.x, -1e-4), LOOK.y > 0. ? (size.y - q.y) / max(LOOK.y, 1e-4) : -q.y / min(LOOK.y, -1e-4));
  float t = min(min(out1.x, out1.y), deep); vec3 hit = vec3(q + LOOK * t, t);
  vec3 paper = mix(mix(vec3(.72, .62, .48), vec3(.5, .58, .58), step(.45, fract(chance * 5.3))), vec3(.74, .7, .64), step(.7, fract(chance * 9.1)));
  vec3 tone;
  if (t >= deep) { // the wall at the back: a cupboard or shelves, a picture, a sofa
    vec2 u = vec2(hit.x / size.x, hit.y); float pick = fract(chance * 17.); tone = paper;
    float tall = within(u.x, .62 - .5 * step(.5, pick), .92 - .5 * step(.5, pick)) * step(u.y, .66);
    tone = mix(tone, mix(vec3(.36, .22, .13), vec3(.62, .55, .46), step(.6, fract(chance * 23.))) * (.72 + .28 * step(.12, fract(u.y * 4.5))), tall);
    float art = within(u.x, .12 + .5 * step(.5, pick), .34 + .5 * step(.5, pick)) * within(u.y, .46, .72);
    tone = mix(tone, clothTone(fract(chance * 31.)) * .9, art);
    float seat = within(u.x, .06 + .42 * step(.5, pick), .56 + .42 * step(.5, pick)) * step(u.y, .27);
    tone = mix(tone, clothTone(fract(chance * 41.)) * .62, seat);
  } else if (out1.y < out1.x) tone = LOOK.y > 0. ? vec3(.8, .78, .74) : vec3(.4, .27, .17) * (.85 + .3 * step(.5, fract(hit.x * 7.)));
  else tone = paper * .84;
  vec3 from = hit - vec3(size.x * .5, size.y * .86, .6);
  float bulb = smoothstep(.13, .08, length(from * vec3(1., 1.6, 1.)));
  return vec4(tone / (1. + .9 * t), 1.5 / (1. + 2.4 * dot(from, from)) + bulb * 2.);
}
// An opening from r.xy to r.zw, so deep in the wall, with a frame, so many panes side by side, and a cross bar where there is one. The last says how bright its lamp is.
void window(inout Front f, vec2 p, vec4 r, vec2 cell, vec3 wall, vec3 frame, float deep, float panes, float cross1, float chance, vec3 lit){
  float hole = box(p, r); if (hole <= 0.) return;
  vec2 q = p + LOOK * deep * FINE; float on = box(q, r);
  vec3 side = wall * (q.y > r.w ? .4 : q.y < r.y ? 1.04 : .62);
  float rim = .042; float glass = box(q, vec4(r.xy + rim, r.zw - rim));
  glass *= 1. - lines(q.x - r.x, (r.z - r.x) / panes, .036, DOT.x);
  if (cross1 > 0.) glass *= 1. - lines(q.y - mix(r.y, r.w, cross1), 9., .036, DOT.y);
  vec3 seen = paneTone(chance, (q.y - r.y) / (r.w - r.y)) * mix(1.9, 1., FINE); vec3 light = lit * 1.75;
  if (FINE > 0.) {
    vec4 inner = room(clamp(q, vec2(.02), cell - .02), cell, chance);
    vec3 day = inner.rgb * .4 + seen * .35; vec3 night = lit * inner.rgb * inner.a * 1.15;
    // Curtains: drawn aside, or closed for the night.
    vec2 far = q + LOOK * .05; float across = (far.x - r.x) / (r.z - r.x); float closed = step(.76, fract(chance * 13.7));
    float wide = mix(.1 + .2 * fract(chance * 29.), .52, closed); float fold = .8 + .2 * sin(far.x * 62. + 2. * sin(far.x * 17.));
    float cloth = step(min(across, 1. - across), wide * (.86 + .14 * fold)) * step(.2, fract(chance * 3.9)); vec3 stuff = clothTone(fract(chance * 53.)) * fold;
    // Or a blind, let down some of the way.
    float blind = step(fract(chance * 3.9), .2) * step(mix(r.w, r.y, .25 + .6 * fract(chance * 67.)), far.y); vec3 slats = vec3(.76, .74, .7) * (.72 + .28 * step(.3, fract(far.y * 22.)));
    day = mix(day, stuff * .5, cloth); night = mix(night, lit * stuff * .62, cloth);
    day = mix(day, slats * .5, blind); night = mix(night, lit * slats * .4, blind);
    // The lintel's shade on it.
    day *= .62 + .38 * smoothstep(0., .22, r.w - q.y);
    seen = mix(seen, day, FINE); light = mix(light, night, FINE);
  }
  f.tone = mix(f.tone, mix(side, mix(frame, seen, glass), on), hole); f.glow = mix(f.glow, light * glass * on, hole); f.shine = mix(f.shine, glass * on * .85, hole);
}
// A ledge under a window, with its shade.
void ledge(inout Front f, vec4 r, vec2 p, vec3 tone){
  f.tone *= 1. - .34 * box(p, vec4(r.x, r.y - .045, r.zw * vec2(1., 0.) + vec2(0., r.y)));
  float on = box(p, r); f.tone = mix(f.tone, tone, on); f.slope.y -= .5 * on * FINE;
}
`;
