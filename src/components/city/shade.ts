import { BasicShadowMap, PCFShadowMap, ShaderChunk, type WebGLRenderer } from 'three';

/**
 * Whether the graphics chip can tell by itself if a spot lies in shade. Some answer that everything does, which leaves
 * a city as dark at noon as under a thunderstorm; the simulated iPhone is one of them. Tried once, on a few dots.
 */
const canTellShade = (gl: WebGL2RenderingContext) => {
  const shader = (type: number, source: string) => {
    const made = gl.createShader(type)!;
    gl.shaderSource(made, source);
    gl.compileShader(made);
    return made;
  };
  const program = gl.createProgram()!;
  const parts = [
    shader(gl.VERTEX_SHADER, `#version 300 es
void main() { gl_Position = vec4(gl_VertexID % 2 * 4 - 1, gl_VertexID / 2 * 4 - 1, 0, 1); }`),
    shader(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
precision highp sampler2DShadow;
uniform sampler2DShadow map;
out vec4 color;
void main() { color = vec4(texture(map, vec3(0.5, 0.5, 0.3)), texture(map, vec3(0.5, 0.5, 0.7)), 0, 1); }`),
  ];
  for (const part of parts) gl.attachShader(program, part);
  gl.linkProgram(program);

  const texture = (format: number, isDepth: boolean) => {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, 4, 4);
    for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, isDepth ? gl.LINEAR : gl.NEAREST);
    if (isDepth) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    }
    return made;
  };
  const frame = (attachment: number, made: WebGLTexture | null) => {
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, attachment, gl.TEXTURE_2D, made, 0);
    return buffer;
  };

  const answer = texture(gl.RGBA8, false);
  const depth = texture(gl.DEPTH_COMPONENT24, true);
  // Something halfway: what is nearer to the sun is lit, what is farther is not.
  const casting = frame(gl.DEPTH_ATTACHMENT, depth);
  gl.clearDepth(0.5);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  const reading = frame(gl.COLOR_ATTACHMENT0, answer);
  gl.viewport(0, 0, 4, 4);
  gl.useProgram(program);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const dot = new Uint8Array(4);
  gl.readPixels(1, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  for (const made of [casting, reading]) gl.deleteFramebuffer(made);
  for (const made of [answer, depth]) gl.deleteTexture(made);
  for (const part of parts) gl.deleteShader(part);
  gl.deleteProgram(program);
  return dot[0] > 200 && dot[1] < 50;
};

/** The same check done by hand on the four dots around, blended, so that the edges stay soft. */
const BY_HAND = `
      vec2 spot = shadowCoord.xy * shadowMapSize - 0.5;
      vec2 between = fract( spot );
      ivec2 corner = ivec2( floor( spot ) );
      ivec2 last = ivec2( shadowMapSize ) - 1;
      vec4 near = vec4(
        texelFetch( shadowMap, clamp( corner, ivec2( 0 ), last ), 0 ).r,
        texelFetch( shadowMap, clamp( corner + ivec2( 1, 0 ), ivec2( 0 ), last ), 0 ).r,
        texelFetch( shadowMap, clamp( corner + ivec2( 0, 1 ), ivec2( 0 ), last ), 0 ).r,
        texelFetch( shadowMap, clamp( corner + ivec2( 1, 1 ), ivec2( 0 ), last ), 0 ).r
      );
      vec4 lit = step( vec4( shadowCoord.z ), near );
      shadow = mix( mix( lit.x, lit.y, between.x ), mix( lit.z, lit.w, between.x ), between.y );
`;

/** Shade from the sun, on every device: by the graphics chip where it can, by hand where it cannot. */
export const setUpShade = (renderer: WebGLRenderer) => {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = PCFShadowMap;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const isAble = canTellShade(gl);
  renderer.resetState();
  if (isAble) return;
  renderer.shadowMap.type = BasicShadowMap;
  ShaderChunk.shadowmap_pars_fragment = ShaderChunk.shadowmap_pars_fragment.replace(
    /float depth = texture2D\( shadowMap, shadowCoord\.xy \)\.r;[\s\S]*?#endif/,
    BY_HAND,
  );
};
