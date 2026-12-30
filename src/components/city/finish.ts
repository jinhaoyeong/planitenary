import {
  Color, DepthTexture, HalfFloatType, LinearFilter, Matrix4, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, FloatType, Vector2, WebGLRenderTarget,
  type PerspectiveCamera, type WebGLRenderer,
} from 'three';
import { GRAIN } from './materials';

/**
 * The finish of the picture: shade in corners and under eaves (ambient
 * occlusion), light that spreads from lamps, haze in the distance, a slight
 * blur far away as in a photograph of a miniature, and the colour grade.
 */

/** How much is drawn: 2 is everything, 0 only the grade. Lowered on devices that cannot keep up. */
export type Quality = 0 | 1 | 2;

const VERTEX = 'varying vec2 vAt;void main(){vAt=uv;gl_Position=vec4(position.xy,0.,1.);}';

export const createFinish = (renderer: WebGLRenderer) => {
  const flat = new Mesh(new PlaneGeometry(2, 2));
  const stage = new Scene();
  stage.add(flat);
  const eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const target = (samples = 0) => new WebGLRenderTarget(4, 4, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, samples, depthBuffer: samples > 0 });
  const full = target(4);
  full.depthTexture = new DepthTexture(4, 4, FloatType);
  full.depthTexture.minFilter = NearestFilter;
  full.depthTexture.magFilter = NearestFilter;
  const [shade, shadeSoft, small, smallSoft, wide, wideSoft] = [target(), target(), target(), target(), target(), target()];
  const size = new Vector2(4, 4);

  const common = {
    uDepth: { value: full.depthTexture },
    uSize: { value: size },
    uBack: { value: new Matrix4() },
    uView: { value: new Matrix4() },
  };
  /** Where a point of the picture lies in front of the camera. */
  const PLACE = `uniform sampler2D uDepth;uniform mat4 uBack;uniform vec2 uSize;varying vec2 vAt;
    // Always at the middle of a pixel of the depth picture, or flat ground comes out in stripes.
    vec3 placeAt(vec2 to){vec2 at=(floor(to*uSize+.25)+.5)/uSize;float d=texture2D(uDepth,at).r;vec4 p=uBack*vec4(vec3(at,d)*2.-1.,1.);return p.xyz/p.w;}
    vec3 placeAhead(vec2 at){vec4 p=uBack*vec4(at*2.-1.,0.,1.);return p.xyz/p.w;}`;
  const occlusion = new ShaderMaterial({
    vertexShader: VERTEX,
    depthTest: false,
    depthWrite: false,
    uniforms: { ...common, uReach: { value: 0.5 }, uScale: { value: 1 } },
    fragmentShader: `${PLACE} uniform float uReach;uniform float uScale;
      void main(){
        if(texture2D(uDepth,vAt).r>=1.){gl_FragColor=vec4(1.);return;}
        vec3 p=placeAt(vAt);vec2 dot1=1./uSize;
        vec3 r=placeAt(vAt+vec2(dot1.x,0.))-p;vec3 l=p-placeAt(vAt-vec2(dot1.x,0.));
        vec3 u=placeAt(vAt+vec2(0.,dot1.y))-p;vec3 d=p-placeAt(vAt-vec2(0.,dot1.y));
        vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
        float turn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;
        float sum=0.;
        for(int i=0;i<12;i++){
          float t=(float(i)+.6)/12.;float a=turn+float(i)*2.39996;
          vec2 way=vec2(cos(a),sin(a))*t*uReach*uScale/-p.z*vec2(uSize.y/uSize.x,1.);
          vec3 to=placeAt(vAt+way)-p;float far=length(to);
          sum+=max(0.,dot(n,to/max(far,1e-4))-.09)*smoothstep(uReach*1.6,uReach*.2,far);
        }
        gl_FragColor=vec4(vec3(clamp(1.-sum/12.*2.7,0.,1.)),1.);
      }`,
  });
  /** Evens out the grain, without crossing the edge of anything. */
  const smooth = new ShaderMaterial({
    vertexShader: VERTEX,
    depthTest: false,
    depthWrite: false,
    uniforms: { ...common, uFrom: { value: shade.texture } },
    fragmentShader: `${PLACE} uniform sampler2D uFrom;
      void main(){float z=placeAt(vAt).z;float sum=0.;float all=0.;
        for(int x=-2;x<=1;x++)for(int y=-2;y<=1;y++){vec2 at=vAt+(vec2(float(x),float(y))+.5)*2./uSize;
          float w=1./(1.+abs(placeAt(at).z-z)*14.);sum+=texture2D(uFrom,at).r*w;all+=w;}
        gl_FragColor=vec4(vec3(sum/all),1.);}`,
  });
  const shrink = new ShaderMaterial({
    vertexShader: VERTEX,
    depthTest: false,
    depthWrite: false,
    uniforms: { uFrom: { value: full.texture }, uStep: { value: new Vector2() } },
    fragmentShader: `uniform sampler2D uFrom;uniform vec2 uStep;varying vec2 vAt;
      void main(){vec4 sum=vec4(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)sum+=min(texture2D(uFrom,vAt+vec2(float(x),float(y))*uStep),vec4(6.));gl_FragColor=sum/9.;}`,
  });
  const grade = new ShaderMaterial({
    vertexShader: VERTEX,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      ...common,
      uFull: { value: full.texture }, uShade: { value: shadeSoft.texture }, uSoft: { value: smallSoft.texture }, uWide: { value: wideSoft.texture },
      uQuality: { value: 2 }, uNight: { value: 0 }, uFocus: { value: 60 }, uHaze: { value: new Color('#f3e4ea') }, uDeep: { value: 40 }, uTurned: { value: new Matrix4() }, uTime: { value: 0 },
    },
    fragmentShader: `${PLACE} uniform sampler2D uFull;uniform sampler2D uShade;uniform sampler2D uSoft;uniform sampler2D uWide;uniform float uQuality;uniform float uNight;uniform float uFocus;uniform float uDeep;uniform vec3 uHaze;uniform mat4 uTurned;uniform float uTime;${GRAIN}
      // The sky behind it all. It has no colour of its own at the horizon's foot, so that it rises out of the page.
      vec4 skyAt(vec3 way){
        float up=way.y;if(up<-.07)return vec4(0.);
        float high=smoothstep(-.03,.5,up);float band=exp(-abs(up-.015)*11.);
        vec3 day=mix(vec3(.99,.925,.915),vec3(.6,.77,.93),smoothstep(.02,.55,up));vec3 dark=mix(vec3(.225,.2,.37),vec3(.07,.085,.2),smoothstep(.0,.36,up));
        day=mix(day,vec3(1.,.9,.82),band*.55);dark=mix(dark,vec3(.56,.38,.45),exp(-abs(up-.01)*19.)*.62);
        vec3 on=vec3(way.x,way.y*2.6,way.z)*2.7/(.3+max(up,0.))+vec3(uTime*.006,0.,2.);float cloud=smoothstep(.5,.78,grain(on))*smoothstep(.03,.2,up);
        day=mix(day,vec3(1.,.985,.97),cloud*.8);dark=mix(dark,vec3(.25,.2,.33),cloud*.5);
        vec2 cell=vec2(atan(way.z,way.x)*46.,up*62.);vec2 id=floor(cell);float mine=hash21(id);vec2 off=fract(cell)-.5-(vec2(hash21(id+3.),hash21(id+9.))-.5)*.7;
        dark+=vec3(.85,.88,1.)*smoothstep(.09,.0,length(off*vec2(sqrt(max(1.-up*up,.01)),1.)))*step(.9,mine)*(.35+.65*fract(mine*37.))*smoothstep(.08,.3,up)*(1.-cloud);
        return vec4(mix(day,dark,uNight),smoothstep(-.07,.02,up));}
      vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){
        vec4 c=texture2D(uFull,vAt);float d=texture2D(uDepth,vAt).r;
        float z=d<1.?-placeAt(vAt).z:uFocus;
        vec4 soft=texture2D(uSoft,vAt);
        if(uQuality>.5&&d<1.){float ao=texture2D(uShade,vAt).r;c.rgb*=mix(vec3(.3,.2,.27),vec3(1.),mix(ao,1.,uNight*.3));}
        if(uQuality>1.5){
          // Far behind what is looked at the picture goes soft.
          float off=smoothstep(uDeep*.9,uDeep*2.6,z-uFocus)*.62;c=mix(c,soft,off);
        }
        if(uQuality>.5){vec3 light=max(soft.rgb-mix(.92,.42,uNight),0.)+max(texture2D(uWide,vAt).rgb-mix(.86,.2,uNight),0.)*mix(.5,.35,uNight);c.rgb+=light*mix(.2,.55,uNight);c.a=max(c.a,min(1.,dot(light,vec3(.4))*uNight));}
        float a=max(c.a,1e-4);vec3 col=c.rgb/a;
        // Air between here and there, lit by the sun.
        float air=(1.-exp(-max(z-uFocus*.92,0.)/(uDeep*2.1)))*mix(.3,.24,uNight)*step(d,.99999);
        col=mix(col,uHaze,air);
        col=film(col*mix(.7,1.02,uNight));
        // Shadows lean to plum, lights to cream; a touch more colour than life.
        float grey=dot(col,vec3(.2126,.7152,.0722));
        // At night the dark loses its colour and the lights keep theirs.
        col=mix(vec3(grey),col,mix(1.24,mix(.94,1.14,smoothstep(.01,.16,grey)),uNight));
        col+=mix(mix(vec3(.018,-.004,.02),vec3(-.002,.004,.014),uNight),vec3(.014,.006,-.012),smoothstep(.1,.75,grey));
        col=pow(max(col,0.),vec3(1./2.2));
        col=mix(col,col*col*(3.-2.*col),mix(.46,.3,uNight));
        col+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
        c.a=clamp(c.a,0.,1.);vec3 to=placeAhead(vAt);vec4 sky=skyAt(normalize(mat3(uTurned)*to));sky.a*=1.-c.a;
        gl_FragColor=vec4(col*c.a+sky.rgb*sky.a,c.a+sky.a);
      }`,
    transparent: true,
    premultipliedAlpha: true,
  });
  const pass = (material: ShaderMaterial, to: WebGLRenderTarget | null) => {
    flat.material = material;
    renderer.setRenderTarget(to);
    renderer.render(stage, eye);
  };
  flat.frustumCulled = false;

  return {
    target: full,
    /** Has the graphics code for the scene and for the finish made, without drawing anything yet. */
    prepare(scene: Scene, camera: PerspectiveCamera) {
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(full);
      renderer.compile(scene, camera);
      for (const [material, to] of [[occlusion, shade], [smooth, shadeSoft], [shrink, small], [grade, null]] as const) {
        flat.material = material;
        renderer.setRenderTarget(to);
        renderer.compile(stage, eye);
      }
      renderer.setRenderTarget(before);
    },
    resize(width: number, height: number, ratio: number) {
      const [w, h] = [Math.max(4, Math.round(width * ratio)), Math.max(4, Math.round(height * ratio))];
      size.set(w, h);
      full.setSize(w, h);
      const [hw, hh] = [Math.max(2, w >> 1), Math.max(2, h >> 1)];
      shade.setSize(hw, hh);
      shadeSoft.setSize(hw, hh);
      small.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
      smallSoft.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
      wide.setSize(Math.max(2, w >> 4), Math.max(2, h >> 4));
      wideSoft.setSize(Math.max(2, w >> 4), Math.max(2, h >> 4));
    },
    /** Draws the scene and finishes the picture onto the page. `away` is how far off what is looked at lies, `reach` how wide corners are shaded. */
    draw(scene: Scene, camera: PerspectiveCamera, options: { quality: Quality; night: number; away: number; reach: number; haze: Color; time: number }) {
      renderer.setRenderTarget(full);
      renderer.clear();
      renderer.render(scene, camera);
      common.uBack.value.copy(camera.projectionMatrixInverse);
      if (options.quality > 0) {
        occlusion.uniforms.uReach.value = options.reach;
        occlusion.uniforms.uScale.value = camera.projectionMatrix.elements[5] * 0.5;
        const auto = renderer.shadowMap.needsUpdate;
        pass(occlusion, shade);
        pass(smooth, shadeSoft);
        shrink.uniforms.uFrom.value = full.texture;
        shrink.uniforms.uStep.value.set(1.4 / size.x, 1.4 / size.y);
        pass(shrink, small);
        shrink.uniforms.uFrom.value = small.texture;
        shrink.uniforms.uStep.value.set(6 / size.x, 6 / size.y);
        pass(shrink, smallSoft);
        shrink.uniforms.uFrom.value = smallSoft.texture;
        shrink.uniforms.uStep.value.set(12 / size.x, 12 / size.y);
        pass(shrink, wide);
        shrink.uniforms.uFrom.value = wide.texture;
        shrink.uniforms.uStep.value.set(26 / size.x, 26 / size.y);
        pass(shrink, wideSoft);
        renderer.shadowMap.needsUpdate = auto;
      }
      grade.uniforms.uQuality.value = options.quality;
      grade.uniforms.uNight.value = options.night;
      grade.uniforms.uTime.value = options.time;
      (grade.uniforms.uTurned.value as Matrix4).copy(camera.matrixWorld);
      grade.uniforms.uFocus.value = options.away;
      grade.uniforms.uDeep.value = Math.max(14, options.away * 0.55);
      (grade.uniforms.uHaze.value as Color).copy(options.haze);
      pass(grade, null);
    },
    dispose() {
      [full, shade, shadeSoft, small, smallSoft, wide, wideSoft].forEach((each) => each.dispose());
      [occlusion, smooth, shrink, grade].forEach((each) => each.dispose());
    },
  };
};
