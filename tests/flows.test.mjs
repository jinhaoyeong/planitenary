import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import 'fake-indexeddb/auto';
import { ideaTime, identifyPlans } from '../src/lib/planEdits.ts';
import { merge3, mergeSaved } from '../src/lib/merge3.ts';
import { refreshPlanCosts } from '../src/lib/budgetPlans.ts';

// Run the browser storage and queue code without connecting to remote services.
// Resolve the same extensionless TypeScript imports Vite accepts.
globalThis.window = new EventTarget();
const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem(key, value) {
    const size = [...storage].reduce((n, [k, v]) => k === key ? n : n + v.length, value.length);
    if (size > 1_000_000) throw new Error('Quota exceeded');
    storage.set(key, String(value));
  },
  removeItem: key => storage.delete(key),
};
globalThis.backend = {};
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === './supabase' || specifier === './cloudSync') {
      const source = specifier === './supabase'
        ? 'export const supabase = globalThis.backend, isSupabaseConfigured = () => true, getSupabaseUserId = async () => supabase.owner'
        : 'export const isCloudSyncOn = () => false, deleteSharedFile = () => {}, uploadSharedFile = () => {}';
      return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
    }
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !specifier.endsWith('.ts') && context.parentURL?.endsWith('.ts')) {
      return next(specifier + '.ts', context);
    }
    return next(specifier, context);
  },
});
const { planDays, tripDates } = await import('../src/lib/tripCalendar.ts');
const store = await import('../src/lib/storageResilience.ts');
const photos = await import('../src/lib/photoStorage.ts');
const { pendingRow, queueRow, flushRow, currentRevision } = await import('../src/lib/accountRows.ts');
const { finishRestore, pausedRestores } = await import('../src/lib/restoreSync.ts');
const { getMfaStatus } = await import('../src/lib/authSecurity.ts');

test('an idea keeps a blank time and converts clock times without guessing', () => {
  for (const [input, expected] of [['', ''], ['3 pm', '15:00'], ['12:05 am', '00:05'],
    ['12 pm', '12:00'], ['23:59', '23:59'], ['24:00', null], ['5:78', null], ['soon', null]]) {
    assert.equal(ideaTime(input), expected);
  }
});

test('appended days carry an explicit year across New Year', () => {
  const days = planDays([{ city: 'Paris', days: 2 }], 3, new Date(2031, 11, 31));
  assert.deepEqual(days.map(day => day.date), ['2031-12-31', '2032-01-01']);
  assert.equal(tripDates({ days, coverYear: '2025' }).get(4).getFullYear(), 2032);
});

test('concurrent edits and additions survive the first upgrade from a legacy trip in both orders', () => {
  const old = { days: [{ day: 1, activities: [{ name: 'A' }] }] };
  const a = identifyPlans(old, true);
  const b = identifyPlans(old, true);
  a.days[0].activities[0].rating = 8;
  b.days[0].activities.push({ name: 'B' });
  const added = identifyPlans(b);
  for (const [left, right] of [[a, added], [added, a]]) {
    const merged = JSON.parse(mergeSaved(...[old, left, right].map(item => JSON.stringify(item))));
    assert.equal(merged.days[0].activities[0].rating, 8);
    assert.equal(merged.days[0].activities[1].name, 'B');
  }
});

test('independent new stops in an empty day get distinct IDs and neither disappears', () => {
  const trip = { days: [{ id: 'd', activities: [{ name: 'A' }] }] };
  const a = identifyPlans(trip).days[0].activities;
  const b = identifyPlans(trip).days[0].activities;
  assert.notEqual(a[0].id, b[0].id);
  assert.equal(merge3([], a, b).length, 2);
  assert.deepEqual(merge3(a, [], a), []);
});

test('budget changes with the plan and preserves manual estimates, entries, and deliberate removals', () => {
  const plan = { min: 100, max: 200, items: [{ id: 'auto-1-a', label: 'Meal', cost: '100' }] };
  const saved = refreshPlanCosts(undefined, plan);
  saved.min = 75;
  saved.items.push({ id: 'manual', cost: '50' });
  saved.items[0].label = 'Lunch';
  const added = { min: 150, max: 250, items: [{ ...plan.items[0], cost: '120' }, { id: 'auto-2-b', cost: '30' }] };
  const next = refreshPlanCosts(saved, added);
  assert.deepEqual([next.min, next.max], [75, 250]);
  assert.equal(next.items[0].label, 'Lunch');
  assert.deepEqual(next.items.map(item => item.cost), ['120', '30', '50']);
  next.items.splice(1, 1);
  assert.deepEqual(refreshPlanCosts(next, added).items.map(item => item.id), ['auto-1-a', 'manual']);
});

test('latest valid version wins, undo is selective, large history cannot block new saves', async () => {
  const key = 'checklist-data-one';
  for (const value of [[1, 2, 3], [1], [1, 4]]) assert.ok(store.saveToStorage(key, value));
  await store.restoreSelectedTripData('one', ['checklist'], 'itinerary-owner-one');
  assert.deepEqual(store.loadFromStorage(key), [1]);
  store.saveToStorage('budget-one', { min: 20 });
  assert.ok(await store.hasUndo('one'));
  assert.deepEqual(await store.restoreLastSnapshot('one'), ['checklist']);
  assert.deepEqual(store.loadFromStorage(key), [1, 4]);
  assert.equal(store.loadFromStorage('budget-one').min, 20);
  for (let i = 0; i < 35; i++) assert.ok(store.saveToStorage('large', { i, data: 'x'.repeat(250_000) }));
  assert.equal(store.loadFromStorage('large').i, 34);
  assert.equal(store.saveToStorage('large', 'x'.repeat(1_000_001)), false);
  assert.equal(store.loadFromStorage('large').i, 34);
});

test('a failed user lookup, denied read or empty remote list preserves an unsynced photo', async () => {
  const photo = { id: 'a', createdAt: '2026-01-01', dataUrl: 'data:image/png;base64,QQ==' };
  await photos.restorePhotosForItinerary('trip', { 1: [photo] });
  await photos.restorePhotosForItinerary('trip-two', { 1: [{ ...photo, id: 'b' }] });
  assert.deepEqual(await photos.getPhotos('trip', 1), [photo]);
  backend.owner = 'user';
  let fail = true;
  backend.from = () => ({
    select() { return this; }, eq() { return this; },
    order: async () => fail ? { error: { code: '42501' } } : { data: [] },
  });
  await photos.syncAllPhotosFromRemote('trip');
  fail = false;
  assert.deepEqual(await photos.getPhotos('trip', 1), [photo]);
  await store.createLatestBackup('trip');
  await photos.restorePhotosForItinerary('trip', {});
  await store.restoreSelectedTripData('trip', ['photos'], 'trip-key');
  assert.deepEqual(await photos.getAllPhotosForItinerary('trip'), { 1: [photo] });
  await store.restoreLastSnapshot('trip');
  assert.deepEqual(await photos.getAllPhotosForItinerary('trip'), {});
  assert.equal((await photos.getAllPhotosForItinerary('trip-two'))[1][0].id, 'b');
});

test('a pending write survives a rejection and a second edit during upload', async () => {
  const row = { owner: 'one', id: 'checklist-one', table: 'checklists', key: 'checklist-data-one' };
  backend.from = () => ({ upsert: async () => ({ error: new Error('Offline') }) });
  queueRow(row);
  await assert.rejects(flushRow(row), /Offline/);
  assert.ok(pendingRow(row));
  const writes = [];
  let unblock;
  const delay = new Promise(resolve => { unblock = resolve; });
  backend.from = () => ({ upsert: async entry => { writes.push(entry); await delay; return {}; } });
  const retry = flushRow(row);
  store.saveToStorage(row.key, [4, 5]);
  queueRow(row);
  unblock();
  await retry;
  assert.deepEqual(writes.map(entry => entry.data), [[1, 4], [4, 5]]);
  assert.equal(pendingRow(row), null);
  assert.equal(currentRevision(row, '2000-01-01'), false);
  assert.equal(currentRevision(row, writes.at(-1).updated_at), true);
});

test('device restore stays local until explicitly published', async () => {
  const row = { owner: 'one', id: 'checklist-one', table: 'checklists', key: 'checklist-data-one' };
  await finishRestore('one', 'one', 'itinerary-owner-one', ['checklist'], false);
  queueRow(row);
  assert.equal(pendingRow(row), 'local');
  assert.deepEqual(pausedRestores('one', 'one', 'itinerary-owner-one'), ['checklist']);
  await finishRestore('one', 'one', 'itinerary-owner-one', ['checklist'], true);
  assert.equal(pendingRow(row), null);
});

test('incomplete MFA data rejects verification and enrolled accounts require a challenge', async () => {
  let factors = null;
  backend.auth = { mfa: {
    getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: 'aal1', nextLevel: 'aal2' } }),
    listFactors: async () => ({ data: factors }),
  } };
  await assert.rejects(getMfaStatus(), /Incomplete verification/);
  factors = { totp: [{ id: 'factor' }] };
  assert.equal((await getMfaStatus()).needsChallenge, true);
});

test('a rejected private upload stays pending and a successful retry clears the warning', async () => {
  const previous = globalThis.localStorage;
  const originalFetch = globalThis.fetch;
  const data = new Map();
  globalThis.Storage = class {
    get length() { return data.size; }
    key(i) { return [...data.keys()][i]; }
    getItem(key) { return data.get(key) ?? null; }
    setItem(key, value) { data.set(key, String(value)); }
    removeItem(key) { data.delete(key); }
  };
  globalThis.localStorage = new Storage();
  globalThis.document = new EventTarget();
  let rejected = true;
  let uploads = 0;
  globalThis.fetch = async (_path, init) => {
    if (init.method !== 'PUT') return Response.json({ docs: [], last: 0, more: false });
    uploads += 1;
    return rejected ? new Response(null, { status: 413 }) : Response.json({ version: 1 });
  };
  const sync = await import('../src/lib/cloudSync.ts');
  try {
    sync.installCloudSync();
    const key = 'itinerary-demo-private';
    localStorage.setItem(key, JSON.stringify({ days: [] }));
    sync.startCloudSync();
    await sync.syncNow();
    assert.equal(sync.getSyncStatus().state, 'error');
    assert.deepEqual(sync.getSyncStatus().tooBig, [key]);
    assert.deepEqual(JSON.parse(localStorage.getItem('cloud-sync:pending')), [key]);

    // Syncing by itself leaves a refused copy alone until it changes.
    const wake = async () => {
      window.dispatchEvent(new Event('online'));
      await new Promise(resolve => setTimeout(resolve, 20));
    };
    document.visibilityState = 'visible';
    uploads = 0;
    await wake();
    await wake();
    assert.equal(uploads, 0);
    assert.deepEqual(sync.getSyncStatus().tooBig, [key]);
    localStorage.setItem(key, JSON.stringify({ days: [], notes: 'shorter' }));
    await wake();
    assert.equal(uploads, 1);
    await wake();
    assert.equal(uploads, 1);

    rejected = false;
    await sync.syncNow();
    assert.equal(sync.getSyncStatus().state, 'synced');
    assert.deepEqual(JSON.parse(localStorage.getItem('cloud-sync:pending')), []);
    assert.deepEqual(sync.getSyncStatus().tooBig, []);
  } finally {
    sync.stopCloudSync();
    globalThis.fetch = originalFetch;
    globalThis.localStorage = previous;
  }
});

test('park names select local models and keep the two Tokyo parks separate', async () => {
  const { placesIn } = await import('../src/lib/cityPlaces.ts');
  const { modelForStop } = await import('../src/lib/placeModels.ts');
  for (const [city, name, model] of [
    ['Tokyo', 'Disney Land', 'tokyoDisneyland'], ['Tokyo', '東京ディズニーシー', 'tokyoDisneySea'],
    ['Osaka', 'USJ', 'universalJapan'], ['Shanghai', '上海迪士尼', 'shanghaiDisneyland'],
    ['Hong Kong', 'Disneyland', 'hongKongDisneyland'], ['Beijing', '北京环球影城', 'universalBeijing'],
    ['Paris', 'Disneyland', 'disneylandParis'], ['Singapore', 'Universal Studios', 'universalSingapore'],
    ['Los Angeles', 'Universal Studios Hollywood', 'universalHollywood'],
    ['Los Angeles', 'Disneyland', 'disneylandCalifornia'],
  ]) {
    assert.equal(placesIn(city).find(place => place.matches(name))?.shape, model, city + ' ' + name);
  }
  assert.equal(modelForStop('Tokyo DisneySea', 'sight', 'themePark'), 'tokyoDisneySea');
  assert.equal(modelForStop('Universal Studios Florida', 'sight'), 'universalFlorida');
  assert.equal(modelForStop('Magic Kingdom', 'sight'), 'magicKingdom');
  assert.equal(modelForStop('Tivoli', 'sight'), 'themePark');
});

test('every park guide has unique pins over finite, buildable 3D attractions', async () => {
  const { PARKS, parkIds, parkFor } = await import('../src/lib/parks.ts');
  const { attraction } = await import('../src/components/parks/attractions.ts');
  const { Kit } = await import('../src/components/city/kit.ts');
  assert.equal(parkFor('Osaka', 'USJ'), 'universalJapan');
  assert.equal(parkFor('Tokyo', 'Disney Sea'), 'tokyoDisneySea');
  assert.equal(parkFor('Beijing', '北京环球影城'), 'universalBeijing');
  assert.equal(parkFor('Shenzhen', 'Window of the World'), undefined);
  assert.equal(parkFor('Paris', 'Disneyland Park'), 'disneylandParis');
  assert.equal(parkFor('Paris', 'Disneyland California'), 'disneylandCalifornia');
  for (const id of parkIds) {
    const { places } = PARKS[id];
    assert.equal(new Set(places.map(p => p.name)).size, places.length);
    for (const p of places) {
      assert.ok(Math.hypot(p.x, p.z) < 5.4, p.name);
      const kit = new Kit();
      attraction(kit, id, p);
      const geometry = kit.build();
      assert.ok(geometry.index.count > 0, p.name);
      assert.ok(geometry.attributes.position.array.every(Number.isFinite), p.name);
      geometry.dispose();
    }
  }
});

test('city pan and pointer zoom can cross the gap and orbit a landmark beyond any edge', async () => {
  const { panTarget } = await import('../src/components/city/cameraBounds.ts');
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1]]) {
    const x = 14 * dx, z = 14 * dz;
    const island = { group: { visible: true }, land: { surfaceAt: (u, v) => 1 + u + v } };
    const city = {
      land: { side: 10, surfaceAt: () => 0.5 },
      islands: new Map([[{ at: [x, z], board: 3 }, island]]),
    };
    let target = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 56; i++) target = panTarget(city, target.x + dx / 4, target.z + dz / 4, target);
    assert.equal(target.x, x);
    assert.equal(target.z, z);
    assert.deepEqual(panTarget(city, x + 0.1, z, { x, y: 3, z }), { x: x + 0.1, y: 3, z });
    assert.equal(panTarget(city, x + 0.5, z, { x: 0, y: 0, z: 0 }).y, 1.5);
    assert.equal(panTarget(city, dx * 100, dz * 100, target).x, dx * 17);
    assert.equal(panTarget(city, dx * 100, dz * 100, target).z, dz * 17);
    assert.equal(panTarget(city, x, z, { x: x + 0.5, y: 1.5, z }).y, 1);
    island.land = null;
    assert.deepEqual(panTarget(city, x, z, { x, y: 3, z }), { x, y: 3, z });
    island.group.visible = false;
    assert.deepEqual(panTarget(city, x, z, target), { x: dx * 10, y: 0.5, z: dz * 10 });
  }
});

test('close trees replace distant instances, respect the view budget and return to their original boards', async () => {
  const { Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PerspectiveCamera, BoxGeometry } = await import('three');
  const { makeTreeDetail, setTree } = await import('../src/components/city/treeDetail.ts');
  const { trees } = await import('../src/components/city/models/trees.ts');
  const group = new Group();
  const paint = new MeshBasicMaterial();
  const distant = new InstancedMesh(new BoxGeometry(), paint, 3);
  const camera = new PerspectiveCamera(24, 1, 0.1, 700);
  const detail = makeTreeDetail(group, paint, 1);
  const close = trees.oak;
  const add = (slot, x, size) => {
    const tree = { x, y: 0, z: 0, size, slot, wood: distant, gone: false, cut: false, close };
    distant.setColorAt(slot, new Color(0xabcdef));
    setTree(tree, size);
    return tree;
  };
  const island = { group: new Group(), trees: [add(2, 0.1, 0.05)] };
  const forest = { trees: [add(0, -0.1, 0.05), add(1, 0.1, 0.03)], islands: new Map([[{ at: [20, 0] }, island]]) };
  const look = (x, z) => {
    camera.position.set(x, 0.1, z);
    camera.updateMatrixWorld();
    detail.update(forest, camera, 800);
  };
  const matrix = new Matrix4();
  const visible = slot => {
    distant.getMatrixAt(slot, matrix);
    return matrix.elements[5] > 0;
  };
  assert.equal(detail.prepare(close), true);
  assert.equal(detail.prepare(close), false);
  look(0, 50);
  assert.equal(group.children[0].visible, false);
  look(0, 2);
  assert.equal(group.children[0].count, 1);
  assert.equal(detail.shadowsChanged(), true);
  assert.equal(detail.shadowsChanged(), false);
  assert.deepEqual([0, 1, 2].map(visible), [false, true, true]);
  const version = distant.instanceMatrix.version;
  look(0, 2);
  assert.equal(distant.instanceMatrix.version, version);
  forest.trees[0].gone = true;
  detail.invalidate();
  look(0, 2);
  assert.deepEqual([0, 1, 2].map(visible), [false, false, true]);
  look(20, 2);
  group.children[0].getMatrixAt(0, matrix);
  assert.ok(Math.abs(matrix.elements[12] - 20.1) < 0.001);
  assert.deepEqual([0, 1, 2].map(visible), [false, true, false]);
  detail.update(null, camera, 800);
  assert.equal(group.children[0].visible, false);
  assert.deepEqual([0, 1, 2].map(visible), [false, true, true]);
});

test('street models have finite geometry, vehicle lights and separate walking joints', async () => {
  const { trees } = await import('../src/components/city/models/trees.ts');
  const { sedan, crossover, cityBus } = await import('../src/components/city/models/vehicles.ts');
  const { WALKERS } = await import('../src/components/city/models/folk.ts');
  const { walkerShape } = await import('../src/components/city/models/walker.ts');
  const { Kit } = await import('../src/components/city/kit.ts');
  const { lampsOf } = await import('../src/components/city/materials.ts');
  const check = geometry => {
    const { position, paint } = geometry.attributes;
    assert.ok(position.array.every(Number.isFinite));
    assert.equal(paint.count, position.count);
    assert.ok(geometry.index.array.every(i => i < position.count));
    assert.ok(geometry.index.count > 0);
  };
  for (const build of [...Object.values(trees), sedan, crossover, cityBus]) {
    const kit = new Kit();
    build(kit);
    const geometry = kit.build();
    check(geometry);
    if ([sedan, crossover, cityBus].includes(build)) {
      const { bulb } = lampsOf(geometry).attributes;
      assert.ok([1, 2, 3].every(signal => bulb.array.includes(signal)));
    }
  }
  for (const look of WALKERS) for (const close of [true, false]) {
    const geometry = walkerShape(look, close);
    check(geometry);
    const { joint } = geometry.attributes;
    assert.ok([-3, -2, 0, 2, 3].every(id => joint.array.includes(id)));
  }
});

test('trees clear walls and eaves without discarding open corners and courtyards', async () => {
  const { treeFit } = await import('../src/components/city/houseBounds.ts');
  const town = { houses: [
    { x: 0, z: 0, reach: 1, roof: 'flat', outline: [[-1, 0], [0, -1], [1, 0], [0, 1]],
      courtyards: [[[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]]] },
    { x: -2.1, z: 0, reach: 0.15, roof: 'temple', outline: [[-2.2, -0.1], [-2, -0.1], [-2, 0.1], [-2.2, 0.1]] },
  ] };
  assert.equal(treeFit(town, 0.3, 0.3, 0.04), 0); // Trunk inside the house.
  assert.equal(treeFit(town, 0.52, 0.52, 0.08), 0); // Only the crown hits the diagonal.
  assert.equal(treeFit(town, 0.7, 0.7, 0.08), 1);
  assert.equal(treeFit(town, 0, 0, 0.12), 1);
  assert.equal(treeFit(town, 0, 0.18, 0.08), 0);
  assert.equal(treeFit(town, -1.97, 0, 0.04), 0); // Roof overhang across a cell boundary.
  const fit = treeFit(town, -1.92, 0, 0.1);
  assert.ok(fit >= 0.5 && fit < 1 && 0.1 * fit <= 0.061);
});

test('street, grove and island trees leave room for either mesh and gusts at every zoom', async () => {
  const { Group, MeshBasicMaterial } = await import('three');
  const { makeTreeDetail } = await import('../src/components/city/treeDetail.ts');
  const { woodsOf, yardTreesOf } = await import('../src/components/city/models/small.ts');
  const { Kit, STUFF } = await import('../src/components/city/kit.ts');
  const detail = makeTreeDetail(new Group(), new MeshBasicMaterial(), 1);
  for (const [{ far, close }] of [...yardTreesOf('china'), ...woodsOf('tropics')]) {
    const kit = new Kit();
    far(kit);
    const shape = kit.build();
    const spread = detail.spread(close, shape);
    const near = new Kit();
    close(near);
    for (const { attributes: { position, paint } } of [shape, near.build()]) {
      for (let i = 0; i < position.count; i++) {
        const sway = paint.getW(i) === STUFF.leaves ? Math.max(0, position.getY(i)) * 0.175 : 0;
        assert.ok(spread >= 2.9 * (Math.hypot(position.getX(i), position.getZ(i)) + sway));
      }
    }
  }
});

test('street planting retries blocked curb and yard spots without exceeding the budget', async () => {
  const { streetTrees } = await import('../src/components/city/land.ts');
  const { randomFrom } = await import('../src/components/city/random.ts');
  const street = { kind: 1, half: 0.04, gap: 0.15, level: new Uint8Array(20), deck: new Uint8Array(20),
    x: Array.from({ length: 20 }, (_, i) => -1.5 + i * 0.15), z: new Float32Array(20) };
  const spots = streetTrees({ side: 2, isWet: () => false }, { all: [street], offRoad: () => 1 },
    { isFree: () => true, livedAt: () => 1 }, 20, randomFrom(874), (_, z) => z > 0);
  assert.equal(spots.length, 20);
  assert.ok(spots.every(([, z]) => z > 0));
  assert.ok(spots.some(([, z]) => Math.abs(z - 0.052) < 1e-6));
  assert.ok(spots.some(([, z]) => z > 0.06));
});

test('river vessels have solid hulls across the waterline, lights and separate close-up fittings', async () => {
  const { Kit, STUFF } = await import('../src/components/city/kit.ts');
  const vessels = await import('../src/components/city/models/vessels.ts');
  const shape = build => {
    const k = new Kit();
    build(k);
    const g = k.build();
    for (const attribute of Object.values(g.attributes)) assert.ok(attribute.array.every(Number.isFinite));
    assert.ok(g.index.array.every(i => i < g.attributes.position.count));
    g.computeBoundingBox();
    return g;
  };
  for (const type of ['ferry', 'barge', 'launch']) {
    const hull = shape(vessels[type]), close = shape(vessels[type + 'Details']);
    const { min, max } = hull.boundingBox;
    assert.ok(min.y < 0 && max.y > 0 && min.x < 0 && max.x > 0);
    assert.ok(close.boundingBox.min.y > 0);
    const { paint } = hull.attributes;
    const materials = new Set(Array.from({ length: paint.count }, (_, i) => paint.getW(i)));
    assert.ok(materials.has(STUFF.lamp) && materials.has(STUFF.plain));
    if (type !== 'launch') assert.ok(materials.has(STUFF.glass));
    assert.ok(hull.index.count < close.index.count);
  }
});

test('fittings match the right hull as the camera pans, even when motion is reduced', async () => {
  const { BoxGeometry, Color, Group, Matrix4, MeshBasicMaterial } = await import('three');
  const { startBoats } = await import('../src/components/city/boats.ts');
  const { evenly } = await import('../src/components/city/lanes.ts');
  const detail = { x: 0, z: 0, radius2: 0 };
  const lane = evenly([[-5, 0, 0], [5, 0, 0]]);
  const kind = { shape: new BoxGeometry(), fittings: new BoxGeometry(), share: 1,
    paints: ['#ffc099', '#813310', '#2e479b'], size: [0.6, 0.72], pace: [0.11, 0.15] };
  const group = new Group();
  const { randomFrom } = await import('../src/components/city/random.ts');
  const fleet = startBoats({ group, lanes: [lane], kinds: [kind], material: new MeshBasicMaterial(), random: randomFrom(15), detail });
  const [hull, close] = fleet.meshes;
  const matrix = new Matrix4(), tint = new Color();
  fleet.move(0, 0);
  assert.equal(hull.count, 3);
  assert.equal(close.count, 0);
  for (const index of [2, 1, 0, 2]) {
    hull.getMatrixAt(index, matrix);
    assert.ok(matrix.determinant() > 0);
    detail.x = matrix.elements[12];
    detail.radius2 = 0.25;
    fleet.move(0, 0);
    assert.equal(close.count, 1);
    assert.deepEqual(Array.from(close.instanceMatrix.array.slice(0, 16)), matrix.elements);
    hull.getColorAt(index, tint);
    const actual = new Color();
    close.getColorAt(0, actual);
    assert.ok(tint.equals(actual));
  }
  detail.radius2 = 25;
  fleet.move(0.1, 0.1);
  assert.equal(close.count, hull.count);
  assert.deepEqual(close.instanceMatrix.array, hull.instanceMatrix.array);
  assert.deepEqual(close.instanceColor.array, hull.instanceColor.array);
  detail.radius2 = 0;
  fleet.move(0.2, 0.1);
  assert.equal(close.count, 0);
  assert.equal(group.children.length, 2);
});
