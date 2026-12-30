/**
 * The wind of the whole city. Leaves, flags, waves, petals and the shadows of
 * clouds all read it here, so they lean and drift the same way, and a gust
 * that runs over the river goes on through the trees behind it.
 */
export const WIND_WAY: [x: number, z: number] = [0.914, 0.406];

/** For shaders that know `uTime`: WIND is where it blows to, `gustAt` how hard it blows at a spot, from 0 to 1. */
export const WIND = `
#define WIND vec2(${WIND_WAY.join(',')})
float gustAt(vec2 at){float along=dot(at,WIND);float beside=dot(at,vec2(-WIND.y,WIND.x));
  return clamp(.5+.32*sin(along*.62-uTime*.9+sin(beside*.45+uTime*.13)*1.4)+.24*sin(along*1.7+beside*.8-uTime*1.7),0.,1.);}
`;
