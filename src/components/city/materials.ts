import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial, Vector3, type Texture } from 'three';
import { bounced } from './bounce';
import { PANES } from './panes';
import { WIND } from './wind';

/**
 * What the model is made of. Nothing is loaded: noise, relief, shine and
 * windows are all worked out in the shaders, so they stay sharp up close and
 * fade out before they could shimmer from afar.
 */

/** What all materials share: the hour, the sun and the light in the windows. */
export const world = {
  night: { value: 0 },
  /** How far the lights have come on, which takes longer than the dark: see DUSK. */
  dusk: { value: 0 },
  time: { value: 0 },
  /** On the budget and checklist boards windows keep their light from further off. */
  board: { value: 0 },
  window: { value: new Color('#ffc987') },
  /** Towards the sun, as the camera sees it. */
  sun: { value: new Vector3(0.4, 0.8, 0.4) },
  pink: { value: new Color('#dc2468') },
  /** What grass, soil, stone and roads look like up close: see textures.ts. */
  detail: { value: null as Texture | null },
};

/** Noise and relief, for any material. */
export const GRAIN = `
float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float hash31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float noise3(vec3 p){vec3 i=floor(p);vec3 f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float grain(vec3 p){return noise3(p)*.62+noise3(p*2.7+3.1)*.38;}
// How much a pattern has to fade because its lines are finer than the picture's.
float fadeOf(vec2 g){return clamp((fwidth(g.x)+fwidth(g.y))*.8-.35,0.,1.);}
// Leans the surface by a slope along its own two directions, as a normal map does.
vec3 lean(vec3 n,vec3 p,vec2 uv,vec2 slope){
  vec3 dp1=dFdx(p);vec3 dp2=dFdy(p);vec2 d1=dFdx(uv);vec2 d2=dFdy(uv);
  vec3 a=cross(dp2,n);vec3 b=cross(n,dp1);
  vec3 t=a*d1.x+b*d2.x;vec3 s=a*d1.y+b*d2.y;
  float big=max(dot(t,t),dot(s,s));
  if(big<1e-12)return n;
  float k=inversesqrt(big);
  return normalize(n-(t*slope.x+s*slope.y)*k);}
`;

/**
 * Nobody lights a whole city with one switch. `lampAt` is how bright the light
 * is whose turn comes at `turn`, from 0 to 1; `streetAt` is the turn of street
 * lamps, which come on street by street. Goes after GRAIN.
 */
export const DUSK = `
uniform float uDusk;
float lampAt(float turn){return smoothstep(turn*.86,turn*.86+.14,uDusk);}
float streetAt(vec2 at){return clamp((noise3(vec3(at*.8,4.))-.22)*1.75,0.,1.);}
`;

/**
 * Leaves lean with the gusts and flags fly with the wind. `stands` puts a
 * point into the city. A flag knows in `uv` how far a point is from its pole
 * and how long it is, less than nothing for its back.
 */
const SWAY = `
      #ifdef USE_INSTANCING
        mat4 stands = modelMatrix * instanceMatrix;
      #else
        mat4 stands = modelMatrix;
      #endif
      vSpot = (stands * vec4(position, 1.)).xz;
      if (paint.a > 17.5 && paint.a < 18.5) {
        vec3 pole = position - vec3(normal.z, 0., -normal.x) * sign(uv.y) * uv.x;
        vec3 off = normalize(vec3(WIND.x, 0., WIND.y) * mat3(stands)); vec3 beside = vec3(-off.z, 0., off.x);
        float gust = gustAt(vSpot); float size = abs(uv.y); float share = uv.x / size;
        float turned = .22 * sin(uTime * .8 + dot(vSpot, vec2(2.1, 3.3)));
        off = off * cos(turned) + beside * sin(turned); beside = vec3(-off.z, 0., off.x);
        float ripple = share * 5.5 - uTime * 7.;
        transformed = pole + off * uv.x * (.82 + .18 * gust) + beside * sin(ripple) * size * .11 * share;
        transformed.y -= uv.x * (1. - gust) * .5;
        vNormal = normalize((viewMatrix * vec4(mat3(stands) * (beside - off * cos(ripple) * .55 * share), 0.)).xyz) * sign(uv.y);
      } else if (paint.a > 6.5 && paint.a < 7.5) {
        float big = dot(stands[1].xyz, stands[1].xyz);
        #ifdef USE_INSTANCING
          float high = min(max(position.y, 0.) * sqrt(big), .2);
        #else
          float high = min(max(position.y, 0.) * sqrt(big), .04);
        #endif
        float gust = gustAt(vSpot);
        vec2 push = WIND * (.01 + .1 * gust + .025 * sin(uTime * 2.6 + dot(vSpot, vec2(3.1, 4.7))));
        push += vec2(sin(uTime * 6.3 + dot(position, vec3(31., 17., 23.))), cos(uTime * 5.1 + dot(position, vec3(19., 29., 13.)))) * .022 * (.3 + gust);
        // A landmark that is still coming up is flat but already wide, so each way is measured by its own scale.
        vec3 scale = vec3(dot(stands[0].xyz, stands[0].xyz), big, dot(stands[2].xyz, stands[2].xyz));
        transformed += (vec3(push.x, 0., push.y) * high * mat3(stands)) / max(scale, 1e-6);
      }`;

/** Landmarks: every face knows what it is made of and its colour. `on` is 1 for what is in the plan, 0 for what is not, and -1 for scenery. Above `top` it is folded flat. `edge` is the light along its edges when it is in the plan. */
export const paintedMaterial = (on: { value: number }, top: { value: number } = { value: 999 }, edge: { value: Color } = world.pink) => {
  const material = new MeshStandardMaterial({ roughness: 0.8, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uOn: on, uNight: world.night, uDusk: world.dusk, uBoard: world.board, uTime: world.time, uWindow: world.window, uSun: world.sun, uPink: edge, uTop: top });
    shader.vertexShader = `attribute vec4 paint;uniform float uTop;uniform float uTime;varying vec2 vSpot;varying vec3 vTone;flat varying float vStuff;varying vec3 vOwn;varying vec2 vFlat;\n${WIND}\n${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vTone = pow(paint.rgb / 255., vec3(2.2));
      vStuff = paint.a;
      vOwn = position;
      vFlat = uv;${SWAY}
      // What is folded lies a hair lower the higher it was, so that two pieces never share one level and flicker.
      float beyond = max(transformed.y - uTop, 0.);
      transformed.y = min(transformed.y, uTop) - .014 * beyond / (beyond + .2);`)}`;
    shader.fragmentShader = `uniform float uOn;uniform float uNight;uniform float uBoard;uniform float uTime;uniform vec3 uWindow;uniform vec3 uSun;uniform vec3 uPink;
      varying vec2 vSpot;varying vec3 vTone;flat varying float vStuff;varying vec3 vOwn;varying vec2 vFlat;\n${GRAIN}\n${DUSK}\n${PANES}\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      float stuff = floor(vStuff + .5);
      // Overgrown ground looks like leaves, but no wind moves it.
      if (stuff > 18.5) stuff = 7.;
      vec3 tone = vTone;
      float rough = .82; float shine = 0.; vec2 slope = vec2(0.); vec3 glow = vec3(0.); float through = 0.; float mirror = 1.;
      // When its light comes on: windows one by one, lamps street by street.
      float turn = streetAt(vSpot);
      float mottle = grain(vOwn * 9.);
      tone *= .9 + .2 * mottle;
      // Every stuff says which noise it needs, and only then is it worked out, once for all of them. Worked out in each
      // place by itself this grew so long that some devices needed many seconds to prepare it.
      vec3 fineAt = vec3(0.); vec4 bumpAt = vec4(0.); vec4 swellAt = vec4(0.); vec3 loneAt = vec3(0.);
      if (stuff > 3.5 && stuff < 4.5) { fineAt = vOwn * 26.; bumpAt = vec4(vOwn * 34., .34); } // cut stone
      else if (stuff > 4.5 && stuff < 5.5) fineAt = vec3(vFlat.x * 46., vFlat.y * 5., 2.); // timber
      else if (stuff > 5.5 && stuff < 6.5) bumpAt = vec4(vOwn * 20., .12); // metal
      else if (stuff > 6.5 && stuff < 7.5) { fineAt = vOwn * 21.; bumpAt = vec4(vOwn * 30., 1.3); swellAt = vec4(vOwn * 9. + 3., .9); } // leaves
      else if (stuff > 8.5 && stuff < 9.5) bumpAt = vec4(vOwn.xz * 7., uTime * .5, .22); // a pond
      else if (stuff > 11.5 && stuff < 12.5) { loneAt = vOwn * 3.; fineAt = vOwn * 5.; } // marble
      else if (stuff > 12.5 && stuff < 13.5) { fineAt = vOwn * 40.; bumpAt = vec4(vOwn * 60., .4); } // paving
      else if (stuff > 13.5 && stuff < 14.5) loneAt = vec3(vFlat / .18, floor(uTime * .7 + hash21(floor(vFlat * 1.3)) * 9.) * 3.7); // a screen
      else if (stuff > 14.5 && stuff < 15.5) fineAt = vec3(vFlat.x * 60., vFlat.y * 7., vOwn.z * 4.); // thatch
      else if (stuff > 15.5 && stuff < 16.5) { loneAt = vOwn * 4.; fineAt = vOwn * vec3(7., 15., 7.); bumpAt = vec4(vOwn * 24., .8); swellAt = vec4(vOwn * vec3(9., 6., 9.) + 3., .7); } // rock
      else if (stuff > 16.5) loneAt = vec3(vFlat * 5., 2.); // a lit room
      float lone = .5; if (loneAt != vec3(0.)) lone = noise3(loneAt);
      float fine = .5; if (fineAt != vec3(0.)) fine = grain(fineAt + (stuff > 15.5 ? lone * 2.2 : stuff > 11.5 && stuff < 12.5 ? lone * 2. : 0.));
      vec2 bump = vec2(0.); if (bumpAt.w > 0.) bump = (vec2(noise3(bumpAt.xyz), noise3(bumpAt.xyz + 7.)) - .5) * bumpAt.w;
      vec2 swell = vec2(0.); if (swellAt.w > 0.) swell = vec2(noise3(swellAt.xyz), noise3(swellAt.xyz + 5.)) - .5;
      if (stuff < .5 || stuff > 17.5) { // paint, and cloth
        rough = .86;
      } else if (stuff < 1.5) { // a wall with windows set into it
        vec2 at = vFlat / .165; vec2 cell = vec2(.125 / .165, 1.); vec2 id = floor(at / cell); vec2 p = at - id * cell;
        vec3 far1 = dFdx(-vViewPosition); vec3 far2 = dFdy(-vViewPosition); vec2 d1 = dFdx(vFlat); vec2 d2 = dFdy(vFlat); float turned = d1.x * d2.y - d1.y * d2.x; turned = turned < 0. ? -1. : 1.;
        vec3 seen = normalize(vViewPosition); vec3 right = (far1 * d2.y - far2 * d1.y) * turned; vec3 high = (far2 * d1.x - far1 * d2.x) * turned;
        LOOK = clamp(-vec2(dot(seen, right) * inversesqrt(max(dot(right, right), 1e-20)), dot(seen, high) * inversesqrt(max(dot(high, high), 1e-20))) / max(.1, dot(seen, normalize(vNormal))), -6., 6.);
        DOT = max(fwidth(at) * 1.1, 1e-4); FINE = smoothstep(.13, .05, max(DOT.x, DOT.y)); float b = farOf(cell);
        vec3 facing = cross(dFdx(vOwn), dFdy(vOwn)); facing *= inversesqrt(max(dot(facing, facing), 1e-20));
        float chance = hash21(id + 7. + floor(facing.xz * 2.4 + .5) * 5.); float lit = step(.6, chance) * (.45 + .75 * fract(chance * 19.));
        Front f = Front(tone, vec3(0.), vec2(0.), 0.); vec4 r = vec4(.17, .26, .59, .82);
        ledge(f, vec4(r.x - .05, r.y - .06, r.z + .05, r.y), p, mix(tone, vec3(.8, .77, .71), .6));
        window(f, p, r, cell, tone, mix(vec3(.8, .78, .73), tone, .3), .1, 2., .66, chance, lampTone(fract(chance * 37.)) * lit);
        tone = mix(f.tone, mix(tone, vec3(.2, .22, .25), .26), b); glow = mix(f.glow, uWindow * .13, b);
        slope = f.slope; f.shine *= 1. - b; rough = mix(.85, .14, min(1., f.shine)); mirror = 1. + f.shine; turn = mix(hash21(id + 31.), .5, b);
      } else if (stuff < 2.5) { // roof tiles: ribs down the slope, courses across it
        vec2 g = vec2(vFlat.x / .062, vFlat.y / .1); vec2 c = fract(g); float b = fadeOf(g);
        float rib = sin(c.x * 6.2832);
        tone *= mix(1. + rib * .24 - .3 * smoothstep(.86, 1., c.y), 1., b);
        tone *= .86 + .28 * mix(hash21(floor(g)), .5, b);
        slope = vec2(-cos(c.x * 6.2832) * .62, smoothstep(.8, 1., c.y) * .4) * (1. - b);
        rough = .46 + .2 * mottle;
      } else if (stuff < 3.5) { // a curtain of glass
        vec2 g = vec2(vFlat.x / .1, vFlat.y / .13); vec2 c = fract(g); float b = fadeOf(g);
        // Thin posts, floors, and offices lit from their ceilings: rows of rooms are one hall.
        vec2 thick = max(fwidth(g), 1e-4); float bar = max(clamp((.05 - abs(fract(c.x + .5) - .5)) / thick.x + .5, 0., 1.), clamp((.09 - abs(fract(c.y + .5) - .5)) / thick.y + .5, 0., 1.)); if (max(thick.x, thick.y) < 1e-3 && dot(vFlat, vFlat) < 1e-9) bar = 0.;
        float chance = hash21(floor(g)); float hall = hash21(vec2(floor(g.x / 3.), floor(g.y)) + 5.);
        slope = (vec2(hash21(floor(g) + 3.), hash21(floor(g) + 9.)) - .5) * .06 * (1. - b);
        tone = mix(tone * (.76 + .4 * mix(chance, .5, b)), vec3(.56, .6, .64), mix(bar, .16, b) * .6);
        rough = mix(.07, .4, bar * (1. - b)); shine = .35; mirror = 1.9;
        glow = mix(uWindow, vec3(.8, .88, .95), step(.6, fract(hall * 7.)) * .6) * mix((1. - bar) * step(.62, hall) * step(.14, chance) * (.16 + .7 * smoothstep(.1, .95, c.y)) * (.6 + .5 * fract(hall * 19.)), .15, b); turn = mix(hash21(floor(g) + 31.), .5, b);
      } else if (stuff < 4.5) { // cut stone
        vec2 g = vec2(vFlat.x / .2, vFlat.y / .1); g.x += step(.5, fract(g.y * .5)) * .5; vec2 c = fract(g); float b = fadeOf(g);
        float joint = max(step(.95, c.x), step(.9, c.y));
        tone *= mix(mix(.84 + .3 * hash21(floor(g)), .62, joint), .97, b);
        tone *= .82 + .36 * fine;
        slope = vec2(step(.95, c.x), step(.9, c.y)) * .5 * (1. - b) + bump;
        rough = .93;
      } else if (stuff < 5.5) { // timber and lacquer
        tone *= .84 + .32 * fine;
        slope = vec2((fine - .5) * .3, 0.);
        rough = .55;
      } else if (stuff < 6.5) { // metal and gilding
        rough = .26 + .22 * mottle; shine = 1.; mirror = 1.5;
        slope = bump;
        glow = tone * .1;
      } else if (stuff < 7.5) { // leaves and blossom, which let the light through
        float leaf = fine; float tufts = swell.x + .5; vec3 sky = normalize((vec4(normalize(vNormal), 0.) * viewMatrix).xyz);
        // Dark in the hollows and underneath, light and a little yellow on top.
        float lit2 = smoothstep(-.7, .9, sky.y + (tufts - .5) * 1.1);
        tone *= vec3(.84, .86, .8) * (.52 + .66 * leaf) * mix(vec3(.62, .7, .74), vec3(1.2, 1.13, .92), lit2);
        slope = bump + swell * swellAt.w;
        rough = .95; through = .36; mirror = .3;
      } else if (stuff < 8.5) { // lanterns and lamps
        glow = tone * (.9 + .6 * smoothstep(.2, .8, mottle)) * 1.5; through = .5; tone *= 1.05;
      } else if (stuff < 9.5) { // a pond
        slope = bump;
        rough = .06; shine = .1; mirror = 2.2;
      } else if (stuff < 10.5) { // brick
        vec2 g = vec2(vFlat.x / .085, vFlat.y / .034); g.x += step(.5, fract(g.y * .5)) * .5; vec2 c = fract(g); float b = fadeOf(g);
        float joint = max(step(.92, c.x), step(.82, c.y));
        tone = mix(tone * (.76 + .44 * hash21(floor(g))), vec3(.62, .56, .5), joint * .6 * (1. - b));
        slope = vec2(step(.92, c.x), step(.82, c.y)) * .35 * (1. - b); rough = .92;
      } else if (stuff < 11.5) { // paper screens and lattice doors
        vec2 g = vFlat / .058; vec2 c = fract(g); float b = fadeOf(g);
        float bar = max(step(.76, c.x), step(.76, c.y));
        vec3 paper = vec3(.86, .8, .68);
        tone = mix(mix(paper, tone, bar), mix(paper, tone, .45), b);
        slope = vec2(step(.76, c.x), step(.76, c.y)) * .3 * (1. - b);
        glow = uWindow * mix(1. - bar, .6, b) * .85;
      } else if (stuff < 12.5) { // marble and porcelain: light goes a little way in
        tone *= .93 + .14 * fine; rough = .4; through = .22;
      } else if (stuff < 13.5) { // paving, sand, gravel
        tone *= .8 + .4 * fine; rough = .97;
        slope = bump;
      } else if (stuff < 14.5) { // a lit sign or a screen
        float beat = floor(uTime * .7 + hash21(floor(vFlat * 1.3)) * 9.);
        vec3 other = mix(tone.gbr, tone.brg, hash21(vec2(beat, 3.)));
        float shape = smoothstep(.36, .5, lone);
        tone = mix(tone, mix(other, vec3(1.), .25), shape * .75);
        tone *= .9 + .1 * step(.2, fract(vFlat.y / .02));
        glow = tone * 1.35; rough = .3;
      } else if (stuff < 15.5) { // thatch and bark
        tone *= .66 + .62 * fine; slope = vec2((fine - .5) * 1.1, .12); rough = .96;
      } else if (stuff > 16.5) { // a lit room behind a shop window
        glow = tone * vec3(1., .86, .66) * (.34 + .14 * lone); rough = .5;
      } else { // living rock: layers, cracks and weathering
        float crack = abs(noise3(vOwn * vec3(9., 4., 9.) + 20.) - .5);
        tone *= (.68 + .56 * fine) * (.86 + .14 * smoothstep(0., .06, crack));
        slope = bump + swell * swellAt.w;
        rough = .96;
      }
      // Not in the plan yet: a little paler, so that the plan stands out.
      float grey = dot(tone, vec3(.3, .55, .15));
      tone = mix(mix(vec3(grey), vec3(.8, .72, .73), .42), tone, uOn < 0. ? 1. : .8 + .2 * uOn);
      // A little darker where it meets the ground.
      tone *= .7 + .3 * smoothstep(0., .34, vOwn.y);
      #ifdef USE_COLOR
        // One of many: its own colour where it is painted, not on glass, tyres and lamps.
        if (stuff < .5 || (stuff > 6.5 && stuff < 7.5)) tone *= vColor.rgb;
      #endif
      diffuseColor.rgb = diffuse * tone * mix(vec3(1.), vec3(.8, .85, .88), uNight * step(-.5, uOn));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = shine;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = lean(normal, -vViewPosition, vFlat, slope);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      bool isLamp = stuff > 7.5 && stuff < 8.5; bool isScreen = stuff > 13.5 && stuff < 14.5;
      totalEmissiveRadiance += glow * (isLamp ? mix(.1, 1.7, lampAt(turn)) : isScreen ? mix(.16, 1.05, lampAt(turn)) : lampAt(turn) * mix(1.25, .6, smoothstep(9., 26., length(vViewPosition)) * (1. - uBoard)));
      // At night landmarks are lit from below.
      totalEmissiveRadiance += tone * vec3(1., .72, .46) * lampAt(.35) * (.1 + .4 * exp(-max(vOwn.y, 0.) * .62)) * smoothstep(.02, .16, vOwn.y) * (uOn < 0. ? .1 : .5 + .5 * uOn);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.indirectSpecular *= mirror;
      // Light through leaves, paper and marble: from behind, and round the edge of the shade.
      float behind = max(0., dot(-normal, uSun)) * .55 + pow(max(0., dot(normalize(-vViewPosition), -uSun)), 3.) * .8 + .12;
      reflectedLight.directDiffuse += tone * through * behind * mix(1.25, .12, uNight);
      // A fine pink edge on what is in the plan.
      float edge = pow(1. - saturate(dot(normalize(vNormal), normalize(vViewPosition))), 4.);
      totalEmissiveRadiance += uPink * edge * max(uOn, 0.) * .22;`)}`;
  };
  return bounced(material);
};

/** Shared between street pedestrians and strollers. Each instance carries the
 * sine and cosine of its stride, both falling to zero when it stops. */
export const walkingMaterial = () => {
  const material = paintedMaterial({ value: -1 });
  const paint = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    paint.call(material, shader, renderer);
    shader.vertexShader = `attribute float joint;
      attribute vec2 gait;
      vec3 swung(vec3 at, float pivot, float angle) {
        float c = cos(angle); float s = sin(angle);
        at.y -= pivot;
        return vec3(at.x, at.y * c + at.z * s + pivot, at.z * c - at.y * s);
      }
      ${shader.vertexShader.replace('vOwn = position;', `vOwn = position;
      #ifdef USE_INSTANCING
        float swing = gait.x * sign(joint);
        float bend = max(0., gait.y * sign(joint));
        float angle = 0.;
        if (abs(joint) > 2.5) {
          // Arms oppose the legs. Shoulders stay attached to the jacket.
          float elbow = max(0., -swing) * .19 * (1. - smoothstep(.55, .61, position.y));
          float shoulder = -swing * .36 * (1. - smoothstep(.7, .76, position.y));
          transformed = swung(swung(position, .582, elbow), .748, shoulder);
          angle = elbow + shoulder;
        } else if (abs(joint) > 1.5) {
          float knee = -bend * .72 * (1. - smoothstep(.21, .27, position.y));
          float thigh = swing * .435 + bend * .23;
          transformed = swung(swung(position, .238, knee), .47, thigh);
          angle = knee + thigh;
        } else if (joint > .5) {
          transformed.z += gait.x * position.x * max(0., .5 - position.y) * 1.1;
        }
        transformed.y -= .039 * gait.x * gait.x;
        if (angle != 0.) {
          vNormal = normalize(normalMatrix * (mat3(instanceMatrix) * swung(normal, 0., angle)));
        }
      #endif`)}`;
  };
  material.customProgramCacheKey = () => 'walking';
  return material;
};

/**
 * The same paint with lamps that go on and off: brake lamps, blinkers and
 * traffic lights. `lampsOf` tells a shape's lamps apart by their colour and
 * side; `lit` says for each copy which of the three are on.
 */
export const signallingMaterial = () => {
  const material = paintedMaterial({ value: -1 });
  const paint = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    paint.call(material, shader, renderer);
    shader.vertexShader = `attribute float bulb;attribute vec3 lit;varying float vLit;\n${shader.vertexShader.replace('vOwn = position;', 'vOwn = position; vLit = bulb < .5 ? -1. : bulb < 1.5 ? max(lit.x, .32) : bulb < 2.5 ? lit.y : bulb < 3.5 ? lit.z : lit.x;')}`;
    shader.fragmentShader = `varying float vLit;\n${shader.fragmentShader
      .replace('diffuseColor.rgb = diffuse * tone', 'if (vLit > -.5) tone *= mix(.13, 1., vLit);\n      diffuseColor.rgb = diffuse * tone')
      .replace('(isLamp ? mix(.1, 1.7, lampAt(turn))', '(isLamp ? (vLit < -.5 ? mix(.1, 1.7, lampAt(turn)) : vLit * mix(1.2, 2.2, uNight))')}`;
  };
  material.customProgramCacheKey = () => 'signalling';
  return material;
};
/** Shares everything with the shape but knows its lamps: red, then the amber ones to its left and right; or red, amber and green. */
export const lampsOf = (shape: BufferGeometry): BufferGeometry => {
  const own = new BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes)) own.setAttribute(name, attribute);
  own.setIndex(shape.index);
  const { paint, position } = shape.attributes;
  const bulb = new Float32Array(position.count);
  let hasGreen = false;
  for (let i = 0; i < bulb.length; i += 1) {
    if (Math.round(paint.getW(i)) !== 8) continue;
    const [r, g, b] = [paint.getX(i), paint.getY(i), paint.getZ(i)];
    if (g > r * 1.3) {
      bulb[i] = 3;
      hasGreen = true;
    } else if (r > g * 2.8) bulb[i] = 1;
    else if (b < r * 0.4) bulb[i] = position.getZ(i) > 0 ? 3 : 2;
  }
  // A traffic light has one amber lamp in the middle; and its red one goes out, which those of a car never do.
  if (hasGreen) for (let i = 0; i < bulb.length; i += 1) bulb[i] = bulb[i] === 1 ? 4 : bulb[i] === 3 && paint.getY(i) <= paint.getX(i) * 1.3 ? 2 : bulb[i];
  own.setAttribute('bulb', new BufferAttribute(bulb, 1));
  return own;
};
