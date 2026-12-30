import {
  DepthTexture, FloatType, HalfFloatType, LinearFilter, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, Vector2, Vector4, WebGLRenderTarget,
  type MeshStandardMaterial, type Texture, type WebGLRenderer,
} from 'three';

/**
 * Light that bounces: the sun falls on a roof, a lawn or a red wall, and what
 * stands beside it gets some of that colour. The city is drawn once from
 * straight above, lit as it is, then blurred, so that every spot can look up
 * how bright and which colour its surroundings are, and how far they rise
 * above it: down in a narrow street less of the sky is left. It is drawn
 * again only when something changed. Each time what bounced before is lit
 * again, so light finds its way round several corners.
 */

export const bounce = {
  uBounce: { value: null as Texture | null },
  /** The middle of what was drawn, half its size, and how much counts: 0 before the first drawing. */
  uBounceAt: { value: new Vector4(0, 0, 1, 0) },
  /** Shadows of clouds that drift over: when it is, and how dark they are. */
  uClouds: { value: new Vector2(0, 0) },
};

/** Lets a material take part. It has to have the noise of GRAIN in it. */
export const bounced = <M extends MeshStandardMaterial>(material: M): M => {
  const before = material.onBeforeCompile;
  const name = `${before.toString()} bounced`;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, bounce);
    shader.vertexShader = `varying vec3 vBounceAt;\n${shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 bounceAt = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        bounceAt = instanceMatrix * bounceAt;
      #endif
      vBounceAt = (modelMatrix * bounceAt).xyz;`)}`;
    shader.fragmentShader = `uniform sampler2D uBounce;uniform vec4 uBounceAt;uniform vec2 uClouds;varying vec3 vBounceAt;\n${shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if (uBounceAt.w > 0.) {
        vec2 bounceSpot = (vBounceAt.xz - uBounceAt.xy) / uBounceAt.z * vec2(.5, -.5) + .5;
        vec2 bounceIn = smoothstep(vec2(0.), vec2(.06), bounceSpot) * smoothstep(vec2(0.), vec2(.06), 1. - bounceSpot);
        float bounceHow = bounceIn.x * bounceIn.y * uBounceAt.w;
        vec3 bounceUp = inverseTransformDirection(normal, viewMatrix);
        // A wall sees what lies in front of it.
        vec4 bounceFrom = texture2D(uBounce, bounceSpot + bounceUp.xz * vec2(1., -1.) * .16 / uBounceAt.z);
        float bounceOver = clamp((bounceFrom.a - vBounceAt.y) * 2.2, 0., 1.);
        float bounceSide = 1. - max(0., bounceUp.y);
        float bounceDim = 1. - bounceOver * mix(.5, .3, bounceSide);
        reflectedLight.indirectDiffuse *= mix(1., bounceDim, bounceHow);
        reflectedLight.indirectSpecular *= mix(1., bounceDim, bounceHow);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * bounceFrom.rgb * (bounceSide * .5 + bounceOver * .24) * bounceHow;
      }
      if (uClouds.y > 0.) {
        vec2 cloudAt = vBounceAt.xz * .085 - vec2(uClouds.x, uClouds.x * .44);
        float cloud = noise3(vec3(cloudAt, uClouds.x * .6)) * .68 + noise3(vec3(cloudAt * 2.7, 7.)) * .32;
        float shaded = 1. - smoothstep(.5, .68, cloud) * uClouds.y;
        reflectedLight.directDiffuse *= shaded; reflectedLight.directSpecular *= shaded;
      }`)}`;
  };
  material.customProgramCacheKey = () => name;
  return material;
};

const VERTEX = 'varying vec2 vAt;void main(){vAt=uv;gl_Position=vec4(position.xy,0.,1.);}';
/** From how high it is drawn, and how far down that reaches. */
const [HIGH, DEEP] = [40, 60];

export const createBounce = (renderer: WebGLRenderer) => {
  const target = (size: number, depth = false) => new WebGLRenderTarget(size, size, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: depth });
  const seen = target(512, true);
  seen.depthTexture = new DepthTexture(512, 512, FloatType);
  seen.depthTexture.minFilter = NearestFilter;
  seen.depthTexture.magFilter = NearestFilter;
  const [one, two, done] = [target(192), target(192), target(192)];
  const eye = new OrthographicCamera(-1, 1, 1, -1, 0.1, DEEP);
  eye.up.set(0, 0, -1);
  const flat = new Mesh(new PlaneGeometry(2, 2));
  flat.frustumCulled = false;
  const stage = new Scene();
  stage.add(flat);
  const plain = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  /** Colour and height together, each the middle of what lies there. */
  const pack = new ShaderMaterial({
    vertexShader: VERTEX, depthTest: false, depthWrite: false,
    uniforms: { uFrom: { value: seen.texture }, uDepth: { value: seen.depthTexture } },
    fragmentShader: `uniform sampler2D uFrom;uniform sampler2D uDepth;varying vec2 vAt;
      void main(){vec4 sum=vec4(0.);for(int x=0;x<3;x++)for(int y=0;y<3;y++){vec2 at=vAt+(vec2(float(x),float(y))-1.)/512.;
        vec4 c=texture2D(uFrom,at);float d=texture2D(uDepth,at).r;
        // Where there is nothing there is water or the table.
        sum+=c.a<.5?vec4(.1,.16,.18,-.3):vec4(min(c.rgb,vec3(3.)),${HIGH.toFixed(1)}-.1-d*${(DEEP - 0.1).toFixed(1)});}
        gl_FragColor=sum/9.;}`,
  });
  const blur = new ShaderMaterial({
    vertexShader: VERTEX, depthTest: false, depthWrite: false,
    uniforms: { uFrom: { value: one.texture }, uStep: { value: new Vector2() } },
    fragmentShader: `uniform sampler2D uFrom;uniform vec2 uStep;varying vec2 vAt;
      void main(){vec4 sum=vec4(0.);float all=0.;for(int i=-4;i<=4;i++){float w=exp(-float(i*i)*.11);sum+=texture2D(uFrom,vAt+uStep*float(i))*w;all+=w;}gl_FragColor=sum/all;}`,
  });
  const pass = (material: ShaderMaterial, to: WebGLRenderTarget) => {
    flat.material = material;
    renderer.setRenderTarget(to);
    renderer.render(stage, plain);
  };
  return {
    seen,
    /** Has the graphics code for it made, without drawing anything yet. */
    prepare() {
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(one);
      for (const material of [pack, blur]) {
        flat.material = material;
        renderer.compile(stage, plain);
      }
      renderer.setRenderTarget(before);
    },
    /** Draws the city from above, around a spot. */
    draw(scene: Scene, x: number, z: number, half: number) {
      Object.assign(eye, { left: -half, right: half, top: half, bottom: -half });
      eye.position.set(x, HIGH, z);
      eye.lookAt(x, 0, z);
      eye.updateProjectionMatrix();
      eye.updateMatrixWorld();
      const shadows = renderer.shadowMap.needsUpdate;
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(seen);
      renderer.clear();
      renderer.render(scene, eye);
      pass(pack, one);
      // About as wide as a street with its houses, however much is in the picture.
      const wide = Math.max(0.6, Math.min(2.2, (0.26 / half) * 96 / 2.2));
      blur.uniforms.uFrom.value = one.texture;
      blur.uniforms.uStep.value.set(wide / 192, 0);
      pass(blur, two);
      blur.uniforms.uFrom.value = two.texture;
      blur.uniforms.uStep.value.set(0, wide / 192);
      pass(blur, done);
      renderer.setRenderTarget(null);
      renderer.shadowMap.needsUpdate = shadows;
      bounce.uBounce.value = done.texture;
      bounce.uBounceAt.value.set(x, z, half, 1);
    },
    /** For boards with no city on them. */
    off() { bounce.uBounceAt.value.w = 0; },
    dispose() {
      [seen, one, two, done].forEach((each) => each.dispose());
      [pack, blur].forEach((each) => each.dispose());
    },
  };
};
