import { BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';

/** A few flocks that circle over the city by day. Drawn in one go; all of their flight is worked out on the card. */
export const makeBirds = () => {
  const wings = new BufferGeometry();
  // Long bent wings like a gull's, and a slim body. How high a corner is says how far out on the wing it is.
  wings.setAttribute('position', new BufferAttribute(new Float32Array([
    0.05, 0, 0.16, 0.05, 0, -0.12, 0.5, 0.6, 0.02, 0.05, 0, 0.16, 0.5, 0.6, 0.02, 0.48, 0.6, 0.2, 0.48, 0.6, 0.2, 0.5, 0.6, 0.02, 1, 0.75, -0.16,
    -0.05, 0, 0.16, -0.5, 0.6, 0.02, -0.05, 0, -0.12, -0.05, 0, 0.16, -0.48, 0.6, 0.2, -0.5, 0.6, 0.02, -0.48, 0.6, 0.2, -1, 0.75, -0.16, -0.5, 0.6, 0.02,
    0, 0, 0.42, 0.06, 0, 0, -0.06, 0, 0, 0.06, 0, 0, 0, 0, -0.42, -0.06, 0, 0,
  ]), 3));
  const shape = new InstancedBufferGeometry();
  shape.setAttribute('position', wings.getAttribute('position'));
  const count = 21;
  const own = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    const flock = Math.floor(i / 7);
    const [row, hand] = [Math.ceil((i % 7) / 2), i % 2 ? 1 : -1];
    // In a loose V behind the first.
    own.set([flock, row * 0.05 + (i % 3) * 0.008, hand * row * 0.2 + ((i * 7) % 5) * 0.03, (i * 0.37) % 1], i * 4);
  }
  shape.setAttribute('own', new InstancedBufferAttribute(own, 4));
  shape.instanceCount = count;
  const uniforms = { uTime: { value: 0 }, uMiddle: { value: new Vector3() }, uSpan: { value: 20 }, uShown: { value: 1 }, uTone: { value: new Color('#fbf7f4') } };
  const mesh = new Mesh(shape, new ShaderMaterial({
    uniforms,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float uTime;uniform vec3 uMiddle;uniform float uSpan;attribute vec4 own;varying float vLight;
      void main(){
        float way=own.x==1.?-1.:1.;float round=uSpan*(.3+.13*own.x);
        float angle=way*(uTime*.05*(1.+.2*own.x)-own.y)+own.x*2.1;
        vec2 out2=vec2(cos(angle),sin(angle));
        vec3 at=uMiddle+vec3(out2.x*(round+own.z*uSpan*.05),uSpan*(.13+.03*own.x)+sin(uTime*.4+own.w*6.)*.05,out2.y*(round+own.z*uSpan*.05));
        // They glide for a while, then beat their wings.
        float beat=sin(uTime*9.+own.w*6.28)*smoothstep(-.2,.4,sin(uTime*.55+own.w*9.+own.x));
        vec2 ahead=vec2(-out2.y,out2.x)*way;vec2 aside=vec2(-ahead.y,ahead.x);
        float size=uSpan*.0052;
        vec2 flat2=aside*position.x+ahead*position.z;
        at+=vec3(flat2.x,position.y*(.16+beat*.5),flat2.y)*size;
        vLight=1.-.3*smoothstep(.6,.75,position.y)-.12*step(position.y,0.);
        gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
      }`,
    fragmentShader: 'uniform vec3 uTone;uniform float uShown;varying float vLight;void main(){gl_FragColor=vec4(uTone*vLight,.95*uShown);}',
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return { mesh, uniforms };
};
