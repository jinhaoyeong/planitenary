import { Color, MeshStandardMaterial, Vector3, type Texture } from 'three';
import { bounced } from './bounce';

/**
 * What the model is made of. Nothing is loaded: noise, relief, shine and
 * windows are all worked out in the shaders, so they stay sharp up close and
 * fade out before they could shimmer from afar.
 */

/** What all materials share: the hour, the sun and the light in the windows. */
export const world = {
  night: { value: 0 },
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

/** Landmarks: every face knows what it is made of and its colour. `on` is 1 for what is in the plan, 0 for what is not, and -1 for scenery. Above `top` it is folded flat. */
export const paintedMaterial = (on: { value: number }, top: { value: number } = { value: 999 }) => {
  const material = new MeshStandardMaterial({ roughness: 0.8, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uOn: on, uNight: world.night, uBoard: world.board, uTime: world.time, uWindow: world.window, uSun: world.sun, uPink: world.pink, uTop: top });
    shader.vertexShader = `attribute vec4 paint;uniform float uTop;varying vec3 vTone;flat varying float vStuff;varying vec3 vOwn;varying vec2 vFlat;\n${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vTone = pow(paint.rgb / 255., vec3(2.2));
      vStuff = paint.a;
      vOwn = position;
      vFlat = uv;
      transformed.y = min(transformed.y, uTop);`)}`;
    shader.fragmentShader = `uniform float uOn;uniform float uNight;uniform float uBoard;uniform float uTime;uniform vec3 uWindow;uniform vec3 uSun;uniform vec3 uPink;
      varying vec3 vTone;flat varying float vStuff;varying vec3 vOwn;varying vec2 vFlat;\n${GRAIN}\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      float stuff = floor(vStuff + .5);
      vec3 tone = vTone;
      float rough = .82; float shine = 0.; vec2 slope = vec2(0.); vec3 glow = vec3(0.); float through = 0.; float mirror = 1.;
      float mottle = grain(vOwn * 9.);
      tone *= .9 + .2 * mottle;
      if (stuff < .5) {
        rough = .86;
      } else if (stuff < 1.5) { // a wall with windows set into it
        vec2 g = vec2(vFlat.x / .125, vFlat.y / .165); vec2 c = fract(g); float b = fadeOf(g);
        float pane = step(.24, c.x) * step(c.x, .78) * step(.24, c.y) * step(c.y, .8);
        float sill = step(.2, c.x) * step(c.x, .82) * step(.17, c.y) * step(c.y, .24);
        float chance = hash21(floor(g) + 7.);
        float shade = 1. - .5 * smoothstep(.62, .8, c.y) - .3 * smoothstep(.34, .24, c.x);
        vec3 inside = mix(vec3(.07, .1, .14), vec3(.2, .27, .34), chance) * shade;
        tone = mix(mix(tone, tone * 1.12, sill * (1. - b)), inside, mix(pane, .3, b) * .9);
        rough = mix(.85, .16, pane * (1. - b)); mirror = 1. + pane * (1. - b) * 1.4;
        slope = vec2((step(.2, c.x) * step(c.x, .24) - step(.78, c.x) * step(c.x, .82)), (step(.8, c.y) * step(c.y, .85) - step(.17, c.y) * step(c.y, .2))) * -.5 * (1. - b);
        glow = uWindow * mix(pane * step(.42, chance) * (.6 + .6 * chance), .16, b);
      } else if (stuff < 2.5) { // roof tiles: ribs down the slope, courses across it
        vec2 g = vec2(vFlat.x / .062, vFlat.y / .1); vec2 c = fract(g); float b = fadeOf(g);
        float rib = sin(c.x * 6.2832);
        tone *= mix(1. + rib * .24 - .3 * smoothstep(.86, 1., c.y), 1., b);
        tone *= .86 + .28 * mix(hash21(floor(g)), .5, b);
        slope = vec2(-cos(c.x * 6.2832) * .62, smoothstep(.8, 1., c.y) * .4) * (1. - b);
        rough = .46 + .2 * mottle;
      } else if (stuff < 3.5) { // a curtain of glass
        vec2 g = vec2(vFlat.x / .1, vFlat.y / .13); vec2 c = fract(g); float b = fadeOf(g);
        float bar = max(step(.9, c.x), step(.86, c.y));
        float chance = hash21(floor(g));
        slope = (vec2(hash21(floor(g) + 3.), hash21(floor(g) + 9.)) - .5) * .07 * (1. - b);
        tone = mix(tone * (.8 + .4 * mix(chance, .5, b)), vec3(.62, .66, .7), mix(bar, .14, b) * .55);
        rough = mix(.07, .4, bar * (1. - b)); shine = .35; mirror = 1.9;
        glow = uWindow * mix((1. - bar) * step(.5, chance) * (.3 + .7 * hash21(floor(g) + 5.)), .3, b) * .8;
      } else if (stuff < 4.5) { // cut stone
        vec2 g = vec2(vFlat.x / .2, vFlat.y / .1); g.x += step(.5, fract(g.y * .5)) * .5; vec2 c = fract(g); float b = fadeOf(g);
        float joint = max(step(.95, c.x), step(.9, c.y));
        tone *= mix(mix(.84 + .3 * hash21(floor(g)), .62, joint), .97, b);
        tone *= .82 + .36 * grain(vOwn * 26.);
        slope = vec2(step(.95, c.x), step(.9, c.y)) * .5 * (1. - b) + (vec2(noise3(vOwn * 34.), noise3(vOwn * 34. + 9.)) - .5) * .34;
        rough = .93;
      } else if (stuff < 5.5) { // timber and lacquer
        float line = grain(vec3(vFlat.x * 46., vFlat.y * 5., 2.));
        tone *= .84 + .32 * line;
        slope = vec2((line - .5) * .3, 0.);
        rough = .55;
      } else if (stuff < 6.5) { // metal and gilding
        rough = .26 + .22 * mottle; shine = 1.; mirror = 1.5;
        slope = (vec2(noise3(vOwn * 20.), noise3(vOwn * 20. + 7.)) - .5) * .12;
        glow = tone * .1;
      } else if (stuff < 7.5) { // leaves and blossom, which let the light through
        float leaf = grain(vOwn * 21.);
        tone *= vec3(.84, .86, .8) * (.6 + .74 * leaf);
        slope = (vec2(noise3(vOwn * 30.), noise3(vOwn * 30. + 5.)) - .5) * 1.1;
        rough = .95; through = .36; mirror = .3;
      } else if (stuff < 8.5) { // lanterns and lamps
        glow = tone * (.9 + .6 * smoothstep(.2, .8, mottle)) * 1.5; through = .5; tone *= 1.05;
      } else if (stuff < 9.5) { // a pond
        vec2 w = vOwn.xz * 7.;
        slope = (vec2(noise3(vec3(w, uTime * .5)), noise3(vec3(w + 11., uTime * .5))) - .5) * .22;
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
        tone *= .93 + .14 * grain(vOwn * 5. + grain(vOwn * 3.) * 2.); rough = .4; through = .22;
      } else if (stuff < 13.5) { // paving, sand, gravel
        tone *= .8 + .4 * grain(vOwn * 40.); rough = .97;
        slope = (vec2(noise3(vOwn * 60.), noise3(vOwn * 60. + 4.)) - .5) * .4;
      } else if (stuff < 14.5) { // a lit sign or a screen
        vec2 g = vFlat / .09; float beat = floor(uTime * .7 + hash21(floor(vFlat * 1.3)) * 9.);
        vec3 other = mix(tone.gbr, tone.brg, hash21(vec2(beat, 3.)));
        float shape = smoothstep(.36, .5, noise3(vec3(g * .5, beat * 3.7)));
        tone = mix(tone, mix(other, vec3(1.), .25), shape * .75);
        tone *= .9 + .1 * step(.2, fract(vFlat.y / .02));
        glow = tone * 1.35; rough = .3;
      } else if (stuff < 15.5) { // thatch and bark
        float straw = grain(vec3(vFlat.x * 60., vFlat.y * 7., vOwn.z * 4.));
        tone *= .66 + .62 * straw; slope = vec2((straw - .5) * 1.1, .12); rough = .96;
      } else if (stuff > 16.5) { // a lit room behind a shop window
        glow = tone * vec3(1., .86, .66) * (.34 + .14 * noise3(vec3(vFlat * 5., 2.))); rough = .5;
      } else { // living rock: layers, cracks and weathering
        float worn = grain(vOwn * vec3(7., 15., 7.) + noise3(vOwn * 4.) * 2.2); float crack = abs(noise3(vOwn * vec3(9., 4., 9.) + 20.) - .5);
        tone *= (.68 + .56 * worn) * (.86 + .14 * smoothstep(0., .06, crack));
        slope = (vec2(noise3(vOwn * 24.), noise3(vOwn * 24. + 8.)) - .5) * .8 + (vec2(noise3(vOwn * 9. + 3.), noise3(vOwn * vec3(6., 14., 6.))) - .5) * .7;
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
      diffuseColor.rgb = diffuse * tone;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = shine;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = lean(normal, -vViewPosition, vFlat, slope);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      bool isLamp = stuff > 7.5 && stuff < 8.5; bool isScreen = stuff > 13.5 && stuff < 14.5;
      totalEmissiveRadiance += glow * (isLamp ? mix(.1, 1.7, uNight) : isScreen ? mix(.16, 1.05, uNight) : uNight * mix(1.25, .6, smoothstep(9., 26., length(vViewPosition)) * (1. - uBoard)));
      // At night landmarks are lit from below.
      totalEmissiveRadiance += tone * vec3(1., .72, .46) * uNight * (.1 + .4 * exp(-max(vOwn.y, 0.) * .62)) * smoothstep(.02, .16, vOwn.y) * (uOn < 0. ? .1 : .5 + .5 * uOn);`)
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

/**
 * The same paint on people who walk: legs and arms swing with the way they
 * have come, so that a foot stays where it is put down. For the models in
 * models/folk.ts, one step tall, drawn many at a time.
 */
export const walkingMaterial = () => {
  const material = paintedMaterial({ value: -1 });
  const paint = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    paint.call(material, shader, renderer);
    shader.vertexShader = `vec3 swung(vec3 at, float pivot, float angle) { float c = cos(angle); float s = sin(angle); at.y -= pivot; return vec3(at.x, at.y * c + at.z * s + pivot, at.z * c - at.y * s); }
      ${shader.vertexShader.replace('vOwn = position;', `vOwn = position;
      #ifdef USE_INSTANCING
        vec2 ahead = instanceMatrix[2].xz; float tall = max(length(instanceMatrix[1].xyz), .001);
        float stride = dot(instanceMatrix[3].xz, normalize(ahead + vec2(1e-5))) * 7.4 / tall;
        float side = sign(position.x); float cloth = step(11.5, paint.a) * step(paint.a, 12.5);
        float isArm = step(.114, abs(position.x)) * step(.2, position.y) * step(position.y, .8) * step(abs(position.z), .12);
        float isLeg = (1. - isArm) * step(position.y, .47) * (1. - cloth * .75);
        float swing = sin(stride) * side;
        float bend = max(0., cos(stride) * side) * .75;
        transformed = mix(transformed, swung(transformed, .24, -bend), isLeg * step(position.y, .24) * (1. - cloth));
        transformed = mix(transformed, swung(transformed, .47, swing * .52), isLeg);
        transformed = mix(transformed, swung(transformed, .755, -swing * .42), isArm);
        transformed.y += abs(cos(stride)) * .014;
      #endif`)}`;
  };
  return material;
};
