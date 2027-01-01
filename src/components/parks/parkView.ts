import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DataTexture,
  DirectionalLight,
  EquirectangularReflectionMapping,
  Float32BufferAttribute,
  HemisphereLight,
  Mesh,
  MOUSE,
  OrthographicCamera,
  PCFShadowMap,
  Points,
  Raycaster,
  Scene,
  ShaderMaterial,
  TOUCH,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { paintedMaterial } from '../city/materials';
import { PARKS, type ParkId, type Place } from '../../lib/parks';
import { buildPark } from './grounds';

// A pale sky, warm horizon and dark ground in the gold, water and glass.
function reflections() {
  const data = new Uint8Array(64 * 32 * 4);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 64; x++) {
      const level = Math.max(0, y - 16);
      data.set(y < 15 ? [87, 78, 58, 255] : [238 - level * 12, 226 - level * 7, 221 + level * 2, 255], (y * 64 + x) * 4);
    }
  const sky = new DataTexture(data, 64, 32);
  sky.mapping = EquirectangularReflectionMapping;
  sky.needsUpdate = true;
  return sky;
}

// A soft falloff around lamps, occluded by the buildings in front of them.
function halos(geometry: BufferGeometry) {
  const { paint, position } = geometry.attributes;
  const points: number[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < paint.count; i++) {
    if (paint.getW(i) !== 8) continue;
    const p = new Vector3().fromBufferAttribute(position, i);
    const key = p.clone().multiplyScalar(6).round().toArray().join();
    if (!seen.has(key)) points.push(p.x, p.y, p.z);
    seen.add(key);
  }
  return points;
}

export function parkView(
  host: HTMLElement,
  id: ParkId,
  night: boolean,
  onPick: (p: Place) => void,
  ready: () => void,
  failed: () => void,
) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-label', '3D park map');
  canvas.setAttribute('role', 'img');
  host.prepend(canvas);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new Scene();
  const env = reflections();
  scene.environment = env;
  const sun = new DirectionalLight(0xffedcf, 2.5);
  sun.position.set(-6, 10, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 28 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00021;
  sun.shadow.normalBias = 0.009;
  sun.shadow.radius = 1.8;
  const fill = new HemisphereLight(0xeef7ff, 0xffdec3, 0.6);
  const rim = new DirectionalLight(0xffd9a3, 0.45);
  rim.position.set(3, 4, -6);
  scene.add(sun, sun.target, fill, rim);

  const camera = new OrthographicCamera(-6, 6, 6, -6, 0.1, 60);
  const controls = new MapControls(camera, canvas);
  controls.minZoom = 0.84;
  controls.maxZoom = 8;
  controls.minPolarAngle = 0.04;
  controls.maxPolarAngle = 1.24;
  controls.zoomSpeed = 1.02;
  controls.maxTargetRadius = 5.46;
  controls.rotateSpeed = 0.65;
  controls.zoomToCursor = true;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dark = { value: night ? 1 : 0 };
  const clock = { value: 0 };
  const light = { value: new Vector3() };
  const paint = paintedMaterial({ value: 0.62 }, undefined, { value: new Color('#ffd086') });
  const shade = paint.onBeforeCompile;
  paint.onBeforeCompile = (shader, gl) => {
    shade.call(paint, shader, gl);
    // Never share the city's clock, shadow atlas or WebGL textures across contexts.
    Object.assign(shader.uniforms, {
      uNight: dark,
      uDusk: dark,
      uTime: clock,
      uSun: light,
      uBoard: { value: 1 },
      uBounceAt: { value: new Vector4(0, 0, 1, 0) },
      uBounce: { value: null },
      uClouds: { value: new Vector2() },
    });
  };
  const glow = new ShaderMaterial({
    depthWrite: false,
    transparent: true,
    blending: AdditiveBlending,
    uniforms: { scale: { value: 1 }, night: dark },
    vertexShader:
      'uniform float scale; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=scale; }',
    fragmentShader:
      'uniform float night; void main(){float a=length(gl_PointCoord-.5); gl_FragColor=vec4(1.,.54,.17,night*.56*pow(max(0.,1.-2.*a),3.));}',
  });
  const glowPoints = new Points(new BufferGeometry(), glow);
  const bulbs: number[] = [];
  const parts: Mesh[] = [];
  const park = PARKS[id];
  const anchors = park.places.map((p) => new Vector3(p.x, 0.7, p.z));
  const pins = Array.from(host.querySelectorAll<HTMLElement>('[data-park-pin]'));
  let width = 0,
    height = 0,
    size = 1;
  let alive = true,
    loaded = false,
    dirty = true,
    frame = 0;
  let goal: { at: Vector3; zoom: number; offset: Vector3 } | undefined;
  const motion = (p?: Place) => {
    const tall = p && (p.feature === 'castle' || p.feature === 'volcano');
    const angle = p ? 0.96 : 0.567;
    const yaw = p ? 0.24 : 0;
    goal = {
      at: p ? new Vector3(p.x, tall ? 0.95 : 0.45, p.z) : new Vector3(0, 0.23, 0.11),
      zoom: p ? (tall || p.feature === 'gate' ? 2.84 : 4.36) : 1,
      offset: new Vector3(Math.sin(yaw) * Math.sin(angle), Math.cos(angle), Math.cos(yaw) * Math.sin(angle)).multiplyScalar(20),
    };
    dirty = true;
  };
  const reset = () => motion();
  reset();
  camera.position.copy(goal!.at).add(goal!.offset);
  controls.target.copy(goal!.at);
  controls.update();
  const resize = () => {
    width = host.clientWidth;
    height = host.clientHeight;
    if (!width || !height) return;
    size = Math.min(width / 11.97, height / 10.65);
    camera.left = -width / (2 * size);
    camera.right = -camera.left;
    camera.top = height / (2 * size);
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(2.5, Math.max(devicePixelRatio, 1.2), Math.sqrt(2000000 / (width * height))));
    renderer.setSize(width, height, false);
    dirty = true;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  // Open closer on portrait screens. Reset always fits the full outline.
  if (goal && width > 0) camera.zoom = goal.zoom = Math.min(1.56, Math.max(1, (height / width) * 0.89));
  camera.updateProjectionMatrix();
  function setNight(isNight: boolean) {
    dark.value = isNight ? 1 : 0;
    sun.intensity = isNight ? 1.17 : 2.36;
    sun.color.set(isNight ? '#92abff' : '#ffeed4');
    scene.environmentIntensity = isNight ? 0.22 : 0.97;
    fill.intensity = isNight ? 0.28 : 0.77;
    fill.color.set(isNight ? '#93a4f9' : '#edf6ff');
    rim.color.set(isNight ? '#ef8dff' : '#ffdbbb');
    rim.intensity = isNight ? 1.36 : 0.54;
    glowPoints.visible = isNight;
    dirty = true;
  }
  setNight(night);

  const ray = new Raycaster();
  const down = new Vector2();
  function press(e: PointerEvent) {
    if (e.isPrimary && e.button === 0) down.set(e.clientX, e.clientY);
    else down.set(Infinity, Infinity);
  }
  function release(e: PointerEvent) {
    if (!loaded || down.distanceTo(new Vector2(e.clientX, e.clientY)) > 6 || !e.isPrimary) return;
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((e.clientX - rect.left) / width) * 2 - 1, 1 - ((e.clientY - rect.top) / height) * 2), camera);
    const hit = ray.intersectObjects(parts, false)[0];
    const index = hit ? parts.indexOf(hit.object as Mesh) - 1 : -1;
    if (index >= 0) onPick(park.places[index]);
  }
  canvas.addEventListener('pointerdown', press);
  canvas.addEventListener('pointerup', release);
  controls.addEventListener('start', () => {
    goal = undefined;
  });
  controls.addEventListener('change', () => {
    dirty = true;
  });
  const lost = () => {
    if (alive) failed();
  };
  canvas.addEventListener('webglcontextlost', lost);

  const meshes = buildPark(id);
  let previous = 0;
  function draw(now: number) {
    if (!alive) return;
    frame = requestAnimationFrame(update);
    if (!width || !height || document.hidden || host.getAttribute('aria-hidden') === 'true') return;
    if (!loaded) {
      const start = performance.now();
      do {
        const next = meshes.next();
        if (next.done) {
          glowPoints.geometry.setAttribute('position', new Float32BufferAttribute(bulbs, 3));
          scene.add(glowPoints);
          renderer.shadowMap.needsUpdate = true;
          loaded = true;
          dirty = true;
          break;
        }
        const mesh = new Mesh(next.value, paint);
        mesh.castShadow = mesh.receiveShadow = true;
        scene.add(mesh);
        if (parts.length > 0) {
          mesh.geometry.computeBoundingBox();
          anchors[parts.length - 1].y = mesh.geometry.boundingBox!.max.y + 0.06;
        }
        parts.push(mesh);
        bulbs.push(...halos(mesh.geometry));
      } while (performance.now() - start < 10);
      if (!loaded) return;
      ready();
    }
    if (goal) {
      const offset = camera.position.clone().sub(controls.target);
      const t =
        reduced ||
        controls.target.distanceTo(goal.at) + offset.distanceTo(goal.offset) + Math.abs(camera.zoom - goal.zoom) < 0.022
          ? 1
          : 1 - Math.exp(-Math.min(0.08, (now - previous) / 1000) * 12);
      controls.target.lerp(goal.at, t);
      camera.position.copy(controls.target).add(offset.lerp(goal.offset, t));
      camera.zoom += (goal.zoom - camera.zoom) * t;
      camera.updateProjectionMatrix();
      controls.update();
      if (t === 1) goal = undefined;
      dirty = true;
    }
    if (!dirty && (reduced || now - previous < 67)) return;
    clock.value = reduced ? 0 : now / 1000;
    previous = now;
    camera.updateMatrixWorld();
    light.value.copy(sun.position).transformDirection(camera.matrixWorldInverse);
    glow.uniforms.scale.value = Math.min(112, size * camera.zoom * 0.52 * renderer.getPixelRatio());
    if (dirty) {
      pins.forEach((pin, i) => {
        const point = anchors[i].clone().project(camera);
        const x = ((point.x + 1) * width) / 2,
          y = ((1 - point.y) * height) / 2;
        pin.style.visibility = x < 9 || x > width - 9 || y < 16 || y > height ? 'hidden' : 'visible';
        pin.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-94%)';
      });
    }
    renderer.render(scene, camera);
    dirty = false;
  }
  function update(now: number) {
    try {
      draw(now);
    } catch (error) {
      console.error('Could not draw the park', error);
      cancelAnimationFrame(frame);
      failed();
    }
  }
  frame = requestAnimationFrame(update);
  return {
    reset,
    setNight,
    focus: motion,
    zoom(factor: number) {
      goal = undefined;
      camera.zoom = Math.min(controls.maxZoom, Math.max(controls.minZoom, camera.zoom * factor));
      camera.updateProjectionMatrix();
      dirty = true;
    },
    turn(enabled: boolean) {
      controls.mouseButtons.LEFT = enabled ? MOUSE.ROTATE : MOUSE.PAN;
      controls.touches.ONE = enabled ? TOUCH.ROTATE : TOUCH.PAN;
    },
    dispose() {
      alive = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('pointerdown', press);
      canvas.removeEventListener('pointerup', release);
      controls.dispose();
      parts.forEach((mesh) => mesh.geometry.dispose());
      glowPoints.geometry.dispose();
      glow.dispose();
      sun.shadow.dispose();
      paint.dispose();
      env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
