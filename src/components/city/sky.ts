import { BackSide, HalfFloatType, Mesh, PerspectiveCamera, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, WebGLRenderTarget, type Texture, type WebGLRenderer } from 'three';
import { GRAIN } from './materials';
import { allReady, nextFrame } from './ready';

/** What three.js keeps to itself: the code that blurs a sky for rough things to reflect. */
interface Inside { _setSize?: (size: number) => void; _allocateTargets?: () => WebGLRenderTarget; _ggxMaterial?: ShaderMaterial | null }
/** How many looks at the sky make one blurred dot. Its own 256 can keep a computer busy for many seconds before the first is drawn. */
const LOOKS = 48;

/** Skies for glass, metal and water to reflect, by day and by night. Painted here, so nothing has to be fetched. */
export const makeSkies = (renderer: WebGLRenderer) => {
  const skies: { day: Texture | null; dark: Texture | null } = { day: null, dark: null };
  const sky = (shape: SphereGeometry, isNight: boolean) => {
    const material = new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 vWay;void main(){vWay=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vWay;${GRAIN}
        void main(){
          vec3 way = normalize(vWay); float up = way.y;
          ${isNight ? `
          vec3 sky = mix(vec3(.24,.25,.36), vec3(.11,.16,.27), smoothstep(-.02,.6,up));
          sky += vec3(.42,.17,.2) * exp(-abs(up)*9.);
          sky += vec3(.7,.75,1.) * smoothstep(.985,.999,dot(way,normalize(vec3(-.4,.7,.5)))) * 3.;
          vec3 ground = vec3(.12,.11,.14);
          vec2 cell = vec2(atan(way.z,way.x)*22., up*34.);
          sky += vec3(1.,.66,.34) * step(.8,hash21(floor(cell))) * step(-.01,up) * step(up, .05+.1*hash21(vec2(floor(cell.x*.5),2.))) * .9;
          ` : `
          vec3 sky = mix(vec3(1.,.9,.86), vec3(.36,.58,.9), smoothstep(-.02,.75,up));
          float cloud = smoothstep(.46,.74, grain(vec3(way.x,way.y*2.4,way.z)*3.4/(.35+max(up,0.))));
          sky = mix(sky, vec3(1.18,1.13,1.1), cloud*.75*smoothstep(.02,.25,up));
          float sun = dot(way, normalize(vec3(24.,41.,19.)));
          sky += vec3(1.,.86,.66) * (pow(max(sun,0.),24.)*.9 + smoothstep(.988,.997,sun)*14.);
          vec3 ground = vec3(.72,.62,.62);
          `}
          gl_FragColor = vec4(mix(ground, sky, smoothstep(-.06,.02,up)), 1.);
        }`,
    });
    const mesh = new Mesh(shape, material);
    return { scene: new Scene().add(mesh), mesh, material };
  };
  /** Paints them, once the code for it is ready. */
  const paint = async () => {
    const maker = new PMREMGenerator(renderer);
    const shape = new SphereGeometry(50, 48, 32);
    const both = { day: sky(shape, false), dark: sky(shape, true) };
    const inside = maker as unknown as Inside;
    // Made ready here with its own code; it uses the same again when it paints.
    inside._setSize?.(256);
    const spare = inside._allocateTargets?.() ?? new WebGLRenderTarget(4, 4, { type: HalfFloatType });
    const blur = inside._ggxMaterial;
    if (blur) blur.defines.GGX_SAMPLES = LOOKS;
    const eye = new PerspectiveCamera();
    try {
      await allReady(renderer, () => {
        const before = renderer.getRenderTarget();
        renderer.setRenderTarget(spare);
        for (const { scene } of Object.values(both)) renderer.compile(scene, eye);
        if (blur) renderer.compile(new Scene().add(new Mesh(shape, blur)), eye);
        renderer.setRenderTarget(before);
      });
      for (const time of ['day', 'dark'] as const) {
        skies[time] = maker.fromScene(both[time].scene, 0, 1, 100).texture;
        await nextFrame();
      }
    } finally {
      spare.dispose();
      shape.dispose();
      Object.values(both).forEach(({ material }) => material.dispose());
      maker.dispose();
    }
  };
  return Object.assign(skies, { paint });
};
