import { Color, Frustum, InstancedMesh, Matrix4, Object3D, Sphere, Vector3, type BufferGeometry, type Material, type PerspectiveCamera } from 'three';
import { Kit, STUFF, type Builder } from './kit';

export interface CityTree {
  x: number;
  y: number;
  z: number;
  size: number;
  crown: number;
  gone: boolean;
  /** Gone for the plan, not only for an idea. */
  cut: boolean;
  wood: InstancedMesh;
  slot: number;
  close: Builder;
}

interface Forest {
  trees: CityTree[];
  islands: ReadonlyMap<{ at: [number, number] }, { group: { visible: boolean }; trees: CityTree[] }>;
}

const TREE_SCALE = 2.9;

// Rotating a tree or switching its geometry on zoom must never make it
// grow through a wall. Include displacement from peak gusts in SWAY.
export function crownSpread(shape: BufferGeometry) {
  const { position, paint } = shape.attributes;
  let radius = 0;
  for (let i = 0; i < position.count; i++) {
    const sway = paint.getW(i) === STUFF.leaves ? Math.max(0, position.getY(i)) * 0.176 : 0;
    radius = Math.max(radius, Math.hypot(position.getX(i), position.getZ(i)) + sway);
  }
  return radius * TREE_SCALE;
}

const placer = new Object3D();
function matrixFor(tree: CityTree, size: number, dx = 0, dz = 0) {
  placer.position.set(tree.x + dx, tree.y, tree.z + dz);
  placer.rotation.set(0, tree.slot * 2.4, 0);
  placer.scale.setScalar(size * TREE_SCALE);
  placer.updateMatrix();
  return placer.matrix;
}

export function setTree(tree: CityTree, size: number) {
  tree.wood.setMatrixAt(tree.slot, matrixFor(tree, size));
}

// The city can contain thousands of trees. Share a small pool of detailed
// instances across all cities, replacing only the largest trees on screen.
export function makeTreeDetail(scene: Object3D, paint: Material, capacity: number) {
  const batches = new Map<Builder, InstancedMesh>();
  const shown = new Set<CityTree>();
  const tint = new Color();
  const view = new Frustum();
  const bounds = new Sphere();
  const clip = new Matrix4();
  const eye = new Vector3();
  const forward = new Vector3();
  const lastDirection = new Vector3();
  let lastCity: Forest | null = null;
  let lastHeight = 0, lastAspect = 0;
  let dirty = false;
  let changed = false;

  function batch(build: Builder) {
    let mesh = batches.get(build);
    if (!mesh) {
      const kit = new Kit();
      build(kit);
      mesh = new InstancedMesh(kit.build(), paint, capacity);
      mesh.count = 0;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      batches.set(build, mesh);
      scene.add(mesh);
    }
    return mesh;
  }

  function resizeTree(tree: CityTree, size: number) {
    setTree(tree, size);
    tree.wood.instanceMatrix.addUpdateRange(tree.slot * 16, 16);
    tree.wood.instanceMatrix.needsUpdate = true;
  }

  function update(city: Forest | null, camera: PerspectiveCamera, height: number) {
    if (!city && !lastCity) return;
    camera.getWorldDirection(forward);
    if (!dirty && city === lastCity && height === lastHeight && camera.aspect === lastAspect &&
        eye.distanceToSquared(camera.position) < 0.0016 && lastDirection.dot(forward) > 0.9998) return;
    lastCity = city;
    lastHeight = height;
    lastAspect = camera.aspect;
    eye.copy(camera.position);
    lastDirection.copy(forward);
    view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));

    const pixels = height * camera.projectionMatrix.elements[5] / 2;
    const visible: { tree: CityTree; dx: number; dz: number; score: number }[] = [];
    function scan(trees: CityTree[], dx: number, dz: number) {
      for (const tree of trees) {
        if (tree.gone) continue;
        const x = tree.x + dx, z = tree.z + dz;
        const h = tree.size * TREE_SCALE;
        const y = tree.y + h * 0.55;
        const depth = (x - eye.x) * forward.x + (y - eye.y) * forward.y + (z - eye.z) * forward.z;
        if (depth <= 0 || h * pixels < depth * 23) continue;
        bounds.center.set(x, y, z);
        bounds.radius = h * 0.7 + 0.1;
        if (!view.intersectsSphere(bounds)) continue;
        // A small preference for the existing selection avoids flickering at the threshold.
        const score = h * pixels / depth * (shown.has(tree) ? 1.15 : 1);
        if (score > 26) visible.push({ tree, dx, dz, score });
      }
    }
    if (city) {
      scan(city.trees, 0, 0);
      for (const [{ at }, island] of city.islands) {
        if (island.group.visible) scan(island.trees, at[0], at[1]);
      }
    }
    if (visible.length > capacity) {
      visible.sort((a, b) => b.score - a.score);
      visible.length = capacity;
    }
    if (!dirty && visible.length === shown.size && visible.every(({ tree }) => shown.has(tree))) return;
    dirty = false;
    if (visible.length || shown.size) changed = true;
    for (const tree of shown) resizeTree(tree, tree.gone ? 0 : tree.size);
    shown.clear();
    for (const mesh of batches.values()) mesh.count = 0;
    for (const { tree, dx, dz } of visible) {
      const mesh = batch(tree.close);
      tree.wood.getColorAt(tree.slot, tint);
      mesh.setColorAt(mesh.count, tint);
      mesh.setMatrixAt(mesh.count++, matrixFor(tree, tree.size, dx, dz));
      resizeTree(tree, 0);
      shown.add(tree);
    }
    for (const mesh of batches.values()) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }
  // Compile one species between city loading steps rather than building
  // several thousand triangles in response to the first zoom gesture.
  function prepare(build: Builder) {
    if (batches.has(build)) return false;
    batch(build);
    return true;
  }

  function shadowsChanged() {
    const result = changed;
    changed = false;
    return result;
  }

  function spread(close: Builder, far: BufferGeometry) {
    return Math.max(crownSpread(batch(close).geometry), crownSpread(far));
  }

  return { prepare, spread, update, shadowsChanged, invalidate: () => { dirty = true; } };
}
