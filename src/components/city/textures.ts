import {
  FloatType, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter, NoColorSpace, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, WebGLArrayRenderTarget, WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import { allReady, nextFrame } from './ready';

/**
 * What the ground, the roads, the water and the walls are made of, up close:
 * ten small pictures that repeat without a seam. They are drawn once by the
 * graphics card when the model starts, so there is nothing to fetch, and read
 * back smoothly from any distance. In each, red and green say which way the
 * surface leans, blue how light it is, and the last which of its parts it is:
 * a flower, a pebble, a joint.
 */
const LAYERS = ['grass', 'soil', 'rock', 'asphalt', 'paving', 'woods', 'sand', 'ripple', 'concrete', 'gravel'] as const;
const SIZE = 512;

/** For any material that uses them: `detail(place, GRASS)`. */
export const DETAIL = `uniform highp sampler2DArray uDetail;
${LAYERS.map((name, i) => `#define ${name.toUpperCase()} ${i}.`).join('\n')}
vec4 detail(vec2 at,float layer){return texture(uDetail,vec3(at,layer));}
// Which way it leans, from a picture's red and green.
vec2 leaning(vec4 d){return d.xy*2.-1.;}
// From the sides, for walls and cliffs.
vec4 beside(vec3 at,vec3 facing,float size,float layer){vec3 w=abs(facing);return w.x>w.z?detail(at.zy*size,layer):detail(at.xy*size,layer);}
`;

/** Noise that repeats at the edges, and seeds strewn about. */
const TOOLS = `
varying vec2 vAt;
float h1(vec2 i,vec2 n){i=mod(i,n);return fract(sin(dot(i,vec2(127.1,311.7))+SEED)*43758.5453);}
vec2 h2(vec2 i,vec2 n){return vec2(h1(i,n),h1(i+vec2(41.,17.),n));}
float soft(vec2 p,vec2 n){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h1(i,n),h1(i+vec2(1,0),n),f.x),mix(h1(i+vec2(0,1),n),h1(i+vec2(1,1),n),f.x),f.y);}
float cloud(vec2 uv,vec2 n){float sum=0.;float part=.5;for(int i=0;i<4;i++){sum+=soft(uv*n,n)*part;n*=2.;part*=.5;}return sum/.9375;}
// The nearest seed, the next, and a number of the nearest one's own.
vec3 seeds(vec2 uv,float n){vec2 g=uv*n;vec2 c=floor(g);vec3 best=vec3(9.,9.,0.);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 at=c+vec2(float(x),float(y));float away=length(at+.12+.76*h2(at,vec2(n))-g);
    if(away<best.x){best=vec3(away,best.x,h1(at+7.,vec2(n)));}else if(away<best.y)best.y=away;}
  return best;}
`;

/**
 * What each is: how high, how light, and which part of it. Every one is a
 * program of its own. As one program for all ten, Windows needed minutes to
 * prepare it, and the whole browser stood still for that long.
 */
const MADE: Record<typeof LAYERS[number], string> = {
  // Tussocks seen from above: blades that spread out from the middle of each, one over the next.
  grass: `vec3 grass(vec2 uv){
  vec3 best=vec3(.1*cloud(uv,vec2(9.)),.16+.22*cloud(uv,vec2(30.)),.4);
  for(int k=0;k<3;k++){float n=9.+float(k)*3.;vec2 g=uv*n;vec2 c=floor(g);
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
      vec2 at=c+vec2(float(x),float(y));vec2 salt=at+float(k)*13.;float own=h1(salt+5.,vec2(n));vec2 r=g-at-h2(salt,vec2(n));
      float away=length(r)/(.62+.42*own);
      float blade=(atan(r.y,r.x)/6.28318+.5)*17.+away*(own-.5)*3.;float id=mod(floor(blade),17.);float mine=fract(sin(id*12.99+own*78.2)*43758.5);
      float reach=.55+.45*mine;float across=abs(fract(blade)-.5)*2.;float wide=max(1e-4,1.-.55*away/reach);
      float high=(1.-away*.55)*(.55+.3*own)+.2*mine+(1.-across/wide)*.12;
      if(away<=1.&&away<=reach&&across<=wide&&high>best.x)best=vec3(high,.24+.42*away/reach+.22*(mine-.5)+.2*(own-.5)+.14*(1.-across/wide),fract(own*7.3+mine*.3)*.8);
    }}
  // A few small flowers.
  vec3 f=seeds(uv+.37,11.);
  if(f.z>.86&&f.x<.13)best=vec3(1.05,.95-.5*step(f.x,.045),1.);
  return best;}`,
  soil: `vec3 soil(vec2 uv){
  float lump=cloud(uv,vec2(5.));float fine=cloud(uv+.3,vec2(38.));
  vec3 a=seeds(uv,17.);vec3 b=seeds(uv+.21,41.);
  float stone=max(smoothstep(.36,.24,a.x+.05*fine)*step(.72,a.z),smoothstep(.38,.22,b.x)*step(.6,b.z)*.7);
  float crack=smoothstep(.05,0.,seeds(uv+.03*vec2(lump,fine),6.).y-seeds(uv+.03*vec2(lump,fine),6.).x)*smoothstep(.45,.6,lump);
  return vec3(lump*.45+fine*.3+stone*.5-crack*.3,.3+.3*lump+.28*fine+stone*(.1+.25*fract(a.z*9.))-crack*.22,stone);}`,
  rock: `vec3 rock(vec2 uv){
  vec2 w=uv+.05*vec2(cloud(uv,vec2(4.)),cloud(uv+.5,vec2(4.)));
  float beds=cloud(w,vec2(3.,17.));vec3 c=seeds(w,6.);float split=smoothstep(0.,.1,c.y-c.x);float fine=cloud(w,vec2(24.));
  float moss=smoothstep(.55,.75,cloud(uv+.7,vec2(5.)))*smoothstep(.4,.7,fine);
  return vec3(beds*.6+split*.35+fine*.35+c.z*.2,.16+.34*beds+.18*split+.28*(fine-.3)+.12*c.z,moss);}`,
  asphalt: `vec3 asphalt(vec2 uv){
  float dust=h1(floor(uv*230.),vec2(230.));float fine=cloud(uv,vec2(60.));float worn=cloud(uv+.4,vec2(4.));
  vec2 w=uv+.045*vec2(cloud(uv,vec2(7.)),cloud(uv+.5,vec2(7.)));vec3 c=seeds(w,5.);
  float crack=smoothstep(.022,.004,c.y-c.x)*smoothstep(.5,.62,cloud(uv+.13,vec2(3.)));
  return vec3(fine*.4+dust*.25-crack*.5,.32+.3*worn+.22*(dust-.5)+.24*fine-crack*.35,crack);}`,
  paving: `vec3 paving(vec2 uv){
  vec2 g=vec2(uv.x*7.,uv.y*12.);float row=floor(g.y);g.x+=.5*mod(row,2.)+.2*h1(vec2(row,3.),vec2(12.,99.))*0.;
  vec2 id=floor(g);vec2 f=fract(g);vec2 edge=min(f,1.-f)*vec2(1.7,1.);float joint=1.-smoothstep(.025,.085,min(edge.x,edge.y));
  float own=h1(id,vec2(7.,12.));float fine=cloud(uv,vec2(44.));
  return vec3((1.-joint)*(.7+.12*own)+fine*.14,.42+.3*(own-.5)+.26*fine-joint*.3,joint);}`,
  woods: `vec3 woods(vec2 uv){
  vec3 best=vec3(0.,.1,.3);float leaf=cloud(uv,vec2(56.));
  for(int k=0;k<3;k++){float n=9.+float(k)*5.;vec3 c=seeds(uv+float(k)*.27,n);float wide=.66-.06*float(k);
    float dome=sqrt(max(0.,1.-c.x*c.x/(wide*wide)));float high=dome*(.92-.16*float(k))+(leaf-.5)*.34;
    if(high>best.x)best=vec3(high,.1+.58*dome+(leaf-.5)*.62+(c.z-.5)*.16,c.z);}
  return best;}`,
  sand: `vec3 sand(vec2 uv){
  float drift=cloud(uv,vec2(4.));float ridge=.5+.5*sin(6.28318*(uv.y*17.+uv.x*2.+1.7*drift));float dust=h1(floor(uv*256.),vec2(256.));
  return vec3(ridge*.5+dust*.12,.42+.18*ridge+.2*drift+.14*(dust-.5),step(.985,dust));}`,
  ripple: `vec3 ripple(vec2 uv){
  float sum=0.;float part=.55;vec2 n=vec2(5.,7.);
  for(int i=0;i<4;i++){vec2 w=uv+.02*vec2(soft(uv*4.,vec2(4.)),soft(uv*4.+2.,vec2(4.)));float v=soft(w*n+float(i)*.31,n);sum+=(1.-abs(v*2.-1.))*part;n=n.yx*2.;part*=.5;}
  return vec3(sum,sum,smoothstep(.72,.9,sum));}`,
  concrete: `vec3 concrete(vec2 uv){
  float stain=cloud(uv,vec2(6.,2.));float fine=cloud(uv,vec2(50.));vec3 pit=seeds(uv,38.);float hole=smoothstep(.2,.1,pit.x)*step(.82,pit.z);
  vec2 f=fract(uv*vec2(2.,4.));float seam=1.-smoothstep(.006,.02,min(min(f.x,1.-f.x),min(f.y,1.-f.y)*.5));
  return vec3(.5+fine*.2-hole*.4-seam*.4,.42+.3*(stain-.5)+.22*fine-hole*.22-seam*.2,seam);}`,
  gravel: `vec3 gravel(vec2 uv){
  vec3 a=seeds(uv,34.);float round1=sqrt(max(0.,1.-a.x*a.x/.36));
  return vec3(round1,.16+.4*round1+(a.z-.5)*.42,a.z);}`,
};
/** How strongly each leans. */
const DEEP = [1.5, 3, 4.5, 2.4, 3.2, 3, 2.4, 9, 3, 1.6];

const VERTEX = 'varying vec2 vAt;void main(){vAt=uv;gl_Position=vec4(position.xy,0.,1.);}';

export const makeTextures = (renderer: WebGLRenderer) => {
  const target = new WebGLArrayRenderTarget(SIZE, SIZE, LAYERS.length, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, colorSpace: NoColorSpace });
  Object.assign(target.texture, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });

  /** Paints them, once their programs are ready; nothing waits for that but the first look at the model. */
  const paint = async () => {
    const stage = new Scene();
    const eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const shape = new PlaneGeometry(2, 2);
    const plain = { vertexShader: VERTEX, depthTest: false, depthWrite: false };
    const heights = new WebGLRenderTarget(SIZE, SIZE, { type: renderer.extensions.has('EXT_color_buffer_float') ? FloatType : HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
    const makers = LAYERS.map((name, layer) => new ShaderMaterial({ ...plain, fragmentShader: `#define SEED ${Math.fround(Math.fround(7.13) * layer).toFixed(6)}\n${TOOLS}\n${MADE[name]}\nvoid main(){gl_FragColor=vec4(${name}(vAt),1.);}` }));
    // Which way it leans follows from how high it is right beside.
    const leaner = new ShaderMaterial({
      ...plain,
      uniforms: { uFrom: { value: heights.texture }, uDeep: { value: 1 } },
      fragmentShader: `uniform highp sampler2D uFrom;uniform float uDeep;
        float high(ivec2 at){return texelFetch(uFrom,(at+${SIZE})%${SIZE},0).x;}
        void main(){ivec2 at=ivec2(gl_FragCoord.xy);vec3 here=texelFetch(uFrom,at,0).xyz;
          vec2 slope=vec2(high(at+ivec2(1,0))-high(at-ivec2(1,0)),high(at+ivec2(0,1))-high(at-ivec2(0,1)))*uDeep;
          gl_FragColor=vec4(clamp(-slope,-1.,1.)*.5+.5,clamp(here.y,0.,1.),clamp(here.z,0.,1.));}`,
    });
    const flats = [...makers, leaner].map((material) => {
      const flat = new Mesh(shape, material);
      flat.frustumCulled = false;
      stage.add(flat);
      return flat;
    });
    const draw = (chosen: Mesh, to: WebGLRenderTarget | WebGLArrayRenderTarget, layer?: number) => {
      flats.forEach((flat) => { flat.visible = flat === chosen; });
      renderer.setRenderTarget(to, layer);
      renderer.render(stage, eye);
    };
    try {
      await allReady(renderer, () => renderer.compile(stage, eye));
      for (const [layer] of LAYERS.entries()) {
        // Smaller copies are made of all of them at once, after the last.
        target.texture.generateMipmaps = layer === LAYERS.length - 1;
        leaner.uniforms.uDeep.value = DEEP[layer];
        draw(flats[layer], heights);
        draw(flats[LAYERS.length], target, layer);
        renderer.setRenderTarget(null);
        await nextFrame();
      }
    } finally {
      heights.dispose();
      shape.dispose();
      [...makers, leaner].forEach((material) => material.dispose());
    }
  };
  return { texture: target.texture, paint, dispose: () => target.dispose() };
};
