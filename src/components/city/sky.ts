import { BackSide, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, type Texture, type WebGLRenderer } from 'three';
import { GRAIN } from './materials';

/** Skies for glass, metal and water to reflect, by day and by night. Painted here, so nothing has to be fetched. */
export const makeSkies = (renderer: WebGLRenderer): { day: Texture; dark: Texture; dispose: () => void } => {
  const maker = new PMREMGenerator(renderer);
  const paint = (isNight: boolean) => {
    const scene = new Scene();
    const shape = new SphereGeometry(50, 48, 32);
    const material = new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 vWay;void main(){vWay=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vWay;${GRAIN}
        void main(){
          vec3 way = normalize(vWay); float up = way.y;
          ${isNight ? `
          vec3 sky = mix(vec3(.12,.07,.18), vec3(.018,.02,.07), smoothstep(-.02,.55,up));
          sky += vec3(.42,.17,.2) * exp(-abs(up)*9.);
          sky += vec3(.7,.75,1.) * smoothstep(.985,.999,dot(way,normalize(vec3(-.4,.7,.5)))) * 3.;
          vec3 ground = vec3(.05,.03,.07);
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
    scene.add(new Mesh(shape, material));
    const { texture } = maker.fromScene(scene, 0, 1, 100);
    shape.dispose();
    material.dispose();
    return texture;
  };
  const [day, dark] = [paint(false), paint(true)];
  maker.dispose();
  return { day, dark, dispose: () => { day.dispose(); dark.dispose(); } };
};
