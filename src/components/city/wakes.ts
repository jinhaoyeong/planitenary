import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, HalfFloatType, LinearFilter, Mesh, OneFactor, Scene, ShaderMaterial, WebGLRenderTarget, type PerspectiveCamera, type WebGLRenderer } from 'three';
import { placeAlong, type Lane, type Place } from './lanes';

/**
 * What boats do to the water: a V of waves from the bow, rounder ones that
 * follow the stern, and the foam of the screws. All of it is drawn along the
 * way the boat has come, as seen by the camera, into a picture of its own.
 * The water reads there how far it leans, and so whatever it reflects breaks
 * up behind a boat and settles again.
 */

const ROWS = 28;
const MOST = 28;

export interface Wake {
  lane: Lane;
  /** Where the boat is along its lane, which way it goes, and how far to its own side it keeps. */
  at: number;
  way: 1 | -1;
  off: number;
  size: number;
  speed: number;
  /** 0 to 1: how much of the boat there is. */
  shown: number;
}

const material = () => new ShaderMaterial({
  vertexShader: `attribute vec4 trail;attribute vec4 boat;varying vec2 vAt;varying vec4 vBoat;varying float vFar;
    void main(){vAt=trail.xy;vFar=trail.z;vBoat=boat;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  // vAt: how far behind the bow, and to which side. vBoat: which way it goes there, its size and its speed.
  fragmentShader: `varying vec2 vAt;varying vec4 vBoat;varying float vFar;
    float high(vec2 at){
      float size=vBoat.z;float back=max(at.x,0.);float side=abs(at.y);
      float wave=6.2832/(.075+.42*vBoat.w);
      // Along the two arms, which widen and weaken as they grow old.
      float wide=.03*size+back*.062;float off=(side-.075*size-back*.335)/wide;
      float arm=exp(-off*off*.8)*cos(off*2.5)*(.93+.07*cos(back*wave*1.6))*(.3+.7*exp(-back/(9.*vBoat.w)));
      // Between them, rounder waves that follow the boat; they are gone well before the arms are.
      float inside=1.-smoothstep(-1.2,.3,off);
      float after=cos(wave*(back+side*side*.9/(back+.15)))*inside*exp(-back/(3.2*vBoat.w))*exp(-side*side/(.012+back*back*.05))*.42;
      return (arm+after)*smoothstep(-.04,.05,at.x);
    }
    void main(){
      float size=vBoat.z;float e=.007;
      float fade=(1.-smoothstep(.45,1.,vFar))*smoothstep(.02,.12,vBoat.w);
      float along=(high(vAt+vec2(e,0.))-high(vAt-vec2(e,0.)));float beside=(high(vAt+vec2(0.,e))-high(vAt-vec2(0.,e)));
      vec2 way=vBoat.xy;vec2 lean=(-way*along+vec2(-way.y,way.x)*beside)*fade*clamp(size*2.4,.75,1.7);
      float stern=vAt.x-size*.86;float side=abs(vAt.y);
      float wash=(1.-smoothstep(.25,1.,side/(size*(.085+.07*min(1.,max(0.,stern)/.7)))))*smoothstep(-.03,.06,stern)*exp(-max(0.,stern)/(5.5*vBoat.w));
      float off=(side-.075*size-max(0.,vAt.x)*.335)/(.03*size+max(0.,vAt.x)*.062);
      float bow=exp(-off*off*1.8)*exp(-max(0.,vAt.x)/(3.4*vBoat.w))*smoothstep(-.03,.05,vAt.x);
      gl_FragColor=vec4(lean*.64,(wash*.96+bow*.82)*fade,1.);
    }`,
  side: DoubleSide,
  depthTest: false,
  depthWrite: false,
  transparent: true,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  blendDst: OneFactor,
});

export const makeWakes = (renderer: WebGLRenderer) => {
  const target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const geometry = new BufferGeometry();
  const own = Object.fromEntries((['position', 'trail', 'boat'] as const).map((name) => {
    const attribute = new BufferAttribute(new Float32Array(MOST * (ROWS + 1) * 2 * (name === 'position' ? 3 : 4)), name === 'position' ? 3 : 4).setUsage(DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
    return [name, attribute];
  })) as Record<'position' | 'trail' | 'boat', BufferAttribute>;
  const faces: number[] = [];
  for (let boat = 0; boat < MOST; boat += 1) {
    for (let row = 0; row < ROWS; row += 1) {
      const at = (boat * (ROWS + 1) + row) * 2;
      faces.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
    }
  }
  geometry.setIndex(faces);
  const mesh = new Mesh(geometry, material());
  mesh.frustumCulled = false;
  const scene = new Scene();
  scene.add(mesh);
  const [here, ahead]: Place[] = [[0, 0, 0], [0, 0, 0]];

  return {
    texture: target.texture,
    resize(width: number, height: number) { target.setSize(Math.max(2, width >> 1), Math.max(2, height >> 1)); },
    /** Draws the wakes of these boats as the camera sees them. Tells whether there are any. */
    draw(wakes: Wake[], camera: PerspectiveCamera): boolean {
      const [position, trail, boat] = [own.position.array, own.trail.array, own.boat.array];
      let count = 0;
      for (const { lane, at, way, off, size, speed, shown } of wakes) {
        if (count >= MOST || shown <= 0 || speed < 0.02) continue;
        // As far back as it was some fifteen seconds ago.
        const long = Math.min(4, speed * 19);
        const bow = size * 0.46;
        for (let row = 0; row <= ROWS; row += 1) {
          const t = row / ROWS;
          const back = long * t ** 1.5 - 0.06;
          const spot = at + (bow - back) * way;
          placeAlong(lane, spot, here);
          placeAlong(lane, spot + 0.16 * way, ahead);
          let [dx, dz] = [ahead[0] - here[0], ahead[2] - here[2]];
          const step = Math.hypot(dx, dz) || 1;
          [dx, dz] = [dx / step, dz / step];
          const wide = 0.16 * size + Math.max(0, back) * 0.52;
          const isThere = spot > 0 && spot < lane.length ? shown : 0;
          for (const side of [-1, 1]) {
            const i = (count * (ROWS + 1) + row) * 2 + (side + 1) / 2;
            const far = off + side * wide;
            position.set([here[0] - dz * far, here[1] + 0.002, here[2] + dx * far], i * 3);
            trail.set([back, side * wide, isThere ? t : 1, 0], i * 4);
            boat.set([dx, dz, size, speed * isThere], i * 4);
          }
        }
        count += 1;
      }
      geometry.setDrawRange(0, count * ROWS * 6);
      if (!count) return false;
      Object.values(own).forEach((attribute) => { attribute.needsUpdate = true; });
      const { autoUpdate } = renderer.shadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.setClearAlpha(0);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate = autoUpdate;
      return true;
    },
  };
};
