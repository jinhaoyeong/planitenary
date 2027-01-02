import { Group, Object3D, type BufferGeometry } from 'three';
import { walkingMaterial } from './materials';
import { WALKERS } from './models/folk';
import { walkerBatch, walkerShape } from './models/walker';
import type { Stroll } from './models/town';
import type { Builder } from './kit';

/** The people who walk round the lanes of the two boards. */
export const makeStrollers = (shapeOf: (build: Builder) => BufferGeometry) => {
  const group = new Group();
  const placer = new Object3D();
  let crews: (ReturnType<typeof walkerBatch> & { strolls: (Stroll & { gone: number; facing: number; phase: number })[] })[] = [];
  let shapes: BufferGeometry[] | null = null;
  let material: ReturnType<typeof walkingMaterial> | null = null;

  const move = (elapsed: number) => {
    for (const { mesh, gait, strolls } of crews) {
      strolls.forEach((stroll, i) => {
        const { x, z, w, d, y, pace, tall } = stroll;
        const round = (w + d) * 4;
        stroll.gone = (stroll.gone + pace * elapsed + round) % round;
        // Along the front, up the right, back and down again.
        const sides = [[w * 2, -w, d, 1, 0], [d * 2, w, d, 0, -1], [w * 2, w, -d, -1, 0], [d * 2, -w, -d, 0, 1]];
        let left = stroll.gone;
        const [, x0, z0, ax, az] = sides.find(([long]) => { if (left < long) return true; left -= long; return false; }) ?? sides[0];
        const way = Math.sign(pace);
        const to = Math.atan2(ax * way, az * way);
        const turn = Math.atan2(Math.sin(to - stroll.facing), Math.cos(to - stroll.facing));
        stroll.facing += elapsed ? turn * (1 - Math.exp(-elapsed * 9)) : turn;
        placer.position.set(x + x0 + ax * left, y, z + z0 + az * left);
        placer.rotation.set(0, stroll.facing, 0);
        placer.scale.setScalar(tall);
        placer.updateMatrix();
        mesh.setMatrixAt(i, placer.matrix);
        stroll.phase += Math.abs(pace) * elapsed * 7.4 / tall;
        gait.setXY(i, Math.sin(stroll.phase), Math.cos(stroll.phase));
      });
      gait.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  /** Sends these out, instead of whoever was there. */
  const send = (strolls: Stroll[]) => {
    crews.forEach(({ mesh }) => { group.remove(mesh); mesh.dispose(); });
    shapes ??= WALKERS.map((look) => walkerShape(look, true, shapeOf));
    material ??= walkingMaterial();
    crews = shapes.flatMap((shape, look) => {
      const own = strolls.filter((stroll) => stroll.look === look).map((stroll) => ({ ...stroll, gone: stroll.from * (stroll.w + stroll.d) * 4, facing: 0, phase: stroll.from * Math.PI * 2 }));
      if (!own.length) return [];
      const batch = walkerBatch(shape, material!, own.length);
      group.add(batch.mesh);
      return [{ ...batch, strolls: own }];
    });
    move(0);
  };
  return { group, send, move };
};
